import { ImageResponse } from "next/og";
import { site } from "@/config/site";

export const alt = `${site.name}: ${site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#fff", padding: 80, color: "#0b0b0f" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 600, letterSpacing: -1 }}>
          <svg width="64" height="64" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#3b5bfd" /><g fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="14.5" cy="14.5" r="7.25" /><path d="m20 20 5 5M11.5 14.7l2.2 2.2 4-4.3" /></g></svg>
          {site.name}
        </div>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 600, lineHeight: 1.06, letterSpacing: -3, maxWidth: 1000 }}>{site.tagline}</div>
        <div style={{ display: "flex", fontSize: 30, color: "#4a4e59" }}>{site.promise}</div>
      </div>
    ),
    size,
  );
}
