import { describe, expect, it } from "vitest";
import { dayKey } from "@/lib/format";
import { groupMatchesByDay } from "@/lib/match-days";
import { videoEmbedUrl } from "@/lib/media/video-embed";
import { registrationWindowMessage } from "@/lib/registration-window";
import { describeMatch } from "@/services/public/mappers";

const formatDay = (value: Date) => value.toISOString().slice(0, 10);

describe("dayKey", () => {
  it("uses the tournament time zone (GMT) for the calendar day", () => {
    expect(dayKey(new Date("2027-03-18T23:30:00Z"))).toBe("2027-03-18");
    expect(dayKey(new Date("2027-03-19T00:15:00Z"))).toBe("2027-03-19");
  });

  it("returns null for missing or invalid dates", () => {
    expect(dayKey(null)).toBeNull();
    expect(dayKey("not a date")).toBeNull();
  });
});

describe("groupMatchesByDay", () => {
  const matches = [
    { matchNumber: "M3", scheduledAt: new Date("2027-03-19T10:00:00Z") },
    { matchNumber: "M9", scheduledAt: null },
    { matchNumber: "M2", scheduledAt: new Date("2027-03-18T14:00:00Z") },
    { matchNumber: "M1", scheduledAt: new Date("2027-03-18T09:00:00Z") },
  ];

  it("groups by day in ascending order with unscheduled matches last", () => {
    const days = groupMatchesByDay(matches, "asc");
    expect(days.map((day) => day.key)).toEqual(["2027-03-18", "2027-03-19", "unscheduled"]);
    expect(days[0].matches.map((match) => match.matchNumber)).toEqual(["M1", "M2"]);
    expect(days[2].label).toBe("Date to be confirmed");
  });

  it("lists the most recent day and match first in descending order", () => {
    const days = groupMatchesByDay(matches, "desc");
    expect(days.map((day) => day.key)).toEqual(["2027-03-19", "2027-03-18", "unscheduled"]);
    expect(days[1].matches.map((match) => match.matchNumber)).toEqual(["M2", "M1"]);
  });

  it("does not mutate its input", () => {
    const copy = [...matches];
    groupMatchesByDay(matches, "asc");
    expect(matches).toEqual(copy);
  });
});

describe("videoEmbedUrl", () => {
  it("converts YouTube links to the privacy-enhanced player", () => {
    expect(videoEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(videoEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(videoEmbedUrl("https://youtube.com/shorts/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  });

  it("converts Vimeo links to the Vimeo player", () => {
    expect(videoEmbedUrl("https://vimeo.com/76979871")).toBe("https://player.vimeo.com/video/76979871");
  });

  it("rejects other hosts, schemes and malformed ids", () => {
    expect(videoEmbedUrl("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(videoEmbedUrl("https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(videoEmbedUrl("javascript:alert(1)")).toBeNull();
    expect(videoEmbedUrl("https://www.youtube.com/watch?v=<script>")).toBeNull();
    expect(videoEmbedUrl("https://vimeo.com/channels/staff")).toBeNull();
    expect(videoEmbedUrl("not a url")).toBeNull();
    expect(videoEmbedUrl(null)).toBeNull();
  });
});

describe("registrationWindowMessage", () => {
  const opens = new Date("2026-12-01T00:00:00Z");
  const closes = new Date("2027-02-28T23:59:00Z");

  it("explains each window state", () => {
    expect(registrationWindowMessage("OPEN", opens, closes, formatDay)).toBe("Entries close on 2027-02-28.");
    expect(registrationWindowMessage("OPEN", opens, null, formatDay)).toBe("Entries are being accepted now.");
    expect(registrationWindowMessage("NOT_OPEN", opens, closes, formatDay)).toBe("Entries open on 2026-12-01.");
    expect(registrationWindowMessage("CLOSED", opens, closes, formatDay)).toMatch(/no longer accepted/);
    expect(registrationWindowMessage("NOT_CONFIGURED", null, null, formatDay)).toMatch(/announce/);
  });
});

describe("describeMatch", () => {
  const base = { homeScore: 12, awayScore: 10, homeHalfScore: 6, awayHalfScore: 5, results: [] };

  it("shows a final score only from an approved result", () => {
    const state = describeMatch({
      ...base,
      status: "COMPLETED",
      results: [{ homeScore: 25, awayScore: 22, homeHalfTimeScore: 13, awayHalfTimeScore: 11, decidedBy: "REGULATION" }],
    });
    expect(state).toEqual({ state: "FINAL", score: { home: 25, away: 22 }, halfTime: { home: 13, away: 11 }, decidedBy: "REGULATION" });
  });

  it("hides unapproved scores of completed matches", () => {
    expect(describeMatch({ ...base, status: "COMPLETED" })).toMatchObject({ state: "AWAITING_RESULT", score: null });
    expect(describeMatch({ ...base, status: "UNDER_REVIEW" })).toMatchObject({ state: "AWAITING_RESULT", score: null });
  });

  it("shows the running score while a match is live", () => {
    expect(describeMatch({ ...base, status: "IN_PROGRESS" })).toMatchObject({ state: "LIVE", score: { home: 12, away: 10 } });
    expect(describeMatch({ ...base, status: "HALF_TIME" })).toMatchObject({ state: "HALF_TIME", halfTime: { home: 6, away: 5 } });
  });

  it("treats a fixture without a match record as scheduled", () => {
    expect(describeMatch(null)).toEqual({ state: "SCHEDULED", score: null, halfTime: null, decidedBy: null });
  });
});
