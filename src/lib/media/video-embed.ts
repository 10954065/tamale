const YOUTUBE_ID = /^[\w-]{6,20}$/;
const VIMEO_ID = /^\d{4,15}$/;
const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com"]);

function youtubeEmbed(id: string | null | undefined): string | null {
  return id && YOUTUBE_ID.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

/**
 * Converts a YouTube or Vimeo link into a privacy-friendly embed URL. Any other host,
 * scheme or malformed id is rejected so that only allow-listed players are framed.
 */
export function videoEmbedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  const host = parsed.hostname.replace(/^www\./, "");
  const segments = parsed.pathname.split("/").filter(Boolean);

  if (YOUTUBE_HOSTS.has(host)) {
    if (segments[0] === "watch") return youtubeEmbed(parsed.searchParams.get("v"));
    if (segments[0] === "shorts" || segments[0] === "embed" || segments[0] === "live") return youtubeEmbed(segments[1]);
    return null;
  }
  if (host === "youtu.be") return youtubeEmbed(segments[0]);
  if (host === "vimeo.com") {
    const id = segments.at(-1);
    return id && VIMEO_ID.test(id) ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}
