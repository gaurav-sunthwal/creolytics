# Creator portal

A fourth portal, in `creator/` (port 3003, meant for creators.creolytics.in). Creators sign themselves up, prove their Instagram account,
their YouTube channel or both are theirs, and get listed in Discover. Brands post campaigns and send offers. Both sides agree a price, talk and finish the work on our platform.

## How it works

1. The creator continues with Instagram, or signs up with an email address or Google.
2. They prove the account is theirs. Either the platform says so (Instagram Login, or Google sign-in for YouTube), or they put a short code
   in their Instagram bio or YouTube channel description and we read it.
3. We check the same rules analysts work under: a Business or Creator account and a post in the last 30 days. There is no follower minimum unless an admin sets one in Settings.
4. They check their name, category and city, add a work email and confirm consent. Prices and the media kit are optional.
5. They are live in Discover straight away. Only an account that looks like a brand waits for an admin.
6. They get offers from brands, and see open campaigns that fit them and can apply.
7. Price agreed, contacts shared, post link sent, brand approves, creator confirms the payment.

## Features

| # | Feature | Who |
|---|---|---|
| **Joining** | | |
| 1 | Continue with Instagram: one button signs up, signs in and proves ownership | Creator |
| 2 | Sign up with email or Google, then connect Instagram or YouTube | Creator |
| 3 | Code-in-bio proof, for as long as Meta hasn't approved Instagram Login | Creator |
| 4 | Follower, activity and account-type checks, with a plain reason and "Check again" | Creator |
| 5 | Claiming a record an analyst already added, so nobody is listed twice | Creator |
| **Listing** | | |
| 6 | Own prices, category, city, languages, kinds of payment, about text, work email, phone | Creator |
| 7 | Connected channels can supply age, gender and countries. Instagram also provides cities. Creators can supply YouTube cities. | Creator |
| 29 | One creator profile, one media kit and separate reports for verified channels | Creator |
| 8 | Publish, hide and show again | Creator |
| 9 | Their own report: score, views, fair price, checks, growth | Creator |
| 10 | Portal visits schedule dashboard imports after a day. Creators can request an earlier refresh. | System |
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
- **Before that credit** Discover shows public identity, a contact-filtered bio and basic performance. A credit opens private insights, booking terms, quotes and audited contact access across the same creator’s live channels.
- **Quotas.** The per-category limits steer analysts. They don't stop a creator from joining, but creators who join do count towards them.
- **Contact details in briefs** are refused. The product link has its own field.
- **Payments** happen outside the platform. We only record that the creator confirmed one.
- **One Instagram account, one login.** One login is either a brand or a creator, never both.

## Deal states

