import type { Metadata } from "next";
import { FakeFollowerCheck } from "@/components/marketing/profile-tools";
import { ToolPage } from "@/components/marketing/tool-page";

const path = "/free-tools/fake-follower-check";
export const metadata: Metadata = {
  title: "Instagram Fake Follower Checker – Free Audit",
  description: "Check any Instagram account for fake followers for free. See an estimate of how much of a creator's audience is real before you pay for a campaign.",
  alternates: { canonical: path },
};

export default function Page() {
  return (
    <ToolPage
      path={path} title="Instagram fake follower check" intro="Enter a handle to see how much of the audience looks real."
      notes={[["Reach against followers", "If few followers ever watch, many of them may not be real."], ["Engagement pattern", "Likes that jump on some posts and vanish on others are a warning sign."], ["An estimate, not a verdict", "Use it to compare creators and to know what to ask about."]]}
      faqs={[
        ["How can I tell if an Instagram account has fake followers?", "Look at how followers, reel views and engagement fit together. A large following with few views or likes, or sudden jumps in followers, usually means part of the audience is fake or inactive."],
        ["Is this fake follower check accurate?", "It is an estimate from public numbers, not a verdict. It is best used to compare creators and to decide what to ask a creator before you pay."],
        ["Why do fake followers matter for brands?", "You pay for people who will see the content. Fake or inactive followers inflate the price without adding any reach or sales."],
        ["Is the check free?", "Yes. Enter a public Instagram handle, no account needed."],
      ]}
    >
      <FakeFollowerCheck />
    </ToolPage>
  );
}
