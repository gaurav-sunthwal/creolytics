# Adding a creator from a link

Code: `backend/app/intake.py`, `classify.py`, `platforms/`, `jobs.py`. Limits below are the defaults; all are in Admin → Settings.

Order of checks. The first one that fails stops the link, and nothing is saved:

1. The link is a profile link on the picked platform.
2. Not a duplicate: same handle or platform id on this platform, in any status. A rejected creator counts, so it can't be added again.
   Also refused if another analyst has claimed the handle in Leads (claims last 7 days).
3. The official API returns public data. Instagram gives the same answer for missing, private and personal accounts, so we can't say which.
4. The minimum followers or subscribers, if an admin has set one. It is off (0) by default. When it is on, a hidden subscriber count is refused.
5. A post in the last 30 days.
6. The AI picks a category (below).
7. That category has room on that platform. The count and the save share one lock, so two analysts can't both take the last place.

## Who goes live without a check

Live straight away: the AI picked a category from the list with confidence of at least 0.6 and says it isn't a brand account.

Waits in Admin → Approvals: confidence under 0.6, no category, possible brand account, AI not set up, AI error, or AI budget used up. A waiting creator takes no place in a quota until it has a category: from the analyst's edit or the admin's approval. The quota is checked again then. The analyst is told an admin will check it.

Admins get up to 5 random creators per analyst per day to spot-check.

## AI

- Sent: name, bio and the last 12 captions plus up to 8 that are ads, after removing links, email addresses and any run of 8 or more digits (`classify.redact`). The handle, numbers and contacts are never sent.
- Runs once when a creator is added and again about monthly. If the first model is busy, `FALLBACK_MODEL` is asked. If both fail, the creator is saved and
  the daily `classify` job fills the empty fields later. The job only flags "AI now suggests X"; it never moves a creator.
- Cost = input tokens × input price + output tokens × output price. **The default prices (₹30 and ₹150 a million) are our estimate; check Google's price list.** Alerts at 80% and 100% of the monthly cap; at 100% calls stop.
- Google may use text sent on Gemini's free tier to improve its products. Use a paid key to avoid that.

## Keeping it fresh

`.github/workflows/refresh.yml` runs `refresh` and then `classify` every 4 hours. Creators read in the last 20 hours are skipped, so each is read about once a day, and a run
stopped by Meta's hourly limit is carried on by the next one. `classify` reads the page stored by `refresh`, so it makes no platform calls. If a platform refuses our
app or key, the run stops for that platform, the old numbers stay, and the admin gets an alert.

## Contacts

Code: `backend/app/public_contacts.py`. Free: no AI, at most two more official API calls per creator. It looks in:

1. Their bio: email, Indian mobile, WhatsApp link.
2. Their video descriptions: an email repeated under at least 2 videos, close to words like "business enquiries". A one-off is often a sponsor's.
3. Their other profile (Instagram or YouTube), only if their own bio links to it, or an Instagram link with the channel's own name is under at least half their videos.
4. Their manager: "Managed by @name" gives the manager's name, and the email and phone in that account's own bio.

Meta limits us per hour by calls and by time. In testing (15 Dec 2026) it stopped us after roughly 70 profile reads of 50 posts; we now read 25
posts (50 for someone who posts more than 25 times in 90 days), and only the bio for managers. At the limit the analyst is told to try again in an hour.

We don't open websites or link pages such as Linktree (that would be scraping); the form links to them so a person can look.
Everything found is stored encrypted with the source `bio`. Admins see it masked. Clients can unlock it (owner's decision, 15 Dec 2026), but not when all
we have is a manager's name. If only the manager's email or phone is known, the client is told it is the manager's.
