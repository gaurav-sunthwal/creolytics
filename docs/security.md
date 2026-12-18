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
  who, why, which creators and which fields). Callers: an admin's reveal (one entry at a time) and a brand's View button.
- **A brand gets one value per request** (`POST /creators/{id}/contact`), only for a creator it unlocked, at most 60 an hour per person. Every other
  response only says which contacts exist. Emails, numbers and chat links inside bios, captions and analyst notes are covered (`public_contacts.hide`).
  The app keeps one value on screen: showing another hides it (`frontend/src/lib/reveal.ts`). There is no bot protection yet.
- The Unlocked and approved lists have a watermark with the viewer's name, mobile (email if they gave none) and user ID. The mobile is typed
  at sign-up or in Settings and isn't verified by SMS; the user ID is what identifies the account for certain.
- Analysts receive contacts only masked, and only for creators they added. They can type a replacement but never read one back. A masked value sent back in an admin edit is refused,
  so it can't overwrite the real one.
- Contacts found in a public bio have the source `bio`. Clients can unlock them (owner's decision, 15 Dec 2026; `contacts.sellable`). **Check Meta's and YouTube's terms on
  selling data from their APIs before this goes live.**
- **Nothing that looks like a contact is sent to the AI** (`classify.redact`); see `logic/intake.md`.

### Keys

`CONTACT_KEY` and `BLIND_INDEX_KEY` are 32-byte keys in Render's secret environment, never in git (`.env*` and `secrets/`
are ignored).
**To do before launch:** wrap `CONTACT_KEY` with GCP KMS (envelope encryption) and unwrap it at start-up in `contacts._key`.
Losing `CONTACT_KEY` loses every contact, so keep an offline copy. Rotating it means re-encrypting `contact_items`.

## Routes anyone can call

- `POST /public/messages` saves a website form: at most 5 a day per email and 300 a day in total. Only admins can read them.
- `GET /public/reel-rate` returns a price range, never a creator. Real prices are used only when at least 10 creators are behind the range.
- `/profile/...` on the website spends a look-up credit, limited per hour on each server (`HOURLY_LIMIT`).

## The creator's public page

`creators.page` holds their photo, bio and last 25 posts with captions (cut to 1,000 letters), read from the official APIs. All of it names the creator, so the API
sends it only to a client who unlocked them (`rules.for_client`, `GET /creators/{id}`). A bio or caption can contain a contact, so staff
screens don't get it either. It is never sent to the AI. Instagram's picture links die after a few days; the daily refresh renews them.
YouTube pages are deleted with the other statistics after 29 days.

## Access

- An analyst sees and edits only creators they added (`created_by`), and can't edit a rejected or archived one, its handle or its platform numbers.
- **Row-level security** (migration `0002`) repeats this in Postgres. The API sets `app.role` and `app.uid` per
  transaction (`db.set_rls`, transaction-local, so it's safe with Neon's pooler). For an analyst, `creators` and its child
  tables return only their own rows. `FORCE ROW LEVEL SECURITY` applies it to the table owner too. The duplicate check
  and the quota count step outside it (`db.elevated`) and return only yes/no or a count. `submissions` has the same policy.
- **RLS does nothing for a superuser or a role with `BYPASSRLS`.** The API logs `SECURITY: …` at start-up if it connects as
  one. On Neon, create a plain role for the app and use its connection string:
  ```sql
  CREATE ROLE creolytics_app LOGIN PASSWORD '…' NOSUPERUSER NOBYPASSRLS;
  -- then make it the owner of the app's tables, or GRANT SELECT, INSERT, UPDATE on them, and use it for DATABASE_URL.
  ```
- **No deletes:** triggers refuse `DELETE` and `TRUNCATE` on `creators`, `creator_contacts`, `entry_history`,
  `correction_requests`, `submissions` and `audit_events`, for every database user (a trigger also binds the owner, unlike `REVOKE`).
  A contact row can be removed only while its entry is a draft or needs changes. Archive is a status change.
- There are no export, search or bulk endpoints under `/analyst`.
- Wrong-role requests: a 403, an audit event (`Permission denied`) and an alert.

### Creators who join themselves

- The role is `creator`. It opens only `/creator/*`, deals and notifications. Their login becomes a creator at `/creator/join`; a login that is already a brand or staff is refused there.
- Row-level security (migration `0008`): a creator reads and changes only their own record, account, deals and messages, and reads open campaigns.
- A creator must prove the Instagram account is theirs (Instagram Login or a code in the bio) before anything is saved about it. An account can belong to one login.
- Their contacts follow the rules above. Instagram's access token is encrypted with `CONTACT_KEY` and never leaves the API.
- A brand sees an applicant masked, with contacts and the name taken out of their messages, until it uses a credit.
- An admin can read a deal's messages only while it has an open report, and each read is in the audit log.
- Leaving (`DELETE /creator/account`, or Meta's callbacks) archives the record and deletes contacts, prices, audience and the Instagram token. Callbacks are checked against `IG_APP_SECRET`.

### Creator links

`/creator-link/open` and `/creator-link/share` are the only routes that need no account and can change a creator. The key is random,
hashed in the database, sent only in request bodies, works once and lasts 14 days (`logic/creator-link.md`). Every link made and every answer is
in the audit log, without the values.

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

Links per analyst per day (default 500, Admin → Settings). Every link counts, so this also limits duplicate checks. Reaching it
raises one alert. Brands keep their existing unlocks-per-hour limits.

## Transport and headers

HTTPS only (HSTS). The API sends `Content-Security-Policy: default-src 'none'`, `X-Frame-Options: DENY`,
`X-Robots-Tag: noindex` and `Cache-Control: no-store`. The analyst and admin apps send a CSP limited to the site, the API
and Firebase. It still allows inline scripts (a `shortcut:` in `next.config.ts`, until nonces are added). Both apps are
`noindex` and blocked in `robots.txt`.

## Alerts

`views.alert()` writes `Alert: …` events: new-device sign-in, permission denied, daily limit reached, AI budget at 80% and 100%, a job that mostly failed. **No email is sent
yet**: connect a provider in that one function.

## Backups

Neon keeps point-in-time history (how far back depends on the plan). Before launch: test a restore once onto a branch, and decide
whether a daily encrypted dump to separate storage is also needed. Contacts are already encrypted inside any dump.

## Tests

`backend/tests/test_intake.py` (the brief's "Must be true" list) and `test_portal.py` (access rules) check raw API responses and the database, on a fresh
Postgres connected as a non-superuser.
