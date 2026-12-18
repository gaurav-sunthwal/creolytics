# Worklog

## 2026-12-17: Landing page

Brought back the app table under the headline, which the sample-data clean-up had removed, with six example rows in `samples.ts`.
The four steps show working product pieces again. New: the creators' section with a phone that plays their side, and the crowd
sizes drawn at one dot per 1,000 followers. The agency card became "Going regional". Local only, not live yet.

## 2026-12-17: Contacts shown one at a time, and the viewer's watermark

Client's request after the call. Unlocked creators no longer arrive with their email and phone: each has a View button that asks the server for that one value, hides
the last one and is logged with user, creator, field and time. The watermark stays on the Unlocked and approved lists only (owner's decision; it was tried over the whole app) and names the signed-in person instead of the company.
Sign-up asks for a mobile number; people who joined earlier can add it in Settings, and see their email in the watermark until then.
Tests: `test_contact_reveal.py`, `reveal.test.ts`. No migration. Built locally, not live. **Deploy the API and the main site together:** the old site can't show contacts from the new API.

## 2026-12-17: No sample data anywhere

Owner's decision: nothing invented is shown in any app. The in-browser demo mode, its sample people, prices and companies, the demo sign-in and the starting sample rows are gone;
every screen reads the API. Migration `0011` (`website_messages`).

- Home page: the real profile look-up replaces the fake search. Niche videos are stock and say so.
- Contact and demo forms save to the database; admins read them under Messages. No email is sent, and creolytics.in can't receive email yet, so the site shows no address.
- Reel rate calculator: real creators' prices from 10 similar ones, the published range (`logic/estimates.md`) until then. The other two tools open the live look-up.
- Fixed: signed-in clients could see a sample company's name on contacts and in outreach messages, its credits on Shortlists, and a made-up growth chart.
- Removed the open `/api/instagram` routes: anyone could spend our look-up credits with them.

**Still in the live database:** 8 sample companies, 5 sample analysts and 3 development logins. Not deleted without the owner's OK. Built locally, not live.

## 2026-12-17: Bulk offers, agreements and share of sales

Three of the four "Soon" features now work, on top of campaigns (`creator-portal.md`, 26 to 28). Migration `0010`. Bulk offers keep the hourly unlock limit (Settings), so 50
new creators an hour by default, and a brand that opens 30 in an hour is still flagged to the admin. We can't see a shop's sales: the brand types them in.
**A lawyer hasn't read the agreement's wording** (`terms` in `backend/app/deals.py`). Escrow stays "Soon". Built locally, not live.

## 2026-12-17: Google sign-up

Sign-up has "Continue with Google". A first-time person is then asked for their company and whether it is a brand or an agency, from the login page too.
Someone joining by a team invite is not asked, because saving it would rename the team's company. The right side of the sign-in pages shows a budget search instead of the checking steps.
Phone numbers aren't asked for yet. Tested with Google's answer faked. Built locally, not live.

## 2026-12-17: Free, Plus and Max

Plans and prices from the client's second sheet, replacing Starter, Growth and Agency everywhere. Migration `0009` renames them in the database and sets the prices;
nobody's credits or seats change. The menu, plan cards and comparison all read `features` in `frontend/src/components/marketing/links.ts`.
Features that aren't built, or don't do all their text says, are marked "Soon". Yearly billing is gone, and the pricing page hides top-ups until they have prices: the sheet has neither.
**Not done:** the app doesn't limit features by plan yet, and new accounts start with 0 credits although the site promises 10. Built locally, not live.

## 2026-12-17: Client's task sheet, first part

Analyst app: signed-out visitors go straight to the login page (no sidebar); "What this portal can't do" is off Home; Add creator shows only the paste box.
Instagram links copied from a profile's Reels or Tagged tab, or from a reel or story under their name, now work. A bare `/reel/…` link names nobody, so it is still refused.
Main site: new headline and subtitle, "Product" is now "Features" in the menu, and the hero demo is only an animation that opens the login page. Built locally, not live.

## 2026-12-17: Creator portal

A fourth portal (`creator/`, port 3003). Creators join themselves, prove their Instagram account, set prices and publish to Discover. Brands post campaigns and send
offers; both sides agree a price, talk, send the post and confirm the payment. Admins get a Collaborations page. Plan and rules: `creator-portal.md`. Migration `0008`.
The whole journey was clicked through in a browser against faked Instagram data. **Not tried against real Instagram:** Meta blocks our app for now, and Instagram Login
needs `IG_APP_ID`, `IG_APP_SECRET` and App Review. Built locally, not live.

## 2026-12-17: Saved look-ups, and "Add to Discover"

A look-up is paid for once a day per profile at most: the result is kept in `saved_lookups` and shared by every client and both sites. A read can't know whether
anything changed without paying, so the copy is replaced after 24 hours, and only if someone looks again. If a read fails, a copy up to 2 days old is shown.
`app.jobs refresh` deletes copies older than 29 days.
Clients can ask for a creator from Look up (`creator_requests`, `routers/creator_requests.py`). Asking is free, 20 a day; the usual 1 credit applies at unlock.
Analysts see "Clients asked for these" on Leads, most wanted first, without client names. When the creator goes live, or can't be added, the clients who asked get a
notification. A refused creator can be asked for again after 30 days. Migration `0007`. Tests: `test_creator_requests.py`. Built locally, not live.

## 2026-12-17: Full report page

One credit now opens `/app/creator/<id>`: averages by format and on paid posts, what stands out, the AI's reading of the creator and their likely audience,
growth for up to a year, paid posts and brands, and a PDF. The drawer links to it. Adding a creator fills all of it; a scheduled workflow keeps it fresh.
No audience percentages are shown unless the creator shares them: official APIs don't give them.

## 2026-12-17: Look up has no example numbers

Audience now runs the audience checks (`logic/creator-score.md`) on the Instagram posts just read; checks that compare with the usual for a size are skipped above
30 lakh followers. YouTube and X have no Audience section: YouTube doesn't allow ratings without approval, and our usual values are Instagram's.
Growth shows our own readings: each look-up saves that day's follower count (`POST /lookups`, table `lookup_readings`, migration `0006`). The graph starts once
they cover 7 days. YouTube readings are deleted after 30 days. Built locally, not live.
**Going live needs `LOOKUP_KEY`, the same value on Render and on the main and admin Vercel projects.** Without it both sections say they couldn't load.

## 2026-12-16: Live, and the sample creators removed

Everything below is now live. The main site uses the live API and Firebase. All three Vercel projects build from `main`; Render builds from `monorepo-landing-refresh`.
The 500 sample creators were deleted from the live database. The site no longer says two people check every record: only unclear creators and list requests go to an admin.
Still to do: Instagram and YouTube keys on Render, and a scheduler for `app.jobs`.

## 2026-12-16: Discover shows what Look up shows

An unlocked creator's profile now has their photo, bio, and recent posts with pictures, and the report is drawn as charts. Data comes from the official APIs
(`creators.page`, migration `0005`), not from the Look up page's reader. Before an unlock the photo stays hidden.
Fixed: posts under a week old counted in the audience check and gave false "far fewer views" warnings.
`scripts/dev.py` runs the daily refresh at start. **Live needs a scheduler for `app.jobs refresh`, or Instagram pictures stop showing after a few days.**

## 2026-12-16: Creator link

A one-time link where creators confirm their price, audience and contact without an account (`logic/creator-link.md`). Migration `0004`, new
`SITE_URL` setting, panel "Ask the creator" in the analyst and admin apps, "Their audience" in the client's report.
Tests: `test_creator_links.py`, `share.test.ts`. Built locally, not live.

## 2026-12-15: No mobile number needed to unlock, for now

Owner's decision. The check in `routers/creators.py` (`unlock`) is commented out because the client app has no screen to add a number. Bring both back together.

## 2026-12-15: Creator score, audience check and full report

Owner asked for a score, far more detail, and signs of fake followers. Added `backend/app/score.py` (`logic/creator-score.md`): a score out of 100 with its parts,
seven audience checks, and a report that opens with an unlock (views to expect, fair price, best posts, format, time, growth, who watches). No fake percentage: official
APIs can't support one. YouTube isn't scored until YouTube approves it. Usual views now leave out reels under a week old. The local API starts with no sample data
(`scripts/dev.py`).

## 2026-12-15: Public contacts can be unlocked

Owner's decision: clients can now spend a credit on a creator whose only contact is public. Reverses the earlier rule below. Meta's and
YouTube's terms still need checking before launch.

## 2026-12-15: Client side for small business owners

Research in `research/client-needs.md`. Added Plan a campaign (budget in, suggested creators out), a message with a tracking link for each
unlocked creator, and on profiles: what they post, brands in their ads, ads against other videos, and cost per 1,000 views (`logic/campaign-plan.md`).
YouTube creators now show a price per video. One-word names, post links and names inside summaries are hidden until unlock.

## 2026-12-15: Earlier analyst pages back, on top of links

The owner wanted the fuller portal back with the automatic filling kept. This replaces the v2 brief's rule that analysts never see
fetched numbers: they now see and edit the creators they added.

- Analyst app: Home, Add creator (paste a link, then the full form opens filled in), My creators, creator page, Needs changes, Leads,
  Outreach templates, Guidelines. The form sends only changed fields.
- Admin app: "Send back" with comments per field; templates and guidelines in Settings.
- Rates, payment types, brand deals and often city and gender are now filled with marked estimates instead of left empty, with no extra AI
  call (`logic/estimates.md`).
- Contacts are now also read from video descriptions, a linked profile and the named manager's public profile.
- API: routes for the above. Contacts stay masked for analysts.

## 2026-12-15: Analyst portal v2, links only

Built `details/analyst-portal-prompt-v2.md`. Decisions from the owner: only unclear creators wait for an admin; 10,000 followers minimum.

- Backend: platform adapters (Instagram Business Discovery, YouTube Data API), metrics, AI sorting with Gemini, quotas, budget cap,
  jobs, migration `0003`. Removed the v1 entry form, stats look-up, leads, corrections, templates and guidelines routes.
- Analyst app: one screen. Admin app: Collection page, spot check, AI suggestions in the review queue, details and more filters in
  Creators, new settings. Client site: "Not shared" where there is no rate; categories come from the API.
- Clients can't spend a credit on a creator whose only contact came from a public bio.
- Tests: `test_intake.py` has the brief's "Must be true" list; `test_portal.py` keeps the access rules.

Not live yet. Before it is: the keys, a scheduler for the jobs, and migration `0003` (runs by itself when Render deploys).

## 2026-12-15: Analyst portal

Built the analyst portal from the client brief (`details/analyst-portal-prompt.md`). The brief's open questions weren't
answered yet, so these defaults were used: keys in Render secrets (KMS wrapping still to do), no email provider (alerts go to
the audit log), 5,000-follower minimum, 100 duplicate checks a day, 30-minute idle timeout, leads included, no IP allow-list,
corrections only on an analyst's own entries.

- Backend: migration `0002` (new fields, encrypted `contact_items`, `entry_history`, `correction_requests`, `leads`, row-level
  security, no-delete triggers); rewritten `/analyst` API; new admin review, reveal, corrections, analyst management and
  performance routes; 2FA, idle timeout, suspension and new-device checks in `auth.py`; Business Discovery stats.
- Fixed along the way: analysts received full contacts; entry ownership was by display name; the duplicate check told the
  analyst the existing record's status; re-verify let analysts change live data; merging hard-deleted a creator; the
  analyst app scraped Instagram through context.dev; the admin edit form would have saved masked values over real ones.
- Analyst app: new Home, Add creator, My entries, entry page, Needs changes, Leads, Templates, Guidelines; 2FA login;
  idle sign-out; security headers. Removed Look up and Re-verify.
- Admin app: review queue with logged reveal, per-field send-back and reject reasons; Corrections tab; analyst targets,
  suspend and performance; portal settings; 2FA login.
- Tests: `backend/tests/test_portal.py` (one per "Must be true" rule, plus extras) on a throwaway Postgres.

Before launch: set `CONTACT_KEY`, `BLIND_INDEX_KEY`, `META_*` on Render; connect the API as a non-BYPASSRLS role; turn on
TOTP MFA in Firebase Identity Platform; wrap the key with KMS; connect email alerts; test a Neon restore.
