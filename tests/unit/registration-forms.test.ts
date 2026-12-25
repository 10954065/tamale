import { describe, expect, it } from "vitest";
import { adminListQuery, parseAdminListFilters } from "@/lib/registrations/admin-filters";
import { participantRoleLabel } from "@/lib/registrations/choices";
import {
  coachRegistrationSchema,
  officialDetails,
  officialRegistrationSchema,
  parseIsoDay,
  playerRegistrationSchema,
  reviewDecisionSchema,
  teamRegistrationSchema,
} from "@/lib/registrations/schemas";

const TEAM_ID = "cmabcdefghijklmnopqrstuv";
const DECLARATIONS = { regulationsAccepted: "on", accuracyConfirmed: "on", privacyConsent: "on" };

const PLAYER = {
  firstName: "Abena",
  lastName: "Mensah",
  dateOfBirth: "2005-03-14",
  gender: "FEMALE",
  teamId: TEAM_ID,
  jerseyNumber: "7",
  position: "LEFT_WING",
  emergencyName: "Ama Mensah",
  emergencyRelationship: "Mother",
  emergencyPhone: "024 123 4567",
  ...DECLARATIONS,
};

function fieldErrors(result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }): string[] {
  return result.success ? [] : (result.error?.issues.map((issue) => issue.path.join(".")) ?? []);
}

describe("parseIsoDay", () => {
  it("accepts real calendar days only", () => {
    expect(parseIsoDay("2005-03-14")?.toISOString()).toBe("2005-03-14T00:00:00.000Z");
    expect(parseIsoDay("2005-02-30")).toBeNull();
    expect(parseIsoDay("14/03/2005")).toBeNull();
    expect(parseIsoDay("")).toBeNull();
  });
});

describe("team registration schema", () => {
  const team = {
    name: "Tamale Stars",
    categoryId: TEAM_ID,
    district: "Tamale Metropolitan",
    region: "Northern Region",
    managerName: "Issah Abdulai",
    managerPhone: "024 123 4567",
    managerEmail: "manager@example.org",
    ...DECLARATIONS,
  };

  it("accepts a complete entry and normalises phone numbers", () => {
    const result = teamRegistrationSchema.safeParse(team);
    expect(result.success).toBe(true);
    expect(result.data?.managerPhone).toBe("+233241234567");
    expect(result.data?.shortName).toBeNull();
  });

  it("requires every declaration and a known region", () => {
    const result = teamRegistrationSchema.safeParse({ ...team, region: "Atlantis", privacyConsent: undefined });
    expect(fieldErrors(result)).toEqual(expect.arrayContaining(["region", "privacyConsent"]));
  });
});

describe("player registration schema", () => {
  it("accepts a complete player and coerces numbers", () => {
    const result = playerRegistrationSchema.safeParse({ ...PLAYER, heightCm: "182" });
    expect(result.success).toBe(true);
    expect(result.data?.jerseyNumber).toBe(7);
    expect(result.data?.heightCm).toBe(182);
    expect(result.data?.dateOfBirth?.toISOString().slice(0, 10)).toBe("2005-03-14");
  });

  it("requires date of birth, gender and an emergency contact", () => {
    const result = playerRegistrationSchema.safeParse({ ...PLAYER, dateOfBirth: "", gender: "", emergencyName: "", emergencyRelationship: "", emergencyPhone: "" });
    expect(fieldErrors(result)).toEqual(expect.arrayContaining(["dateOfBirth", "gender", "emergencyName", "emergencyRelationship", "emergencyPhone"]));
  });

  it("rejects out-of-range jersey numbers, future birth dates and implausible heights", () => {
    expect(fieldErrors(playerRegistrationSchema.safeParse({ ...PLAYER, jerseyNumber: "100" }))).toContain("jerseyNumber");
    expect(fieldErrors(playerRegistrationSchema.safeParse({ ...PLAYER, dateOfBirth: "2999-01-01" }))).toContain("dateOfBirth");
    expect(fieldErrors(playerRegistrationSchema.safeParse({ ...PLAYER, heightCm: "40" }))).toContain("heightCm");
  });

  it("needs the document type whenever an identification number is given, and uppercases it", () => {
    expect(fieldErrors(playerRegistrationSchema.safeParse({ ...PLAYER, idNumber: "GHA-123456789-0" }))).toContain("idType");
    const result = playerRegistrationSchema.safeParse({ ...PLAYER, idType: "GHANA_CARD", idNumber: "gha-123456789-0" });
    expect(result.data?.idNumber).toBe("GHA-123456789-0");
  });

  it("rejects a malformed team id", () => {
    expect(fieldErrors(playerRegistrationSchema.safeParse({ ...PLAYER, teamId: "../../etc" }))).toContain("teamId");
  });
});

