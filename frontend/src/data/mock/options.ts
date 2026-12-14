import type { Gender, Tier } from "../../types/index.ts";

export const CATEGORIES = ["Fashion", "Beauty", "Food", "Tech", "Travel", "Fitness", "Finance", "Comedy", "Parenting", "Gaming", "Education", "Lifestyle"];
export const LANGUAGES = ["Hindi", "English", "Marathi", "Tamil", "Telugu", "Bengali", "Kannada", "Malayalam", "Gujarati", "Punjabi"];
export const GENDERS: Gender[] = ["Female", "Male", "Non-binary"];

/** City, tier and the regional language most creators there post in. */
export const CITY_INFO: Record<string, { tier: Tier; language: string }> = {
  Mumbai: { tier: "Metro", language: "Marathi" },
  Delhi: { tier: "Metro", language: "Punjabi" },
  Bengaluru: { tier: "Metro", language: "Kannada" },
  Pune: { tier: "Metro", language: "Marathi" },
  Hyderabad: { tier: "Metro", language: "Telugu" },
  Chennai: { tier: "Metro", language: "Tamil" },
  Kolkata: { tier: "Metro", language: "Bengali" },
  Ahmedabad: { tier: "Metro", language: "Gujarati" },
  Jaipur: { tier: "Tier 2", language: "Hindi" },
  Indore: { tier: "Tier 2", language: "Hindi" },
  Lucknow: { tier: "Tier 2", language: "Hindi" },
  Kochi: { tier: "Tier 2", language: "Malayalam" },
  Chandigarh: { tier: "Tier 2", language: "Punjabi" },
  Surat: { tier: "Tier 2", language: "Gujarati" },
};
export const CITIES = Object.keys(CITY_INFO);
