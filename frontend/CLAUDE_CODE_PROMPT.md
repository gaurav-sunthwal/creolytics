# Build: CreatorBase — Frontend (production-quality, mock data)

You are building the complete frontend of a professional SaaS web app. **No backend yet.** All data is mock data, and all actions work in the browser using local state and localStorage. Build it so a real backend can be plugged in later without rewriting the UI.

Read this whole file before starting. Also read `DESIGN.md` in this folder and follow it for every screen.

---

## 0. How to work

1. First, open https://www.modash.io and study it (layout, spacing, navbar, hero, sections, FAQ, footer, app screenshots). Also look at https://hypeauditor.com (quality score, trust section) and https://influencers.club (tabbed feature section). Summarise in 10 bullets what you'll reuse. **Don't copy their logos, brand colours, text or images.** Use our own tokens from DESIGN.md.
2. Show me the sitemap, folder structure and component list. Then build in the phases in section 9.
3. After each phase, run `npm run build`, fix every error and warning, and tell me what's done.

---

## 1. Product

**CreatorBase** (working name; keep it in `config/site.ts` so it can be renamed in one place) is India's human-verified creator database.

- In-house **analysts** find Instagram creators, DM them, and add each profile link plus real details (contact, rates per reel and story, category, city, languages).
- The system pulls public stats from the profile link: followers, posts, average reel views, engagement rate.
- **Brands and agencies** pay a monthly subscription to search the database and unlock creators with credits.
- Data is protected. There is no bulk download, every list request needs **maker-checker approval** by an admin, client views are **watermarked**, and every action is **audit-logged**.

**Positioning (use this across the site):** "Real rates. Real followers. Verified by humans. Priced for Indian brands."

**What we fix that competitors get wrong:**

| Problem | Our answer |
|---|---|
| Too expensive for small brands | INR pricing, credits, all filters on every plan |
| Inaccurate data | Human-verified, with a "Last verified" date |
| Fake followers | Fake-follower % and quality score on every creator |
| No pricing benchmarks | Real reel and story rates, plus category rate benchmarks |
| Same creators every time | Rising creators and "New this week" |
| Slow, cluttered tools | Fast, minimal UI |
| Built for global, not India | Indian cities, tier-2 filters, regional languages, ₹ |

---

## 2. Tech stack

- Next.js 15 (App Router) + TypeScript (strict)
- Tailwind CSS + shadcn/ui + Lucide icons
- Recharts for charts
- Framer Motion for subtle motion only
- Zustand (or React Context) + localStorage for mock state
- react-hook-form + zod for forms
- Fonts: Geist and Geist Mono (via `next/font`)
- Deploys to Vercel with zero config

**Architecture for the future backend:**
- All data access goes through `lib/services/*.ts` (for example `creatorService.search(filters)`), which returns Promises. Today they read and write mock data with a 300–600ms fake delay. Later we swap them for API calls.
- Types live in `types/` (Creator, Client, Analyst, ListRequest, AuditEvent, Plan, and so on).
- Mock data lives in `data/mock/*.ts`.

---

## 3. Mock data

Generate realistic Indian data. Don't use real people's names or photos.

- **120 creators.** Fields: id, name, handle, avatar, category (Fashion, Beauty, Food, Tech, Travel, Fitness, Finance, Comedy, Parenting, Gaming, Education, Lifestyle), city (Mumbai, Delhi, Bengaluru, Pune, Hyderabad, Chennai, Kolkata, Ahmedabad, Jaipur, Indore, Lucknow, Kochi, Chandigarh, Surat), tier (Metro or Tier 2), languages (Hindi, English, Marathi, Tamil, Telugu, Bengali, Kannada, Malayalam, Gujarati, Punjabi), gender, followers (5K–2M), posts, avgReelViews, engagementRate, fakeFollowerPct, qualityScore (0–100), followerGrowth30d, ratePerReel (₹), ratePerStory (₹), email, phone, verifiedBy (analyst), lastVerifiedAt, status (live, pending, rejected), isRising, addedAt, and 6 recent post stats.
- **8 clients** (brands and agencies) with plan, credits, seats and usage.
- **5 analysts** with entry counts.
- **List requests** in pending, approved and rejected states.
- **About 200 audit events.**

---

## 4. Images and visuals