describe("coach and official schemas", () => {
  const person = {
    firstName: "Yaw",
    lastName: "Boateng",
    phone: "020 765 4321",
    ...DECLARATIONS,
  };

  it("requires a coach's phone and emergency contact", () => {
    const result = coachRegistrationSchema.safeParse({ ...person, phone: "", teamId: TEAM_ID, coachRole: "HEAD_COACH" });
    expect(fieldErrors(result)).toEqual(expect.arrayContaining(["phone", "emergencyName"]));
  });

  it("requires a team for bench roles only", () => {
    expect(fieldErrors(officialRegistrationSchema.safeParse({ ...person, officialRole: "PHYSIOTHERAPIST" }))).toContain("teamId");
    expect(officialRegistrationSchema.safeParse({ ...person, officialRole: "TECHNICAL_DELEGATE" }).success).toBe(true);
  });

  it("asks for role-specific details", () => {
    expect(fieldErrors(officialRegistrationSchema.safeParse({ ...person, officialRole: "REFEREE" }))).toContain("refereeGrade");
    expect(fieldErrors(officialRegistrationSchema.safeParse({ ...person, officialRole: "MEDIA_REPRESENTATIVE" }))).toEqual(
      expect.arrayContaining(["mediaOutlet", "mediaType"]),
    );
    expect(fieldErrors(officialRegistrationSchema.safeParse({ ...person, officialRole: "TEAM_DOCTOR", teamId: TEAM_ID }))).toContain(
      "licenceNumber",
    );
  });

  it("keeps only the details relevant to the role", () => {
    const media = officialRegistrationSchema.parse({
      ...person,
      officialRole: "MEDIA_REPRESENTATIVE",
      mediaOutlet: "Savannah FM",
      mediaType: "RADIO",
      refereeGrade: "National",
      department: "Ignored",
    });
    expect(officialDetails(media)).toEqual({ mediaOutlet: "Savannah FM", mediaType: "RADIO" });
    const delegate = officialRegistrationSchema.parse({ ...person, officialRole: "TECHNICAL_DELEGATE", portfolio: "Ignored" });
    expect(officialDetails(delegate)).toEqual({});
  });
});

describe("review decision schema", () => {
  it("accepts known decisions and turns empty notes into null", () => {
    const result = reviewDecisionSchema.parse({ registrationId: TEAM_ID, decision: "APPROVE", notes: "  " });
    expect(result.notes).toBeNull();
    expect(reviewDecisionSchema.safeParse({ registrationId: TEAM_ID, decision: "DELETE" }).success).toBe(false);
  });
});

describe("admin list filters", () => {
  it("keeps valid filters and drops anything unrecognised", () => {
    const filters = parseAdminListFilters({ kind: "PLAYER", status: "OPEN", category: TEAM_ID, team: "nope", q: "  mensah  ", page: "3" });
    expect(filters).toEqual({ kind: "PLAYER", status: "OPEN", categoryId: TEAM_ID, teamId: undefined, q: "mensah", page: 3 });
    expect(parseAdminListFilters({ kind: "ADMIN", status: "DELETED", page: "-1" })).toEqual({
      kind: undefined,
      status: undefined,
      categoryId: undefined,
      teamId: undefined,
      q: undefined,
      page: 1,
    });
  });

  it("lets a preset kind override the URL and bounds long input", () => {
    const params = new URLSearchParams({ kind: "TEAM", q: "x".repeat(200), page: "99999999" });
    const filters = parseAdminListFilters(params, "COACH");
    expect(filters.kind).toBe("COACH");
    expect(filters.q).toHaveLength(80);
    expect(filters.page).toBe(1);
  });

  it("builds short query strings", () => {
    const filters = parseAdminListFilters({ kind: "PLAYER", status: "APPROVED", q: "abena mensah" });
    expect(adminListQuery(filters)).toBe("?kind=PLAYER&status=APPROVED&q=abena+mensah");
    expect(adminListQuery(filters, { status: undefined, page: 2 }, { omitKind: true })).toBe("?q=abena+mensah&page=2");
    expect(adminListQuery(parseAdminListFilters({}))).toBe("");
  });
});

describe("participant role labels", () => {
  it("uses the same labels as the registration forms", () => {
    expect(participantRoleLabel("LEFT_BACK")).toBe("Left back");
    expect(participantRoleLabel("PIVOT")).toBe("Pivot (line player)");
    expect(participantRoleLabel("HEAD_COACH")).toBe("Head coach");
  });

  it("falls back to a readable form for other codes", () => {
    expect(participantRoleLabel("TEAM_OFFICIAL")).toBe("Team Official");
    expect(participantRoleLabel("toString")).toBe("Tostring");
  });
});
