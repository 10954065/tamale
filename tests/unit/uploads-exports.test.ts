import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import sharp from "sharp";
import { ZodError } from "zod";
import { cleanFileName, detectFileType, prepareUpload, submittedFile, UPLOAD_RULES } from "@/lib/files/upload";
import { acceptAttribute } from "@/lib/files/upload-rules";
import { exportResponse, parseExportFormat, tableToPdf, tableToXlsx, type ExportTable } from "@/lib/reports/table-export";

const PDF_BYTES = new TextEncoder().encode("%PDF-1.7\n%test\n");

async function image(width: number, height: number, format: "png" | "jpeg"): Promise<Buffer> {
  const base = sharp({ create: { width, height, channels: 3, background: { r: 23, g: 76, b: 60 } } });
  return format === "png" ? base.png().toBuffer() : base.jpeg().withExif({ IFD0: { Make: "TestCam", Model: "Secret Location" } }).toBuffer();
}

function fileOf(bytes: Uint8Array, name: string, type = "application/octet-stream"): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

async function fieldFailure(promise: Promise<unknown>): Promise<{ path: string; message: string }> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ZodError) return { path: error.issues[0]!.path.join("."), message: error.issues[0]!.message };
    throw error;
  }
  throw new Error("Expected a field error");
}

describe("file type detection", () => {
  it("recognises files by their leading bytes", async () => {
    expect(detectFileType(await image(4, 4, "png"))).toBe("image/png");
    expect(detectFileType(await image(4, 4, "jpeg"))).toBe("image/jpeg");
    expect(detectFileType(await sharp({ create: { width: 4, height: 4, channels: 3, background: "#fff" } }).webp().toBuffer())).toBe("image/webp");
    expect(detectFileType(PDF_BYTES)).toBe("application/pdf");
    expect(detectFileType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(detectFileType(new Uint8Array())).toBeNull();
  });

  it("treats empty file inputs as no file", () => {
    expect(submittedFile(fileOf(new Uint8Array(), "empty.png"))).toBeNull();
    expect(submittedFile("text")).toBeNull();
    expect(submittedFile(null)).toBeNull();
    expect(submittedFile(fileOf(PDF_BYTES, "letter.pdf"))).not.toBeNull();
  });

  it("cleans file names shown back to staff", () => {
    expect(cleanFileName("C:\\Users\\me\\Desktop\\passport photo.jpg")).toBe("passport photo.jpg");
    expect(cleanFileName("../../etc/passwd")).toBe("passwd");
    expect(cleanFileName("bad\u0000name\u001f.pdf")).toBe("badname.pdf");
    expect(cleanFileName("   ")).toBe("upload");
  });

  it("builds accept lists from the rules", () => {
    expect(acceptAttribute("DOCUMENT")).toContain("application/pdf");
    expect(acceptAttribute("PHOTO")).not.toContain("application/pdf");
  });
});

describe("prepareUpload", () => {
  it("resizes photos, converts them to JPEG and strips metadata", async () => {
    const input = await image(2400, 1600, "jpeg");
    expect((await sharp(input).metadata()).exif).toBeDefined();

    const prepared = await prepareUpload(fileOf(input, "photo.jpg", "image/jpeg"), "PHOTO", "photo");
    expect(prepared.mimeType).toBe("image/jpeg");
    expect(prepared.extension).toBe("jpg");
    expect(prepared.width).toBe(UPLOAD_RULES.PHOTO.maxDimension);
    expect(prepared.height).toBe(800);
    expect((await sharp(prepared.buffer).metadata()).exif).toBeUndefined();
  });

  it("keeps logos as PNG and never enlarges small images", async () => {
    const prepared = await prepareUpload(fileOf(await image(300, 200, "png"), "crest.png"), "LOGO", "logo");
    expect(prepared.mimeType).toBe("image/png");
    expect([prepared.width, prepared.height]).toEqual([300, 200]);
  });

  it("passes PDFs through unchanged for documents", async () => {
    const prepared = await prepareUpload(fileOf(PDF_BYTES, "letter.pdf"), "DOCUMENT", "affiliationLetter");
    expect(prepared.mimeType).toBe("application/pdf");
    expect(Buffer.compare(prepared.buffer, Buffer.from(PDF_BYTES))).toBe(0);
  });

  it("rejects disallowed types whatever the file is called", async () => {
    const failure = await fieldFailure(prepareUpload(fileOf(PDF_BYTES, "photo.jpg", "image/jpeg"), "PHOTO", "photo"));
    expect(failure.path).toBe("photo");
    expect(failure.message).toMatch(/JPEG, PNG or WebP/);
  });

  it("rejects files over the size limit before reading them", async () => {
    const tooBig = fileOf(new Uint8Array(UPLOAD_RULES.LOGO.maxBytes + 1), "huge.png");
    const failure = await fieldFailure(prepareUpload(tooBig, "LOGO", "logo"));
    expect(failure).toEqual({ path: "logo", message: expect.stringMatching(/too large/) });
  });

  it("reports corrupt images as a field error", async () => {
    const corrupt = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);
    const failure = await fieldFailure(prepareUpload(fileOf(corrupt, "broken.jpg"), "PHOTO", "photo"));
    expect(failure.path).toBe("photo");
  });
});

describe("table exports", () => {
  const table: ExportTable = {
    title: "Tamale Stars: team roster",
    subtitle: "Men · 2 members",
    sheetName: "Roster",
    columns: [
      { key: "number", header: "No.", width: 6 },
      { key: "name", header: "Name", width: 24 },
      { key: "status", header: "Status", width: 14 },
    ],
    rows: [
      { number: 7, name: "Abena Mensah", status: "Approved" },
      { number: null, name: "=HYPERLINK(\"http://evil\")", status: "Under review" },
    ],
  };

  it("parses only known formats", () => {
    expect(parseExportFormat("xlsx")).toBe("xlsx");
    expect(parseExportFormat("pdf")).toBe("pdf");
    expect(parseExportFormat("csv")).toBeNull();
    expect(parseExportFormat(null)).toBeNull();
  });

  it("writes a workbook with a title, header row and plain values", async () => {
    const buffer = await tableToXlsx(table);
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = workbook.getWorksheet("Roster")!;
    expect(sheet.getCell("A1").value).toBe(table.title);
    expect(sheet.getRow(3).values).toEqual([undefined, "No.", "Name", "Status"]);
    expect(sheet.getCell("B4").value).toBe("Abena Mensah");
    // Text that looks like a formula stays text: it is never evaluated by Excel.
    expect(sheet.getCell("B5").type).toBe(ExcelJS.ValueType.String);
  });

  it("renders a PDF, including an empty table", async () => {
    const pdf = await tableToPdf(table);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const empty = await tableToPdf({ ...table, rows: [] });
    expect(empty.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("serves downloads as private attachments with a safe file name", async () => {
    const response = exportResponse(Buffer.from("x"), "pdf", "Tamale Stars: team roster/../");
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="Tamale-Stars-team-roster.pdf"');
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });
});
