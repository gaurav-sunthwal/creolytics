import { AuthForm } from "@/components/auth";
import { AuthCard } from "@/components/auth-card";

const steps = [
  ["Connect a channel", "Verify a professional Instagram account or your YouTube channel."],
  ["Set your own price", "Share a work email and add your rates when ready."],
  ["Get offers, or apply", "Brands send you offers with the price on them. You also see open campaigns that fit you."],
  ["Agree, post, get paid", "Change the price, talk and send your post in one place. Brands pay you directly, and we take no cut."],
];

export default function Page() {
  return (
    <div data-join="" className="wrap grid items-center gap-x-16 gap-y-12 max-lg:justify-items-center max-sm:px-0 lg:grid-cols-[1fr_476px]">
      <div className="max-lg:max-w-[476px] max-sm:px-3">
        <h1 className="max-w-xl text-h2">Paid work from Indian brands, at your price</h1>
        <p className="mt-5 max-w-lg text-lead text-white/80">Connect Instagram, YouTube or both. We bring your stats into one free profile so brands can discover your work.</p>
        <ol className="mt-8 max-w-xl">
          {steps.map(([title, text]) => <li key={title} className="border-t border-white/15 py-4"><h2 className="text-lg">{title}</h2><p className="mt-1 text-white/80">{text}</p></li>)}
        </ol>
      </div>
      <section aria-labelledby="join" className="flex w-full justify-center">
        <AuthCard>
          <h2 id="join" className="mb-6 text-center text-[32px] leading-tight">Join free</h2>
          <AuthForm mode="signup" />
        </AuthCard>
      </section>
    </div>
  );
}