- **No stock photos of people and no real creators' photos.**
- **Avatars:** generated initials avatars with soft pastel backgrounds picked from the name. Alternatively, local abstract SVG avatars.
- **Product visuals (the most important images):** build the hero and feature "screenshots" as real React components rendered inside a framed browser or app card, not image files. Examples: search bar with filters, creator table, quality score card, approval queue, creator profile card. This is how Modash-style sites look premium.
- **Icons:** Lucide outline icons only. No emojis.
- **Logo:** a simple wordmark plus a geometric mark, built in SVG.
- **Logo strip:** generic placeholder brand wordmarks in grey, labelled in code as placeholders to replace with real clients later. No real company logos.
- **Open Graph image:** generate one at `app/opengraph-image.tsx`.
- No gradient blobs, glows or AI-style illustrations.

---

## 5. Public website (marketing)

### Global
- Sticky navbar: logo, links (Product, Free tools, Pricing, For agencies, FAQ), "Log in", and a "Book a demo" button. Mobile hamburger with a slide-down menu.
- Footer: 4 columns (Product, Free tools, Company, Legal), a social icons row, "Made in India", and ©.

### Landing page (`/`), in this order
1. **Hero:** eyebrow pill ("Human-verified creator data for Indian brands"). Headline "Find the right creators. Verified by people, not bots." One-line subhead. Buttons: "Start free trial" (primary) and "Book a demo" (secondary). Small note: "No card required · 10 free unlocks". Below that, a large framed **interactive product preview**: search input, filter pills and a creator table (6 rows) with quality badges and locked contacts. Hovering a row highlights it.
2. **Logo strip:** "Trusted by growing Indian brands" with placeholder wordmarks.
3. **Problem → solution:** three short stats-free problem cards (fake followers, unknown rates, outdated data), each with our answer.
4. **Feature tabs (influencers.club style):** Discover, Verify, Shortlist, Approve. Each tab has a heading, 3 bullets and a live UI mockup component.
5. **"What you see on every creator":** a large creator profile card mockup with callouts: quality score, fake-follower %, real rates, last verified, growth.
6. **How it works:** 3 numbered steps.
7. **Rate benchmarks teaser:** a small table showing average reel rate by follower tier for one category (mock), plus a link to the free tool.
8. **Security (dark section):** 6 points: maker-checker approvals, no bulk export, traceable watermarks, role-based access, full audit log, abuse detection.
9. **For brands / for agencies:** two cards with separate calls to action.
10. **Testimonials:** 3 cards, clearly marked as placeholders in code (`// TODO real testimonials`).
11. **Pricing preview:** 3 plans, plus a link to the full pricing page.
12. **FAQ accordion:** 8 questions (data source, accuracy, fake followers, download policy, approval time, platforms, refunds, data privacy).
13. **Final call to action:** a soft accent panel with "Book a demo".

### Other public pages
- `/pricing`: monthly or yearly toggle (yearly: 2 months free). Plans: Starter, Growth (most popular) and Agency (custom), with `₹[PRICE]` placeholders in config. Credit top-up packs. Full feature comparison table. FAQ.
- `/free-tools`: grid of tools.
- `/free-tools/reel-rate-calculator`: inputs for followers, average views, category and city tier. Outputs an estimated ₹ range per reel and per story, with a mock formula, a "See real rates from verified creators" call to action, and gated "Unlock full report".
- `/free-tools/engagement-calculator`: enter a handle, which returns mock engagement, average likes, a benchmark comparison and a sign-up call to action.
- `/free-tools/fake-follower-check`: enter a handle, which returns a mock fake-follower % gauge, quality score and red flags. Results are blurred after the first 3 lines, with a "Sign up to see full report" prompt.
- `/agencies`: landing page for agencies (multi-brand workspaces, bulk shortlists, priority approvals).
- `/about`, `/contact` (form with validation and a success state), `/book-demo` (form with a date picker), `/privacy`, `/terms`.
- `/login`, `/signup`, `/forgot-password`: clean auth screens. Signup has a brand/agency choice and a company name. All of these are mocked.
- **Demo login:** on `/login`, show three "Continue as" buttons for Client, Analyst and Admin, so I can demo every role instantly.
- 404 page.
- SEO: metadata per page, sitemap.xml, robots.txt.

---

## 6. Client app (`/app`)

Layout: left sidebar (Discover, Shortlists, List requests, Unlocked, Billing, Settings) and a top bar (search, credits balance pill, notifications, avatar menu). On mobile, the sidebar becomes a drawer.

- **Dashboard:** credits left, unlocked this month, active shortlists, pending requests, "New this week" creators, "Rising creators" in your categories.
- **Discover:**
  - Search box with natural-language style placeholder ("fitness creators in Pune under ₹10K")
  - Filters: category, city, tier, language, gender, followers range, avg reel views, engagement %, fake-follower % max, quality score min, price per reel range, rising only, verified in the last 30 days
  - Saved searches
  - Sort by relevance, followers, engagement, quality, price or newest
  - Table and grid view toggle
  - Pagination
  - Each row: avatar, name and city, category, followers, avg views, ER, quality badge, fake %, rate range, last verified, then "Unlock" (1 credit) or "View"
  - Contacts and the exact handle are masked until unlocked
  - Bulk select, then "Add to shortlist"
