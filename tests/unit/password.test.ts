import { describe, expect, it } from "vitest";
import { hashPassword, passwordProblems, verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";

describe("password policy", () => {
  it("accepts a reasonable password", () => {
    expect(passwordProblems("northern2027")).toEqual([]);
  });

  it("rejects short passwords", () => {
    expect(passwordProblems("abc123")).toContain("Use at least 10 characters.");
  });

  it("requires a letter and a number", () => {
    expect(passwordProblems("1234567890")).toContain("Include at least one letter.");
    expect(passwordProblems("abcdefghijk")).toContain("Include at least one number.");
  });

  it("caps the length", () => {
    expect(passwordProblems(`a1${"x".repeat(200)}`)).toContain("Use at most 128 characters.");
  });
});

describe("password hashing", () => {
  it("verifies the right password and rejects the wrong one", async () => {
    const hash = await hashPassword("northern2027");
    expect(hash).not.toContain("northern2027");
    await expect(verifyPassword("northern2027", hash)).resolves.toBe(true);
    await expect(verifyPassword("southern2027", hash)).resolves.toBe(false);
  });

  it("never matches an empty hash", async () => {
    await expect(verifyPassword("anything123", "")).resolves.toBe(false);
  });

  it("always fails the dummy comparison", async () => {
    await expect(verifyAgainstDummy("anything123")).resolves.toBe(false);
  });
});
