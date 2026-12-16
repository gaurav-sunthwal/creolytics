# The creator's own link

Instagram and YouTube don't give us a creator's price, or the age, gender and cities of their audience. Only the creator can.
An analyst or admin makes a link, sends it, and the creator fills in a short page without an account.

Code: `backend/app/routers/creator_links.py`, page `frontend/src/app/share`, staff panel `components/creator-link.tsx`.

## The link

- `SITE_URL/share#<key>`. The key is random (256 bits) and sits after the `#`, so browsers don't send it to a server. The API gets it
  in the request body. The database keeps only its SHA-256 hash.
- Open for 14 days, works once, and making a new link stops the older ones.
- An analyst can make one only for creators they added. Nobody can for a rejected or archived creator.
- Missing, used and expired links all get the same 410 answer. Never 401: that would sign out someone logged in to the app.
- The page shows only the name, handle and platform. Never our score, our estimates or the contacts we hold.

## What an answer changes

| They give | We save |
|---|---|
| Price (reel and story, or a YouTube video) | `rate_card` with that exact price, and it's no longer marked as an estimate |
| Audience (women, men, ages, up to 5 cities) | `creators.shared.audience` |
| Email or phone, optional | Encrypted like every contact, source `creator` |
| The tick to agree, required | `consent`, with the date |

A price or some audience numbers are required. Each group of percentages may add up to 102, because the apps round them.
An answer with only a price keeps the audience from an earlier answer, and the other way round.

## What clients see

- Before an unlock: the price, "Confirmed by the creator", and that audience numbers exist. Not the numbers.
- After an unlock: the numbers, with the date and "We haven't checked these numbers". They replace the AI's guess of who watches.
- "Confirmed by the creator" goes away when someone types another price (`rules.for_client`).

## Limits

- We don't check that the person who opens the link owns the account. Staff must send it only to the official account or the email on
  the profile; the panel says so.
- The numbers are the creator's word. They don't change the score.
