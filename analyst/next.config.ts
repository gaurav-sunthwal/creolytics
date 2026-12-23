import type { NextConfig } from "next";

// shortcut: live builds ignore the NEXT_PUBLIC_API_URL saved in Vercel, which still names the suspended Render server. Go back to the variable once Vercel has this address.
const api = process.env.NODE_ENV === "development" ? (process.env.NEXT_PUBLIC_API_URL ?? "") : "https://creolytics-api-2475883072ad.herokuapp.com";
// shortcut: scripts allow 'unsafe-inline' because Next's hydration scripts are inline. Move to per-request nonces
// (proxy.ts) to make the policy strict. Everything else is locked to this site, the API and Firebase sign-in.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://apis.google.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.cdninstagram.com https://*.fbcdn.net",
  "font-src 'self'",
  `connect-src 'self' ${api} https://identitytoolkit.googleapis.com https://securetoken.googleapis.com`,
  `frame-src https://${process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "*.firebaseapp.com"}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_API_URL: api },
  // Internal portal: never framed, never indexed, HTTPS only.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    }];
  },
  /* config options here */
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
