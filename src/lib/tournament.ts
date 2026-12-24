import "server-only";
import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { AppError } from "@/lib/actions";
import { fileUrl } from "@/lib/files/urls";
import {
  DEFAULT_ABBREVIATION,
  DEFAULT_REGION,
  DEFAULT_SLOGAN,
  DEFAULT_TOURNAMENT_NAME,
} from "@/lib/branding/constants";

async function loadCurrentEdition() {
  return db.tournamentEdition.findFirst({
    where: { isCurrent: true },
    include: { tournament: true, settings: true },
  });
}

export type CurrentEdition = NonNullable<Awaited<ReturnType<typeof loadCurrentEdition>>>;

/** The tournament edition currently being run (one per request, deduplicated). */
export const getCurrentEdition = cache(loadCurrentEdition);

export async function requireCurrentEdition(): Promise<CurrentEdition> {
  const edition = await getCurrentEdition();
  if (!edition) {
    throw new AppError("No active tournament edition is configured. Run the database seed or set one in Settings.", "NOT_FOUND");
  }
  return edition;
}

export interface SiteBranding {
  name: string;
  abbreviation: string;
  slogan: string;
  region: string;
  year: number | null;
  logoUrl: string | null;
  startDate: Date | null;
  endDate: Date | null;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  contactEmail: string | null;
  contactPhone: string | null;
  contactAddress: string | null;
  organiserName: string | null;
  socialLinks: Record<string, string>;
}

function parseSocialLinks(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string" && /^https?:\/\//.test(entry[1]),
    ),
  );
}

/**
 * Branding for public surfaces (cached, tag "edition"). Falls back to defaults (and
 * logs) if the database is unreachable so the shell of the site still renders; the
 * fallback is cached only briefly.
 */
export async function getSiteBranding(): Promise<SiteBranding> {
  "use cache";
  cacheTag(CACHE_TAGS.edition);
  try {
    const edition = await loadCurrentEdition();
    cacheLife("hours");
    const settings = edition?.settings;
    return {
      name: edition?.tournament.name ?? DEFAULT_TOURNAMENT_NAME,
      abbreviation: edition?.tournament.abbreviation ?? DEFAULT_ABBREVIATION,
      slogan: edition?.slogan ?? DEFAULT_SLOGAN,
      region: edition ? `${edition.region}, ${edition.country}` : DEFAULT_REGION,
      year: edition?.year ?? null,
      logoUrl: fileUrl(settings?.logoFileId),
      startDate: edition?.startDate ?? null,
      endDate: edition?.endDate ?? null,
      registrationOpensAt: edition?.registrationOpensAt ?? null,
      registrationClosesAt: edition?.registrationClosesAt ?? null,
      contactEmail: settings?.contactEmail ?? null,
      contactPhone: settings?.contactPhone ?? null,
      contactAddress: settings?.contactAddress ?? null,
      organiserName: settings?.organiserName ?? null,
      socialLinks: parseSocialLinks(settings?.socialLinks),
    };
  } catch (error) {
    console.error("[branding] falling back to defaults", error);
    cacheLife("seconds");
    return {
      name: DEFAULT_TOURNAMENT_NAME,
      abbreviation: DEFAULT_ABBREVIATION,
      slogan: DEFAULT_SLOGAN,
      region: DEFAULT_REGION,
      year: null,
      logoUrl: null,
      startDate: null,
      endDate: null,
      registrationOpensAt: null,
      registrationClosesAt: null,
      contactEmail: null,
      contactPhone: null,
      contactAddress: null,
      organiserName: null,
      socialLinks: {},
    };
  }
}

export { registrationWindow, registrationWindowMessage, type RegistrationWindow } from "@/lib/registration-window";
