# Campaign report

What a brand sees under **Results** on a campaign, and on a read-only shared link.

## Numbers

- **Spend**: agreed fees of creators who agreed, posted or finished.
- **Views, likes, comments**: each delivered post's latest public numbers, matched by its link to the creator's last refresh. Shares and saves are not public, so engagement says which counts it includes.
- **Cost per engagement / per view / per 1,000 views**: spend divided by the total. A dash when the bottom number is 0 or unknown.
  Video spend is split evenly across a creator's posts (shortcut: no per-post fee yet).
- **Clicks**: visits to the creator's tracked link, without known bots. **Visitors**: distinct people per day, from a salted hash of address and device that changes daily; we never store the address.
- **Orders**: orders the brand reports against a link. The same order number twice counts once. Returned orders are left out of the value.
- **Return on spend**: order value divided by spend.

## Links

A tracked link sends people to the brand's page with `utm_source=creolytics`, `utm_medium=influencer`, the campaign and the creator. Tags the brand already put on the page are kept. Only `https` and `http` pages are accepted.

## Sharing

A shared link works for 1 to 90 days. Only a hash of its key is stored, the key sits after `#` so it never reaches a server log, and the brand's own link destinations are removed from the shared copy.
