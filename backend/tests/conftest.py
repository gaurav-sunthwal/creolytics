"""Starts a throwaway Postgres (pgserver), runs the migrations on it as a non-superuser, and points the app at it.

Superusers bypass row-level security, so the app's role here is an ordinary one, as it must be in production.
"""

import base64
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import pgserver

_dir = tempfile.mkdtemp(prefix="creolytics-test-")
_srv = pgserver.get_server(_dir, cleanup_mode="stop")
_srv.psql("CREATE ROLE app LOGIN NOSUPERUSER NOBYPASSRLS;")
_srv.psql("CREATE DATABASE creolytics OWNER app;")

os.environ.update(
    DATABASE_URL=f"postgresql+psycopg://app@/creolytics?host={_dir}",
    CONTACT_KEY=base64.b64encode(os.urandom(32)).decode(),
    BLIND_INDEX_KEY=base64.b64encode(os.urandom(32)).decode(),
    DEV_AUTH="1",
    CORS_ORIGINS="http://test",
    WHATSAPP_TOKEN="",  # Set and empty, so real keys in .env can't send anything from a test.
)
os.environ.pop("META_ACCESS_TOKEN", None)
os.environ.pop("META_IG_USER_ID", None)

backend = Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=backend, check=True, env=os.environ)
