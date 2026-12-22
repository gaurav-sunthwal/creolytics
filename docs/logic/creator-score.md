# Creator score, audience check and report

Code: `backend/app/score.py`; shown at `/app/creator/<id>` (`frontend/src/components/client/creator-page.tsx`). Free: no AI and no extra platform calls. Uses posts from the last 90 days that the daily refresh already reads.
Posts under 7 days old are left out of the score, the audience check, formats and times: they are still collecting views and likes (`metrics.settled`).
They stay in when fewer than 4 older ones exist.

## Score (0 to 100)

| Part | Weight | Points |
| --- | --- | --- |
| Reactions | 30 | median of `(likes + comments) ÷ followers`, compared with what is usual for the size |
| Views | 30 | median reel views ÷ followers, compared with what is usual for the size |
| Audience check | 20 | 100, less 34 for each warning below |
| Steady results | 10 | 25th percentile of views ÷ median views; 0.8 or more is 100 |
| Active | 10 | posts a week; 3 or more is 100 |

Compared with usual: `65 + 17.5 × log2(times usual)`, kept within 0 to 100. So usual is 65, twice usual 82, half 48. A missing part is left out and the
other weights are shared. No reactions or no views means no score.

Usual values, with a straight line on a log scale between them:

| Followers | Reactions | Views ÷ followers |
| --- | --- | --- |
| 30,000 | 2.4% | 0.50 |
| 3 lakh | 1.4% | 0.30 |
| 30 lakh | 1.0% | 0.18 |
| 3 crore | 0.71% | 0.11 |

Reactions are our middle between two Indian samples that disagree: [Virev](https://virev.ai/blog/influencers-in-india) (1,538 creators: 3.28%, 1.92%, 1.16%) and
[Qolab](https://qolab.in/blog/instagram-engagement-rate-benchmarks-india-2026) (1,319 creators: 1.47%, 0.8%, 0.85%). Views are Virev's median reel views divided by
the middle of each size group; no source publishes that ratio. The 3 crore row is not measured: it continues the 3 lakh to 30 lakh line one
more step (reactions x0.71, views x0.6), so accounts above 30 lakh get the same checks instead of none. Only 37 creators above 10 lakh were measured, so big accounts are the least certain.
**Replace both tables with our own medians once we have about 50 creators per size.** Then run `uv run python -m app.jobs recalculate`.

## Audience check

How paid tools do it: [HypeAuditor](https://help.hypeauditor.com/en/articles/2221731-what-is-aqs-audience-quality-score-and-how-is-it-calculated) combines engagement,
follower type, growth and comment authenticity. Sorting followers into real and fake needs a list of followers. Official APIs don't give one, so **we never show a fake percentage**.
We look for the marks fakes leave on public numbers:

| Check | Warning when | Why |
| --- | --- | --- |
| Followers react | under a third of usual | Bought followers don't react. A third is about Qolab's bottom quarter |
| Followers watch | under a third of usual | Same, for views |
| Views lead to likes | under 1% or over 30% of viewers like | Paid promotion, or bought likes |
| Likes lead to comments | under 0.2 or over 20 comments per 100 likes | Bought likes, or giveaways and comment groups |
| Likes vary naturally | spread under 10% of the average, over 8 posts | Bought likes come in even amounts |
| Doesn't follow to get followed | follows over 2,000 | Follow-for-follow |
| No sudden follower jumps | 5% or more in a day | Needs 7 days of our own readings |

0 warnings: "No warning signs". 1: "1 thing to check". 2 or more: "Warning signs", and the campaign planner leaves them out. Fewer than 3 checks possible: not shown.
The limits are our own; [no source proves exact ones](https://www.getphyllo.com/post/fake-follower-detection). Seven well-known creators were used as a sanity check. They are signs, not proof.

## Report (after an unlock)

- **Views to expect:** 25th to 75th percentile of recent reels.
- **Fair price:** the market range in [estimates.md](estimates.md) × `views compared with usual`, kept between 0.5 and 1.5.
- **Views lately:** median of the newer half against the older half, with 8 or more reels. Said to be rising or falling from 25%.
- **Format and time of day:** by median likes and comments; at least 3 posts per format, 4 per part of the day.
- **Could suit, who watches, topics to be careful about:** from the AI call already made when a creator is added. Labelled as AI.
- **Posts, hashtags, accounts named:** their last 50 posts, from `creators.page`.
- **Averages by format, and on paid posts:** plain averages of views, likes, comments and `(likes + comments) ÷ followers` for reels, photos and carousels.
  Paid means the caption says so (`estimate.is_ad`), so unmarked ads are missed. Instagram gives views only for reels.
- **What they are like, who likely watches:** the AI's reading (`ai.insights`), in words only. It never gives percentages, because no official API says who follows someone else.
  Real numbers come only from the creator: see [creator-link.md](creator-link.md).
- **Growth:** today against a reading 25 to 35 days old. Our own daily readings for a year, one a week after 90 days. "Rising" from 8%. The follower graph starts at 7 readings, so one day's change doesn't look like a trend.

Free before an unlock: score, its parts, the audience result, "Could suit", and views and engagement next to what is usual for the size.

## YouTube

YouTube bans custom channel scores until it approves them ([policy guide](https://developers.google.com/youtube/terms/developer-policies-guide)). Approved apps may show scores and advise on sponsorship prices
([derived metrics policy](https://developers.google.com/youtube/terms/derived-metrics-policy)). Until then YouTube creators get plain facts only. After approval, turn on the YouTube engagement setting.
