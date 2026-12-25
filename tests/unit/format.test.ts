import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateRange,
  formatTime,
  fullName,
  humanize,
  initials,
  pluralize,
  slugify,
} from "@/lib/format";
import { registrationWindow } from "@/lib/registration-window";

describe("date formatting (Africa/Accra)", () => {
  it("formats dates in British style", () => {
    expect(formatDate("2027-03-18T10:00:00Z")).toBe("18 Mar 2027");
  });

  it("formats times in 24-hour clock", () => {
    expect(formatTime("2027-03-18T15:30:00Z")).toBe("15:30");
  });

  it("returns a dash for missing or invalid dates", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate("not a date")).toBe("—");
  });

  it("collapses ranges within one month", () => {
    expect(formatDateRange("2027-03-18T08:00:00Z", "2027-03-22T18:00:00Z")).toBe("18–22 Mar 2027");
  });

  it("spans months when needed", () => {
    expect(formatDateRange("2027-03-30T08:00:00Z", "2027-04-02T18:00:00Z")).toBe("30 Mar – 2 Apr 2027");
  });

  it("announces missing ranges", () => {
    expect(formatDateRange(null, null)).toBe("Dates to be announced");
  });
});

describe("text helpers", () => {
  it("humanizes enum values", () => {
    expect(humanize("LEFT_WING")).toBe("Left Wing");
    expect(humanize(null)).toBe("—");
  });

  it("builds full names with optional other names", () => {
    expect(fullName({ firstName: "Abdul", lastName: "Fuseini" })).toBe("Abdul Fuseini");
    expect(fullName({ firstName: "Abdul", otherNames: "Rahman", lastName: "Fuseini" })).toBe("Abdul Rahman Fuseini");
  });

  it("derives initials", () => {
    expect(initials("Tamale Titans Handball")).toBe("TT");
  });

  it("builds initials from words that start with a letter", () => {
    expect(initials("[DEV] Phase 4 Player")).toBe("PP");
    expect(initials("ásàntéwàa boateng")).toBe("ÁB");
    expect(initials("[DEV] 4")).toBe("");
  });

  it("pluralizes", () => {
    expect(pluralize(1, "team")).toBe("1 team");
    expect(pluralize(3, "team")).toBe("3 teams");
    expect(pluralize(2, "referee", "referees")).toBe("2 referees");
  });

  it("slugifies with accents and punctuation removed", () => {
    expect(slugify("  Bolgatanga Élite H.C.!  ")).toBe("bolgatanga-elite-h-c");
  });
});

describe("registrationWindow", () => {
  const opens = new Date("2027-01-01T00:00:00Z");
  const closes = new Date("2027-02-28T23:59:59Z");

  it("is not configured without dates", () => {
    expect(registrationWindow(null, null, new Date())).toBe("NOT_CONFIGURED");
  });

  it("is not open before the opening time", () => {
    expect(registrationWindow(opens, closes, new Date("2026-12-31T23:00:00Z"))).toBe("NOT_OPEN");
  });

  it("is open between the dates", () => {
    expect(registrationWindow(opens, closes, new Date("2027-02-01T00:00:00Z"))).toBe("OPEN");
  });

  it("is closed after the closing time", () => {
    expect(registrationWindow(opens, closes, new Date("2027-03-01T00:00:00Z"))).toBe("CLOSED");
  });
});
