import os

from dotenv import load_dotenv

# Local runs read backend/.env. Variables already set (as on Render) win over the file.
load_dotenv()

DATABASE_URL = os.environ["DATABASE_URL"]
FIREBASE_CREDENTIALS = os.environ.get("FIREBASE_CREDENTIALS", "")
CORS_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
DEV_AUTH = os.environ.get("DEV_AUTH") == "1"
