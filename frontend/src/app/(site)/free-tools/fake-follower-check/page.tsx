import type { Metadata } from "next";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { ToolPage } from "@/components/marketing/tool-page";

const path = "/free-tools/fake-follower-check";
export const metadata: Metadata = {
  title: "Instagram Fake Follower Checker – Free Audit",
  description: "Check any Instagram account for fake followers for free. See the warning signs in a creator's public numbers before you pay for a campaign.",
  alternates: { canonical: path },
};

export default function Page() {
  return (
    <ToolPage
      path={path} title="Instagram fake follower check" intro="Enter a handle to check its public numbers for signs of bought followers."
      notes={[["Reach against followers", "If few followers ever watch, many of them may not be real."], ["Engagement pattern", "Likes that jump on some posts and vanish on others are a warning sign."], ["Signs, not a verdict", "Instagram shares no list of fake followers, so nobody can give an exact percentage. Use this to compare creators and to know what to ask about."]]}
      faqs={[
        ["How can I tell if an Instagram account has fake followers?", "Look at how followers, reel views and engagement fit together. A large following with few views or likes, or sudden jumps in followers, usually means part of the audience is fake or inactive."],
        ["Is this fake follower check accurate?", "It looks for signs in public numbers, so it is not a verdict. It is best used to compare creators and to decide what to ask a creator before you pay."],
        ["Why do fake followers matter for brands?", "You pay for people who will see the content. Fake or inactive followers inflate the price without adding any reach or sales."],
        ["Is the check free?", "Yes. Enter a public Instagram handle, no account needed."],
      ]}
    >
      <ProfileSearch examples section="audience" className="mx-auto max-w-2xl" />
    </ToolPage>
  );
}
