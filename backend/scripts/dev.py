"""Runs the API on port 8000 with a local test database, never the one in .env.

    uv run python -m scripts.dev

It starts with no sample data. What you add stays in backend/.local-db between runs; delete that folder to start again.
"""

import os
import subprocess
import sys
from pathlib import Path

import pgserver
import uvicorn

BACKEND = Path(__file__).resolve().parent.parent
DATA = BACKEND / ".local-db"


def main() -> None:
    os.chdir(BACKEND)
    server = pgserver.get_server(DATA, cleanup_mode="stop")
    if "app" not in server.psql("SELECT rolname FROM pg_roles WHERE rolname = 'app'").split():
        # An ordinary role, as in production: superusers bypass row-level security.
        server.psql("CREATE ROLE app LOGIN NOSUPERUSER NOBYPASSRLS;")
    if "creolytics" not in server.psql("SELECT datname FROM pg_database").split():
        server.psql("CREATE DATABASE creolytics OWNER app;")
    # Set before the app loads .env, so this address wins over the one in the file.
    os.environ["DATABASE_URL"] = f"postgresql+psycopg://app@/creolytics?host={DATA}"
    os.environ["DEV_AUTH"] = "1"
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], check=True)

    from sqlalchemy import text

    from app.db import engine

    with engine.connect() as db:
        empty = not db.scalar(text("SELECT count(*) FROM settings"))
    if empty:
        settings = subprocess.run(["node", "--no-warnings", "scripts/seed-data.ts", "0"], check=True, capture_output=True).stdout
        subprocess.run([sys.executable, "-m", "app.seed"], input=settings, check=True)
    if os.environ.get("TEST_ANALYST_EMAIL"):
        from scripts.create_test_staff import main as add_test_logins

        try:
            add_test_logins(reset=False)
        except Exception as e:  # Offline, or no Firebase key: the API still works.
            print(f"Test logins not added: {e}")
    engine.dispose()
    # There is no scheduler here, so the daily refresh runs at start. It skips creators read in the last 20 hours.
    subprocess.Popen([sys.executable, "-m", "app.jobs", "refresh"])
    uvicorn.run("app.main:app", port=8000, reload=True, reload_dirs=["app"], timeout_graceful_shutdown=3)


if __name__ == "__main__":
    main()
