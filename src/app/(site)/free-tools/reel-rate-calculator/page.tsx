import type { Metadata } from "next";
import { RateCalculator } from "@/components/marketing/rate-calculator";
import { ToolPage } from "@/components/marketing/tool-page";

export const metadata: Metadata = { title: "Instagram reel rate calculator (INR)", description: "Estimate what an Indian creator should charge for a reel and a story, in rupees.", alternates: { canonical: "/free-tools/reel-rate-calculator" } };

export default function Page() {
  return (
    <ToolPage
      title="Instagram reel rate calculator" intro="See a fair price range in rupees for one reel and one story."
      notes={[["Views matter most", "We start from average reel views, because that is what you pay for. Followers only fine-tune the result."], ["Category changes the price", "Finance and tech audiences cost more to reach than comedy or gaming."], ["Cities matter too", "Creators in metros usually quote more than creators in tier 2 cities."]]}
    >
      <RateCalculator />
    </ToolPage>
  );
}
