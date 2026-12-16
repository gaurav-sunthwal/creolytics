import type { MetadataRoute } from "next";

/** Only the front page is for strangers. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/$", disallow: "/" } };
}
