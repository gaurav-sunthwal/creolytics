# CreatorBase demo

A clickable demo of a human-verified Instagram creator database for Indian brands. It has a marketing site, free tools and three apps (client, analyst, admin).

There is no backend. The starting data is invented and saved in the browser's localStorage. Emails, payments and the free tools are simulated.

**Add creator** is the exception: it looks up live public Instagram data through [context.dev](https://docs.context.dev/scrape/prebuilt-parsers/instagram-profile.md), one credit per profile. Put the key in `.env.local` as `CONTEXT_DEV_API_KEY=...`. Fake followers, growth and quality score aren't in that data, so they show as N/A or Not scored.

The **profile look-up** on the home page (`/profile/<instagram|youtube|x>/<handle>`) and under **Look up** in each app is live too, also one credit per new profile, then kept for a day. It needs no sign-in, so each server stops at 60 look-ups an hour (`HOURLY_LIMIT` in `src/lib/context-dev.ts`). Audience and Growth on that page are example numbers, the same on every profile, because those figures aren't public. context.dev has no X parser, so X is read from the page text and may break if X changes its layout.

## Run it

Needs Node 22 or newer and pnpm.

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm test     # business rules, search, rates, URL parsing, CSV
pnpm lint
pnpm build
```

## Deploy to Vercel

1. Push the project to a Git repository and import it in Vercel. The defaults work, with no build settings to change.
2. Add `NEXT_PUBLIC_SITE_URL` with the public address, such as `https://example.com`. The sitemap, canonical links and share image use it.
3. Add `CONTEXT_DEV_API_KEY`. The lookup route has no sign-in check yet, so anyone who finds it can spend your credits. Put the site behind Vercel's deployment protection until there is real auth.
4. Deploy.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/config/site.ts` | Product name, tagline, plans, prices, demo users. Change the name here and it changes everywhere. |
| `src/data/mock` | The invented creators, clients, analysts and history |
| `src/lib/store.ts` | Every business rule: credits, approvals, duplicates, limits |
| `src/lib/services` | The calls the screens make. Replace these with real API calls when there is a backend. |
| `src/components` | `marketing`, `client`, `analyst`, `admin`, and shared parts at the top level |

Contact details are removed in the service layer until a client has paid for them, so they never reach a locked screen. In the real product the server must do this.

## Before launch

Search the code for `TODO` and `[PRICE]`. Still placeholders: prices, client logos, the sample quotes, the office address, social links, and the privacy and terms text, which needs a lawyer.

To start the demo again, open the account menu and choose **Reset demo data**.
