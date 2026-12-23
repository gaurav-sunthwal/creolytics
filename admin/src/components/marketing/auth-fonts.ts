import { Instrument_Serif, Schibsted_Grotesk } from "next/font/google";

const editorial = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", variable: "--editorial" });
const marketing = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-marketing" });

/** The website's type, loaded on the sign-in screens only. */
export const authFonts = `${editorial.variable} ${marketing.variable}`;
