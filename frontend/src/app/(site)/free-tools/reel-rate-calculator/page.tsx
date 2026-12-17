import type { Metadata } from "next";
import { RateCalculator } from "@/components/marketing/rate-calculator";
import { ToolPage } from "@/components/marketing/tool-page";

const path = "/free-tools/reel-rate-calculator";
export const metadata: Metadata = {
  title: "Instagram Reel Rate Calculator India (₹) – Free",
  description: "How much should an Instagram influencer charge in India? Get a fair price range in rupees for one reel and one story, based on followers and category. Free, no sign-up.",
  alternates: { canonical: path },
};

export default function Page() {
  return (
    <ToolPage
      path={path} title="Instagram reel rate calculator" intro="See a fair price range in rupees for one reel and one story."
      notes={[["Real prices first", "When at least 10 similar creators have given us a price, the range is the middle half of what they charge."], ["Rate cards until then", "Otherwise you see the usual range from published Indian rate cards for that follower count. We say which one you are looking at."], ["Then look at views", "Two creators with the same following can have very different views, so ask for the average of the last 6 reels."]]}
      faqs={[
        ["How much do Instagram influencers charge in India?", "It depends on followers, views, category and city. Published rate cards put a reel at roughly ₹6,000 to ₹15,000 for 10,000 followers, and ₹35,000 to ₹80,000 for 1 lakh. Use the calculator above for other sizes."],
        ["Should I pay per follower or per view?", "Per view. Followers show reach on paper, while reel views show how many people actually watch. Two creators with the same follower count can have very different views."],
        ["Is a story cheaper than a reel?", "Usually yes. Stories disappear after 24 hours and are watched by fewer people, so most creators quote a story at a fraction of their reel rate."],
        ["How do I check if a creator's quote is fair?", "Compare it with the range here, then check their engagement rate and fake followers with our other free tools. A high quote with low views is a warning sign."],
      ]}
    >
      <RateCalculator />
    </ToolPage>
  );
}
