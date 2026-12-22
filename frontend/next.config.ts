import type { NextConfig } from "next";

// Only the creator portal may show a creator's "See as a brand" page in a frame.
const creators = process.env.NEXT_PUBLIC_CREATORS_URL ?? (process.env.NODE_ENV === "development" ? "http://localhost:3003" : "https://creators.creolytics.in");

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/preview", headers: [{ key: "Content-Security-Policy", value: `frame-ancestors 'self' ${creators}` }] }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Instagram pictures on /profile pages. Instagram stops other sites from loading them directly.
    remotePatterns: ["**.cdninstagram.com", "**.fbcdn.net"].map((hostname) => ({ protocol: "https" as const, hostname })),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
