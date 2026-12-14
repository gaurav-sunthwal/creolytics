import type { MetadataRoute } from "next";

// An internal tool: nothing here belongs in search results.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
