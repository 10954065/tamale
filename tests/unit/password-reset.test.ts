import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  scheduled: [] as Promise<unknown>[],
  findUser: vi.fn(),
  deleteTokens: vi.fn(),
  createToken: vi.fn(),
  sendEmail: vi.fn(),
  writeAudit: vi.fn(),
}));

vi.mock("next/server", () => ({
  after: (task: () => Promise<unknown>) => {
    mocks.scheduled.push(Promise.resolve().then(task));
  },
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: mocks.findUser },
    passwordResetToken: { deleteMany: mocks.deleteTokens, create: mocks.createToken },
    $transaction: (operations: Promise<unknown>[]) => Promise.all(operations),
  },
}));
vi.mock("@/lib/audit", () => ({ writeAudit: mocks.writeAudit }));
vi.mock("@/lib/email/mailer", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("@/lib/tournament", () => ({ getSiteBranding: async () => ({ name: "[DEV] Test Tournament" }) }));
vi.mock("@/lib/notifications/notify", () => ({ notifyUser: vi.fn() }));

import { hashResetToken } from "@/lib/auth/tokens";
import { requestPasswordReset } from "@/services/account/passwords";

const ACTIVE_USER = { id: "user-1", name: "[DEV] Ama Test", email: "ama@example.org", isActive: true, deletedAt: null };

async function runScheduled(): Promise<void> {
  await Promise.all(mocks.scheduled.splice(0));
}

beforeEach(() => {
  mocks.scheduled.length = 0;
  for (const mock of [mocks.findUser, mocks.deleteTokens, mocks.createToken, mocks.sendEmail, mocks.writeAudit]) {
    mock.mockReset();
    mock.mockResolvedValue(undefined);
  }
  vi.stubEnv("APP_URL", "https://tournament.example.org");
});

describe("requestPasswordReset", () => {
  it("does nothing until after the response, so timing does not reveal accounts", () => {
    mocks.findUser.mockResolvedValue(ACTIVE_USER);
    requestPasswordReset("ama@example.org", "ip-hash");
    expect(mocks.findUser).not.toHaveBeenCalled();
    expect(mocks.scheduled).toHaveLength(1);
  });

  it("emails a single-use link whose token is stored only as a hash", async () => {
    mocks.findUser.mockResolvedValue(ACTIVE_USER);
    requestPasswordReset("ama@example.org", "ip-hash");
    await runScheduled();

    expect(mocks.sendEmail).toHaveBeenCalledTimes(1);
    const [recipient, message] = mocks.sendEmail.mock.calls[0] as [string, { text: string }];
    expect(recipient).toBe("ama@example.org");
    const token = /\/portal\/reset-password\?token=([A-Za-z0-9_-]+)/.exec(message.text)?.[1];
    expect(token).toBeDefined();
    expect(message.text).toContain("https://tournament.example.org/portal/reset-password?token=");

    const stored = mocks.createToken.mock.calls[0]?.[0] as { data: { userId: string; tokenHash: string; expiresAt: Date } };
    expect(stored.data.userId).toBe("user-1");
    expect(stored.data.tokenHash).toBe(hashResetToken(token!));
    expect(stored.data.tokenHash).not.toBe(token);
    expect(stored.data.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("keeps the owner's earlier links valid and only clears expired ones", async () => {
    mocks.findUser.mockResolvedValue(ACTIVE_USER);
    requestPasswordReset("ama@example.org", null);
    await runScheduled();

    const userDeletes = mocks.deleteTokens.mock.calls
      .map(([args]) => (args as { where: Record<string, unknown> }).where)
      .filter((where) => where.userId === "user-1");
    expect(userDeletes).toEqual([{ userId: "user-1", expiresAt: { lte: expect.any(Date) } }]);
  });

  it.each([
    ["an unknown address", null],
    ["a disabled account", { ...ACTIVE_USER, isActive: false }],
    ["a deleted account", { ...ACTIVE_USER, deletedAt: new Date() }],
  ])("sends nothing for %s", async (_label, user) => {
    mocks.findUser.mockResolvedValue(user);
    requestPasswordReset("ama@example.org", "ip-hash");
    await runScheduled();
    expect(mocks.createToken).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("logs failures instead of throwing after the response", async () => {
    mocks.findUser.mockRejectedValue(new Error("database unavailable"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    requestPasswordReset("ama@example.org", "ip-hash");
    await expect(runScheduled()).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledWith("[account] password reset request failed", "database unavailable");
  });
});
