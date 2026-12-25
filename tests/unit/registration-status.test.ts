import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { registration: { findUnique: mocks.findUnique } } }));

import { lookupRegistrationStatus } from "@/services/registrations/status";

const SUBMITTED = new Date("2026-12-01T10:00:00.000Z");
const UPDATED = new Date("2026-12-03T15:30:00.000Z");

function registrationRow(overrides: Record<string, unknown> = {}) {
  return {
    reference: "DEV-T-MS-1",
    kind: "TEAM",
    status: "SUBMITTED",
    submittedAt: SUBMITTED,
    updatedAt: UPDATED,
    team: { managerEmail: "Manager.Savanna@Example.org ", deletedAt: null },
    participant: null,
    submittedBy: { email: "submitter@example.org" },
    ...overrides,
  };
}

beforeEach(() => {
  mocks.findUnique.mockReset();
});

describe("lookupRegistrationStatus", () => {
  it("returns only the reference, kind, status and dates when the email matches", async () => {
    mocks.findUnique.mockResolvedValue(registrationRow());
    const result = await lookupRegistrationStatus("DEV-T-MS-1", "manager.savanna@example.org");
    expect(result).toEqual({
      reference: "DEV-T-MS-1",
      kind: "TEAM",
      status: "SUBMITTED",
      submittedAt: SUBMITTED.toISOString(),
      updatedAt: UPDATED.toISOString(),
    });
    expect(mocks.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { reference: "DEV-T-MS-1" } }));
  });

  it("accepts the participant's email and the submitting account's email", async () => {
    mocks.findUnique.mockResolvedValue(
      registrationRow({ team: null, participant: { email: "player@example.org", deletedAt: null } }),
    );
    expect(await lookupRegistrationStatus("DEV-T-MS-1", "player@example.org")).not.toBeNull();
    expect(await lookupRegistrationStatus("DEV-T-MS-1", "submitter@example.org")).not.toBeNull();
  });

  it("returns null when no email on the registration matches", async () => {
    mocks.findUnique.mockResolvedValue(registrationRow());
    expect(await lookupRegistrationStatus("DEV-T-MS-1", "someone.else@example.org")).toBeNull();
  });

  it("returns null for unknown references", async () => {
    mocks.findUnique.mockResolvedValue(null);
    expect(await lookupRegistrationStatus("DEV-T-XX-9", "manager.savanna@example.org")).toBeNull();
  });

  it("returns null when the team or participant has been removed", async () => {
    mocks.findUnique.mockResolvedValue(
      registrationRow({ team: { managerEmail: "manager.savanna@example.org", deletedAt: new Date() } }),
    );
    expect(await lookupRegistrationStatus("DEV-T-MS-1", "manager.savanna@example.org")).toBeNull();

    mocks.findUnique.mockResolvedValue(
      registrationRow({ team: null, participant: { email: "player@example.org", deletedAt: new Date() } }),
    );
    expect(await lookupRegistrationStatus("DEV-T-MS-1", "player@example.org")).toBeNull();
  });

  it("does not match a missing email", async () => {
    mocks.findUnique.mockResolvedValue(registrationRow({ team: { managerEmail: null, deletedAt: null }, submittedBy: null }));
    expect(await lookupRegistrationStatus("DEV-T-MS-1", "")).toBeNull();
  });
});
