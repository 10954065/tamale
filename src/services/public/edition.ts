import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { EditionStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { CACHE_TAGS } from "@/lib/cache-tags";
import type { Loaded, PublicCategory } from "@/services/public/types";

export interface PublicEdition {
  id: string;
  year: number;
  name: string;
  hostCity: string | null;
  status: EditionStatus;
  startDate: Date | null;
  endDate: Date | null;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  publicRosters: boolean;
  showPlayerPhotosPublicly: boolean;
  points: { win: number; draw: number; loss: number };
  tieBreakers: unknown;
  maxPlayersPerTeam: number;
  minPlayersPerTeam: number;
  categories: PublicCategory[];
  venues: { id: string; name: string; city: string | null; address: string | null; mapUrl: string | null }[];
}

/** Current edition with its public settings (tag "edition"). */
export async function getPublicEdition(): Promise<Loaded<PublicEdition | null>> {
  "use cache";
  cacheTag(CACHE_TAGS.edition);
  try {
    const edition = await db.tournamentEdition.findFirst({
      where: { isCurrent: true },
      include: {
        settings: true,
        categories: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, code: true, name: true } },
        venues: {
          where: { deletedAt: null },
          orderBy: { name: "asc" },
          select: { id: true, name: true, city: true, address: true, mapUrl: true },
        },
      },
    });
    cacheLife("hours");
    if (!edition) return { ok: true, data: null };
    const settings = edition.settings;
    return {
      ok: true,
      data: {
        id: edition.id,
        year: edition.year,
        name: edition.name,
        hostCity: edition.hostCity,
        status: edition.status,
        startDate: edition.startDate,
        endDate: edition.endDate,
        registrationOpensAt: edition.registrationOpensAt,
        registrationClosesAt: edition.registrationClosesAt,
        publicRosters: settings?.publicRosters ?? true,
        showPlayerPhotosPublicly: settings?.showPlayerPhotosPublicly ?? false,
        points: { win: settings?.winPoints ?? 2, draw: settings?.drawPoints ?? 1, loss: settings?.lossPoints ?? 0 },
        tieBreakers: settings?.tieBreakers ?? null,
        maxPlayersPerTeam: settings?.maxPlayersPerTeam ?? 16,
        minPlayersPerTeam: settings?.minPlayersPerTeam ?? 7,
        categories: edition.categories,
        venues: edition.venues,
      },
    };
  } catch (error) {
    console.error("[public] edition unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export interface AboutContent {
  introduction: string;
  background: string;
  vision: string;
  mission: string;
  objectives: string[];
  organisers: string;
  committee: { name: string; role: string }[];
  rules: string;
  eligibility: string;
  format: string;
  privacy: string;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function parseAbout(value: unknown): AboutContent | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const committee = Array.isArray(raw.committee)
    ? raw.committee
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
        .map((item) => ({ name: asString(item.name), role: asString(item.role) }))
        .filter((member) => member.name)
    : [];
  return {
    introduction: asString(raw.introduction),
    background: asString(raw.background),
    vision: asString(raw.vision),
    mission: asString(raw.mission),
    objectives: Array.isArray(raw.objectives) ? raw.objectives.filter((item): item is string => typeof item === "string") : [],
    organisers: asString(raw.organisers),
    committee,
    rules: asString(raw.rules),
    eligibility: asString(raw.eligibility),
    format: asString(raw.format),
    privacy: asString(raw.privacy),
  };
}

/** Editable About / rules / privacy content (tag "content"). */
export async function getAboutContent(): Promise<Loaded<AboutContent | null>> {
  "use cache";
  cacheTag(CACHE_TAGS.content);
  try {
    const setting = await db.systemSetting.findUnique({ where: { key: "content.about" } });
    cacheLife("days");
    return { ok: true, data: parseAbout(setting?.value) };
  } catch (error) {
    console.error("[public] about content unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export interface AccessZone {
  code: string;
  name: string;
}

export async function getAccessZones(): Promise<AccessZone[]> {
  "use cache";
  cacheTag(CACHE_TAGS.content);
  try {
    const setting = await db.systemSetting.findUnique({ where: { key: "content.accessZones" } });
    cacheLife("days");
    const value: unknown = setting?.value;
    if (!Array.isArray(value)) return [];
    return value
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
      .map((item) => ({ code: asString(item.code), name: asString(item.name) }))
      .filter((zone) => zone.code && zone.name);
  } catch (error) {
    console.error("[public] access zones unavailable", error);
    cacheLife("seconds");
    return [];
  }
}
