# Analyst portal

`employee.creolytics.in` (the `analyst/` app). 2–3 hired analysts add creators; nothing goes live until an admin approves it.
Review screens are in `admin.creolytics.in` (the `admin/` app). The API is `backend/`.

## Roles

| Role | Can |
| --- | --- |
| `analyst` | Create drafts, submit, edit own drafts and entries sent back, propose corrections, claim leads, see own stats |
| `admin` | Review, approve, send back, reject, edit, archive, merge, reveal contacts (logged), manage analysts, settings, audit log |

No self sign-up: an admin invites an analyst by email (Admin → Analysts). The invite is valid for 48 hours from when it is
sent; the analyst signs in with that verified email and must set up an authenticator app on first sign-in.

## Workflow

Statuses in the database (`creators.status`), and the label the screens show:

| Stored | Label | Analyst can edit |
| --- | --- | --- |
| `draft` | Draft | Yes |
| `pending` | Submitted | No (correction request) |
| `review` | In review (set when an admin opens it) | No (correction request) |
| `changes` | Needs changes | Yes |
| `live` | Live, visible to brands | No (correction request) |
| `rejected` | Rejected (reason required) | No |
| `inactive` | Archived, hidden from brands | No |

The stored names `pending`, `changes` and `inactive` were kept from before the portal, so the brand site and older admin
screens didn't need to change. Every status change goes through `views.move()` and writes `entry_history` (who, when, why).
Nothing is hard-deleted: merging duplicates archives the dropped record.

## Data model (migration `0002`)

- `profiles`: + `status` (active/suspended), `last_seen_at`, `last_auth_at`.
- `analysts`: + `target_daily`, `target_monthly`, `niches`, `cities`, `invited_at`.
- `creators`: + `created_by` (analyst uid, the ownership key), `approved_by/at`, `archived_at`, `instagram_url`, `youtube_url`,
  `niches`, `sub_niche`, `content_types`, `state`, `payment_types`, `rate_card`, `collabs`, `consent` (`{given, date, method}`),
  `stats_unavailable`, `flags`, `field_comments`. `category` is set to the first niche, because brands filter on it.
- `contact_items`: one row per contact (`email, phone, whatsapp, manager_name, manager_email, manager_phone`):
  `value_encrypted`, `value_masked`, `blind_index`, `source`, `created_by`. Plaintext contact columns were dropped.
- `entry_history`, `correction_requests`, `leads`: new.
- `audit_events`: + `actor_id`, `user_agent`, `meta`. `creator_snapshots`: + `media_count`, `posts`.

Consent is a column on `creators` rather than its own table: there is exactly one answer per creator.

## API

Analyst (`/analyst`, all limited to `created_by = me`):
`GET dashboard`, `GET entries?status=`, `GET entries/{id}`, `POST entries` (create draft), `PUT entries/{id}` (draft or
needs changes only), `POST entries/{id}/submit`, `POST check` (duplicate yes/no), `GET stats?url=` (preview card),
`POST entries/{id}/corrections`, `GET corrections`, `GET/POST leads`, `PATCH leads/{id}`, `GET guide`.

Admin additions (`/admin`): `GET entries` (queue, oldest first, with flags and duplicate warning), `POST entries/{id}/open`,
`POST entries/{id}/review` (approve, changes with per-field comments, reject with reason), `POST creators/{id}/contacts/reveal`,
`GET creators/{id}/history`, `GET corrections`, `POST corrections/{id}/review`, `PATCH analysts/{id}` (targets, niches, cities),
`POST analysts/{id}/suspend`, `GET analysts/performance`, `GET audit?q=&action=`. Settings gain `niches`, `templates`,
`guidelines`, `quality` and `limits`.

Removed: the analyst re-verify routes (they let an analyst change a live entry directly) and the context.dev look-up route
in the analyst app (scraping).

## Stats

Pasting a link and leaving the box calls `GET /analyst/stats`, which asks the Instagram Graph API's Business Discovery
endpoint for followers, media count and the last 12 posts. Engagement is average (likes + comments) of those posts over
followers. Personal, private and missing accounts return a clear message; a missing account blocks submit, the others mark
the entry `stats_unavailable` for the admin. At submit the server fetches the stats again itself and saves a dated
snapshot, so numbers are never typed or sent by the analyst. No scraping.

Needs `META_IG_USER_ID` and `META_ACCESS_TOKEN` (see `backend/.env.example`). Until they're set every entry is
`stats_unavailable`.

## Checks before submit

Blocked: invalid Instagram link, account not found, duplicate handle/email/phone, invalid email, phone not a 10-digit
Indian mobile, missing link / niche / city / contact / consent answer. Warnings for the reviewer: see
`logic/quality-flags.md`.

## Screens

Analyst: Login (password + authenticator code), Home, Add creator (Ctrl+S saves the draft, Ctrl+Enter submits), My entries,
entry page (history, admin comments, correction request), Needs changes, Leads, Outreach templates, Guidelines.

Admin: Approvals → Creator entries / Corrections / List requests; Analysts (invite, targets, suspend, performance);
Audit log; Settings (niches, templates, guidelines, thresholds, limits).

## Not done yet

- Email alerts: alerts are written to the audit log as `Alert: …`; no email provider is connected (see `views.alert`).
- Failed-login alerts: Firebase handles password attempts and locks out brute force itself, so the API never sees a
  failed login. Alerting on them needs Identity Platform blocking functions.
- 2FA reset is done in the Firebase console, not in the admin app.
- Approved IP addresses or devices: not built (optional in the brief).
- Bulk upload per analyst: not built (off by default in the brief).