- **Creator profile (drawer or page):** header with stats and a quality score gauge; fake-follower breakdown; 30-day growth chart; recent posts performance chart; rates (reel, story, combo); category benchmark ("This creator is 18% below the average rate for Fashion · 50–100K"); verified by and date; similar creators. Contact details show only after unlock. Also a "Report incorrect data" button.
- **Shortlists:** create, rename and delete lists (for example "Diwali Campaign"), add notes per creator, then "Request approved list". The request modal asks for campaign name, purpose and expected start date.
- **List requests:** status timeline (Submitted → Under review → Approved or Rejected, with an admin comment).
- **Approved list view:** read-only table, no download button, a diagonal **watermark** with the company name and client ID over the table, text selection and right-click disabled on the table, and a notice: "This list is licensed to [Company]. Sharing is tracked."
- **Unlocked:** all creators unlocked so far.
- **Billing:** current plan, credits usage chart, top-up packs, invoices table (mock), and upgrade.
- **Settings:** profile, company, team seats (invite member), notifications.

---

## 7. Analyst app (`/analyst`)

- **Dashboard:** added today and this week, approved vs rejected, my quality score, a weekly target progress bar.
- **Add creator:** paste an Instagram URL, validate it, then show a "Fetching profile…" state (skeleton, about 1.5s). It auto-fills followers, posts, avg reel views, ER, fake % and growth from mock data. The analyst fills in category, city, languages, gender, contact (email and phone), rate per reel and story, DM proof note, and internal notes.
  - Duplicate check: if the handle exists, show a warning with a link.
  - Submit sends the creator to "Pending admin approval".
- **My entries:** only this analyst's entries, with status. No export and no view of the full database; show a locked notice explaining why.
- **Re-verify queue:** creators not verified in 60+ days, assigned to this analyst.

---

## 8. Admin app (`/admin`)

- **Overview:** total creators, live vs pending, clients, MRR (mock), credits spent, and charts (creators by category, signups over time, unlocks per day).
- **Approvals (maker-checker):**
  - Tab 1, creator entries from analysts: review, then approve, reject with a reason, or request changes
  - Tab 2, client list requests: see client, list size and purpose, then approve or reject with a comment
- **Creators:** full table with search and filters, edit, deactivate, merge duplicates.
- **Clients:** plan, credits, seats, unlocks, last active, a **suspicious activity flag** (for example 40 unlocks in 1 hour), suspend or limit actions, and add credits.
- **Analysts:** entries, approval rate, average time; invite analyst.
- **Audit log:** filterable timeline (who, what, when, IP) with an export button visible to admin only.
- **Settings:** plans and credit prices (edits the config), rate-limit thresholds, roles.

---

## 9. Build phases

1. **Foundation:** project setup, DESIGN.md tokens in Tailwind, fonts, base UI components, layout shells, mock data, services, types.
2. **Marketing site:** landing page and all public pages, including the free tools.
3. **Client app:** all screens, unlock flow, shortlists, request, watermarked view.
4. **Analyst app.**
5. **Admin app.**
6. **Polish:** empty, loading and error states everywhere; responsive pass at 375, 768, 1024 and 1440; accessibility pass; Lighthouse 90+; final build.

**The end-to-end demo flow must work:** analyst adds a creator, admin approves it, the client finds it in Discover, unlocks it, adds it to a shortlist and requests the list, admin approves, and the client sees the watermarked approved list. Add a "Reset demo data" item in the avatar menu.

---

## 10. Quality rules

- Follow DESIGN.md exactly: minimal, white, one accent colour, lots of space, Modash-like feel.
- Every button, link and input has hover, focus and disabled states. Every action shows a toast.
- Numbers use Indian formats (₹1,20,000; 1.2L; 12K), right-aligned, in Geist Mono.
- No lorem ipsum. Use real-sounding copy. Mark placeholders clearly: `₹[PRICE]` and `// TODO`.
- Accessible: semantic HTML, labels, aria-labels on icon buttons, 4.5:1 contrast, keyboard navigation.
- Clean code: small components, no `any`, shared UI in `components/ui`, features in `components/<area>`.
- When everything is done, give me: how to run locally, how to deploy to Vercel, and a 2-minute demo script for showing the founder.
