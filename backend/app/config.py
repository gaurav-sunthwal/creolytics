import os

from dotenv import load_dotenv

# Local runs read backend/.env. Variables already set (as on Render) win over the file.
load_dotenv()

DATABASE_URL = os.environ["DATABASE_URL"]
FIREBASE_CREDENTIALS = os.environ.get("FIREBASE_CREDENTIALS", "")
CORS_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
DEV_AUTH = os.environ.get("DEV_AUTH") == "1"
# Staff (analyst, admin) must have signed in with an authenticator-app second factor. Off only for local dev.
REQUIRE_2FA = os.environ.get("REQUIRE_2FA", "1") == "1"
STAFF_IDLE_MINUTES = int(os.environ.get("STAFF_IDLE_MINUTES", "30"))
