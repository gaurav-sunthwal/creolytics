import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/config/site";

export const alt = `${site.name}: ${site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const mark = `data:image/png;base64,${(await readFile(join(process.cwd(), "src/assets/logo-mark.png"))).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "radial-gradient(60% 80% at 0% 100%, #c5d3bf, transparent 70%), radial-gradient(50% 70% at 100% 0%, #e6dcc6, transparent 70%), #f3efe6", padding: 80, color: "#141816" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 40, fontWeight: 600, letterSpacing: -1 }}>
            <img src={mark} height={64} width={45} alt="" />
            {site.name}
          </div>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 600, lineHeight: 1.04, letterSpacing: -2.5, maxWidth: 820 }}>{site.tagline}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#2f594b" }}>{site.promise}</div>
        </div>
        <img src={mark} height={420} width={293} alt="" style={{ alignSelf: "center" }} />
      </div>
    ),
    size,
  );
}
