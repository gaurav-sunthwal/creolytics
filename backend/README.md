# Creolytics API

FastAPI + Neon Postgres + Firebase Auth. Deployed on Heroku (app `creolytics-api`, Europe, `Procfile`), which does not deploy on a GitHub push. The earlier Render service (`render.yaml`) is suspended.

## Run locally

```sh
cp .env.example .env            # API keys; DATABASE_URL is not used by the command below
uv sync
uv run python -m scripts.dev    # http://localhost:8000, docs at /docs
```

This uses a local test database in `backend/.local-db`, with no sample data. What you add stays between runs; delete the
folder to start again. The `TEST_*` logins from `.env` work in the analyst and admin apps. Starting `uvicorn` or `fastapi dev` directly uses the `DATABASE_URL` in `.env` instead.

The apps sign in through Firebase, also locally. Set `NEXT_PUBLIC_API_URL=http://localhost:8000` and the `NEXT_PUBLIC_FIREBASE_*` keys in each app's `.env.local`.
With `DEV_AUTH=1` a script can call the API as any profile in the database: `Authorization: Bearer dev:<uid>`. The tests use this.

## Tests

```sh
uv run pytest
```

The tests start their own throwaway Postgres (`pgserver`), run every migration on it as a non-superuser, and never touch
`.env`'s database. `tests/test_intake.py` holds one test per rule in the analyst portal's "Must be true" list.

## Schema changes

Edit `app/models.py`, then `uv run alembic revision --autogenerate -m "what changed"` and check the file it writes.

## Roles

- A first sign-in opens a new brand account (`client`) with 0 credits, and makes that person its Owner.
- A new brand has `needs_setup` on until `POST /account/setup` saves the person's role (and phone, after Google). The client portal sends them to that page until then.
- A brand invites teammates in Settings; an invitee who signs in with that **verified** email joins the brand.
- An admin invites analysts; an invitee who signs in with that verified email becomes an analyst.
- Admins are set by hand: `update profiles set role = 'admin', client_id = null where email = '...';`
- Analyst invites expire after 48 hours; inviting again renews one. Analysts and admins must sign in with an authenticator app (2FA).

Analyst portal design and security: `../docs/analyst-portal.md`, `../docs/security.md`.

Credits only come from an admin (Admin → Clients → Add credits) until Razorpay is connected; top-up and plan change return 503.
