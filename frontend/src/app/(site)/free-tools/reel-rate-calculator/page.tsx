import type { Metadata } from "next";
import { RateCalculator } from "@/components/marketing/rate-calculator";
import { ToolPage } from "@/components/marketing/tool-page";

const path = "/free-tools/reel-rate-calculator";
export const metadata: Metadata = {
  title: "Instagram Reel Rate Calculator India (₹) – Free",
  description: "How much should an Instagram influencer charge in India? Get a fair price range in rupees for one reel and one story, based on views, category and city. Free, no sign-up.",
  alternates: { canonical: path },
};

export default function Page() {
  return (
    <ToolPage
      path={path} title="Instagram reel rate calculator" intro="See a fair price range in rupees for one reel and one story."
      notes={[["Views matter most", "We start from average reel views, because that is what you pay for. Followers only fine-tune the result."], ["Category changes the price", "Finance and tech audiences cost more to reach than comedy or gaming."], ["Cities matter too", "Creators in metros usually quote more than creators in tier 2 cities."]]}
      faqs={[
        ["How much do Instagram influencers charge in India?", "It depends mostly on average reel views, then on category and city. A nano creator may charge a few thousand rupees for a reel, while a creator with a million followers can charge several lakh. Use the calculator above for a range that fits one creator."],
        ["Should I pay per follower or per view?", "Per view. Followers show reach on paper, while reel views show how many people actually watch. Two creators with the same follower count can have very different views."],
        ["Is a story cheaper than a reel?", "Usually yes. Stories disappear after 24 hours and are watched by fewer people, so most creators quote a story at a fraction of their reel rate."],
        ["How do I check if a creator's quote is fair?", "Compare it with the range here, then check their engagement rate and fake followers with our other free tools. A high quote with low views or a large fake audience is a warning sign."],
      ]}
    >
      <RateCalculator />
    </ToolPage>
  );
}
