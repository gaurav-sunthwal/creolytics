import type { MetadataRoute } from "next";
import { site } from "@/config/site";

const paths = ["", "/pricing", "/agencies", "/free-tools", "/free-tools/reel-rate-calculator", "/free-tools/engagement-calculator", "/free-tools/fake-follower-check", "/about", "/contact", "/book-demo", "/signup", "/photo-credits", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.map((path) => ({ url: `${site.url}${path}`, lastModified: new Date(), priority: path === "" ? 1 : path.startsWith("/free-tools") || path === "/pricing" ? 0.8 : 0.5 }));
}
