# Security: analyst portal

The creator database is the product. Every rule below is enforced on the server, and where possible in Postgres too.
Hiding a button is never the control.

## Contacts

- Encrypted per value with AES-256-GCM (`backend/app/contacts.py`). The creator id and contact type are bound to each
  ciphertext, so a value can't be copied onto another record.
- Duplicates are found by a blind index: HMAC-SHA256 of the normalised value (email lower-cased; phone reduced to its last
  10 digits, with phone and WhatsApp sharing one index). Manager and agency contacts aren't indexed, because many creators
  share them.
- Masked values (`r••••@gmail.com`, `•••••••210`) are stored next to the ciphertext, so showing them needs no decryption.
  Only the last 3 phone digits are shown; the brief's `98•••••210` showed half the number.
- **Only `decrypt_contacts()` reads contacts in full, and every call writes an audit event** (`Contacts decrypted`, with
  who, why and which creators). Callers: an admin's reveal (one entry at a time), a brand's unlocked creators, and an analyst's
  own draft before submit.
- After submit, an analyst's responses carry masked values only. A proposed contact correction is stored encrypted and
  never echoed back. A masked value sent back in an edit is refused, so it can't overwrite the real one.

### Keys

`CONTACT_KEY` and `BLIND_INDEX_KEY` are 32-byte keys in Render's secret environment, never in git (`.env*` and `secrets/`
are ignored).
**To do before launch:** wrap `CONTACT_KEY` with GCP KMS (envelope encryption) and unwrap it at start-up in `contacts._key`.
Losing `CONTACT_KEY` loses every contact, so keep an offline copy. Rotating it means re-encrypting `contact_items`.

## Access

- Ownership: an analyst's queries filter on `creators.created_by = uid`. "Not yours" and "doesn't exist" give the same 404.
- **Row-level security** (migration `0002`) repeats this in Postgres. The API sets `app.role` and `app.uid` per
  transaction (`db.set_rls`, transaction-local, so it's safe with Neon's pooler). For an analyst, `creators` and its child
  tables return only their own rows. `FORCE ROW LEVEL SECURITY` applies it to the table owner too. The duplicate check
  steps outside it in one place (`db.elevated`) and returns yes/no only.
- **RLS does nothing for a superuser or a role with `BYPASSRLS`.** The API logs `SECURITY: …` at start-up if it connects as
  one. On Neon, create a plain role for the app and use its connection string:
  ```sql
  CREATE ROLE creolytics_app LOGIN PASSWORD '…' NOSUPERUSER NOBYPASSRLS;
  -- then make it the owner of the app's tables, or GRANT SELECT, INSERT, UPDATE on them, and use it for DATABASE_URL.
  ```
- **No deletes:** triggers refuse `DELETE` and `TRUNCATE` on `creators`, `creator_contacts`, `entry_history`,
  `correction_requests` and `audit_events`, for every database user (a trigger also binds the owner, unlike `REVOKE`).
  A contact row can be removed only while its entry is a draft or needs changes. Archive is a status change.
- There are no export, search or bulk endpoints under `/analyst`.
- Wrong-role requests: a 403, an audit event (`Permission denied`) and an alert.

## Sessions

- Firebase Auth. Analysts and admins must have signed in with an authenticator app: the API checks the token's
  `firebase.sign_in_second_factor` claim (`REQUIRE_2FA`, on unless set to `0` for local work). The login screens enrol the
  app on first sign-in. This needs Firebase Identity Platform with TOTP multi-factor turned on.
- Idle timeout: 30 minutes (`STAFF_IDLE_MINUTES`). The API refuses a token if the user was idle longer and hasn't signed in
  again since. The app also signs out after 30 minutes without input.
- Suspend: the profile's status is re-read on every request, so a suspended analyst's next request fails. Firebase
  refresh tokens are revoked too.
- New-device sign-in (a user agent not seen before for that user) raises an alert.
- Bearer tokens, not cookies, so there's no cookie for a cross-site request to ride on (no CSRF).

## Rate limits

Per analyst per day, counted from the audit log and set in Admin → Settings: duplicate checks (default 100), submissions
(60) and stats look-ups (200). Reaching a limit raises one alert. Brands keep their existing unlocks-per-hour limits.

## Transport and headers

HTTPS only (HSTS). The API sends `Content-Security-Policy: default-src 'none'`, `X-Frame-Options: DENY`,
`X-Robots-Tag: noindex` and `Cache-Control: no-store`. The analyst and admin apps send a CSP limited to the site, the API
and Firebase. It still allows inline scripts (a `shortcut:` in `next.config.ts`, until nonces are added). Both apps are
`noindex` and blocked in `robots.txt`.

## Alerts

`views.alert()` writes `Alert: …` events: new-device sign-in, permission denied, daily limit reached. **No email is sent
yet**: connect a provider in that one function.

## Backups

Neon keeps point-in-time history (how far back depends on the plan). Before launch: test a restore once onto a branch, and decide
whether a daily encrypted dump to separate storage is also needed. Contacts are already encrypted inside any dump.

## Tests

`backend/tests/test_portal.py` checks each "Must be true" rule against raw API responses and the database, on a fresh
Postgres connected as a non-superuser.