`offered` (one side's `turn`) → `agreed` → `posted` → `done`. Ends early as `declined` (by the one asked) or `cancelled` (by the one who asked, or by either after agreeing).
The table is `STEPS` in `backend/app/deals.py`.

## How the data gets in

| What | Instagram | YouTube |
|---|---|---|
| Followers, posts, views, likes, comments, bio, link | Business Discovery API, daily | YouTube Data API, daily |
| Score, engagement, growth, report | Worked out by us from those posts | The same (YouTube's score stays off until YouTube approves it) |
| Category, city, gender, languages, summary | Our AI, from the posts. The creator can correct them | The same |
| Audience age and gender | Instagram Login, with their permission | Google sign-in (YouTube Analytics), with their permission |
| Audience locations | Cities and countries | Countries from YouTube, cities from the creator |
| Prices | Estimated from size; the creator types their own | The same |
| Work email, phone | From the bio if public; the creator types them | From the description if public; the creator types them |

## One creator, multiple channels

The verified login owns one profile. Migration 0015 keeps a channel row per platform so that OAuth credentials, audience definitions,
refresh times, prices, posts, eligibility and historic deals stay attached to the right source. Never match two creators by name or a similar handle.
Discover matches either handle and groups live channels by verified owner before counting and paginating. Instagram is the display anchor when both are live.
An existing purchase covers the linked live channels for that client. Each contact reveal still requires a separate audit entry.

The default form submits both channels together through `PUT /creator/profile/all`. The transaction rolls back if either channel fails.
The media kit editor uses one owner record. Existing kits take precedence, followed by a live account, with Instagram first in a tie.
The optional chat proposes changes for a single channel. The creator confirms the form and ticks consent.
Campaigns still specify Instagram deliverables. Direct offers can reach a YouTube channel.

## Dashboard import and interpretation

A profile link and a verification code prove ownership for public stats. Reading a private dashboard requires the creator to authorize the platform.
A portal visit schedules imports for connected channels whose last check is more than a day old. The refresh button uses a five-minute cooldown.
The API stores the latest available overview and audience separately with timestamps. Partial reports omit unavailable fields.
A failed or empty group can leave an older timestamp visible. A revoked token needs a new connection.

- Instagram can supply reach, engaged accounts, interactions, profile actions, daily reach and recent post insights. Post values are lifetime results.
- YouTube can supply views, watch time, average viewing duration and percentage, subscriptions, devices, traffic sources and formats. The audience window is 90 days.
- The dashboard totals cover 28 days. Weekly change compares the latest seven daily values against the preceding seven. A gap or zero baseline leaves the result empty.
- Shares, saves and comments per thousand use views in the same window. Engagement among reached accounts uses engaged accounts divided by reach.
- Net subscribers are gains minus losses. Views and reach stay separate. Never sum channels to estimate unique viewers.
- Cost per thousand uses the quoted fee divided by median recent video views and multiplied by 1,000. It is a planning estimate. Sales need actual campaign attribution.

The portal and brand projects build separately. Keep their channel dashboard components and metric labels aligned.

## Setting up Google sign-in for YouTube

1. In Google Cloud, switch on **YouTube Data API v3** and **YouTube Analytics API** for the project that holds `YOUTUBE_API_KEY`.
2. OAuth consent screen: external, scopes `youtube.readonly` and `yt-analytics.readonly`. Both are sensitive, so Google must verify the app
   before the public can use it. Until then add testers by email, up to 100.
3. Credentials → OAuth client ID → Web application. Redirect URI: `https://creators.creolytics.in/connect` (and `http://localhost:3003/connect` to test).
4. Put `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET` on the API (Render). The button appears by itself once they are set.
   Until then the portal says connecting isn't switched on. The bio and description code is no longer offered (the API routes remain).

## Setting up Instagram Login

Meta stopped offering "API setup with Instagram login" to new apps in late 2026, so creators connect through **Facebook Login for
Business** (the dashboard calls it Unified login). They sign in with the Facebook account that manages their Instagram professional
account, which must be linked to a Facebook Page. Back on `/connect`, `POST /creator/instagram/accounts` lists the Instagram
accounts on the Pages they shared, with a 15-minute encrypted ticket that holds Facebook's token; nothing is connected until they
pick one, which `/creator/instagram/connect` (or `/login`) takes with the ticket.

1. In the Meta app, **Facebook Login for Business → Configurations**: a configuration with **User access token** and the permissions
   `instagram_basic`, `instagram_manage_insights`, `pages_show_list` and `pages_read_engagement`. Its id is `IG_CONFIG_ID`.
2. **Facebook Login for Business → Settings → Valid OAuth Redirect URIs**: `https://creators.creolytics.in/connect`. Localhost is
   allowed by itself while the app is in development mode.
3. Deauthorize callback: `https://creolytics-api.onrender.com/creator/instagram/deauthorize`. Data deletion: `https://creolytics-api.onrender.com/creator/instagram/delete`.
4. Put `IG_APP_ID` and `IG_APP_SECRET` (the Facebook app's, from App settings → Basic) and `IG_CONFIG_ID` on the API (Render), and
   `CREATOR_URL`. The button appears by itself once all three are set.
5. Until App Review gives Advanced Access to those permissions and to `public_profile`, only people with a role on the app
   (App roles → Roles) can connect.

Both ways read public numbers through `META_IG_USER_ID` and `META_ACCESS_TOKEN`, as the analyst portal does.

## Putting it live

1. A fourth Vercel project with `creator/` as its root, the variables in `creator/README.md`, and the domain `creators.creolytics.in`.
2. Add that address to Firebase's authorised domains. The API already accepts it (`CREATOR_URL`).
3. Deploy the API with migrations through `0015`. Check a connected creator and a locked and unlocked brand before release.
4. The brand site links to https://creators.creolytics.in. Set `NEXT_PUBLIC_CREATORS_URL` on its project only to use another address.

`lib/deals.ts` and `components/deal.tsx` are the same file in `frontend/` and `creator/`. Change both.

## Left out on purpose

YouTube campaigns (campaigns list Instagram deliverables only), payments through us (escrow needs a licensed payment partner), invoices, email alerts (no provider chosen yet; WhatsApp alerts are in [whatsapp.md](whatsapp.md)), ratings, files in messages.
