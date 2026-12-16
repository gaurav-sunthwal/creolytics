# Claude Code prompt — Analyst portal v2 (link-only flow)

Replaces the earlier analyst portal prompt. Paste everything below the line into Claude Code. Fill in the `[brackets]` first.

---

## What changed and why

For the free-plan launch, analysts no longer contact creators or type in details. They only **pick a platform and paste a creator's profile link**. The system fetches public data through official APIs, an LLM classifies the creator, and everything is stored securely. The analyst sees only "Saved — add the next creator". Contacts, outreach and partnerships come later.

Goal: analysts add about 1,000 creators per platform quickly, with no duplicates and a balanced mix of categories.

- Stack: [fill in]
- Lives at `employee.[domain]`, not linked from the public site, `noindex`.
- Free plan launch target: [date, about 2 days from 15 Dec].

## Working rules for you (Claude Code)

1. Read the code first, then write a plan. **Wait for my approval before coding.**
2. Use only official APIs. **No scraping, no CAPTCHA bypassing, no fake or automated accounts.** If data is not available through an official API, tell me instead of working around it.
3. Never invent numbers. A metric with no source stays empty.
4. Enforce permissions on the server. No hard deletes.
5. Document every metric formula in `docs/logic/` and log each session in `docs/worklog.md`.

## Analyst flow (3 steps)

1. **Log in** (email + password + 2FA). Admin creates accounts; no self sign-up.
2. **Pick a platform**: Instagram, YouTube (LinkedIn later — see Platforms). The screen shows a live **quota board** for that platform: each category with `added / limit` (e.g. Fashion 87/100), so the analyst knows what to look for.
3. **Paste a profile link → press Enter.** The system:
   1. Normalises the link and extracts the handle or channel ID.
   2. Checks duplicates (same handle/channel on this platform). If found: "Already in database — skip".
   3. Fetches public data via the platform API (below). If the account is private, personal (Instagram non-business), not found, or below the minimum followers: show the reason and do not save.
   4. Sends the public profile text (name, bio, recent captions) to the LLM to get category, sub-category, language and city (see AI classification).
   5. Checks the category quota. If full: "Fashion is full (100/100) for Instagram — add a different category" and do not save.
   6. Saves everything and shows **"Saved ✓ — add the next creator"** with a running count for today. The analyst does **not** see the fetched insights.

Keyboard-first: the input stays focused, Enter submits, the result appears inline, and the next link can be pasted immediately. Show a short list of the analyst's last 10 submissions (handle, status, time) — no stats.

## Platforms

