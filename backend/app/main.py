import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from sqlalchemy import text
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.config import CORS_ORIGINS, CREATOR_URL
from app.db import engine
from app.routers import account, admin, analyst, creator_inbox, creator_links, creator_portal, creator_requests, creators, deals, inbox, lists, live, lookups, me, planning, public, saved_searches, tracking


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Row-level security does nothing for a superuser or a BYPASSRLS role: say so loudly. See docs/security.md.
    try:
        with engine.connect() as c:
            if c.execute(text("select rolsuper or rolbypassrls from pg_roles where rolname = current_user")).scalar():
                logging.getLogger("uvicorn.error").error("SECURITY: the database role bypasses row-level security. Connect as creolytics_app.")
    except Exception:  # noqa: BLE001  A sleeping database mustn't stop start-up.
        pass
    yield


app = FastAPI(title="Creolytics API", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(CORSMiddleware, allow_origins=[*CORS_ORIGINS, CREATOR_URL], allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Authorization", "Content-Type"], max_age=600)


@app.middleware("http")
async def no_store(request: Request, call_next):
    response = await call_next(request)
    # Every response is per-account and may hold unlocked contacts: no browser, proxy or CDN may keep a copy.
    response.headers.setdefault("Cache-Control", "no-store")  # /plans opts in to caching; nothing else does.
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Robots-Tag"] = "noindex, nofollow"
    if request.url.path not in ("/docs", "/redoc"):  # The API returns JSON only; nothing in it may run or be framed.
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    return response


app.include_router(me.router)
app.include_router(creators.router)
app.include_router(saved_searches.router)
for r in (account, lists, analyst, admin, creator_inbox, creator_links, creator_requests, live, lookups, creator_portal, deals, inbox, public, tracking, planning):
    app.include_router(r.router)


@app.get("/health")
def health():
    # Doesn't touch the database: UptimeRobot pings this every 5 minutes, and a query would keep Neon awake all month.
    return {"ok": True}
