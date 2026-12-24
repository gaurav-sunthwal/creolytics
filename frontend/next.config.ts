import type { NextConfig } from "next";

// shortcut: live builds ignore the NEXT_PUBLIC_API_URL saved in Vercel, which still names the suspended Render server. Go back to the variable once Vercel has this address.
const api = process.env.NODE_ENV === "development" ? (process.env.NEXT_PUBLIC_API_URL ?? "") : "https://creolytics-api-2475883072ad.herokuapp.com";
// Only the creator portal may show a creator's "See as a brand" page in a frame.
const creators = process.env.NEXT_PUBLIC_CREATORS_URL ?? (process.env.NODE_ENV === "development" ? "http://localhost:3003" : "https://creators.creolytics.in");

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_API_URL: api },
  async headers() {
    return [{ source: "/preview", headers: [{ key: "Content-Security-Policy", value: `frame-ancestors 'self' ${creators}` }] }];
  },
  // Look-up moved onto the dashboard. Bookmarks and older notifications still name its own page.
  async redirects() {
    return [
      { source: "/app/lookup", destination: "/app", permanent: false },
      { source: "/app/lookup/:platform/:handle", destination: "/app?profile=:platform/:handle", permanent: false },
      // These became sections of the campaigns page. ?list= and ?view= carry over.
      { source: "/app/plan", destination: "/app/campaigns?tab=creators", permanent: false },
      { source: "/app/shortlists", destination: "/app/campaigns?tab=shortlists", permanent: false },
      { source: "/app/requests", destination: "/app/campaigns?tab=shortlists", permanent: false },
      { source: "/app/insights", destination: "/app/campaigns?tab=reports", permanent: false },
    ];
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
