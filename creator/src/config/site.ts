export const site = {
  name: "Creolytics",
  title: "Creolytics for creators",
  description: "List your Instagram account on Creolytics, set your own price, and get paid work from Indian brands. Free for creators.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3003",
  /** The main site, for its privacy and terms pages and for brands who landed here. */
  main: process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://www.creolytics.in",
  /** The contact form on the main site. Admins read it under Messages. */
  contact: "www.creolytics.in/contact",
};
