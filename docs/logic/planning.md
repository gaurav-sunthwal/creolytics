# Planning, reports and trends

Formulas in `app/planning.py`. Every answer is limited to the signed-in brand; numbers drawn from all brands (fair price, track record, trends) never name another brand.

## Campaign plan

- A campaign can hold several shortlists. Each list shows creators, listed fees, typical views, average fit and clashes.
- **Typical views**: the creator's 25th to 75th percentile of recent video views, times the campaign's video posts. Stories are not forecast. Creators with too few videos are counted as missing, not as zero.
- **Brand fit, 0 to 100**: audience 30 (their city and languages; audience breakdowns are only on connected accounts), category 25 (half for a matching niche), budget 15 (half up to 25% over), score 15, no clash 15. A part with nothing to go on is dropped and the rest scaled back to 100. Any clash makes fit 0.
- **Clash**: a post tagging a named competitor in the last 90 days (lasts 90 days from that post), a competitor named in the creator's own commitments, or a campaign category they decline. Post links show only after an unlock.
- **Fair price**: the 25th to 75th percentile of agreed fees per 1,000 typical views across Creolytics. Shown from 10 agreed deals.
- **Track record**: finished deals, the share finished by the campaign's go-live date, and how many brands came back.
- **Offers sent**: brand offers, how many the creator opened, answered, accepted or declined.
- **By language and city tier**: the plan's creators, fees and typical views split for regional planning.

## Combined results

All campaigns by month, category, creator size or campaign. Creators are counted once per group.

## Credits by person

Each unlock records who spent the credit. The account owner can set a monthly limit per person; past it, unlocks stop with a message. Unlocks before 22 Dec 2026 show as earlier unlocks.

## Notes

Tags, who looks after the creator, a rating 1 to 5, a note and the brand's own fields. A CSV import saves good rows and lists bad lines with the reason.

## AI

- **Scout**: the database finds up to 30 creators that pass the filters; the AI only orders them for the brief, with one reason each. Without AI they stay in score order.
- **Reading**: unlocked creators only. Each sentence must link to real posts of theirs or it is dropped. Kept 30 days. Both count against the month's AI budget.
- Comment analysis is not built: the platform APIs we use don't give comment text.

## Trends

- A category's trends open at 50 live creators, so a few accounts can't pass for a trend.
- **Campaign ideas**: a brand and hashtag used by 5 or more creators within 45 days.
- **Competitors**: up to 5 brand handles; creators, posts, paid posts and share of posts over 90 days, and creators shared between them. Only the posts we have read.
- Festival reports wait for a year of posts: we keep each creator's latest 50.
