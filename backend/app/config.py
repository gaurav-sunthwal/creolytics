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
# The client site, for links we send to creators.
SITE_URL = os.environ.get("SITE_URL", "http://localhost:3000" if DEV_AUTH else "https://www.creolytics.in").rstrip("/")
# The creator portal. Its /connect page is the redirect URL for Instagram Login, and Meta must have exactly the same address.
CREATOR_URL = os.environ.get("CREATOR_URL", "http://localhost:3003" if DEV_AUTH else "https://creators.creolytics.in").rstrip("/")
# Razorpay. Without all three, payments stay closed and the billing page says so.
RAZORPAY_KEY_ID = os.environ.get("RAZORPAY_KEY_ID", "")
RAZORPAY_KEY_SECRET = os.environ.get("RAZORPAY_KEY_SECRET", "")
RAZORPAY_WEBHOOK_SECRET = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "")
# WhatsApp alerts (docs/whatsapp.md). Without both, none are sent and the settings pages say they open soon.
WHATSAPP_TOKEN = os.environ.get("WHATSAPP_TOKEN", "")
WHATSAPP_PHONE_ID = os.environ.get("WHATSAPP_PHONE_ID", "")
