# Claude Code prompt — Analyst portal (employee.[domain])

Paste everything below the line into Claude Code. Fill in the `[brackets]` first. If the project already has a `CLAUDE.md`, this prompt adds to it.

---

## What we are building

A private portal where 2–3 hired analysts add creators to our database. Analysts find creators, contact them, collect their contact details (email, phone, manager or agency) and submit them. **Nothing an analyst submits goes live until an admin approves it.** Analysts can add and propose corrections, but they can never delete, export or browse the database.

The creator database is the company's main asset. A leak or misuse would be a disaster, so security comes before features.

- Stack: [fill in: frontend, backend, database, hosting]
- Lives at `employee.[domain]`, not linked from the public site, and not indexed by search engines (`noindex`, blocked in `robots.txt`).
- The admin review screens are part of `admin.[domain]`.

## Working rules for you (Claude Code)

1. Read the existing code first. Then write a plan: data model, API routes, permission checks, screens, and how each security rule below is enforced. **Wait for my approval before writing code.**
2. Enforce every permission **on the server and in the database**, never only by hiding buttons.
3. Write tests for every rule in the "Must be true" list at the end.
4. Document the design in `docs/analyst-portal.md` and `docs/security.md`, and add the session to `docs/worklog.md`.

## Roles

| Role | Who | Can |
| --- | --- | --- |
| `analyst` | Hired staff (2–3) | Create drafts, submit, edit own drafts and entries sent back to them, propose corrections, see own stats |
| `admin` | Owner (and later a trusted reviewer) | Everything: review, approve, reject, edit, archive, manage analysts, decrypt contacts, view audit log |

No self sign-up. Only an admin creates analyst accounts, by invite.

## Creator entry: fields

**Public profile (anyone may see once live)**
- Instagram profile URL (required) → handle extracted and normalised (lower-case, no `@`, no trailing slash)
- YouTube channel URL (optional)
- Niche (multi-select from a fixed list managed by admin) and sub-niche
- Content type: reels, static posts, carousels, long video, stories
- Languages
- City, state
- Creator gender (optional)

**Commercial (locked behind credits for brands)**
- Payment types accepted: barter / performance (commission) / paid (multi-select)
- Rate card in INR: reel, story, post, YouTube video (optional ranges)
- Past brand collaborations (brand name + post link)

**Contact (confidential, encrypted)**
- Email, phone, WhatsApp number
- Manager or agency: name, email, phone
- Source of each contact: creator directly (DM/call), agency, bio/website, other
- Creator consent: "Creator agreed to be listed and contacted by brands" (yes/no + date + how consent was given)

**Internal**
- Analyst notes
- Fetched stats (filled automatically, not typed — see below)

## Workflow (status of an entry)

```
Draft ──submit──▶ Submitted ──admin opens──▶ In review
                                              ├─ approve ──▶ Live (visible on main site)
                                              ├─ send back ──▶ Needs changes ──resubmit──▶ Submitted
                                              └─ reject (reason required) ──▶ Rejected
Live ── admin only ──▶ Archived (hidden from site, never hard-deleted)
```

- Analysts can edit only in **Draft** and **Needs changes**.
- To fix a **Live** or **Submitted** entry, the analyst creates a **correction request** (field, old value shown only if public, new value, reason). The admin approves or rejects it. Live data never changes without admin approval.
- **No one can hard-delete** from the UI or API. Admin can archive. Every status change is stored in `entry_history` with who, when and why.

## Contact privacy for analysts (write-only after submit)

- While typing a draft, the analyst sees what they typed.
- Once submitted, contact fields show **masked** to analysts: `r••••@gmail.com`, `98•••••210`. The full value is never sent to the analyst's browser again.
- Analysts see only **their own** entries, never other analysts' entries or the full database.
- **Duplicate check:** when a handle, email or phone is entered, the server checks for an existing record and returns only "Already in database — do not add". It reveals nothing about the existing record. Use a keyed hash (blind index, e.g. HMAC-SHA256 with a secret key) of normalised email and phone so duplicates can be found without decrypting.

## Automatic stats on link paste

- When the analyst pastes an Instagram URL, fetch public stats via the Instagram Graph API **Business Discovery** endpoint: followers, media count and recent posts (likes, comments, views, timestamp, type).
- Show a preview card to the analyst (public data only): profile name, followers, engagement rate, average views of the last 12 posts, last post date.
- If the account is personal (not Business or Creator), private, or not found: show a clear message and mark the entry `stats_unavailable`. The admin decides what to do. **No scraping.**
- Store fetched data as a dated snapshot. Daily refresh is a separate job (already planned).

## Automatic quality checks before submit

Block submission and explain why if:
- Instagram URL is invalid or the account does not exist
- The handle, email or phone already exists (duplicate)
- Email format is invalid; phone is not a valid Indian mobile number (+91, 10 digits)
- Required fields are missing (URL, at least one niche, city, at least one contact, consent answer)

