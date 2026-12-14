import type { Metadata } from "next";
import { EngagementCalculator } from "@/components/marketing/profile-tools";
import { ToolPage } from "@/components/marketing/tool-page";

export const metadata: Metadata = { title: "Instagram engagement calculator", description: "Check a creator's engagement rate and see how it compares with others of the same size.", alternates: { canonical: "/free-tools/engagement-calculator" } };

export default function Page() {
  return (
    <ToolPage
      title="Instagram engagement calculator" intro="Enter a handle to see its engagement rate, and how it compares with accounts the same size."
      notes={[["What we measure", "Likes and comments on recent posts, divided by follower count."], ["Why size matters", "Small accounts nearly always have higher engagement, so we compare like with like."], ["What to look for", "A rate far below average can mean an old or bought audience."]]}
    >
      <EngagementCalculator />
    </ToolPage>
  );
}
