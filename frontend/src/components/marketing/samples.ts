import { costPerThousand as estimateCost } from "../../lib/plan.ts";

/** Fictional marketing examples. No client records, contact details or API calls. */
export type Sample = {
  id: string;
  name: string;
  category: string;
  city: string;
  followers: number;
  engagement: number;
  price: number;
  reels: number[]; // Views, oldest to newest
  days: number;
};

export const tableSamples: Sample[] = [
  { id: "isha", name: "Isha Nair", category: "Fashion", city: "Kochi", followers: 86200, engagement: 5.8, price: 18000, reels: [26600, 33100, 28500, 47200, 34700, 41900, 52100], days: 3 },
  { id: "jai", name: "Jai Sethuraman", category: "Food", city: "Surat", followers: 36300, engagement: 6.1, price: 12000, reels: [28700, 23900, 16800, 25600, 37200, 32800, 27500], days: 6 },
  { id: "vidhi", name: "Vidhi Tiwari", category: "Fitness", city: "Pune", followers: 46300, engagement: 6.4, price: 7000, reels: [11700, 20200, 14800, 15800, 12100, 19000, 23800], days: 11 },
  { id: "pihu", name: "Pihu Bhowmick", category: "Travel", city: "Indore", followers: 127800, engagement: 4.6, price: 25000, reels: [44100, 50200, 81400, 59200, 71700, 53900, 73400], days: 2 },
  { id: "nitara", name: "Nitara Raizada", category: "Beauty", city: "Ahmedabad", followers: 226500, engagement: 4.2, price: 65000, reels: [102500, 113000, 95800, 142000, 150800, 134000, 155200], days: 8 },
  { id: "arnav", name: "Arnav Dalvi", category: "Tech", city: "Delhi", followers: 9500, engagement: 5.2, price: 2500, reels: [4700, 5200, 7900, 6100, 4400, 6900, 5900], days: 4 },
  { id: "neel", name: "Neel Pathare", category: "Finance", city: "Indore", followers: 38400, engagement: 4.8, price: 9000, reels: [15800, 11900, 13700, 9400, 16700, 16100, 15300], days: 5 },
  { id: "aarohi", name: "Aarohi Jhaveri", category: "Finance", city: "Chandigarh", followers: 93600, engagement: 5.3, price: 19500, reels: [29000, 22100, 39300, 32200, 30800, 31500, 49100], days: 7 },
];

export function medianViews({ reels }: Sample) {
  return [...reels].sort((a, b) => a - b)[Math.floor(reels.length / 2)];
}

export const vidhi = tableSamples.find(c => c.id === "vidhi")!;
export const budgetSamples = [...tableSamples].sort((a, b) => a.price - b.price);

export function costPerThousand(creator: Sample) {
  return estimateCost({ ratePerReel: creator.price, medianViews: medianViews(creator), avgReelViews: null })!;
}
