# Creolytics API

FastAPI + Neon Postgres + Firebase Auth. Deployed on Render (`render.yaml`); UptimeRobot pings `/health`.

## Run locally

```sh
cp .env.example .env            # fill in DATABASE_URL (a Neon branch, not production)
uv sync
uv run --env-file .env alembic upgrade head
node --no-warnings scripts/seed-data.ts 500 | uv run --env-file .env python -m app.seed
uv run fastapi dev             # reads .env itself; docs at http://localhost:8000/docs
```

With `DEV_AUTH=1`, call the API as a seeded user: `Authorization: Bearer dev:dev-client` (or `dev-analyst`, `dev-admin`).
The frontend does this for you when its `.env.local` has `NEXT_PUBLIC_API_URL=http://localhost:8000` and `NEXT_PUBLIC_DEV_AUTH=1`:
the role you pick on the demo sign-in page becomes the dev user.

## Tests

```sh
uv run pytest
```

The tests start their own throwaway Postgres (`pgserver`), run every migration on it as a non-superuser, and never touch
`.env`'s database. `tests/test_portal.py` holds one test per rule in the analyst portal's "Must be true" list.

## Schema changes

Edit `app/models.py`, then `uv run alembic revision --autogenerate -m "what changed"` and check the file it writes.

## Roles

- A first sign-in opens a new brand account (`client`) with 0 credits, and makes that person its Owner.
- A brand invites teammates in Settings; an invitee who signs in with that **verified** email joins the brand.
- An admin invites analysts; an invitee who signs in with that verified email becomes an analyst.
- Admins are set by hand: `update profiles set role = 'admin', client_id = null where email = '...';`
- Analyst invites expire after 48 hours; inviting again renews one. Analysts and admins must sign in with an authenticator app (2FA).

Analyst portal design and security: `../docs/analyst-portal.md`, `../docs/security.md`.

Credits only come from an admin (Admin → Clients → Add credits) until Razorpay is connected; top-up and plan change return 503.
