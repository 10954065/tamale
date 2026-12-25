import { describe, expect, it, vi } from "vitest";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AppError, runFormAction } from "@/lib/actions";
import {
  changePasswordSchema,
  formText,
  resetPasswordSchema,
  signupSchema,
  statusLookupSchema,
} from "@/lib/auth/schemas";
import {
  RESET_TOKEN_TTL_MINUTES,
  generateResetToken,
  hashResetToken,
  isWellFormedResetToken,
  resetTokenExpiry,
} from "@/lib/auth/tokens";
import { escapeHtml, notificationEmail, passwordChangedEmail, passwordResetEmail } from "@/lib/email/templates";
import { formatBytes } from "@/lib/format";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { REGISTRATION_STATUS, registrationNeedsAction } from "@/lib/status-labels";

const STRONG_PASSWORD = "kente-weave-2027";

describe("password reset tokens", () => {
  it("generates a well-formed token whose stored hash matches", () => {
    const { token, tokenHash } = generateResetToken();
    expect(isWellFormedResetToken(token)).toBe(true);
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashResetToken(token)).toBe(tokenHash);
  });

  it("never repeats a token", () => {
    const tokens = new Set(Array.from({ length: 50 }, () => generateResetToken().token));
    expect(tokens.size).toBe(50);
  });

  it("rejects malformed tokens before they reach the database", () => {
    expect(isWellFormedResetToken("short")).toBe(false);
    expect(isWellFormedResetToken(`${"a".repeat(42)}!`)).toBe(false);
    expect(isWellFormedResetToken("a".repeat(44))).toBe(false);
    expect(isWellFormedResetToken(undefined)).toBe(false);
    expect(isWellFormedResetToken(42)).toBe(false);
  });

  it("expires after the configured lifetime", () => {
    const now = new Date("2027-03-01T10:00:00Z");
    expect(resetTokenExpiry(now).getTime() - now.getTime()).toBe(RESET_TOKEN_TTL_MINUTES * 60 * 1000);
  });
});

describe("normalizePhone", () => {
  it.each([
    ["024 123 4567", "+233241234567"],
    ["0241234567", "+233241234567"],
    ["+233 24 123 4567", "+233241234567"],
    ["233241234567", "+233241234567"],
    ["00233241234567", "+233241234567"],
    ["(024) 123-4567", "+233241234567"],
    ["+44 20 7946 0958", "+442079460958"],
  ])("normalises %s to %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(["", "   ", "12345", "024123456", "02412345678", "+0123456789", "phone"])("rejects %j", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe("formatPhone", () => {
  it("shows Ghanaian numbers in the local form", () => {
    expect(formatPhone("+233241234567")).toBe("024 123 4567");
  });

  it("leaves other numbers unchanged and blanks missing ones", () => {
    expect(formatPhone("+442079460958")).toBe("+442079460958");
    expect(formatPhone(null)).toBe("");
    expect(formatPhone(undefined)).toBe("");
  });
});

describe("signupSchema", () => {
  const valid = {
    name: "  Abena Mensah ",
    email: " Abena.Mensah@Example.COM ",
    phone: "024 123 4567",
    password: STRONG_PASSWORD,
    confirmPassword: STRONG_PASSWORD,
    privacyConsent: "on",
  };

  it("trims names, lower-cases emails and normalises phones", () => {
    const parsed = signupSchema.parse(valid);
    expect(parsed.name).toBe("Abena Mensah");
    expect(parsed.email).toBe("abena.mensah@example.com");
    expect(parsed.phone).toBe("+233241234567");
  });

  it("treats a blank phone as not given", () => {
    expect(signupSchema.parse({ ...valid, phone: "  " }).phone).toBeNull();
  });

  it("reports each problem against its field", () => {
    const result = signupSchema.safeParse({
      ...valid,
      phone: "not a phone",
      confirmPassword: "something-else-1",
      privacyConsent: undefined,
    });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((issue) => issue.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["phone", "privacyConsent"]));
  });

  it("flags mismatched passwords on the confirmation field", () => {
    const result = signupSchema.safeParse({ ...valid, confirmPassword: "different-pass-9" });
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual(["confirmPassword"]);
  });

  it("enforces the password policy", () => {
    const result = signupSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.some((issue) => issue.path[0] === "password")).toBe(true);
  });
});

describe("resetPasswordSchema", () => {
  it("accepts a well-formed token with a matching strong password", () => {
    const { token } = generateResetToken();
    const result = resetPasswordSchema.safeParse({ token, password: STRONG_PASSWORD, confirmPassword: STRONG_PASSWORD });
    expect(result.success).toBe(true);
  });

  it("rejects a malformed token", () => {
    const result = resetPasswordSchema.safeParse({
      token: "../../etc/passwd",
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
    });
    expect(result.error?.issues[0]?.path).toEqual(["token"]);
  });
});

