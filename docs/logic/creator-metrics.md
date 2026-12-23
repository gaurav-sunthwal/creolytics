# Creator metrics

Code: `backend/app/metrics.py`. Inputs come only from the platform APIs. A number we can't work out stays empty (`null`), never 0 and never a guess.

## The window

1. Take every post the API returned and ignore the order it came in (pinned posts come first).
2. Keep videos and reels published in the last **90 days**, by their own publish date.
3. Leave out videos under **7 days** old: they are still collecting views. If fewer than 5 older ones exist, keep them all.
4. Sort newest first and keep the **12** newest.

Fewer than **5** posts in the window: no views or engagement, and screens say "Not enough recent posts". The same limit applies per metric: five videos with hidden likes give views but no engagement.

## Formulas

| Number | Formula |
| --- | --- |
| Median views | middle value of `views` in the window. The main number: one viral post can't move it much |
| Average views | sum of `views` ÷ number of posts with a view count. For reference; stored as `avg_reel_views` |
| Viral outlier | a post in the window with `views > 3 × median views`. Listed separately, still counted above |
| Engagement rate | per post `(likes + comments) ÷ followers × 100`, then the **median** over the window |
| Engagement by views | per post `(likes + comments) ÷ views × 100`, then the median |
| View range | 25th to 75th percentile of views in the window: what a typical video gets |
| Last posted | newest publish date of any post, photos included |
| Posts a week | posts in the last 60 days ÷ (60 ÷ 7), photos included. If the API's page doesn't reach back 60 days, it divides by the days the page does cover |
| Paid against normal | median views of paid videos and of the rest, over 90 days. Needs 3 of each |
| Not posting | last posted more than 30 days ago |

## Where each figure comes from

`metrics.basis` records it for every creator: `type` (measured here; creator_reported and estimated elsewhere), `source`, `sampleSize`
(posts used), `periodStart` and `periodEnd` (oldest and newest post used) and `fetchedAt`. Screens show the type and date beside a figure.

## Storage

One snapshot per creator per day (`creator_snapshots`), with the newest 25 posts' date, kind, views, likes, comments and whether they are ads. After changing a formula, run `uv run python -m app.jobs recalculate`.

## YouTube

- YouTube's developer policies restrict calculated metrics that YouTube hasn't approved. Engagement is off for YouTube (Admin → Settings). Median and average views are also calculated numbers: **get YouTube's approval before showing them to paying clients.**
- Statistics may not be kept more than 30 days without the channel owner's permission. The daily job deletes YouTube snapshots after 29 days, and archives a channel it couldn't refresh in that time, without its numbers.
