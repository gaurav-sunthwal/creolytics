# Creator analytics platform – launch plan

Dec 14, 2026 · @Prem Dhatrak

## Summary

We are building a paid creator analytics and discovery platform for Indian brands — an "Apollo for creators". A brand buys credits, ticks a checklist (industry, content type, engagement and so on), and gets a filtered list of creators from our database, each with the numbers that justify picking them.

The product promise is a statistical reason to choose a creator — for example, engagement on a rising slope — not just follower and like counts anyone can see.

Target: the website live as a product site on 1 January 2027. In January an analyst loads real creator data; February is the testing month.

## Action list from the conversation

Everything actually agreed in the call with Gaurav, with the small talk and side discussions removed.

**Product**

- [ ] Checklist-style search for brands: pick industry, content type, engagement and other criteria, then see the filtered creator list. No free-text search bar.
- [ ] Access only after buying credits. No free plan.
- [ ] Free demo for visitors: full analytics of one very large public profile (a film star's account was suggested) so brands see what they would get.
- [ ] A clear "how it works" explanation on the site.
- [ ] Seed a dummy database of about 500 creator profiles for building and testing.
- [ ] Creator data refreshes itself daily (for example, a new reel updates the average views automatically).
- [ ] Admin panel: site traffic, which features are used, which features bring the most visits, and a way to change settings without code.
- [ ] SEO built in from day one — getting users is the main goal.

**Login**

- [ ] Sign in with Google, Apple ID or email.
- [ ] After sign-in, ask for a mobile number and verify it by OTP.
- [ ] Pick an OTP provider; use free test credits now, buy credits after launch.

**Business**

- [ ] Automate email outreach to brands.
- [ ] Plan how we approach creators before contacting any — the first impression matters, and we don't have their contacts yet.
- [ ] Hire a content analyst once the site is built, to add real creator data.

**Way of working**

- [ ] Gaurav plans first with the strongest Claude model, then codes with a cheaper model.
- [ ] Gaurav posts progress; you review the site and leave comments.
- [ ] Gaurav's first pass is due 15 December, 8:30.

## MVP requirements

The launch version needs eight modules. Items marked *(added)* were not discussed but are needed for the agreed features to work.

| Module | Must have at launch | Done when |
| --- | --- | --- |
| Sign-in | Google, Apple and email login; mobile number + OTP after first login | A new brand can sign up and verify a phone in under 2 minutes |
| Credits & payments *(added)* | Credit packs paid by UPI/card via Razorpay or Cashfree; credit balance; invoice with GST | A brand buys a pack and credits appear instantly |
| Discovery checklist | Filters: platform, industry/niche, content type (reels, posts, long video), follower tier, engagement rate range, engagement trend (rising/flat/falling), average reel views, city/state, language | Any filter combination returns a ranked list in under 2 seconds |
| Creator profile | Followers and 30/90-day growth; engagement rate and its trend chart; average views, likes, comments over the last 12 posts; posting frequency; top-performing posts; past brand collaborations | Every number shows the date it was last updated |
| Creator score | One score per creator built from growth, engagement trend and consistency, with a one-line "why this creator" | Results can be sorted by score |
| Demo & how it works | Public demo report of one large public profile; 3-step explainer; pricing page | A visitor understands the offer without signing up |
| Data pipeline | Daily refresh job; one stored snapshot per creator per day (so trends can be drawn); analysts can add and edit creators | A new post changes the averages by the next day |
| Admin panel | Users and credits sold; searches run and most-used filters; traffic by page and source; sign-up → purchase funnel; edit creators, credit prices and pack sizes | You can change a price without a developer |

**Follower tiers** (proposed): nano under 10K, micro 10K–100K, mid 100K–500K, macro 500K–1M, mega over 1M.

**SEO basics at launch** *(added)*: server-rendered pages, sitemap, page titles and descriptions, fast mobile load, and Google Search Console set up on day one.

**Legal pages** *(added)*: privacy policy, terms, refund policy for credits.

## Not in the launch version

- **Free plan** — dropped. Small brands would take free credits, collect creator contacts and go direct. The demo report replaces it.
- **Free-text search bar** — dropped in favour of the checklist.
- **Phone calls to creators** — not until there is a proper outreach plan.
- **Audience demographics** (age, gender, city of followers) — later; needs creators to connect their accounts (see Risks).
- **Campaign management and creator payments** — later; competitors already do this, and it is not our wedge.
- **Showing creator contact details** — only for creators who have opted in.

## Competitors

The market is crowded with large databases; almost all compete on size and full campaign workflows, and the global tools charge in dollars by subscription.

| Platform | Base | What it offers | Size | Price |
| --- | --- | --- | --- | --- |
| [Qoruz](https://qoruz.com/influencer-marketing-services/india) | Bengaluru | Discovery, campaign tracking, competitor campaign insights, Creator Authority Score | 1.5M verified creators | Custom |
| [Influencer.in](https://freedom251.com/apps/influencer-in/) (Social Beat) | India | Discovery, fit scoring, competitor intelligence, campaign tracking, creator payments | 1.3M India profiles | Not public |
| [Kofluence](https://kofluence.com/) | Bengaluru | Ad-tech platform, annual industry report | 750K+ influencers | Not public |
| [Chtrbox](https://yourstory.com/2026/05/chtrbox-india-influencer-marketing-creator-economy) | India | Discovery, execution, talent management, live performance | 300K creators | Not public |
| [Wobb](https://www.influencer-hero.com/blogs/wobb-pricing) | Gurugram | Barter/gifting marketplace, credit-based, priced in INR, no API | 100+ categories | From \~$152/month |
| [NextReach AI](https://theprint.in/ani-press-releases/nextreach-ai-launches-to-transform-influencer-discovery-for-brands/2637615) | India | "Google for influencer discovery" | 25K+ influencers | Not public |
| [Modash](https://www.modash.io/pricing) | Estonia | Global discovery, outreach via Gmail, CRM, payments | 250M+ profiles | $199/month yearly (300 profile analyses, 150 email unlocks); $499 Performance |
| [HypeAuditor](https://www.hypeauditor.com/pricing) | Global | Analytics, fraud detection, discovery, CRM | Global | From $299/month |
| [Instagram creator marketplace](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/creator-marketplace) | Meta | Meta's own creator recommendations for eligible brands | All of Instagram | Free for eligible brands |

KlugKlug and Winkl are also named alongside Qoruz as intelligence platforms used by Indian brands and agencies ([exchange4media](https://www.exchange4media.com/influence-zone-news/from-chaos-to-control-why-intelligence-platforms-are-now-central-to-influencer-strategy-144346.html)).

## Where we can win

We should not try to out-size Qoruz or Modash. We win by being the sharpest answer to one question: *which creator is about to perform, and why?*

1. **Trend, not snapshot.** Most tools show today's numbers. We show the slope — engagement and views over 30/90 days — and a plain-language reason for each pick. This is exactly the value described in the call.
2. **Pay-per-use in rupees for small and mid brands.** Global tools start at $199–$299 a month. Credit packs in INR with UPI suit D2C brands that run a campaign every few months.
3. **Tier 2/3 and regional-language creators.** Kofluence reports the highest engagement (4.5–5.5%) and lowest campaign cost (₹35K–₹90K) in Tier 3 and 4 cities ([ThePrint](https://theprint.in/ani-press-releases/the-era-of-informal-influence-is-over-indias-creator-economy-is-entering-its-institutional-age/2930790/)), and non-metro discovery searches overtook metro ones in March 2026 ([Deccan Chronicle](https://www.deccanchronicle.com/business/indias-influencer-marketing-boom-industry-nears-5000-crore-as-regional-creators-rise-1970876)). Make this the default strength of the database.
4. **Analyst-verified data.** A smaller list checked by people beats a huge scraped one with fake followers. Say so on the site.

Market size for context: Kofluence puts Indian influencer marketing at ₹3,000–3,500 crore in 2025, reaching ₹4,500–5,000 crore by 2027 ([Social Samosa](https://www.socialsamosa.com/report/indias-influencer-marketing-market-11835455)).

## Growth plan

The fastest route to paying brands is outbound sales backed by SEO content, with creators joining on their own to solve the contact problem.

**Brands (demand)**

1. **Waitlist + founding-brand offer before 1 January.** Bonus credits on the first paid pack for the first 50 brands — this is not a free plan, so it keeps the no-free rule.
2. **Cold email with a mini-report.** Build a list of D2C brands that already run creator content. Send each one 3 creators matched to their category, with the trend chart. Use a separate sending domain, warmed up, and a 3-email sequence. This is the outreach automation from the call.
3. **LinkedIn outreach** to marketing managers and founders at the same brands.
4. **Agencies as a channel.** Small influencer agencies buy credits in bulk and resell your reports to their clients.

**SEO (inbound)**

5. **City × niche list pages**, such as "Rising food creators in Pune" — names and trend only, no contacts, with a "see full analytics" call to action. Hundreds of these can be generated from the database.
6. **Free engagement-rate checker** for any public account. It is a traffic tool, not a free plan: it shows basic numbers only.
7. **Monthly "Rising creators in India" report** for press and LinkedIn.

**Creators (supply and contacts)**

8. **"Claim your profile".** Creators connect their Instagram account and get a free media kit page in return. We get consented contact details and real audience data, and brands get verified creators. This answers the question from the call of how to get creator contacts the right way.

**Numbers to watch weekly in the admin panel:** visitors, sign-ups, sign-up → first purchase rate, credits used per brand, repeat purchases, creators claimed.

## Risks

The biggest risk is where the creator data comes from; it decides whether the daily auto-update is legal and reliable.

- **Instagram data access.** The official [Business Discovery API](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/business_discovery) returns basic public numbers (followers, posts, likes, comments, views) for Business and Creator accounts only, after Meta app review and business verification. It cannot search for creators, give audience demographics or contact details ([influencers.club](https://influencers.club/blog/instagram-api-alternatives/)). Scraping breaks Meta's terms and can get accounts blocked. **Plan:** analysts choose which creators to track, the API refreshes their numbers daily, and "claim your profile" adds deeper data with consent. Start Meta app review this week — it takes time.
- **Selling on dummy data.** The 500 fake profiles are for building only. Do not charge brands until real creators are loaded.
- **Celebrity demo.** Use only public numbers, label it as a sample, and don't imply the star endorses us.
- **Privacy law (DPDP).** Creator contacts and phone numbers are personal data. The DPDP Rules phase in, with most obligations from 13 May 2027 ([summary](https://sg.linkedin.com/in/rick-kuus)). Collect with consent and publish a privacy policy now. This is not legal advice; check with a lawyer before storing creator contacts.
- **OTP SMS.** Every sender in India needs DLT registration, and sender-ID and template approval can take 24–48 hours ([Message Central](https://www.messagecentral.com/en-in/blog/sms-otp-pricing-india)). Cost is about ₹0.15–0.25 per OTP at small volume ([ProductGrowth](https://productgrowth.in/numbers/sms-otp-cost-india/)). MSG91's startup programme offers 25,000 SMS a month for 6 months ([eChai](https://echai.ventures/explore/tools/msg91)). Start DLT registration now.
- **Apple sign-in** needs a paid Apple Developer account; budget for it.

## Timeline to 1 January

Eighteen days is tight but workable if the paperwork (Meta, DLT, payment gateway) starts this week, because those approvals don't depend on code.

1. **15 Dec** — Gaurav shares the plan and architecture. Start Meta app review, DLT registration, Razorpay/Cashfree account and Apple Developer account.
2. **15–21 Dec** — Sign-in (Google, Apple, email), the 500-profile dummy database, discovery checklist and results, creator profile page.
3. **22–28 Dec** — Credits and payments, phone OTP, demo report, how-it-works and pricing pages, admin panel v1, SEO basics.
4. **29–31 Dec** — Testing, legal pages, analytics tracking, waitlist form, first cold-email list ready.
5. **1 Jan** — Site live: landing page, demo, waitlist and founding-brand pre-sale.
6. **January** — Hire the analyst; load real creators (suggest 2,000 across 3 niches and 5 cities first); switch on the daily refresh; start outreach.
7. **February** — Testing month with 5–10 pilot brands; open credit sales once the data holds up.

## Open decisions

These need an answer from you and Gaurav before the 22 December build week.

- [ ] What does one credit buy: a search, a full profile unlock, or a contact reveal? (Suggestion: searches are included with any pack; 1 credit unlocks a full profile.)
- [ ] Credit pack prices in INR. For reference, Modash's entry plan gives 300 profile analyses for $199 a month.
- [ ] On 1 January, sell credits or only run a waitlist/pre-sale until real data is in? (Suggestion: pre-sale only.)
- [ ] First niches and cities for the real database.
- [ ] Instagram only at launch, or YouTube too?
- [ ] Product name and domain.

# Feature spec v2

The 14 December call widens the product. It adds a free tier of public stats, AI search, locked premium data paid for with credits, three paid plans and a secure analyst portal, and moves into deals and payments later. It replaces two rules on the Plan tab: "no free plan" becomes a free tier of public data only, and "no search bar" becomes AI search.

## Build order

1. **Analyst portal + secure creator vault** — next 3–4 days, before the analyst joins.
2. **Link-to-stats pipeline** — the analyst pastes a link, the stats fill in and refresh daily.
3. **Admin panel.**
4. **Brand side:** free public stats and AI search.
5. **Locks, credits and the unlocked-contacts vault.**
6. **Plans, bulk email outreach, inbox and deal tracking.**
7. **Formatted report export.**
8. **Logic documentation** — written alongside every feature, not at the end.

Target: everything above live by 31 December.

## Features and how we build them

| # | Feature | What the user gets | How we build it | When |
| --- | --- | --- | --- | --- |
| 1 | Analyst portal | A separate login at employee.‹domain›, not linked from the main site. The analyst pastes a creator's Instagram link and adds email, phone, agency, niche, city, language and payment type. | Write-only screens: after saving, contacts show masked (••••@gmail.com) and the analyst cannot browse or search stored contacts. A duplicate check by handle says "already exists" without showing the data. 2FA login; every save logged. | Now |
| 2 | Secure creator vault | Only the owner can read raw contact data. | Email and phone encrypted per field, with the key kept in a key-management service, not in the code. Role-based access with row-level security in the database. Encrypted backups, access logs, firewall and rate limits. No one else gets direct database access. | Now |
| 3 | Link-to-stats | Paste a link and engagement rate, average views, growth and recent posts fill in, then refresh daily. | Instagram Business Discovery API gives followers, post count and likes, comments and views per post (Business and Creator accounts only). We store one snapshot per creator per day and calculate engagement, averages and growth from those. Personal accounts are flagged for the analyst. | Now |
| 4 | Admin panel | admin.‹domain›: users, credits sold, feature usage, traffic, creators, analysts' work, prices and plans editable. | Separate app, owner-only, 2FA. | Week 2 |
| 5 | Free tier | Without paying: public numbers anyone could see on Instagram (followers, engagement, average views, recent posts). | Our own data (contacts, scores, trends, demographics) is never sent to free users. | Week 2 |
| 6 | AI search | Type "fitness creators in Pune, 50K–100K followers, open to barter" and get a list. Always shows something. | A language model turns the sentence into filters that run on our database — it never invents creators. With no exact match, it relaxes the least important filter and says which one. The applied filters show as editable chips. | Week 2 |
| 7 | Locks and credits | Premium fields show a lock; unlocking costs credits. | The server only sends a locked field after the credit is spent. The blur is a placeholder, never real data hidden with styling. | Week 3 |
| 8 | Unlocked contacts | Unlocked creators stay in "Unlocked" while the subscription is active. | One unlock record per brand and creator, expiring with the subscription. Click to reveal one field at a time; every reveal logged; daily reveal limit; the brand's email shown as a watermark; no bulk export of contacts. | Week 3 |
| 9 | Payment-type filter | Filter by barter, performance (commission) or paid. | A field the analyst sets, used in search and AI search. | Week 2 |
| 10 | Plans | Starter: some credits. Pro: more credits + bulk email + inbox. Premium: our team does the outreach. | Plan limits stored in the admin panel, not in code. | Week 3 |
| 11 | Bulk email + inbox | Pick creators, send one personalised email to all, read replies in the app. | Sent from our domain through an email provider, with replies routed back into the app inbox. Templates, sending limits and unsubscribe links keep us out of spam. | Week 4 |
| 12 | Deal tracking | Status per creator: contacted, replied, negotiating, agreed, posted, paid. | A simple board per campaign. | Week 4 |
| 13 | Report export | A properly formatted PDF or Excel report of a creator or a shortlist. | A fixed template generated on the server, with our branding. | Week 4 |
| 14 | Logic documentation | Every number on the site has a written formula and source. | One page per metric in the repository, kept up to date with each feature, plus a "How we calculate this" note beside the number on the site. | Ongoing |

## Audience age and top cities: the logic

Show audience demographics only for creators who connect their own Instagram account; hide the section for everyone else. The age and city percentages seen in the current build have no real source yet and must be removed until then.

- Instagram returns follower age, gender and city through its API only for the account owner who authorises the app ([Phyllo](https://www.getphyllo.com/post/instagram-audience-demographics-for-influencer-marketing-%20platforms)). Breakdowns are empty for small audiences ([bundle.social](https://bundle.social/instagram-audience-demographics)).
- Tools like Modash estimate age and gender from image recognition on a sample of followers and call it an indicator, not exact numbers ([Modash help](https://help.modash.io/en/articles/13715083-understanding-audience-demographics-and-insights)). HypeAuditor also estimates with machine-learning models ([HypeAuditor help](https://help.hypeauditor.com/en/articles/2221718-where-does-the-data-come-from-and-how-accurate-are-your-reports)).
- **Our rule:** creator connected → show the numbers labelled "From Instagram, connected by creator", with the date. Not connected → "Not available yet". No estimates.

## Screenshots of unlocked contacts

A website cannot block screenshots or a phone camera. We make copying slow and traceable instead: click-to-reveal one field at a time, a watermark with the brand's email, a log of every reveal, a daily reveal limit and no bulk contact export. The Premium plan, where we contact creators ourselves, removes the need to share contacts at all.

## Noted for later, not building now

- **Premium managed outreach** — our team contacts creators for the brand.
- **Commission from creators** on deals closed through us, instead of a monthly fee.
- **Bidding / open briefs** — a brand posts a budget and creators bid.
- **Escrow** — we hold the brand's payment until the work is verified, then release it to the creator. Holding other people's money needs a regulated payment partner; get legal advice before building.

## Working agreement

- Design must not look AI-made: business users spot template layouts, generic gradients and filler copy quickly.
- Gaurav logs a timestamp and the day's work in the shared sheet at the end of each day.
- Next sync: 15 December, 3 pm.
