const xml = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Repeating diagonal text as a CSS background. */
export function watermark(text: string, color: string, opacity: number) {
  const width = text.length * 9 + 60;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${Math.round(width * 0.62)}"><text x="50%" y="50%" text-anchor="middle" transform="rotate(-24 ${width / 2} ${width * 0.31})" font-family="sans-serif" font-size="15" font-weight="600" fill="${color}" fill-opacity="${opacity}">${xml(text)}</text></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
