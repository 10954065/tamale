import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { AnnouncementLevel, NewsCategory } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { fileUrl } from "@/lib/files/urls";
import { videoEmbedUrl } from "@/lib/media/video-embed";
import type { Loaded, PublicSponsor } from "@/services/public/types";

export interface PublicNewsSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  category: NewsCategory;
  isFeatured: boolean;
  coverUrl: string | null;
  publishedAt: Date;
}

export interface PublicNewsArticle extends PublicNewsSummary {
  body: string;
  author: string | null;
}

function publishedNewsWhere(now: Date) {
  return { status: "PUBLISHED" as const, deletedAt: null, publishedAt: { lte: now } };
}

/** Published news, newest first (tag "news"). */
export async function listPublishedNews(): Promise<Loaded<PublicNewsSummary[]>> {
  "use cache";
  cacheTag(CACHE_TAGS.news);
  try {
    const rows = await db.newsArticle.findMany({
      where: publishedNewsWhere(new Date()),
      orderBy: { publishedAt: "desc" },
      take: 200,
      select: { id: true, slug: true, title: true, excerpt: true, category: true, isFeatured: true, coverFileId: true, publishedAt: true },
    });
    cacheLife("minutes");
    return {
      ok: true,
      data: rows.map(({ coverFileId, publishedAt, ...row }) => ({ ...row, coverUrl: fileUrl(coverFileId), publishedAt: publishedAt! })),
    };
  } catch (error) {
    console.error("[public] news unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export async function getPublishedArticle(slug: string): Promise<Loaded<PublicNewsArticle | null>> {
  "use cache";
  cacheTag(CACHE_TAGS.news);
  try {
    const row = await db.newsArticle.findFirst({
      where: { ...publishedNewsWhere(new Date()), slug },
      select: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        body: true,
        category: true,
        isFeatured: true,
        coverFileId: true,
        publishedAt: true,
        author: { select: { name: true } },
      },
    });
    cacheLife("minutes");
    if (!row) return { ok: true, data: null };
    const { coverFileId, publishedAt, author, ...rest } = row;
    return { ok: true, data: { ...rest, coverUrl: fileUrl(coverFileId), publishedAt: publishedAt!, author: author?.name ?? null } };
  } catch (error) {
    console.error("[public] article unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export interface PublicAnnouncement {
  id: string;
  title: string;
  body: string;
  level: AnnouncementLevel;
}

/** Public announcements currently within their display window (tag "announcements"). */
export async function listActiveAnnouncements(): Promise<PublicAnnouncement[]> {
  "use cache";
  cacheTag(CACHE_TAGS.announcements);
  try {
    const now = new Date();
    const rows = await db.announcement.findMany({
      where: {
        isPublished: true,
        audience: "PUBLIC",
        AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
      },
      orderBy: [{ level: "desc" }, { createdAt: "desc" }],
      take: 3,
      select: { id: true, title: true, body: true, level: true },
    });
    cacheLife("minutes");
    return rows;
  } catch (error) {
    console.error("[public] announcements unavailable", error);
    cacheLife("seconds");
    return [];
  }
}

export interface PublicGallerySummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  eventDate: Date | null;
  coverUrl: string | null;
  itemCount: number;
}

export interface PublicGalleryItem {
  id: string;
  mediaType: "IMAGE" | "VIDEO";
  imageUrl: string | null;
  videoEmbedUrl: string | null;
  caption: string | null;
  credit: string | null;
}

export interface PublicGallery extends PublicGallerySummary {
  items: PublicGalleryItem[];
}

export async function listPublishedGalleries(): Promise<Loaded<PublicGallerySummary[]>> {
  "use cache";
  cacheTag(CACHE_TAGS.gallery);
  try {
    const rows = await db.gallery.findMany({
      where: { isPublished: true },
      orderBy: [{ sortOrder: "asc" }, { eventDate: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        eventDate: true,
        coverFileId: true,
        images: { take: 1, orderBy: { sortOrder: "asc" }, where: { fileId: { not: null } }, select: { fileId: true } },
        _count: { select: { images: true } },
      },
    });
    cacheLife("hours");
    return {
      ok: true,
      data: rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        description: row.description,
        eventDate: row.eventDate,
        coverUrl: fileUrl(row.coverFileId ?? row.images[0]?.fileId),
        itemCount: row._count.images,
      })),
    };
  } catch (error) {
    console.error("[public] galleries unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export async function getPublishedGallery(slug: string): Promise<Loaded<PublicGallery | null>> {
  "use cache";
  cacheTag(CACHE_TAGS.gallery);
  try {
    const row = await db.gallery.findFirst({
      where: { slug, isPublished: true },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        eventDate: true,
        coverFileId: true,
        images: {
          orderBy: { sortOrder: "asc" },
          select: { id: true, mediaType: true, fileId: true, videoUrl: true, caption: true, credit: true },
        },
      },
    });
    cacheLife("hours");
    if (!row) return { ok: true, data: null };
    return {
      ok: true,
      data: {
        id: row.id,
        slug: row.slug,
        title: row.title,
        description: row.description,
        eventDate: row.eventDate,
        coverUrl: fileUrl(row.coverFileId ?? row.images.find((image) => image.fileId)?.fileId),
        itemCount: row.images.length,
        items: row.images.map((image) => ({
          id: image.id,
          mediaType: image.mediaType,
          imageUrl: fileUrl(image.fileId),
          videoEmbedUrl: image.mediaType === "VIDEO" ? videoEmbedUrl(image.videoUrl) : null,
          caption: image.caption,
          credit: image.credit,
        })),
      },
    };
  } catch (error) {
    console.error("[public] gallery unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

const TIER_ORDER = ["HEADLINE", "PLATINUM", "GOLD", "SILVER", "PARTNER", "MEDIA_PARTNER", "SUPPORTER"] as const;

/** Active sponsors of the current edition, ordered by tier (tag "sponsors"). */
export async function listActiveSponsors(): Promise<Loaded<PublicSponsor[]>> {
  "use cache";
  cacheTag(CACHE_TAGS.sponsors);
  try {
    const rows = await db.sponsor.findMany({
      where: { isActive: true, edition: { isCurrent: true } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        tier: true,
        logoFileId: true,
        website: true,
        description: true,
        placements: { select: { area: true } },
      },
    });
    cacheLife("hours");
    const sponsors = rows
      .map((row) => ({
        id: row.id,
        name: row.name,
        tier: row.tier,
        logoUrl: fileUrl(row.logoFileId),
        website: row.website && /^https?:\/\//.test(row.website) ? row.website : null,
        description: row.description,
        areas: row.placements.map((placement) => placement.area),
      }))
      .sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
    return { ok: true, data: sponsors };
  } catch (error) {
    console.error("[public] sponsors unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}
