# Plan a campaign

Code: `frontend/src/lib/plan.ts`. No AI and no credits used.

1. Take live creators in the chosen categories (up to 3), language and city, whose price fits the budget. At most 100 per category.
2. Leave out anyone without a price or views, or with two or more warning signs in the [audience check](creator-score.md).
3. Usual views = median views of recent videos, or the average if there is no median.
4. Value = usual views ÷ price. For installs and sales, multiplied by `engagement ÷ the middle engagement of the group`. Unknown engagement counts as the middle.
5. Pick from the best value down while the budget lasts: at most 8 creators, none above half the budget. If that gives 0 or 1 creator, the half rule is dropped.

Cost per 1,000 views = price ÷ usual views × 1,000.

We never forecast installs or sales: that depends on the product, and we have no data for it.

## Tracking link

Code: `frontend/src/lib/outreach.ts`. Adds `utm_source`, `utm_medium=creator`, `utm_campaign=creolytics` and `utm_content=<handle>`. On a Google Play
link they go inside `referrer`, where Play reads them. Apple's App Store needs the owner's own provider token, so those links can't be tracked this way.

## Ads compared with other videos

`metrics.ads_against_rest`: median views of videos from the last 90 days whose caption marks them as an ad, next to the median of the rest. Needs at least 2 ads and 3 others.
