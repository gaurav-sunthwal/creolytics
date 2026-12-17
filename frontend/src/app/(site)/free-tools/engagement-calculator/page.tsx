import type { Metadata } from "next";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { ToolPage } from "@/components/marketing/tool-page";

const path = "/free-tools/engagement-calculator";
export const metadata: Metadata = {
  title: "Instagram Engagement Rate Calculator – Free",
  description: "Calculate any Instagram account's engagement rate for free, from its own recent posts. Enter a handle, no sign-up.",
  alternates: { canonical: path },
};

export default function Page() {
  return (
    <ToolPage
      path={path} title="Instagram engagement calculator" intro="Enter a handle to see its engagement rate, read live from its recent posts."
      notes={[["What we measure", "Likes and comments on recent posts, divided by follower count."], ["Why size matters", "Small accounts nearly always have higher engagement, so compare a creator with others the same size."], ["What to look for", "A rate far below average can mean an old or bought audience."]]}
      faqs={[
        ["How is Instagram engagement rate calculated?", "Add the likes and comments on recent posts, divide by the number of posts, then divide by the follower count and multiply by 100. The calculator does this for you from a handle."],
        ["What is a good engagement rate on Instagram?", "It depends on size. Smaller accounts usually see higher rates than large ones, so compare a creator with accounts of a similar follower count, which the Audience part of the result does for Instagram."],
        ["Why is engagement more useful than followers?", "Followers can be bought or go inactive. Engagement shows how many people still react to the content, which is closer to what a brand pays for."],
        ["Can I check any Instagram account?", "You can check public accounts. Private accounts don't share their posts, so their engagement can't be measured."],
      ]}
    >
      <ProfileSearch examples section="engagement" className="mx-auto max-w-2xl" />
    </ToolPage>
  );
}
