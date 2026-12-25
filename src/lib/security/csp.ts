/**
 * Content Security Policy builder, shared by next.config.ts (public pages) and
 * src/proxy.ts (authenticated areas). Keep this module free of path aliases and
 * runtime imports: next.config.ts loads it directly.
 */
export interface CspOptions {
  /** Per-request nonce. When set, inline scripts must carry it ('strict-dynamic'). */
  nonce?: string;
  isDev: boolean;
  /**
   * Ask browsers to fetch everything over HTTPS. Only for a site served over HTTPS:
   * on plain HTTP (a local production build) it breaks redirects.
   */
  upgradeInsecureRequests: boolean;
}

/**
 * Whether the site is served over HTTPS, judged from its configured address the same
 * way as appUrl() in lib/env: APP_URL when set, otherwise the Vercel URL (always HTTPS).
 */
export function servedOverHttps(): boolean {
  const explicit = process.env.APP_URL?.trim();
  if (explicit) return explicit.toLowerCase().startsWith("https://");
  return Boolean(process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || process.env.VERCEL_URL?.trim());
}

/** Origin of the file storage host (Supabase), allowed as an image source. */
function storageOrigin(): string | null {
  const url = process.env.SUPABASE_URL;
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

const VIDEO_THUMBNAIL_HOSTS = ["https://i.ytimg.com", "https://img.youtube.com", "https://i.vimeocdn.com"];
const VIDEO_EMBED_HOSTS = ["https://www.youtube-nocookie.com", "https://www.youtube.com", "https://player.vimeo.com"];

export function buildContentSecurityPolicy({ nonce, isDev, upgradeInsecureRequests }: CspOptions): string {
  // Public pages are served from a prerendered static shell, which cannot carry a
  // per-request nonce, so they allow inline scripts. Authenticated pages are always
  // dynamic and use a nonce with 'strict-dynamic' instead.
  const scriptSrc = nonce ? `'self' 'nonce-${nonce}' 'strict-dynamic'` : "'self' 'unsafe-inline'";
  const imageSources = ["'self'", "data:", "blob:", storageOrigin(), ...VIDEO_THUMBNAIL_HOSTS].filter(Boolean);

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}${isDev ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes are used by Radix UI positioning and toasts.
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imageSources.join(" ")}`,
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self' blob:",
    `frame-src 'self' ${VIDEO_EMBED_HOSTS.join(" ")}`,
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(upgradeInsecureRequests ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
