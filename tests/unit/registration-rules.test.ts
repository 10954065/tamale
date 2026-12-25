import { describe, expect, it } from "vitest";
import {
  DUPLICATE_FLAG_THRESHOLD,
  isLikelyDuplicate,
  normalizeIdNumber,
  normalizePersonName,
  scoreDuplicate,
  type DuplicateCandidate,
} from "@/lib/registrations/duplicates";
import { ageOn, ageProblem, effectiveAgeLimits, genderAllowed, jerseyTaken } from "@/lib/registrations/eligibility";
import { buildReference, REFERENCE_PATTERN } from "@/lib/registrations/reference";
import {
  availableDecisions,
  canResubmit,
  canReviewDocuments,
  canTeamDecide,
  canWithdraw,
  confirmedOnSubmission,
  decisionNeedsNotes,
  documentApprovalBlocker,
  isActiveStatus,
  isSelfReview,
  reviewTransition,
  submissionStatus,
} from "@/lib/registrations/workflow";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("registration workflow", () => {
  it("sends team entries and unaffiliated officials straight to admin review", () => {
    expect(submissionStatus({ kind: "TEAM", hasTeam: true, requireTeamConfirmation: true, submitterManagesTeam: false })).toBe("PENDING_ADMIN_REVIEW");
    expect(submissionStatus({ kind: "OFFICIAL", hasTeam: false, requireTeamConfirmation: true, submitterManagesTeam: false })).toBe(
      "PENDING_ADMIN_REVIEW",
    );
  });

  it("asks the team to confirm a self-registered player, but not one entered by the manager", () => {
    const base = { kind: "PLAYER" as const, hasTeam: true, requireTeamConfirmation: true };
    expect(submissionStatus({ ...base, submitterManagesTeam: false })).toBe("PENDING_TEAM_CONFIRMATION");
    expect(confirmedOnSubmission({ ...base, submitterManagesTeam: false })).toBe(false);
    expect(submissionStatus({ ...base, submitterManagesTeam: true })).toBe("PENDING_ADMIN_REVIEW");
    expect(confirmedOnSubmission({ ...base, submitterManagesTeam: true })).toBe(true);
  });

  it("skips team confirmation when the edition does not require it", () => {
    const input = { kind: "COACH" as const, hasTeam: true, requireTeamConfirmation: false, submitterManagesTeam: false };
    expect(submissionStatus(input)).toBe("PENDING_ADMIN_REVIEW");
    expect(confirmedOnSubmission(input)).toBe(true);
  });

  it("never counts a team entry as team-confirmed", () => {
    expect(confirmedOnSubmission({ kind: "TEAM", hasTeam: true, requireTeamConfirmation: false, submitterManagesTeam: true })).toBe(false);
  });

  it("only approves applications that are in admin review", () => {
    expect(reviewTransition("PENDING_ADMIN_REVIEW", "APPROVE")).toEqual({ to: "APPROVED", action: "APPROVED" });
    expect(reviewTransition("PENDING_TEAM_CONFIRMATION", "APPROVE")).toBeNull();
    expect(reviewTransition("REQUIRES_CORRECTION", "APPROVE")).toBeNull();
    expect(reviewTransition("APPROVED", "APPROVE")).toBeNull();
  });

  it("suspends and reinstates approved registrations only", () => {
    expect(reviewTransition("APPROVED", "SUSPEND")).toEqual({ to: "SUSPENDED", action: "SUSPENDED" });
    expect(reviewTransition("SUSPENDED", "REINSTATE")).toEqual({ to: "APPROVED", action: "REINSTATED" });
    expect(reviewTransition("PENDING_ADMIN_REVIEW", "SUSPEND")).toBeNull();
    expect(reviewTransition("APPROVED", "REINSTATE")).toBeNull();
  });

  it("lists the decisions available for each status", () => {
    expect(availableDecisions("PENDING_ADMIN_REVIEW")).toEqual(["APPROVE", "REQUEST_CORRECTION", "REJECT"]);
    expect(availableDecisions("PENDING_TEAM_CONFIRMATION")).toEqual(["REQUEST_CORRECTION", "REJECT"]);
    expect(availableDecisions("REQUIRES_CORRECTION")).toEqual(["REJECT"]);
    expect(availableDecisions("APPROVED")).toEqual(["SUSPEND"]);
    expect(availableDecisions("SUSPENDED")).toEqual(["REINSTATE"]);
    expect(availableDecisions("REJECTED")).toEqual([]);
    expect(availableDecisions("WITHDRAWN")).toEqual([]);
  });

  it("requires a note for decisions the applicant must understand", () => {
    expect(decisionNeedsNotes("REQUEST_CORRECTION")).toBe(true);
    expect(decisionNeedsNotes("REJECT")).toBe(true);
    expect(decisionNeedsNotes("SUSPEND")).toBe(true);
    expect(decisionNeedsNotes("APPROVE")).toBe(false);
    expect(decisionNeedsNotes("REINSTATE")).toBe(false);
  });

  it("lets applicants withdraw open applications and edit only when corrections were requested", () => {
    expect(canWithdraw("PENDING_ADMIN_REVIEW")).toBe(true);
    expect(canWithdraw("REQUIRES_CORRECTION")).toBe(true);
    expect(canWithdraw("APPROVED")).toBe(false);
    expect(canWithdraw("WITHDRAWN")).toBe(false);
    expect(canResubmit("REQUIRES_CORRECTION")).toBe(true);
    expect(canResubmit("PENDING_ADMIN_REVIEW")).toBe(false);
    expect(canTeamDecide("PENDING_TEAM_CONFIRMATION")).toBe(true);
    expect(canTeamDecide("PENDING_ADMIN_REVIEW")).toBe(false);
  });

  it("keeps roster places for active statuses and releases them for closed ones", () => {
    expect(isActiveStatus("SUSPENDED")).toBe(true);
    expect(isActiveStatus("REQUIRES_CORRECTION")).toBe(true);
    expect(isActiveStatus("REJECTED")).toBe(false);
    expect(isActiveStatus("WITHDRAWN")).toBe(false);
  });

  it("detects reviewers who are personally involved", () => {
    const subject = { submittedById: "u-submit", participantUserId: "u-self", teamManagerIds: ["u-manager"] };
    expect(isSelfReview("u-submit", subject)).toBe(true);
    expect(isSelfReview("u-self", subject)).toBe(true);
    expect(isSelfReview("u-manager", subject)).toBe(true);
    expect(isSelfReview("u-reviewer", subject)).toBe(false);
    expect(isSelfReview("u-reviewer", { submittedById: null, participantUserId: null, teamManagerIds: [] })).toBe(false);
  });

  it("allows document review only while the application is open for review", () => {
    expect(canReviewDocuments("PENDING_ADMIN_REVIEW")).toBe(true);
    expect(canReviewDocuments("PENDING_TEAM_CONFIRMATION")).toBe(true);
    expect(canReviewDocuments("APPROVED")).toBe(false);
    expect(canReviewDocuments("WITHDRAWN")).toBe(false);
    expect(canReviewDocuments("REJECTED")).toBe(false);
  });

  it("blocks approval until the newest document of each type is accepted", () => {
    const at = (minute: number) => new Date(Date.UTC(2026, 11, 25, 9, minute));
    expect(documentApprovalBlocker([])).toBeNull();
    expect(documentApprovalBlocker([{ type: "ID_DOCUMENT", status: "ACCEPTED", uploadedAt: at(1) }])).toBeNull();
    expect(documentApprovalBlocker([{ type: "ID_DOCUMENT", status: "PENDING", uploadedAt: at(1) }])).toBe("PENDING");
    expect(
      documentApprovalBlocker([
        { type: "ID_DOCUMENT", status: "ACCEPTED", uploadedAt: at(1) },
        { type: "COACHING_CERTIFICATE", status: "REJECTED", uploadedAt: at(1) },
      ]),
    ).toBe("REJECTED");
  });

  it("ignores a rejected document once a newer one replaces it", () => {
    const at = (minute: number) => new Date(Date.UTC(2026, 11, 25, 9, minute));
    const replaced = { type: "ID_DOCUMENT", status: "REJECTED" as const, uploadedAt: at(1) };
    expect(documentApprovalBlocker([replaced, { type: "ID_DOCUMENT", status: "PENDING", uploadedAt: at(5) }])).toBe("PENDING");
    expect(documentApprovalBlocker([{ type: "ID_DOCUMENT", status: "ACCEPTED", uploadedAt: at(5) }, replaced])).toBeNull();
  });
});

