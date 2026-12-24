import type { Metadata } from "next";
import { Legal } from "@/components/marketing/legal";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Terms", description: `The rules for using ${site.name}.`, alternates: { canonical: "/terms" } };

// TODO legal review.
export default function Page() {
  return (
    <Legal title="Terms" intro="The main rules for using the database, in plain language." sections={[
      ["Your licence", ["You may use unlocked creators and approved lists for your own campaigns, or for the client named in your request.", "You may not resell, publish or share them outside your company. Lists carry a watermark, and sharing is tracked."]],
      ["Credits", ["One credit unlocks one creator. The creator stays unlocked for your account. A monthly plan's credits reset each month, and a yearly plan's credits last the year."]],
      ["List requests", ["An admin reviews each request and may turn it down. Credits are used only when a list is approved."]],
      ["Campaigns and offers", ["A campaign must be real brand work that you mean to pay for, in money, in products or as a share of sales. We may close one that isn't.", "A deal is between the brand and the creator. The brand pays the creator directly. We don't hold the money or take a share, and we can't promise that either side keeps its word. Report a problem from the deal and our team looks at it."]],
      ["Accuracy", ["We check every record, but rates and contacts change. If a contact detail is wrong when you unlock it, report it and we return the credit after we check."]],
      ["Misuse", ["We may pause or suspend an account that copies records in bulk, shares logins or contacts creators for anything other than brand work."]],
      ["Refunds", ["You can cancel at any time and keep access until the end of the month or year you paid for."]],
    ]} />
  );
}