Warn the reviewer (don't block) if:
- Followers below [minimum, e.g. 5,000]
- Engagement rate is unusually high or low (possible fake followers) — thresholds documented in `docs/logic/quality-flags.md`
- Contact source is "other"

## Analyst screens

1. **Login** — email + password + 2FA (authenticator app). Session expires after [30] minutes idle.
2. **Home** — today's and this month's counts: drafts, submitted, approved, sent back, rejected; approval rate; target progress (target set by admin per analyst).
3. **Add creator** — the form above, with live duplicate check and stats preview. Buttons: Save draft, Submit for review.
4. **My entries** — own entries only, filter by status; contacts masked after submit. Open an entry to see status history and the admin's comments.
5. **Needs changes** — entries sent back, with the admin's comment on each field.
6. **Correction request** — propose a change to a submitted or live entry.
7. **Leads (optional but recommended)** — a personal pipeline of creators the analyst is working on: To contact → Contacted → Replied → Agreed → Submitted. A handle "claimed" here is locked for 7 days so two analysts don't approach the same creator. Other analysts only see "Claimed by another analyst".
8. **Outreach templates** — read-only message templates (DM, email, WhatsApp) written by the admin, so every creator gets the same professional first impression.
9. **Guidelines** — how to approach creators, what counts as consent, quality rules.

What analysts never get: search over the full database, any list of other analysts' entries, export or download, bulk upload (unless the admin enables it per analyst later), delete.

## Admin screens (in admin.[domain])

1. **Review queue** — oldest first. Each entry shows: submitted fields, decrypted contacts (admin only, each reveal logged), fetched stats, quality flags, duplicate warnings, analyst name. Actions: Approve, Send back (comment per field), Reject (reason from list + note), Edit then approve.
2. **Correction requests** — approve or reject.
3. **Analysts** — invite, set daily/monthly targets, assign niches or cities, suspend instantly (all sessions end at once), reset 2FA.
4. **Analyst performance** — per analyst: submitted, approved, rejected, approval rate, average review time, top rejection reasons. Can feed per-approved-creator pay if we choose that.
5. **Audit log** — searchable: logins (IP, device), creates, edits, submits, status changes, contact reveals, failed permission attempts.
6. **Settings** — niche list, outreach templates, quality thresholds, follower minimum.

## Security requirements

- Contact fields (email, phone, WhatsApp, manager contacts) encrypted at field level with keys in [AWS KMS / GCP KMS / other]. Keys never in code, git, or `.env` files committed to the repo.
- Only the `admin` role can decrypt, through one server function that logs every call.
- Row-level security in the database: analysts can read only rows where `created_by = their id`, and only non-contact columns plus masked contact values.
- No `DELETE` permission for the application's database user on creator tables; archive is a status change.
- 2FA mandatory for all portal users. Invite links expire after 48 hours.
- Rate limits: login attempts, duplicate checks (to stop someone using the check to test lists of numbers — e.g. max [100] checks per analyst per day), submissions.
- Alert the admin by email on: new device login, more than [N] failed logins, duplicate-check limit reached, any permission-denied attempt.
- No export endpoints exist for analysts. Don't rely on browser tricks like disabling right-click; protection comes from the server never sending the data.
- HTTPS only, secure cookies, CSRF protection, strict Content Security Policy.
- Daily encrypted backups; restore tested once before launch.
- Optional (ask me): allow analyst logins only from approved IP addresses or devices.

## Data model (starting point — refine in your plan)

- `users` (id, name, email, role, status, 2fa_secret_encrypted, target_daily, target_monthly, created_at)
- `creators` (id, instagram_handle unique, instagram_url, youtube_url, niches[], sub_niche, content_types[], languages[], city, state, gender, payment_types[], rate_card json, status, created_by, approved_by, approved_at, archived_at)
- `creator_contacts` (creator_id, type, value_encrypted, value_masked, blind_index, source, created_by)
- `creator_consent` (creator_id, consented bool, method, date, recorded_by)
- `creator_snapshots` (creator_id, fetched_at, followers, media_count, posts json)
- `entry_history` (creator_id, from_status, to_status, actor_id, comment, at)
- `correction_requests` (id, creator_id, field, new_value_encrypted_or_plain, reason, status, requested_by, reviewed_by)
- `leads` (id, instagram_handle, analyst_id, stage, claimed_until)
- `audit_log` (id, actor_id, action, target, ip, user_agent, at, metadata)

## Must be true (write tests for each)

1. An analyst cannot read any creator they did not create.
2. An analyst never receives a full contact value after submission — check the raw API response, not the UI.
3. No API route or database permission allows deleting a creator.
4. A creator is not visible on the main site until an admin approves it.
5. A live creator's data changes only through admin edit or an approved correction request.
6. The duplicate check never returns any detail of the existing record.
7. A suspended analyst's open sessions stop working immediately.
8. Every contact decrypt by an admin creates an audit log entry.
9. Analysts cannot reach any admin route (403, and the attempt is logged).

## Design

Clean, dense, business-like. Use the project's design system. No generic gradients, emoji or filler text. The form must be fast to fill with the keyboard, because analysts will add many creators a day.

## First task

Read the codebase and reply with: (1) what exists that we can reuse, (2) your plan for the data model, permissions, encryption and the screens above, (3) anything in this prompt you think is wrong or missing. Do not write code until I approve.
