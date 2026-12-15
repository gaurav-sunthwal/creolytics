# Worklog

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
