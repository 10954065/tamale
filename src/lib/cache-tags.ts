/**
 * Cache tags for public data read through `"use cache"` functions. Admin mutations
 * call `updateTag` / `revalidateTag` with these so public pages refresh immediately.
 */
export const CACHE_TAGS = {
  edition: "edition",
  teams: "teams",
  participants: "participants",
  fixtures: "fixtures",
  matches: "matches",
  standings: "standings",
  statistics: "statistics",
  news: "news",
  announcements: "announcements",
  gallery: "gallery",
  sponsors: "sponsors",
  content: "content",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

export function matchTag(fixtureId: string): string {
  return `match:${fixtureId}`;
}

export function teamTag(teamId: string): string {
  return `team:${teamId}`;
}
