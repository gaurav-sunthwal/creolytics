const NOT_PROFILES = ["p", "reel", "reels", "explore", "stories", "accounts", "direct", "tv"];

/** Accepts a profile URL or a bare @handle. Returns null for anything else, including post and reel links. */
export function parseHandle(input: string): string | null {
  const text = input.trim();
  const path = text.match(/^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([^/?#]+)/i)?.[1] ?? text.match(/^@(.+)$/)?.[1];
  const handle = path?.toLowerCase();
  if (!handle || NOT_PROFILES.includes(handle)) return null;
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : null;
}
