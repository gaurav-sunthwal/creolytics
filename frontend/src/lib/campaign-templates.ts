import type { PhotoName } from "../components/marketing/photos.ts";
import type { Campaign, Deliverables } from "./deals.ts";

export type Template = {
  name: string; group: "goal" | "occasion" | "industry"; photo: PhotoName; title: string; brief: string; deliverables: Deliverables; pay: Campaign["pay"]; commission?: number;
  /** Fills in who can apply. Names from the category list the API starts with. */
  categories?: string[];
  /** The days it falls on. shortcut: known up to 2028, add later years before then. */
  on?: string[];
  /** The day follows the moon or differs between states. */
  about?: boolean;
  /** Other words people search for. */
  also?: string;
};

/** Starting points for a brief. Anything in [brackets] is for the brand to fill in, and each one appears once. */
export const templates: Template[] = [
  {
    name: "Product launch", group: "goal", photo: "palette", title: "Launch of [product name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `We are launching [what it is and its price].

Show: the product in use in your daily life, with a clear close-up in the first few seconds.
Say: [the main thing people should remember], and that it is new.
Stories: one when the reel goes up and one with the product link.
Avoid: showing other brands in the same category.`,
  },
  {
    name: "Festival offer", group: "goal", photo: "rangoli", title: "[Festival] offer from [brand name]", pay: "paid", deliverables: { reel: 1, story: 3 },
    brief: `Our festival offer is [the discount and what it is on]. It ends on [last day of the offer].

Show: how you would use or gift the product during the festival.
Say: the offer and its last day, both in the reel and in the caption.
Stories: one with the reel, one reminder and one on the last day.
Avoid: promising a discount other than the one above.`,
  },
  {
    name: "Product review", group: "goal", photo: "jhumka", title: "Honest review of [product name]", pay: "barter", deliverables: { reel: 1 },
    brief: `We will send you [the product and what it is worth], and you keep it.

Use it for [number of days] before you film.
Show: opening it, using it and the result.
Say: what you liked, what you did not, and who it suits. We want your real opinion.
Avoid: health or result claims you have not seen for yourself.`,
  },
  {
    name: "Affiliate sales", group: "goal", photo: "bangles", title: "Earn on every sale of [product name]", pay: "commission", commission: 10, deliverables: { reel: 1, story: 2 },
    brief: `You earn a share of each sale made through your own product link. The product is [what it is and its price].

Show: the product in use and the problem it solves.
Say: [why people buy it], and ask viewers to use your link.
Stories: two with your link, a few days apart.
Avoid: prices or offers that are not on the product page.`,
  },
  {
    name: "Store or café visit", group: "goal", photo: "sarees", title: "Visit [store or café name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `Visit us at [area and city]. Before you come, we will agree a day and time in the messages.

Show: the entrance, the space and [what to try or buy].
Say: where we are, when we are open and what it costs.
Stories: two while you are with us.
Avoid: filming other guests without asking them.`,
  },
  {
    name: "App installs", group: "goal", photo: "chai", title: "Get people to try [app name]", pay: "paid", deliverables: { reel: 1, story: 1 },
    brief: `Our app helps people [what the app does].

Show: your screen while you use [the main feature], from opening the app to the result.
Say: who it is for and whether it is free.
Stories: one with the install link.
Avoid: showing your own private details on screen.`,
  },
  {
    name: "Republic Day", group: "occasion", photo: "tricolour", on: ["2027-01-26", "2028-01-26"], also: "sale january india", title: "Republic Day sale at [brand name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `Our Republic Day sale is [the discount and what it is on]. It runs from [first and last day].

Show: two or three picks from the sale that you would buy yourself.
Say: the offer and its last day, both in the reel and in the caption.
Stories: one on the first day and one on the last.
Avoid: using the national flag on or as part of the product.`,
  },
  {
    name: "Valentine's Day", group: "occasion", photo: "roses", on: ["2027-02-14", "2028-02-14"], also: "love gift couple february", title: "A Valentine's gift from [brand name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `We want people to give [the product and its price] this Valentine's Day.

Show: choosing it, wrapping it and giving it to a partner, a friend or yourself.
Say: who it suits, and the last day to order for delivery by 14 February: [last order date].
Stories: one with the reel and one reminder before orders close.
Avoid: making fun of people who are single.`,
  },
  {
    name: "Eid", group: "occasion", photo: "lamps", on: ["2027-03-10", "2028-02-27"], about: true, also: "ramadan ramzan iftar eidi", title: "Eid with [brand name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `We would like you to use [the product and its price] while you get ready for Eid.

Show: your own preparations, such as the outfit, the table or the gifts, with the product as one part of them.
Say: [the main thing people should remember], in your own words.
Stories: one while you prepare and one on the day.
Avoid: showing food or drink in the daytime if you post during Ramzan.`,
  },
  {
    name: "Holi", group: "occasion", photo: "gulal", on: ["2027-03-22", "2028-03-11"], about: true, also: "colours colors gulal march", title: "Holi with [brand name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `We would like you to use [the product and its price] before, during or after playing Holi.

Show: the colour, the people you play with and how the product fits in.
Say: [why it helps on Holi], and where to buy it.
Stories: one the day before and one on the day.
Avoid: throwing colour at strangers or animals, and wasting water.`,
  },
  {
    name: "Mother's Day", group: "occasion", photo: "marigolds", on: ["2027-05-09", "2028-05-14"], also: "mom mum maa gift may", title: "For her, from [brand name]", pay: "paid", deliverables: { reel: 1, story: 1 },
    brief: `Tell a short story about your mother, or someone who raised you, and give her [the product and its price].

Show: a real moment together. A phone call counts if you live apart.
Say: one thing she taught you, and the last day to order: [last order date].
Stories: one with the reel and the product link.
Avoid: showing her on camera if she would rather not be.`,
  },
  {
    name: "Raksha Bandhan", group: "occasion", photo: "rakhi", on: ["2027-08-17", "2028-08-05"], also: "rakhi brother sister sibling august gift", title: "Rakhi gifts from [brand name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `Our Rakhi gift is [the product and its price].

Show: you and your brother, sister or cousin opening it. Sending it by post works too.
Say: who it suits, and the last day to order: [last order date].
Stories: one with the reel and one reminder before orders close.
Avoid: showing children's faces without their parents' permission.`,
  },
  {
    name: "Ganesh Chaturthi", group: "occasion", photo: "modak", on: ["2027-09-04", "2028-08-23"], also: "ganpati modak maharashtra september", title: "Ganesh Chaturthi with [brand name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `We would like you to use [the product and its price] while you welcome Bappa home.

Show: the cooking, the decoration or the family visit, with the product as one part of it.
Say: [the main thing people should remember], in the language you speak at home.
Stories: one while you prepare and one on the day.
Avoid: placing the product next to the idol or on the puja plate.`,
  },
  {
    name: "Diwali", group: "occasion", photo: "rangoli", on: ["2027-10-29", "2028-10-17"], also: "deepavali festival lights october gift", title: "Diwali with [brand name]", pay: "paid", deliverables: { reel: 1, story: 3 },
    brief: `This Diwali we are offering [the product or gift box and its price].

Show: getting your home, outfit or gifts ready, with a close-up of the product in evening light.
Say: who you would give it to, and the last day to order: [last order date].
Stories: one with the reel, one reminder and one on Diwali.
Avoid: firecrackers in the shot.`,
  },
  {
    name: "Christmas", group: "occasion", photo: "stars", on: ["2026-12-25", "2027-12-25", "2028-12-25"], also: "xmas new year december winter gift", title: "Christmas picks from [brand name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `Help people choose a Christmas gift from our range: [the products and their prices].

Show: three picks and who each one is for.
Say: the last day to order for delivery by Christmas: [last order date].
Stories: one with the reel and one with the product link.
Avoid: showing gifts from other shops in the same video.`,
  },
  {
    name: "Fashion", group: "industry", photo: "sarees", categories: ["Fashion"], also: "clothes saree kurta apparel outfit", title: "Three ways to wear [product name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `Style [the piece, its price and sizes] in three looks: one for work, one for going out and one for a family function.

Show: the full outfit, the fabric up close and how it moves.
Say: your height and the size you are wearing, and how it fits.
Stories: one try-on and one with the product link.
Avoid: filters that change the colour of the fabric.`,
  },
  {
    name: "Beauty and skincare", group: "industry", photo: "palette", categories: ["Beauty & skincare"], also: "makeup cosmetics serum cream", title: "[Number of days] days with [product name]", pay: "paid", deliverables: { reel: 1, story: 3 },
    brief: `Use [the product and its price] every day and film as you go.

Show: your skin in daylight on the first and last day, with no filter, and how much you use.
Say: your skin type, what changed and what did not.
Stories: one at the start, one halfway and one with your answer.
Avoid: words like cure, fairness or permanent, and promises about results.`,
  },
  {
    name: "Food and drink", group: "industry", photo: "laddu", categories: ["Food & cooking"], also: "snack recipe restaurant cooking kitchen", title: "Cook something with [product name]", pay: "paid", deliverables: { reel: 1, story: 1 },
    brief: `Make a dish you already love using [the product, its size and its price].

Show: the pack once, the cooking steps and the first bite.
Say: how it tastes, how long it takes and where to buy it.
Caption: write the full recipe so people save the reel.
Stories: one with the finished dish and the product link.
Avoid: health claims that are not printed on the pack.`,
  },
  {
    name: "Jewellery", group: "industry", photo: "jhumka", categories: ["Fashion"], also: "wedding bride gold silver earrings", title: "[Collection name] for the wedding season", pay: "paid", deliverables: { reel: 1, post: 1 },
    brief: `Wear [the pieces and their prices] with an outfit you would choose for a wedding.

Show: each piece up close in natural light, then the full look.
Say: the metal and stones, exactly as written here: [materials and purity].
Photo post: one clear portrait with the pieces in focus.
Avoid: calling a piece gold, silver or diamond unless we have said so above.`,
  },
  {
    name: "Tech and gadgets", group: "industry", photo: "chai", categories: ["Tech & gadgets"], also: "phone electronics mobile unboxing", title: "A week with [product name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `Use [the product and its price] as your own for a week.

Show: what is in the box, one feature that surprised you and one everyday task.
Say: who should buy it, who should not, and how it compares with what you used before.
Stories: one at unboxing and one question box for your viewers.
Avoid: battery or speed figures you have not measured. Ours are: [official figures].`,
  },
  {
    name: "Travel and stays", group: "industry", photo: "houseboat", categories: ["Travel"], also: "hotel resort trip holiday homestay", title: "Two nights at [property name]", pay: "barter", deliverables: { reel: 1, story: 4 },
    brief: `Stay with us for two nights at [place and what the stay is worth]. Meals included: [which meals].

Show: arriving, the room, the view and one thing to do nearby.
Say: how to reach us, what a night costs and who would enjoy it.
Stories: two each day while you are here.
Avoid: filming other guests or staff without asking them.`,
  },
  {
    name: "Fitness and health", group: "industry", photo: "yoga", categories: ["Fitness & health"], also: "gym workout yoga protein", title: "Train with [product name]", pay: "paid", deliverables: { reel: 1, story: 2 },
    brief: `Add [the product and its price] to a workout you already do.

Show: the full routine, with the product where you would really use it.
Say: how often you train, how you use it and who should ask a doctor first.
Stories: one before training and one after.
Avoid: before-and-after body pictures and promises about losing weight.`,
  },
  {
    name: "Home and décor", group: "industry", photo: "pots", categories: ["Home & décor"], also: "decor furniture interior kitchen", title: "One corner, made over with [brand name]", pay: "paid", deliverables: { reel: 1, story: 1 },
    brief: `Pick one corner of your home and change it with [the products and their prices].

Show: the corner before, the work in between and the finished look in daylight.
Say: what the whole change cost and how long it took.
Stories: one with links to each piece.
Avoid: showing your address, door number or the view from your gate.`,
  },
];

const blanksIn = (text: string) => text.match(/\[[^\]]+\]/g) ?? [];
const all = new Set(templates.flatMap((t) => blanksIn(`${t.title}\n${t.brief}`)));

/** Template blanks nobody has filled in yet. A brand's own brackets don't count. */
export const unfilled = (text: string) => blanksIn(text).filter((b) => all.has(b));

/** The brief in pieces, so a preview can mark the blanks. */
export const pieces = (text: string) => text.split(/(\[[^\]]+\])/).filter(Boolean).map((part) => ({ part, blank: all.has(part) }));

/** The next one a brand still has time for: three weeks to find creators, agree and film. */
export const nextDay = (t: Template, now = new Date()) => t.on?.find((d) => d >= dateIn(21, now));

/** Deadlines a template starts with. An occasion counts back from its day. */
export function deadlines(t: Template, now = new Date()): { applyBy: string; goLive: string } {
  const next = nextDay(t, now);
  if (!next) return { applyBy: dateIn(14, now), goLive: dateIn(28, now) };
  const [y, m, d] = next.split("-").map(Number);
  const occasion = new Date(y, m - 1, d);
  return { applyBy: dateIn(-14, occasion), goLive: dateIn(-5, occasion) };
}

/** Occasions, soonest first. One with no known day left goes last. */
export const occasions = (now = new Date()) => templates.filter((t) => t.group === "occasion").sort((a, b) => (nextDay(a, now) ?? "9").localeCompare(nextDay(b, now) ?? "9"));

/** Templates with every typed word in their name, words or categories. */
export function findTemplates(typed: string): Template[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  return templates.filter((t) => {
    const text = [t.name, t.title, t.also, ...(t.categories ?? [])].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** The date `days` from today where the person is, as a date input wants it. */
export function dateIn(days: number, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}
