const xml = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Repeating diagonal text as a CSS background. Each line of text goes below the last. Tiles sit close together, so a crop around one contact still catches the text. */
export function watermark(text: string, color: string, opacity: number) {
  const lines = text.split("\n");
  const width = Math.max(...lines.map((l) => l.length)) * 7.2 + 44;
  const spans = lines.map((l, i) => `<tspan x="50%" dy="${i ? 17 : 0}">${xml(l)}</tspan>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${Math.round(width * 0.62)}"><text x="50%" y="50%" text-anchor="middle" transform="rotate(-24 ${width / 2} ${width * 0.31})" font-family="sans-serif" font-size="13" font-weight="600" fill="${color}" fill-opacity="${opacity}">${spans}</text></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
