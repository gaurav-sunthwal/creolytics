# Analyst portal

`employee.creolytics.in` (the `analyst/` app). An analyst picks a platform and pastes a profile link; the server saves the creator with everything it can fetch.
The full form then opens already filled in, and the analyst changes only what they want.
Review screens are in `admin.creolytics.in` (the `admin/` app). The API is `backend/`. The brief is `details/analyst-portal-prompt-v2.md`.

How a link is handled: `logic/intake.md`. How numbers are worked out: `logic/creator-metrics.md`.

## Roles

| Role | Can |
| --- | --- |
| `analyst` | Submit links; see and edit the creators they added; fix ones sent back; claim leads; read templates and guidelines. Contacts are always masked, platform numbers can't be edited, other analysts' creators are hidden |
| `admin` | Check, approve, send back, reject, edit, archive, merge, reveal contacts (logged), manage analysts, settings, audit log |

No self sign-up: an admin invites an analyst by email (Admin → Analysts). The invite is valid for 48 hours.

## API

Analyst: `GET /analyst/dashboard`, `GET /analyst/board?platform=`, `POST /analyst/links {platform, url}`, `GET /analyst/entries`,
`GET` and `PUT /analyst/entries/{id}`, `POST /analyst/entries/{id}/submit` (send a fixed creator back), `GET` and `POST /analyst/leads`,
`PATCH /analyst/leads/{id}`, `GET /analyst/guide`.

No platform shares rates, payment types, gender or past collaborations, so those are estimated and marked (`logic/estimates.md`). Consent is never filled.
An edit to a live creator shows to clients straight away.

Admin additions: `GET /admin/collection` (limits, results per analyst, services, jobs), `GET /admin/spot-check`,
`POST /admin/entries/{id}/review` (approve with a category, send back with comments, or reject with a reason). Settings gain `categories`, `defaultQuota`,
`quotas`, `minFollowers`, `maxIdleDays`, `linksPerDay`, `llm`, `youtubeEngagement`, `templates` and `guidelines`.

## Data (migration `0003`)

`creators` gains `external_id`, `profile_url`, `secondary_category`, `summary`, `metrics`, `ai`, `stats_at` and `estimated`. New tables:
`submissions` (every link and its result), `api_usage` (calls, errors and cost per service per day), `job_runs`. Only creators with
an `external_id` count towards a quota, so sample and hand-typed records don't. `leads` from v1 is in use; `correction_requests` is
kept but unused. Statuses: `pending` and `review` wait for an admin, `changes` waits for the analyst, then `live`, `rejected` or `inactive` (archived). Nothing is
hard-deleted.

## Keys

Set these in `backend/.env` locally and in Render's environment when live. Never in the repo.

| Key | Where it comes from |
| --- | --- |
| `YOUTUBE_API_KEY` | Google Cloud console: enable "YouTube Data API v3", then create an API key |
| `GEMINI_API_KEY` | Google AI Studio. `GEMINI_MODEL` changes the model |
| `META_IG_USER_ID`, `META_ACCESS_TOKEN` | A Meta developer app linked to our Instagram Business account |

## Scheduled jobs

Run from `backend/`: `uv run python -m app.jobs refresh` daily, and `uv run python -m app.jobs classify` daily (each creator is asked about once a month). On the live site
`.github/workflows/refresh.yml` runs both every 4 hours, once it is on `main` and the repo has these secrets: `DATABASE_URL`, `META_IG_USER_ID`, `META_ACCESS_TOKEN`,
`YOUTUBE_API_KEY`, `GEMINI_API_KEY`. YouTube's 30-day rule depends on it, so set it up before adding YouTube creators on the live site.

## Not done yet

- Email alerts: alerts are written to the audit log as `Alert: …`; no email provider is connected (see `views.alert`).
- Failed-login alerts: Firebase handles password attempts and locks out brute force itself, so the API never sees a
  failed login. Alerting on them needs Identity Platform blocking functions.
- 2FA reset is done in the Firebase console, not in the admin app.
- Approved IP addresses or devices: not built (optional in the brief).
- LinkedIn: no official API for other people's profiles, so not started.
- Limits by city and follower size: not built (later, per the brief).
