# Creator portal

A fourth portal, in `creator/` (port 3003, meant for creators.creolytics.in). Creators sign themselves up, prove the Instagram account is theirs,
and get listed in Discover. Brands post campaigns and send offers. Both sides agree a price, talk and finish the work on our platform.

## How it works

1. The creator continues with Instagram, or signs up with an email address or Google.
2. They prove the account is theirs. Either Instagram says so (Instagram Login), or they put a short code in their bio and we read it.
3. We check the same rules analysts work under: a Business or Creator account, 10,000 followers (Admin → Settings) and a post in the last 30 days.
4. They fill in a short form: work email, prices, category, city. They agree to be listed and press Publish.
5. They are live in Discover straight away. Only an account that looks like a brand waits for an admin.
6. They get offers from brands, and see open campaigns that fit them and can apply.
7. Price agreed, contacts shared, post link sent, brand approves, creator confirms the payment.

## Features

| # | Feature | Who |
|---|---|---|
| **Joining** | | |
| 1 | Continue with Instagram: one button signs up, signs in and proves ownership | Creator |
| 2 | Sign up with email or Google, then connect Instagram | Creator |
| 3 | Code-in-bio proof, for as long as Meta hasn't approved Instagram Login | Creator |
| 4 | Follower, activity and account-type checks, with a plain reason and "Check again" | Creator |
| 5 | Claiming a record an analyst already added, so nobody is listed twice | Creator |
| **Listing** | | |
| 6 | Own prices, category, city, languages, kinds of payment, about text, work email, phone | Creator |
| 7 | Real audience (age, gender, city) read from Instagram with their permission, or typed in | Creator |
| 8 | Publish, hide and show again | Creator |
| 9 | Their own report: score, views, fair price, checks, growth | Creator |
| 10 | Numbers refreshed daily with everyone else's; audience when they open the portal, at most weekly | System |
| **Leads** | | |
| 11 | How many brands unlocked, shortlisted or asked for them. Never which brands | Creator |
| 12 | Open campaigns that fit them, with one-step applying | Creator |
| 13 | Offers sent straight to them | Creator |
| **Working together** | | |
| 14 | Campaigns: brief, what to post, budget, who fits, last day to apply; open to all or private | Brand |
| 15 | Offers from a creator's profile; "Takes offers here" mark and filter in Discover | Brand |
| 16 | Accept, decline, offer another price, cancel, in turns | Both |
| 17 | Messages inside each deal | Both |
| 18 | Post links, approval or a request for changes, the post's live views and likes | Both |
| 19 | Payment confirmed by the creator | Creator |
| 20 | Notifications in both portals | Both |
| 21 | Report a problem to our team | Both |
| 26 | The same offer to many creators who fit, all or none, at 1 credit for each new one | Brand |
| 27 | An agreement, kept word for word as it was when accepted, to save as a PDF | Both |
| 28 | Share of sales: a percentage, the creator's own tracked link, sales reported by the brand, one payout per deal | Both |
| **Safety and control** | | |
| 22 | Admin page: every joined creator, campaign and reported deal; close a campaign, suspend a login | Admin |
| 23 | Analysts can't overwrite a record its owner manages | Analyst |
| 24 | Disconnect and delete, including Meta's own callbacks for both | Creator |
| 25 | Row-level security: a creator can read only their own record and deals | System |

## Rules worth knowing

- **Credits.** Listing, applying and answering are free for creators. A brand pays the usual 1 credit, once per creator, the first time it accepts,
  answers with a price, or sends an offer to a creator it hasn't unlocked. After that everything with that creator is free.
- **Before that credit** a brand sees an applicant masked, as in Discover, with contacts, links and their name taken out of their message.
- **Quotas.** The per-category limits steer analysts. They don't stop a creator from joining, but creators who join do count towards them.
- **Contact details in briefs** are refused. The product link has its own field.
- **Payments** happen outside the platform. We only record that the creator confirmed one.
- **One Instagram account, one login.** One login is either a brand or a creator, never both.

## Deal states

`offered` (one side's `turn`) → `agreed` → `posted` → `done`. Ends early as `declined` (by the one asked) or `cancelled` (by the one who asked, or by either after agreeing).
The table is `STEPS` in `backend/app/deals.py`.

## Setting up Instagram Login

1. In the Meta app dashboard add **Instagram → API setup with Instagram login**.
2. Redirect URL: `https://creators.creolytics.in/connect`. Meta must match it exactly. Locally Meta wants https, so test on a deployed copy.
3. Deauthorize callback: `https://api.creolytics.in/creator/instagram/deauthorize`. Data deletion: `https://api.creolytics.in/creator/instagram/delete`.
4. Put `IG_APP_ID` and `IG_APP_SECRET` on the API (Render), and `CREATOR_URL`. The button appears by itself once they are set.
5. Until App Review gives Advanced Access to `instagram_business_basic` and `instagram_business_manage_insights`, only testers added in the dashboard can use it.
   Everyone else uses the code in the bio, which needs no review.

Both ways read public numbers through `META_IG_USER_ID` and `META_ACCESS_TOKEN`, as the analyst portal does.

## Putting it live

1. A fourth Vercel project with `creator/` as its root, the variables in `creator/README.md`, and the domain `creators.creolytics.in`.
2. Add that address to Firebase's authorised domains. The API already accepts it (`CREATOR_URL`).
3. Deploy the API: migration `0008` runs with it.
4. Set `NEXT_PUBLIC_CREATORS_URL=https://creators.creolytics.in` on the brand site's project. "For creators" then shows in its menu and footer.

`lib/deals.ts` and `components/deal.tsx` are the same file in `frontend/` and `creator/`. Change both.

## Left out on purpose

YouTube-only creators, payments through us (escrow needs a licensed payment partner), invoices, email or WhatsApp alerts (no provider chosen yet), ratings, files in messages.
