import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content Security Policy.
 * Inline scripts are allowed because Next.js streams inline hydration scripts and the
 * public site relies on a prerendered static shell (nonces would force every page to be
 * fully dynamic). All other sources are locked to this origin.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Native / file-system dependent packages must not be bundled.
  serverExternalPackages: ["pdfkit", "exceljs", "sharp", "nodemailer"],
  // Badge and report PDFs embed the brand fonts from ./assets/fonts at runtime.
  outputFileTracingIncludes: {
    "/api/**": ["./assets/fonts/**/*"],
  },
  images: {
    localPatterns: [
      { pathname: "/images/**", search: "" },
      { pathname: "/api/files/**", search: "" },
    ],
  },
  experimental: {
    // Registration forms upload a photograph and supporting documents.
    serverActions: { bodySizeLimit: "20mb" },
    proxyClientMaxBodySize: "25mb",
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
