# Quality flags

Warnings shown to the reviewer. They never block a submit. Computed at submit in `backend/app/creator_input.py`
(`quality_flags`); thresholds are in Admin → Settings → Analyst portal.

| Flag | When | Default |
| --- | --- | --- |
| Stats unavailable | Business Discovery returned no data (personal or private account, or the API isn't set up) | |
| Under N followers | followers < `minFollowers` | 5,000 |
| Engagement unusually low | engagement < `minEngagement` % | 0.5% |
| Engagement unusually high, possible bought followers | engagement > `maxEngagement` % | 15% |
| A contact's source is "other" | any contact's source is `other` | |
| Creator did not agree to be listed | consent answer is No | |

Engagement = average (likes + comments) of the last 12 posts ÷ followers × 100. Under about 1% is typical of large or
inactive accounts; very high rates on small accounts often come from engagement pods or bought likes. These defaults are
starting points: tune them once there are a few hundred reviewed entries.

A possible duplicate (another record shares the handle or a contact) is shown separately in the review queue.
