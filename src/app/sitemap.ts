import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { listPublicMatches } from "@/services/public/competition";
import { listPublishedGalleries, listPublishedNews } from "@/services/public/content";
import { listPublicTeams } from "@/services/public/teams";

const STATIC_PATHS = [
  "",
  "/fixtures",
  "/results",
  "/standings",
  "/statistics",
  "/teams",
  "/players",
  "/news",
  "/gallery",
  "/sponsors",
  "/about",
  "/register",
  "/registration/status",
  "/contact",
  "/privacy",
];

function siteUrl(path: string): string {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

/** Public pages only: portals, admin and verification links are never listed. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  const [teams, news, galleries, matches] = await Promise.all([
    listPublicTeams(),
    listPublishedNews(),
    listPublishedGalleries(),
    listPublicMatches(),
  ]);
  return [
    ...STATIC_PATHS.map((path) => ({ url: siteUrl(path) })),
    ...(teams.ok ? teams.data.map((team) => ({ url: siteUrl(`/teams/${team.slug}`) })) : []),
    ...(news.ok ? news.data.map((article) => ({ url: siteUrl(`/news/${article.slug}`), lastModified: article.publishedAt })) : []),
    ...(galleries.ok ? galleries.data.map((album) => ({ url: siteUrl(`/gallery/${album.slug}`) })) : []),
    ...(matches.ok ? matches.data.map((match) => ({ url: siteUrl(`/matches/${encodeURIComponent(match.matchNumber)}`) })) : []),
  ];
}
