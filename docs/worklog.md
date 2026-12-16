# Worklog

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
