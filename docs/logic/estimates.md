# Estimates for what platforms don't share

Code: `backend/app/estimate.py`, plus three fields in the one AI call made when a creator is added (`classify.py`).

Every filled field is listed in `creators.estimated` until a person changes it. Analysts see "Estimate" on the form, clients see
"Est." before the rate. Estimated rates are left out of the client's rate comparison.

| Field | How it is filled | AI cost |
| --- | --- | --- |
| Reel, story, post, YouTube video rates | Table by followers (below) | None |
| Payment types | "Paid" for everyone above our minimum; commission and barter when their captions mention a code or a gift | None |
| Past brand collaborations | A rule finds posts marked as ads or with a discount code. The AI names the brand in each; we keep it only if that caption really contains the name, and link the post | Same call |
| City, state, gender | From the profile, or widely published facts about a well-known person. Never from a name alone. Marked as an estimate unless the place is in their own words | Same call |
| Consent | **Never filled.** It is a record of what the creator agreed to | None |

## Rate table (INR, low to high)

| Followers | Reel | YouTube video |
| --- | --- | --- |
| 10,000 | 6,000 to 15,000 | 15,000 to 30,000 |
| 1 lakh | 35,000 to 80,000 | 60,000 to 1.2 lakh |
| 5 lakh | 1.5 to 3.5 lakh | 1.5 to 3.5 lakh |
| 20 lakh | 5 to 12 lakh | 4 to 8 lakh |
| 1 crore and above | 10 to 25 lakh | 8 to 12 lakh |

Between two rows: `low = a × (b ÷ a)^t`, where `t = ln(followers ÷ row) ÷ ln(next row ÷ row)`. Rounded to two significant figures.
Story = 0.3 × reel, post = 0.5 × reel. The single rate brands filter on is the middle of an estimate, or the starting price of a real rate.
The daily job updates rates that are still estimates as followers change. A typed rate is never touched.

The rows are our own reading of these published ranges, which disagree by 2 times or more. The story and post shares are our assumption,
checked only against upGrowth's reel, story and post bundle (1.6 to 2 times the reel price). Check the table twice a year.

- Reels: [Grynow](https://www.grynow.in/blog/influencer-marketing-cost-in-india.html), [upGrowth](https://upgrowth.in/influencer-marketing-pricing-india-2026/),
  [Ticktime Media](https://ticktime.media/blogs/influencer-rate-card-india-2026-instagram-reel-story-youtube-video-pricing), [Kofluence 2025 report](https://www.kofluence.com/2025-influencer-marketing-report-sneak-peek/)
- YouTube: Ticktime Media, Grynow, [Boss Wallah](https://bosswallah.com/blog/creator-hub/youtube-sponsorship-rates-2026-why-some-creators-get-paid-10x-more/)

## Why no RAG or embeddings

The price data is five rows, so a lookup gives the same answer for free. Embeddings would add a paid call and a vector index per creator.
Once about 30 creators per category have real rates, use the median of similar creators in our own database instead of this table.

## Paid posts

Code: `paid_confidence` in `backend/app/estimate.py`. Strongest evidence first:

| Evidence | Confidence |
| --- | --- |
| The platform's own paid-partnership label | 1.0 (not in the data Business Discovery gives us) |
| `#ad`, `#sponsored`, `#paidpartnership`, `#collab`, "paid partnership", "sponsored by" or "in partnership with", with a brand tag | 0.8 |
| The same words without a tag, or a brand tag with a discount code or a "link in bio" offer | 0.5 |
| A brand tag alone: a mention, never paid | 0.2 |

A post counts as paid only at 0.8 or more. Each stored post keeps its confidence (`paid`). Corrections by creators and admins are still to come.
