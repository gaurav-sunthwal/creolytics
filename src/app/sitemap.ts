import type { MetadataRoute } from "next";
import { site } from "@/config/site";

const paths = ["", "/pricing", "/agencies", "/free-tools", "/free-tools/reel-rate-calculator", "/free-tools/engagement-calculator", "/free-tools/fake-follower-check", "/about", "/contact", "/book-demo", "/signup", "/login", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.map((path) => ({ url: `${site.url}${path}`, priority: path === "" ? 1 : path.startsWith("/free-tools") || path === "/pricing" ? 0.8 : 0.5 }));
}
