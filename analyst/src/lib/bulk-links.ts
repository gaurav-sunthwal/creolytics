/** The profile links in pasted text or a CSV file, one per creator, in the order they appear. Cells that aren't links are ignored.
 *  A bare @handle belongs to the platform picked on screen. */
export const MAX_LINKS = 100;

export function linksFrom(text: string, picked: string): { platform: string; url: string }[] {
  const seen = new Set<string>();
  const out: { platform: string; url: string }[] = [];
  for (const raw of text.split(/[\s,;"]+/)) {
    const cell = raw.trim().replace(/[)>\].]+$/, "");
    const platform = /youtube\.com|youtu\.be/i.test(cell) ? "youtube" : /instagram\.com/i.test(cell) ? "instagram" : /^@[\w.-]{2,}$/.test(cell) ? picked : null;
    const key = cell.toLowerCase().replace(/^https?:\/\/(www\.|m\.)?/, "").replace(/\/+$/, "");
    if (!platform || seen.has(`${platform}:${key}`)) continue;
    seen.add(`${platform}:${key}`);
    out.push({ platform, url: cell });
  }
  return out;
}
