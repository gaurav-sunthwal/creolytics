# Claude Code prompt — creator analytics platform

Paste everything below the line into Claude Code at the start of the session, or save it as `CLAUDE.md` in the repository root so it loads every time. Fill in the `[brackets]` first.

---

## Context

You are building a creator analytics and discovery platform for Indian brands (think "Apollo.io for Instagram creators"). Brands find creators, see statistics that justify choosing them, unlock contact details with credits, and run outreach from inside the app.

- Stack already in use: [fill in: frontend framework, backend, database, hosting]
- Domain: [fill in]. Three separate apps: `www.` (brands), `employee.` (analysts), `admin.` (owner only). The employee and admin apps are never linked from the public site.
- Launch target: 31 December 2026.

## How to work

1. **Plan before coding.** For every feature: read the relevant code, write a short plan (files, data model, API routes, risks) and wait for my approval before writing code.
2. **One feature at a time**, in the build order below. Finish, test, then move on.
3. **Never invent data.** No placeholder statistics shown to users as if real. If a number has no real source, hide the field and show "Not available yet".
4. **Document the logic.** Every metric or rule you add gets a page in `docs/logic/<metric>.md`: what it means, exact formula, data source, refresh frequency, edge cases. Update it whenever the code changes. Show the same explanation on the site as a short "How we calculate this" note.
5. **End of each session:** append to `docs/worklog.md` the date, time and a 3–5 line summary of what was done and what is next.

## Build order

### 1. Analyst portal + secure creator vault (first, 3–4 days)

- `employee.` app with its own login, 2FA required, roles: `analyst`, `owner`.
- Analyst form: Instagram profile link (required), email, phone, agency/manager contact, niche (multi-select), city, state, language(s), payment type (barter / performance / paid), notes.
- **Write-only for analysts.** After saving, contact fields display masked (`r••••@gmail.com`, `98•••••210`). Analysts cannot list, search, export or view decrypted contacts. Duplicate check by Instagram handle returns only "already exists".
- Encrypt email and phone at field level with keys held in [a key management service, e.g. AWS KMS / GCP KMS]; never in code or env files committed to git. Only the `owner` role can decrypt.
- Row-level security in the database. Encrypted backups. Audit log table for every create, update, decrypt and login (who, what, when, IP).
- Rate-limit all endpoints. Secrets in a secret manager. No direct database access for anyone except the owner.
- Write `docs/security.md` describing all of the above.

### 2. Link-to-stats pipeline

- When a creator link is saved, fetch public stats via the Instagram Graph API **Business Discovery** endpoint (Business/Creator accounts only): followers, media count, and per post likes, comments, views, timestamp, type.
- Store one snapshot per creator per day (`creator_snapshots`). Never overwrite history.
- Calculate from snapshots: engagement rate, average views (last 12 posts), average likes/comments, posting frequency, 30- and 90-day follower growth, engagement trend (rising / flat / falling, defined in `docs/logic/engagement-trend.md`).
- Daily scheduled job refreshes every tracked creator. Personal (non-business) accounts are flagged for the analyst, not scraped. **No scraping of Instagram.**

### 3. Admin panel (`admin.`)

Users, credits sold and used, searches and most-used filters, traffic by page and source, sign-up → purchase funnel, creators and analyst activity, audit log viewer, and editable plans, credit prices and limits (stored in the database, not hard-coded).

### 4. Brand side: free tier + AI search

- Free (logged out or free account): public numbers only — followers, engagement rate, average views, recent posts.
- AI search box: the user types a sentence ("fitness creators in Pune, 50K–100K followers, open to barter"). An LLM converts it to a JSON filter object validated against our schema; the query runs on our database. The model never generates creator names or numbers.
- Always return results: if nothing matches, relax the least important filter, say which one, and show the applied filters as editable chips.
- Also keep the checklist filters: platform, niche, content type, follower tier, engagement rate, engagement trend, average views, city/state, language, payment type.

### 5. Locks, credits, unlocked vault

- Premium fields (contacts, scores, trends, demographics) show a lock. The API **never sends locked data to the browser**; blur is a placeholder element, not hidden real data.
- Unlocking spends credits (amounts from the admin settings). Record `unlocks(brand_id, creator_id, unlocked_at, expires_at = subscription end)`.
- Unlocked page: click to reveal one field at a time, log every reveal, daily reveal cap, brand's email as a visible watermark, no bulk export of contacts.

### 6. Plans, outreach, deals

- Plans: Starter, Pro, Premium — limits and credits from the admin settings. Payments via [Razorpay / Cashfree].
- Pro: bulk email to selected creators from our sending domain via [email provider], templates with personalisation fields, sending limits, unsubscribe link, replies routed into an in-app inbox.
- Deal board per campaign: contacted → replied → negotiating → agreed → posted → paid.

### 7. Report export

Server-generated PDF and Excel for a creator or shortlist, fixed branded template, numbers with "as of" dates.

## Audience demographics rule

Show audience age, gender and top cities **only** for creators who connected their own Instagram account (Instagram returns these only to the account owner). Label them "From Instagram, connected by creator" with the date. Otherwise show "Not available yet". No estimates.

## Login

Google, Apple and email sign-in; after first login, collect mobile number and verify by OTP via [MSG91 / other DLT-registered provider].

## Design rules — must not look AI-generated

- Build a small design system first (colours, type scale, spacing, components) in `docs/design.md` and use it everywhere.
- No generic purple/blue gradients, no emoji in UI, no stock "hero with three feature cards" template, no lorem ipsum or filler copy, no inconsistent border radii or shadows.
- Real, specific copy written for Indian brand managers. Dense, data-first layouts like analytics tools (Linear, Stripe dashboards) rather than marketing templates.

## Not now (do not build yet)

Managed outreach by our team, creator commissions, bidding on briefs, escrow payments.

## First task

Read the existing codebase and give me: (1) a summary of what already exists, (2) a gap list against the build order above, (3) a detailed plan for step 1 (analyst portal + secure vault) including the data model and security design. Do not write code until I approve the plan.
