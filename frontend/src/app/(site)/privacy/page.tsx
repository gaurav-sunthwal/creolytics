import type { Metadata } from "next";
import { Legal } from "@/components/marketing/legal";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Privacy", description: `How ${site.name} handles personal data.`, alternates: { canonical: "/privacy" } };

// TODO legal review, including the Digital Personal Data Protection Act, 2023.
export default function Page() {
  return (
    <Legal title="Privacy" intro="What we collect, why we collect it, and how to have it removed." sections={[
      ["Creators", ["We record public profile details, such as handle, followers and recent post stats. With the creator's agreement we also record contact details and rates.", "Contact details stay hidden until a paying client unlocks them. Each unlock is logged with the client's name and the time."]],
      ["Creators who join", ["If you list yourself, we keep your email, your prices, what you write in your profile, your deals and the messages in them. You agree to this before your profile goes live.", "If you connect Instagram, we read your public numbers and your followers' age, gender and cities, with your permission. Brands that open your profile see them. We can't post or read your messages.", "You can hide your profile at any time. Deleting it in Settings also deletes your contacts, prices, audience numbers and our access to Instagram."]],
      ["Clients", ["We keep your company name, your team's names and emails, and a record of what your account searched, unlocked and requested.", "We use that record to run your account, send invoices and spot misuse."]],
      ["Who sees the data", ["Our analysts see only the records they added. Admins can see everything, and their actions are logged too. We don't sell personal data."]],
      ["WhatsApp alerts", ["If you turn on WhatsApp alerts, we keep the number you give and send campaign and chat updates to it through Meta's WhatsApp service. The alerts name the campaign and the other side, and never include what was written in a chat.", "You can turn them off in Settings at any time, and we then delete the number."]],
      ["Having data corrected or removed", [`Creators and clients can ask for a copy, a correction or removal at any time. Use the contact page, and give the email address or handle in question.`]],
      ["People who write to us", ["If you use the contact or demo form, we keep your name, email and message so we can answer you."]],
    ]} />
  );
}
