# Creolytics: UI Design Guide

Read this before building or changing any UI. The client's rule: **the site must not look AI-generated.** Every choice below exists to keep it looking made by people, for this product.

## 1. Direction

- **Product.** Indian brands and agencies compare Instagram creators by industry, audience, engagement, reel views and rates. Analysts confirm quotes and contacts with creators.
- **Character.** The heron mark, forest green and green-tinted neutrals carry through from the app. Keep controls familiar and figures easy to compare.
- **Homepage.** The design from 17 Dec 2026, which the owner asked to have back, improved on 24 Dec: a pale page with a faint grid, a centred two-colour headline and a creator table leaning back. Keep the hero this simple; the owner turned down portraits around the headline. One typeface, one accent, and figures that line up. Motion shows how the product works.
- **Verification.** Separate estimates from confirmed quotes. Use illustrative profiles in public demos and keep contact access inside the app.
- **Reference.** mixpanel.com for structure and motion: generous space, pill buttons, the real product shown big, clear transitions and purposeful motion.

## 2. What we never do

These are the tells of generated pages. Don't add them back.

- Gradient text, shimmer, glows, coloured shadows, radial colour washes or blobs behind content.
- A pill badge above the hero headline, or floating chips around the product. The owner also had the line above the homepage headline removed.
- An uppercase tracked label above every heading. Headings stand alone.
- The same rounded card with an icon tile repeated across a grid. Use hairline lists (`border-t` rows) for sets of points.
- Hover-lift on cards, bobbing motion, marquees, count-up stats. Limit continuous animation to the pausable creator and platform connections.
- A row of big numbers with small labels. Real counts go into sentences or typographic lists.
- Arrows appended to link text, middle-dot meta strings, emoji anywhere.
- Unverifiable claims: ratings, logos, testimonials, "loved by". Use `₹[PRICE]` until real prices exist.

## 3. Tokens

### Marketing neutrals (scoped to `.marketing`, the mist ramp)
| Token | Value | Use |
|---|---|---|
| `background` | `#F5F6F2` | Page |
| `subtle` | `#EBEEE8` | Alternate sections |
| `raised` | `#E4E8E1` | Panels inside sections (chat, feature visual) |
| `card` | `#FFFFFF` | Product windows, pricing cards |
| `foreground` | `#17201B` | Headings, primary text |
| `body` | `#4A564F` | Paragraphs |
| `muted-foreground` | `#66736B` | Captions, meta |
| `border` / `border-strong` | ink at 10% / 20% | Hairlines / control outlines |

### Brand (from the heron logo, everywhere)
| Token | Value | Use |
|---|---|---|
| `primary` | `#2F594B` forest | The one accent: primary buttons, links, selection, chart series |
| `primary-hover` | `#244539` | Hover on primary |
| `deep` | `#10241D` | Dark panels and text on pale buttons |
| `linen` | `#F3EFE6` | Behind the heron on dark |
| `moss`, `sage`, `sand` | `#466D5B`, `#8FAA87`, `#D4C8AE` | Chart hover and app accents only. Never surface washes, never text on white |
| status | success `#17643A`, warning `#8A5A00`, danger `#B42318` on soft tints | Meaning only |

The app (client, creator, analyst, admin) keeps the plain neutral ramp in `:root`; people look at it for hours, so the content carries the colour. In the client portal the sidebar is `deep`, and `marigold` (`#F2B441`) is a small second accent for the active icon, growth and one button on a dark panel.

### Type
- **Schibsted Grotesk everywhere**, on the website and in all four portals, numbers included, weights 400 to 600. The client asked for one typeface on 24 Dec 2026, so don't add a second.
- Keep headings small: the client wants the content on the first screen. App page titles are 24px.
- Sentence case everywhere. Tracking −0.025em only on headings 28px and up; zero below 16px.

| Style | Size / line height |
|---|---|
| Hero headline | 32 → 52px / 1.08 on the homepage |
| Page title (`text-display`) | 28 → 36px / 1.12 |
| Section heading (`text-h2`) | 24 → 30px / 1.15 |
| Lead | 17–19px / 1.55 |
| Body | 15–16px / 1.6 |
| Caption | 13px |

### Shape and depth
- Buttons: fully rounded (Mixpanel). Inputs 10px. Cards 16px. Section panels 20px. Nested radius = outer − padding.
- Shadows only on things that float above the page (the product windows): `0 1px 2px ink/6%, 0 32px 64px -32px ink/30%`. Everything else uses hairlines.
- Spacing on a 4px grid. Sections 56px mobile, 80px desktop.

## 4. Landing page (in order)

Use credited portraits and fictional names and rates from `samples.ts`. The owner had the "example" and "sample data" labels taken off the homepage on 24 Dec 2026; /photo-credits still says the profiles are fictional, so keep that line. Avoid partner logos without approval. Say only what is true today: no "checked by two people", no invented counts.

1. **Hero.** The headline and table arrive once. The table stands up as the visitor scrolls, types one search, moves the match to the top and unlocks it. A click on it opens the login page, as the client asked.
2. **#profile.** Six creators side by side, one per niche. One is open and its reel plays, then the next opens. Pointing at one holds it. On phones they are cards to swipe.
3. **Platforms.** The four sites the look-up reads, with signals that keep running into the heron while it is on screen.
4. **#features.** Four numbered steps. On wide screens one panel stays put and changes with the step. On phones each step has its own.
5. **Who it is for, creator sizes, #security.** Photos with a piece of the app on top, then the sizes drawn on one follower scale. Sizes match the app's.
6. **Free tools, #pricing, #faq and closing.** Plans read from configuration. The closing section opens out to full width.

