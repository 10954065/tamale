import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Private areas and badge verification links are never indexed.
        disallow: ["/admin", "/portal", "/verify", "/api"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