| Platform | Source | Notes |
| --- | --- | --- |
| Instagram | Instagram Graph API **Business Discovery** (needs our app's Business account and Meta app review) | Business and Creator accounts only. Returns username, name, biography, website, followers, media count, recent media with like/comment/view counts and timestamps. |
| YouTube | YouTube Data API v3 (official, API key, daily quota) | Channel title, description, country, subscribers, total views, video count, recent uploads with view/like/comment counts and publish dates. Do not automate YouTube's "View email address" button — it is CAPTCHA-protected. |
| LinkedIn | No official API for other people's profiles | **Do not scrape.** Build later as a manual form or via creator sign-up. Ask me before starting. |

Design the platform layer as adapters (`platforms/instagram`, `platforms/youtube`, …) so more platforms can be added.

## Metrics: recency and materiality

Old or pinned viral posts must not inflate numbers.

- **Ignore the profile's display order** (pinned posts appear first). Sort all fetched posts by their own publish date, newest first.
- **Window:** the 8 most recent reels/videos published in the last 90 days. If fewer than 4 qualify, show "Not enough recent posts" instead of an average.
- **Average views** and **median views** over that window. Show the median as the main number (one viral post can't distort it); keep the average for reference.
- **Outlier flag:** a post with views more than 3× the median is marked "viral outlier" and listed separately.
- **Engagement rate** = (likes + comments) ÷ followers, per post, then median over the same window.
- **Last posted** date and **posting frequency** (posts per week over 90 days). Flag "inactive" if no post in 30 days.
- Store a snapshot per creator per day; recalculate from snapshots. Write each formula in `docs/logic/`.

## AI classification (LLM)

- Model: Gemini API [model name] on the free tier for now; must be swappable via config.
- Input: public profile text only — name, bio, last 12 captions, hashtags. **Never send contact details** or anything private to the LLM.
- Output (strict JSON, validated): `category` (one of the fixed list), `sub_category`, `secondary_category` (optional), `languages[]`, `city`, `state`, `is_brand_account` (true if it's a company, not a creator), `confidence` (0–1), `summary` (2 sentences, for internal use and SEO pages).
- If confidence < 0.6 or the category is unclear, save the creator as `needs_review` for the admin instead of guessing.
- Run classification **once when the creator is added**, then re-run monthly. **The daily stats refresh does not use the LLM.**
- Cost control: count calls and tokens per day; hard monthly cap of ₹[1,000] (configurable in admin); stop LLM calls and alert the admin when 80% and 100% are reached.

## Categories and quotas

Fixed list, editable in admin. Starting list:
Fashion · Beauty & skincare · Food & cooking · Travel · Fitness & health · Lifestyle & vlogs · Tech & gadgets · Personal finance & business · Education & career · Comedy & entertainment · Parenting & family · Home & décor · Gaming · Automobile · Music & dance · Art, design & DIY · Sports · Pets · Spirituality & wellness · Photography · Books & literature.

- Quota per **platform × category**, default [100], editable in admin.
- Analysts see the quota board; full categories are greyed out.
- Admin can also set optional caps by city and follower tier later (to avoid a Mumbai-only or mega-creator-only database).

## Minimum requirements per creator

- Minimum followers/subscribers: [10,000 — confirm], configurable per platform in admin.
- Posted at least once in the last [30] days.
- Not a brand/company account.

## Contact details from public bios

- If the creator has written an email or phone number in their bio or channel description (public text returned by the API), extract it with a regex and store it **encrypted**, marked `source: public bio`.
- Never shown to analysts. Shown only in the paid plan, later.
- Do not collect contact details by any other automated method.

## Security (unchanged from v1, applies here)

- Field-level encryption for contacts with keys in [KMS]; only the `owner` role can decrypt, every decrypt logged.
- Analysts see only their own submissions list (handle, status, time). No search, export, delete or view of insights.
- Row-level security; no DELETE permission for the app's database user on creator tables.
- Rate limits on submissions and duplicate checks; audit log for every login and submission; suspend instantly.
- API keys (Meta, YouTube, Gemini) in a secret manager, never in the repo.

## Admin side needed for this (in admin.[domain])

- Creators table with all fetched data, filters by platform, category, status, analyst.
- `needs_review` queue (low-confidence classification, possible brand accounts). Admin can fix category and approve.
- Spot-check view: random sample of today's additions per analyst. [Ask me: must every creator be approved before going live, or only `needs_review` ones?]
- Quota settings, category list, minimum followers, LLM budget cap.
- Analyst stats: added per day, rejected by reason (duplicate, quota full, below minimum, private), needs_review rate.
- Job status: daily refresh runs, API errors and quota usage per platform.

## Must be true (write tests for each)

1. The same creator cannot be saved twice on the same platform.
2. A full category quota blocks saving and returns the "find another category" message.
3. Pinned or old posts never enter the views/engagement window; window is by publish date.
4. The daily refresh makes zero LLM calls.
5. LLM calls stop when the monthly cap is reached.
6. Analysts never receive fetched stats or contact details in any API response.
7. No route allows deleting a creator.
8. No contact detail is ever sent to the LLM.

## First task

Read the codebase and reply with: (1) what exists, including the current employee portal, (2) your plan for the flow, platform adapters, metrics, classification and quotas, (3) what you need from me (Meta app review status, YouTube API key, Gemini key, minimum followers), and (4) anything in this prompt that's wrong or missing. Do not write code until I approve.
