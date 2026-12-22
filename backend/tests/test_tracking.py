"""Tracked links, orders and the campaign report."""

import uuid
from datetime import date, datetime, timezone

from app import reports
from app.db import SessionLocal
from app.models import Creator, Deal, LinkClick
from tests.test_creator_portal import call, campaign
from tests.test_portal import as_, http, people  # noqa: F401


def test_ratios_show_a_dash_for_a_missing_bottom():
    s = reports.summary(10_000, [{"views": 4_000, "likes": 300, "comments": 20, "video": True}, {"views": None, "likes": 80, "comments": 0, "video": False}],
                        [{"value": 3_000, "returned": False}, {"value": 900, "returned": True}])
    assert (s["engagement"], s["engagementCounts"], s["costPerEngagement"]) == (400, ["likes", "comments"], 25.0)
    assert (s["costPer1000Views"], s["orders"], s["orderValue"], s["costPerOrder"], s["returnOnSpend"]) == (1250.0, 1, 3_000, 10_000.0, 0.3)
    empty = reports.summary(5_000, [], [])
    assert empty["costPerView"] is None and empty["costPerOrder"] is None and empty["returnOnSpend"] is None


def test_links_are_safe_and_visitors_anonymous():
    assert reports.safe_destination("https://shop.example/p?x=1") and not reports.safe_destination("javascript:alert(1)") and not reports.safe_destination("ftp://x")
    assert reports.with_utm("https://shop.example/p?utm_source=mine", "c1", "riddhi") == "https://shop.example/p?utm_source=mine&utm_medium=influencer&utm_campaign=c1&utm_content=riddhi"
    a = reports.visitor("k", date(2026, 12, 1), "1.2.3.4", "phone")
    assert a == reports.visitor("k", date(2026, 12, 1), "1.2.3.4", "phone") != reports.visitor("k", date(2026, 12, 2), "1.2.3.4", "phone")
    assert "1.2.3.4" not in a


def test_campaign_report_from_link_to_order():
    c = campaign(status="private")["id"]
    cid, url = f"t_{uuid.uuid4().hex[:8]}", "https://www.instagram.com/reel/abc/"
    with SessionLocal() as db:
        db.add(Creator(id=cid, handle=cid, name="Riddhi", category="Fashion", verified_by="Asha", status="live", followers=50_000,
                       page={"bio": "", "posts": [{"url": url, "views": 20_000, "likes": 900, "comments": 100}]}))
        db.flush()
        db.add(Deal(id=f"d_{cid}", campaign_id=c, client_id="CL-T", creator_id=cid, started_by="brand", status="posted", turn="brand", price=10_000, post_urls=[url]))
        db.commit()
    assert http.post(f"/campaigns/{c}/links", headers=as_("cl"), json={"dealId": f"d_{cid}", "destination": "javascript:x"}).status_code == 422
    link = call("POST", f"/campaigns/{c}/links", "cl", dealId=f"d_{cid}", destination="https://shop.example/saree")
    for agent in ("Mozilla/5.0 (iPhone)", "Mozilla/5.0 (iPhone)", "facebookexternalhit/1.1"):
        r = http.get(f"/r/{link['code']}", headers={"User-Agent": agent}, follow_redirects=False)
        assert r.status_code == 302 and r.headers["location"].startswith("https://shop.example/saree?utm_source=creolytics")
    for _ in range(2):  # The same order twice is one order.
        assert http.post(f"/campaigns/{c}/orders", headers=as_("cl"), json={"code": link["code"], "orderRef": "A1", "value": 4_000, "occurredAt": datetime.now(timezone.utc).isoformat()}).status_code == 204
    rep = call("GET", f"/campaigns/{c}/report", "cl")
    row = rep["creators"][0]
    assert (row["clicks"], row["visitors"], row["orders"], row["views"], row["postsDelivered"]) == (2, 1, 1, 20_000, 1)
    assert (rep["total"]["costPer1000Views"], rep["total"]["returnOnSpend"]) == (500.0, 0.4)
    with SessionLocal() as db:
        assert all(len(x.visitor) == 32 for x in db.query(LinkClick).filter(LinkClick.code == link["code"]))
    assert http.get(f"/campaigns/{c}/report", headers=as_("an1")).status_code in (401, 403, 404)  # Not this brand.
    token = call("POST", f"/campaigns/{c}/report/share", "cl", days=1)["token"]
    shared = http.get(f"/shared/reports/{token}").json()
    assert shared["total"]["orders"] == 1 and shared["creators"][0]["link"] is None
    assert http.get("/shared/reports/wrong").status_code == 404
