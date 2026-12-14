from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.config import CORS_ORIGINS
from app.routers import account, admin, analyst, creators, lists, me, saved_searches

app = FastAPI(title="Creolytics API")
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Authorization", "Content-Type"], max_age=600)


@app.middleware("http")
async def no_store(request: Request, call_next):
    response = await call_next(request)
    # Every response is per-account and may hold unlocked contacts: no browser, proxy or CDN may keep a copy.
    response.headers.setdefault("Cache-Control", "no-store")  # /plans opts in to caching; nothing else does.
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


app.include_router(me.router)
app.include_router(creators.router)
app.include_router(saved_searches.router)
for r in (account, lists, analyst, admin):
    app.include_router(r.router)


@app.get("/health")
def health():
    # Doesn't touch the database: UptimeRobot pings this every 5 minutes, and a query would keep Neon awake all month.
    return {"ok": True}
