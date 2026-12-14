import type { Metadata } from "next";
import { FakeFollowerCheck } from "@/components/marketing/profile-tools";
import { ToolPage } from "@/components/marketing/tool-page";

export const metadata: Metadata = { title: "Instagram fake follower check", description: "Estimate how many of an Instagram creator's followers are fake or inactive.", alternates: { canonical: "/free-tools/fake-follower-check" } };

export default function Page() {
  return (
    <ToolPage
      title="Instagram fake follower check" intro="Enter a handle to see how much of the audience looks real."
      notes={[["Reach against followers", "If few followers ever watch, many of them may not be real."], ["Engagement pattern", "Likes that jump on some posts and vanish on others are a warning sign."], ["An estimate, not a verdict", "Use it to compare creators and to know what to ask about."]]}
    >
      <FakeFollowerCheck />
    </ToolPage>
  );
}