describe("registration references", () => {
  it("builds readable references that match the public lookup format", () => {
    const reference = buildReference("NGHT", 2027, "PLAYER", Buffer.from([0, 1, 2, 3, 4, 31]));
    expect(reference).toBe("NGHT-2027-P-01234Z");
    expect(REFERENCE_PATTERN.test(reference)).toBe(true);
  });

  it("uses the kind letter and a cleaned prefix", () => {
    expect(buildReference("n.g h-t", 2027, "TEAM", Buffer.alloc(6))).toBe("NGHT-2027-T-000000");
    expect(buildReference("northern-ghana-handball", 2027, "COACH", Buffer.alloc(6))).toMatch(/^NORTHERN-2027-C-/);
    expect(buildReference("!!!", 2027, "OFFICIAL", Buffer.alloc(6))).toBe("REG-2027-O-000000");
  });

  it("never uses ambiguous letters in the random part", () => {
    for (let run = 0; run < 50; run += 1) {
      const code = buildReference("NGHT", 2027, "PLAYER").split("-").at(-1)!;
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{6}$/);
    }
  });
});

describe("duplicate detection", () => {
  const person = (overrides: Partial<DuplicateCandidate> = {}): DuplicateCandidate => ({
    normalizedName: normalizePersonName("Abena", "Mensah"),
    lastName: "Mensah",
    dateOfBirth: day("2005-03-14"),
    idNumber: null,
    phone: null,
    email: null,
    teamId: "team-a",
    ...overrides,
  });

  it("normalises names regardless of accents, case, punctuation and order", () => {
    expect(normalizePersonName("Abéna", "MENSAH")).toBe(normalizePersonName("mensah", "abena"));
    expect(normalizePersonName("Kwame  Nkrumah-Boateng")).toBe("boateng kwame nkrumah");
    expect(normalizePersonName(null, undefined, "")).toBe("");
  });

  it("compares identification numbers without separators", () => {
    expect(normalizeIdNumber("GHA-123456789-0")).toBe("GHA1234567890");
    expect(normalizeIdNumber("gha 123456789 0")).toBe("GHA1234567890");
    expect(normalizeIdNumber("A1")).toBeNull();
    expect(normalizeIdNumber(null)).toBeNull();
  });

  it("flags the same identification number on its own", () => {
    const result = scoreDuplicate(person({ idNumber: "GHA-1234" }), person({ normalizedName: "someone else", lastName: "Else", idNumber: "gha1234" }));
    expect(result.score).toBe(80);
    expect(isLikelyDuplicate(result)).toBe(true);
  });

  it("flags the same name and date of birth, adding the same team", () => {
    const result = scoreDuplicate(person(), person());
    expect(result.score).toBe(70);
    expect(result.reasons).toEqual(["Same name and date of birth", "Same team"]);
  });

  it("does not flag a shared name alone or a shared phone without a similar name", () => {
    expect(isLikelyDuplicate(scoreDuplicate(person(), person({ dateOfBirth: day("2001-01-01"), teamId: "team-b" })))).toBe(false);
    const sharedPhone = scoreDuplicate(
      person({ phone: "+233241234567" }),
      person({ normalizedName: "kofi owusu", lastName: "Owusu", dateOfBirth: null, phone: "+233241234567" }),
    );
    expect(sharedPhone.score).toBe(0);
  });

  it("caps the score at 100", () => {
    const strong = person({ idNumber: "GHA-1234", phone: "+233241234567", email: "a@example.org" });
    expect(scoreDuplicate(strong, { ...strong }).score).toBe(100);
    expect(DUPLICATE_FLAG_THRESHOLD).toBeGreaterThan(30);
  });
});

