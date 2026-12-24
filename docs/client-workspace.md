# Creolytics client workspace

## Design plan

A campaign manager should see which creator needs a reply, return to a shortlist, or find someone new in one step. Keep all existing client URLs. Keep the creator and public portals separate.

Use forest #2F594B for actions, deep green #10241D for emphasis, white #FFFFFF surfaces, soft mint #E6F0EC for selection and ink #141816 for text. Use Schibsted Grotesk throughout. Use left-aligned names and right-aligned numbers. Distinguish locked prices, missing data and estimates in words.

The old home page repeated the marketing lookup illustration above a row of totals. A replacement grid of totals would still hide the work. Prioritize replies and creator comparisons, keep real activity links compact, and put the public lookup in the box that opens the dashboard.

```
Workspace    | Search creators                         Credits   Alerts   Account
Dashboard    | Search box: look up a profile / search our creators
Creators     | Campaigns needing a reply, when present
             | Deals by stage          Shortlists, unlocks, requests
Campaigns    | Ready campaign briefs, by photo
             | Rising creators, by picture                         See all
             | New this week                                       Browse all
             | Creator          Audience       Views    Rate       Actions
Account      | ...
```

## Page review and changes to make

| Client screen | Existing friction | Plan |
| --- | --- | --- |
| Dashboard | Decorative banner takes up the first screen. No campaign tasks. Locked rates look missing. | Put active work and creator comparisons first. Open with one search box, show look-up results under it, and link directly to campaigns awaiting replies. |
| Discover | Two searches, long rows of saved filters, actions overlap prices, no mobile selection. | One search, collapsible saved searches, responsive columns, selectable mobile results. |
| Creator report and drawer | A deep link can dead-end when locked. The large report competes with returning to results. | Provide a clear route back, preserve the in-place profile, public preview and private sections. |
| Look up | A separate page and a pop-up did the same job. | Both removed on 24 Dec 2026. It lives on the dashboard only, and old links redirect there. |
| Unlocked | A wide contact spreadsheet is hard to use on phones. All prices say reel. | Search by handle, show platform-aware rates and keep protected contact actions accessible. |
| Shortlists (now a section of Campaigns) | List cards occupy comparison space and a missing rate can look free. | Use a compact list switcher and show the subtotal and coverage of known rates. |
| List requests (now under Shortlists) | Each item repeats the full timeline. Pending requests have no direct return. | Prioritize status, next action and decision notes. Keep history available on demand. |
| Plan a campaign (now Campaigns, Find creators) | Long category choices and a blank results area obscure the prerequisites. | Make categories searchable and show what the plan uses, with a route to eligible profiles. |
| Campaigns, briefs and deals | Actionable replies sit among closed work. Long forms lack context. | Filter by attention and lifecycle. Clarify creating, targeting and editing a campaign. Everything is on one page with five sections, and older addresses redirect to them. Ready briefs by occasion, product and goal fill in the new campaign form, and their blanks must be filled before posting. Preserve deal links. |
| Billing | Balance competes with the monthly price. A help box splits usage from invoices. | Lead with available credits, keep usage and invoices together and put help after them. |
| Settings | Owner identity can be confused with the signed-in member. Invites appear to send email. | Show the current user, seat availability, invitation instructions and confirm member removal. |

## Separate product work

1. **Team invitation delivery.** The existing invitation reserves access by email. Automated email, delivery status and resend need a delivery service.
2. **Campaign outcomes.** Collect attributed post results and spend by campaign before showing ROI. Channel averages are insufficient.
3. **Planning at scale.** The current planner checks up to 100 matches per chosen category. Move ranking to the server for larger pools.
4. **Invoice downloads.** The existing screen lists charges. Provide authenticated downloads once invoice files and tax details are available.

## Release checks

Test the shell, every route, empty states and representative populated lists with a disposable client. Check narrow layouts, keyboard access, search, list selection, campaign navigation and contact masking. Run unit tests, type checks, lint and a production build. Check payment, external lookup and invitation delivery separately before release.

## Local verification

The redesign covers all 11 client routes above. No additional dashboard page or new access level was introduced.

| Check | Result |
| --- | --- |
| Sample workspace | Opened the dashboard, Discover, public lookup form, direct report, unlocked list, shortlists, requests, planner, campaigns, billing and settings. Used a disposable database with fictional creators. |
| Creator discovery | Switched new and rising feeds and opened quick lookup. Checked the result table at 768, 1024, 1280 and 1440 pixels. Selected a creator at 375 pixels, added them to a shortlist and checked the updated count. |
| Paid data | Verified the mobile pricing section stays locked before unlock. Checked masked contact controls and an approved list at 375 pixels. |
| Campaigns | Generated a two-creator plan and opened campaign list, detail, create and edit views. Checked the empty reply queue. |
| Still to verify | Live sign-in, external social data, an actual creator negotiation, payment settlement and production deployment. No real messages or purchases were made. |