Use `useStill` from `motion.tsx` when markup differs with motion off; `useReducedMotion` there breaks hydration.

## 5. App screens

- **Client access.** After the sign-up of Apollo, which the owner sent on 24 Dec 2026: one solid `deep` colour, two halves on wide screens, with a plain form (no card, 10px buttons) in the middle of the left one and one drawing in the right (a phone, a reel and a rate). The owner had the portraits and moving lines behind the form removed; don't add them back. Sign-up is two pages, as the owner listed them: name, phone, email and password (or Google), then a list of roles with a box to type another. The sign-up fields sit two in a row, one on phones. Google sign-ups give their phone on the second page.

- **Shell:** 256px sidebar (a drawer on phones). The client portal's is `deep` with white text and the heron on a linen tile, after a reference the owner sent on 24 Dec 2026; the other three still use `rail`, a light tint. Logo, then short groups of pages under quiet sentence-case labels. The active page is a pill that slides between items. No picture in the sidebar.
- **Top bar:** 64px, translucent with blur. Client search is a rounded field on `subtle` (not on the dashboard, which has the big one), after the button that minimises the sidebar to icons.
- **Content:** max 1320px, 40px padding on desktop, titles via `PageHeader`.
- **Panels** 16px radius with a hairline.
- **Stats:** one bordered strip split by hairlines (`Stats`, `Stat`): label, number, note. No icons, no filled card.
- **No banner at the top of portal pages.** The owner turned down a green photo band on 24 Dec 2026. Pages open with the plain `PageHeader`. Photos belong in the content: creator pictures and campaign templates.
- **Campaigns is one page.** The owner asked for this on 24 Dec 2026. One sidebar link, five sections under the title (ready briefs, your campaigns, find creators, shortlists, reports) and one filled button, "Write your own brief". Don't give a section its own page again.
- **Ready briefs:** the next occasion is one large picture, the following four are small, products are thumbnails and goals are a plain list. Words the brand must fill in are marked in pale `marigold`; use that mark for nothing else. Never add counts of campaigns or brands we don't have.
- **Client dashboard:** opens with one centred search box on a pale green wash, the only wash in the app. It looks up a profile, with the result under it, or searches our creators. Look-up has no page of its own. Then replies, one open row of small figures, a dark panel of campaign templates by photo, rising creators by picture and the table of new creators. The owner found stacked cards messy (24 Dec 2026).
- **Discover:** our own creators first, then "More on Instagram" with a tab for each site, for creators we don't have. Instagram and YouTube rows use the same creator table, with photo and live numbers but no price or unlock, and open the same side panel with "Add to Discover" in place of the unlock offer. LinkedIn is a hairline list with initials, job and city, because its members can only be read one at a time, on click.
- **Feather bar** (`Bands`, in the admin, analyst and creator portals): the signature of those screens. One bar in the heron's feather colours, split by real shares, with every part named and counted below. At most one on a page.
- **Home pages:** what is waiting for this person comes first, then their numbers, then charts.
- **Charts:** forest bars with 6px tops, moss on hover; trend lines in forest over a faint sage fill.
- Every list keeps empty, loading and error states.

## 6. Motion

Motion either orchestrates one moment or answers what someone did.

- **Continuous motion** (the homepage reels and platform signals) runs only while on screen, has a pause button, and is off with reduced motion. The one exception is `PlatformsIcon`, the Look up icon that changes site every second, which the owner asked for on 24 Dec 2026. It is off with reduced motion too.
- **On load, once:** the hero headline lines slide up out of their masks, then text, buttons and demo rise in a short CSS stagger (`rise`, `[--d:Nms]`, distance `[--rise:14px]`). No JavaScript needed, so the hero never waits on hydration.
- **On scroll (as on Mixpanel):** section headings, their lead paragraphs and rows of cards rise into place with `reveal`, tied to the scroll in CSS. Stagger a row with `--i`. Browsers without scroll timelines simply show the content.
- **Answers to the user:** the heron nods when you point at the logo; tabs slide their indicator; menus fade; buttons change colour on hover and scale to 0.98 on press.
- One easing curve, `cubic-bezier(0.22, 1, 0.36, 1)`. Prefer colour, opacity and transform. Use SVG strokes for trends.
- `prefers-reduced-motion` turns it all off (global CSS plus `MotionConfig reducedMotion="user"`).

## 7. Images

- Real, credited photos from India only (`src/assets/photos` and `public/portraits`, credits at /photo-credits). No generated imagery, no stock illustrations, no 3D blobs.
- Use circular crops for profiles. Keep the camera and the subject visible in the creator section.
- Favicon set in `src/app` (`favicon.ico`, `icon.png`, `apple-icon.png`): the heron on a linen tile. Share image: `opengraph-image.tsx`.

## 8. Copy

- Say what the product does for whom, with its own nouns ("rates", "DM", "credit", "analyst"), never "supercharge" or "seamless".
- Buttons say what happens: "Start free", "Book a demo", "Look up", "Unlock · 1 credit".
- Headings, labels and buttons have no trailing period. No exclamation marks.
- Indian context: ₹, K and L, Indian cities, languages and categories.

## 9. Responsive and accessibility

- Mobile first; no horizontal scroll at 375px. On phones the homepage table shows fewer columns.
- Real buttons, links and labels; visible focus rings; 44px touch targets; text at 4.5:1.

## 10. Before you ship a UI change

- [ ] Nothing from section 2 crept back in
- [ ] Swap the product name for another one: if the screen still fits, the copy or visual isn't specific enough
- [ ] Looks right at 375, 768 and 1440
- [ ] Lint, types and build pass