describe("changePasswordSchema", () => {
  it("requires the new password to differ from the current one", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: STRONG_PASSWORD,
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
    });
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual(["password"]);
  });

  it("accepts a different, policy-compliant password", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "old-password-1",
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
    });
    expect(result.success).toBe(true);
  });
});

describe("statusLookupSchema", () => {
  it("normalises the reference and email", () => {
    const parsed = statusLookupSchema.parse({ reference: "  dev-t-u17-1 ", email: "Coach@Example.com" });
    expect(parsed).toEqual({ reference: "DEV-T-U17-1", email: "coach@example.com" });
  });

  it.each(["", "AB", "-STARTS-WITH-DASH", "HAS SPACE", "WILD%CARD", "X".repeat(41)])("rejects reference %j", (reference) => {
    expect(statusLookupSchema.safeParse({ reference, email: "coach@example.com" }).success).toBe(false);
  });
});

describe("formText", () => {
  it("keeps the first text value of each field and ignores files", () => {
    const formData = new FormData();
    formData.append("email", "first@example.com");
    formData.append("email", "second@example.com");
    formData.append("upload", new Blob(["data"]), "file.txt");
    expect(formText(formData)).toEqual({ email: "first@example.com" });
  });
});

describe("email templates", () => {
  it("escapes HTML special characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });

  it("escapes user-supplied names in the HTML version", () => {
    const email = passwordResetEmail({
      siteName: "Tournament",
      name: "<script>alert(1)</script>",
      url: "https://example.org/portal/reset-password?token=abc",
      minutes: 60,
    });
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.text).toContain("https://example.org/portal/reset-password?token=abc");
    expect(email.text).toContain("60 minutes");
  });

  it("refuses links that are not http or https", () => {
    expect(() =>
      passwordChangedEmail({ siteName: "Tournament", name: "Abena", supportUrl: "javascript:alert(1)" }),
    ).toThrow("http or https");
  });

  it("splits notification bodies into paragraphs and omits the button without a link", () => {
    const email = notificationEmail({ siteName: "Tournament", title: "Update", body: "First paragraph.\n\nSecond paragraph." });
    expect(email.subject).toBe("Update");
    expect(email.html.match(/<p style="margin:0 0 16px;line-height:1.55">/g)).toHaveLength(2);
    expect(email.html).not.toContain("View in the portal");
  });
});

describe("registration status labels", () => {
  it("gives every status applicant-facing guidance", () => {
    for (const meta of Object.values(REGISTRATION_STATUS)) {
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.guidance.length).toBeGreaterThan(0);
    }
  });

  it("asks for action only on drafts and correction requests", () => {
    const needingAction = Object.keys(REGISTRATION_STATUS).filter((status) =>
      registrationNeedsAction(status as keyof typeof REGISTRATION_STATUS),
    );
    expect(needingAction.toSorted()).toEqual(["DRAFT", "REQUIRES_CORRECTION"]);
  });
});

describe("formatBytes", () => {
  it.each([
    [0, "0 B"],
    [1023, "1023 B"],
    [1536, "1.5 KB"],
    [10 * 1024, "10 KB"],
    [5 * 1024 * 1024, "5 MB"],
    [-1, "—"],
    [Number.NaN, "—"],
  ])("formats %d as %s", (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected);
  });
});

describe("runFormAction", () => {
  const values = { email: "abena@example.com" };

  it("returns the body's state when it succeeds", async () => {
    await expect(runFormAction(values, async () => ({ ok: true, message: "Saved." }))).resolves.toEqual({
      ok: true,
      message: "Saved.",
    });
  });

  it("turns expected errors into a message and keeps the typed values", async () => {
    const state = await runFormAction(values, async () => {
      throw new AppError("Too many attempts.", "RATE_LIMITED");
    });
    expect(state).toEqual({ ok: false, message: "Too many attempts.", values });
  });

  it("maps validation errors to field errors", async () => {
    const state = await runFormAction(values, async () => {
      z.object({ email: z.string().email("Enter a valid email address.") }).parse({ email: "nope" });
      return { ok: true };
    });
    expect(state.fieldErrors).toEqual({ email: ["Enter a valid email address."] });
  });

  it("hides unexpected errors from the user", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const state = await runFormAction(values, async () => {
      throw new Error("database password is hunter2");
    });
    expect(state.ok).toBe(false);
    expect(state.message).not.toContain("hunter2");
    expect(log).toHaveBeenCalledOnce();
  });

  it("lets Next.js redirects through", async () => {
    await expect(
      runFormAction(values, async () => {
        redirect("/portal");
      }),
    ).rejects.toThrow();
  });
});
