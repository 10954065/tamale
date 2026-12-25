import type { NextConfig } from "next";
import { buildContentSecurityPolicy, servedOverHttps } from "./src/lib/security/csp";

const isDev = process.env.NODE_ENV !== "production";
/** HTTPS-only headers, left out for development and for a production build run over plain HTTP. */
const httpsOnly = !isDev && servedOverHttps();

/** Headers for every response. The CSP is set separately (see below). */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  ...(httpsOnly ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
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
    return [
      { source: "/:path*", headers: securityHeaders },
      // Public pages: static CSP. /admin and /portal get a per-request nonce CSP from src/proxy.ts.
      {
        source: "/:path((?!admin|portal).*)",
        headers: [{ key: "Content-Security-Policy", value: buildContentSecurityPolicy({ isDev, upgradeInsecureRequests: httpsOnly }) }],
      },
    ];
  },
};

export default nextConfig;
