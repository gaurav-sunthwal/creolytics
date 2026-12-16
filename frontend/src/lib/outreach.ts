/** What the owner is promoting. Kept in this browser, so they type it once. */
export type Product = { name: string; link: string; offer: string };
export const noProduct: Product = { name: "", link: "", offer: "" };

const KEY = "creolytics:product";

export function readProduct(): Product {
  try {
    return { ...noProduct, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return noProduct;
  }
}

export function saveProduct(p: Product) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {} // Storage can be blocked. The form still works, it just forgets.
}

/** The owner's link with this creator's name on it, so Play Console or Google Analytics shows who sent each person. Null if it isn't a web link. */
export function trackedLink(link: string, handle: string, platform = "instagram"): string | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`);
  } catch {
    return null;
  }
  if (!url.hostname.includes(".")) return null;
  const tags = { utm_source: platform, utm_medium: "creator", utm_campaign: "creolytics", utm_content: handle.replace(/^@/, "") };
  // Google Play reads these from one "referrer" value. Everywhere else they are plain parameters.
  if (url.hostname === "play.google.com") url.searchParams.set("referrer", new URLSearchParams(tags).toString());
  else for (const [k, v] of Object.entries(tags)) url.searchParams.set(k, v);
  return url.toString();
}

export function outreachMessage({ name, company, product, category, platform, link, manager }: { name: string; company: string; product: Product; category: string; platform?: string; link: string | null; manager?: string | null }) {
  const video = platform === "youtube" ? "video" : "reel";
  const first = name.split(" ")[0];
  // A manager reads the message about the creator, not to them.
  const [their, they, themselves] = manager ? ["their", first, "they use"] : ["your", "you", "you use"];
  return [
    manager ? `Hi, I'm from ${company}, and I'd like to work with ${name}.` : `Hi ${first}, I'm from ${company}.`,
    `We make ${product.name.trim() || "[your product]"}${link ? `: ${product.link.trim()}` : ""}. I like ${their} ${category ? `${category.toLowerCase()} ` : ""}videos and think ${their} followers would find it useful.`,
    `Would ${they} make one ${video} showing how ${themselves} it?`,
    `What we offer: ${product.offer.trim() || "please share your price"}.`,
    [
      "What we'd need:",
      link ? `- This link in ${their} bio or description: ${link}` : "- A mention of our name and where to find us",
      "- The \"Paid partnership\" label on the post",
      "- Permission to use the video in our own ads for 3 months",
    ].join("\n"),
    "If you're interested, please reply with your price and the earliest date it could be posted. Thank you!",
  ].join("\n\n");
}
