import { AuthForm } from "@/components/auth";

const steps = [
  ["Connect a channel", "Verify a professional Instagram account or your YouTube channel."],
  ["Set your own price", "Share a work email and add your rates when ready."],
  ["Get offers, or apply", "Brands send you offers with the price on them. You also see open campaigns that fit you."],
  ["Agree, post, get paid", "Change the price, talk and send your post in one place. Brands pay you directly, and we take no cut."],
];

export default function Page() {
  return (
    <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[1.15fr_1fr]">
      <div>
        <h1 className="max-w-xl text-h2">Paid work from Indian brands, at your price</h1>
        <p className="mt-5 max-w-lg text-lead text-body">Connect Instagram, YouTube or both. We bring your stats into one free profile so brands can discover your work.</p>
        <ol className="mt-10 max-w-xl rounded-2xl bg-background/90 px-5">
          {steps.map(([title, text]) => <li key={title} className="border-t py-5"><h2 className="text-lg">{title}</h2><p className="mt-1 text-body">{text}</p></li>)}
        </ol>
      </div>
      <section aria-labelledby="join" className="auth-card max-lg:row-start-2">
        <h2 id="join" className="mb-6 text-2xl">Join free</h2>
        <AuthForm mode="signup" />
      </section>
    </div>
  );
}