describe("eligibility", () => {
  it("computes age on the reference date", () => {
    expect(ageOn(day("2008-02-01"), day("2027-01-31"))).toBe(18);
    expect(ageOn(day("2008-02-01"), day("2027-02-01"))).toBe(19);
  });

  it("takes the tighter of the category and tournament age limits", () => {
    expect(effectiveAgeLimits({ min: null, max: 19 }, { min: 16, max: 35 })).toEqual({ min: 16, max: 19 });
    expect(effectiveAgeLimits({ min: 18, max: null }, { min: 16, max: null })).toEqual({ min: 18, max: null });
    expect(effectiveAgeLimits({ min: null, max: null }, { min: null, max: null })).toEqual({ min: null, max: null });
  });

  it("explains why a player is outside the age limits", () => {
    const start = day("2027-01-15");
    expect(ageProblem(day("2012-06-01"), start, { min: 16, max: null })).toMatch(/at least 16/);
    expect(ageProblem(day("1980-06-01"), start, { min: null, max: 35 })).toMatch(/35 years old or younger/);
    expect(ageProblem(day("2028-01-01"), start, { min: null, max: null })).toMatch(/future/);
    expect(ageProblem(day("2005-06-01"), start, { min: 16, max: 35 })).toBeNull();
  });

  it("matches player gender to the category", () => {
    expect(genderAllowed("MALE", "MALE")).toBe(true);
    expect(genderAllowed("FEMALE", "MALE")).toBe(false);
    expect(genderAllowed("MIXED", "FEMALE")).toBe(true);
  });

  it("treats a jersey number as taken unless it belongs to the player being edited", () => {
    const taken = [{ participantId: "p1", jerseyNumber: 7 }];
    expect(jerseyTaken(7, taken)).toBe(true);
    expect(jerseyTaken(7, taken, "p1")).toBe(false);
    expect(jerseyTaken(8, taken)).toBe(false);
  });
});
