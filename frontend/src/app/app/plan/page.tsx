import type { Metadata } from "next";
import { CampaignPlan } from "@/components/client/campaign-plan";

export const metadata: Metadata = { title: "Plan a campaign" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <CampaignPlan />;
}
