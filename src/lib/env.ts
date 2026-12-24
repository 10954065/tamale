/**
 * Centralised, typed access to server environment configuration.
 * Never import this module from a Client Component: it reads server-only secrets.
 */

function read(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : undefined;
}

export function appUrl(): string {
  const explicit = read("APP_URL");
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = read("VERCEL_PROJECT_PRODUCTION_URL") ?? read("VERCEL_URL");
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export function ipHashSalt(): string {
  return read("IP_HASH_SALT") ?? read("AUTH_SECRET") ?? "nght-development-salt";
}

export type StorageDriverName = "local" | "supabase";

export function storageConfig(): {
  driver: StorageDriverName;
  localDir: string;
  supabaseUrl?: string;
  supabaseKey?: string;
  publicBucket: string;
  privateBucket: string;
} {
  const driver = read("STORAGE_DRIVER") === "supabase" ? "supabase" : "local";
  return {
    driver,
    localDir: read("LOCAL_STORAGE_DIR") ?? "./storage",
    supabaseUrl: read("SUPABASE_URL"),
    supabaseKey: read("SUPABASE_SERVICE_ROLE_KEY"),
    publicBucket: read("SUPABASE_PUBLIC_BUCKET") ?? "nght-public",
    privateBucket: read("SUPABASE_PRIVATE_BUCKET") ?? "nght-private",
  };
}

export function smtpConfig():
  | { host: string; port: number; user?: string; password?: string; secure: boolean; from: string }
  | null {
  const host = read("SMTP_HOST");
  if (!host) return null;
  return {
    host,
    port: Number(read("SMTP_PORT") ?? 587),
    user: read("SMTP_USER"),
    password: read("SMTP_PASSWORD"),
    secure: read("SMTP_SECURE") === "true",
    from: read("EMAIL_FROM") ?? "Northern Ghana Handball Tournament <no-reply@example.org>",
  };
}

export function whatsappConfig(): { phoneNumberId: string; accessToken: string } | null {
  if (read("WHATSAPP_ENABLED") !== "true") return null;
  const phoneNumberId = read("WHATSAPP_PHONE_NUMBER_ID");
  const accessToken = read("WHATSAPP_ACCESS_TOKEN");
  if (!phoneNumberId || !accessToken) return null;
  return { phoneNumberId, accessToken };
}

export const isProduction = process.env.NODE_ENV === "production";
