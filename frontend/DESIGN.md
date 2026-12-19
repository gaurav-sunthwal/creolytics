# Creolytics: UI Design Guide

Read this before building or changing any UI. The client's rule: **the site must not look AI-generated.** Every choice below exists to keep it looking made by people, for this product.

## 1. Direction

- **Product.** Indian brands and agencies compare Instagram creators by industry, audience, engagement, reel views and rates. Analysts confirm quotes and contacts with creators.
- **Character.** The heron mark, forest green and green-tinted neutrals carry through from the app. Keep controls familiar and figures easy to compare.
- **Homepage.** Pair a deep forest opening and pale mint actions with portraits and a working white discovery table. Use warm linen behind the two reel examples, forest for the campaign walkthrough and sage beside the creator photograph.
- **Verification.** Separate estimates from confirmed quotes. Use illustrative profiles in public demos and keep contact access inside the app.
- **Reference.** mixpanel.com for structure and motion: generous space, pill buttons, the real product shown big, clear transitions and purposeful motion.

## 2. What we never do

These are the tells of generated pages. Don't add them back.

- Gradient text, shimmer, glows, coloured shadows, radial colour washes or blobs behind content.
- A pill badge above the hero headline, or floating chips around the product.
- An uppercase tracked label above every heading. Headings stand alone.
- The same rounded card with an icon tile repeated across a grid. Use hairline lists (`border-t` rows) for sets of points.
- Hover-lift on cards, bobbing motion, marquees, count-up stats. Limit continuous animation to the pausable creator and platform connections.
- A row of big numbers with small labels. Real counts go into sentences or typographic lists.
- Arrows appended to link text (main buttons carry `GoArrow` instead), middle-dot meta strings, emoji anywhere.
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

The app (client, analyst, admin) keeps the plain neutral ramp in `:root`; people look at it for hours, so its surfaces stay grey and the content carries the colour.

### Type
- **Marketing: Schibsted Grotesk** for headings and body, weights 400 and 500. Instrument Serif italic highlights selected words in homepage headings. A grotesk with newspaper roots: exact and a little warm.
- **App:** Geist for the interface, Figtree for page titles, Geist Mono for figures in tables.
- Sentence case everywhere. Tracking −0.025em only on headings 28px and up; zero below 16px.

| Style | Size / line height |
|---|---|
| Hero headline | 31 → 102px / 1.04, two lines on the homepage |
| Section heading (`text-h2`) | 34 → 52px / 1.02 |
| Split-section heading | 28 → 36px |
| Lead | 17–19px / 1.55 |
| Body | 15–16px / 1.6 |
| Caption | 13px |

### Shape and depth
- Buttons: fully rounded (Mixpanel). Inputs 10px. Cards 16px. Section panels 20px. Nested radius = outer − padding.
- Shadows only on things that float above the page (the product windows): `0 1px 2px ink/6%, 0 32px 64px -32px ink/30%`. Everything else uses hairlines.
- Spacing on a 4px grid. Sections 80px mobile, 112px desktop.

## 4. Landing page (in order)

Keep the product visible on the first screen. Use credited portraits and fictional names and rates from `samples.ts`. Mark the workspace as sample data. Avoid partner logos without approval.

1. **Hero and #profile.** Select a portrait to filter the discovery table. Visitors can type a name, choose a category and follower range, sort metrics, open a profile and compare a shortlist. Keep the first row visible at 1366 × 768 and 390 × 844.
2. **#lookup.** Keep the four platform connections to the original colour heron. The three report sources are Instagram, YouTube and X. LinkedIn opens a member profile in a new tab. Choosing an icon updates the form without spending a lookup credit.
3. **Campaign comparison.** Contrast the cost per thousand views, follower count and median views of two example creators. Use the same seven reels and prices as the table.
4. **#features and #security.** Let the visitor explore budget filtering, analyst verification, contact approval and a Max deal. Keep contact data fictional and mask it until the visitor tries approval.
5. **#creators.** Show a creator negotiating an offer and link to Creator Space.
6. **#pricing, #faq and closing.** Keep plan pricing tied to configuration. Preserve links to the tools, comparison, signup and demo.

Use `useStill` from `motion.tsx` when markup differs with motion off; `useReducedMotion` there breaks hydration.

## 5. App screens

- **Client access.** Centre the forms on forest green, keep the unfiltered heron, and use the homepage type pairing. Keep the sign-up panel nearly square on laptops. Pair fields on wide displays and reflow them on phones. Let errors expand the card naturally.

- **Shell:** 256px sidebar on `subtle`; logo, then a quiet sentence-case "{Role} workspace" label, then nav. The active item is a white pill with a hairline. The sidebar foot is a plain card with the heron and the demo-data note.
- **Top bar:** 64px, translucent with blur. Client search is a rounded field on `subtle`.
- **Content:** max 1320px, 40px padding on desktop, titles via `PageHeader`.
- **Panels** 16px radius with a hairline. **Stats** are separate cards: label, number, note.
- **Charts:** forest bars with 6px tops, moss on hover; trend lines in forest over a faint sage fill.
- Every list keeps empty, loading and error states.

## 6. Motion

Motion either orchestrates one moment or answers what someone did.

- **On load, once:** the hero headline lines slide up out of their masks, then text, buttons and demo rise in a short CSS stagger (`rise`, `[--d:Nms]`, distance `[--rise:14px]`). No JavaScript needed, so the hero never waits on hydration.
- **On scroll (as on Mixpanel):** section headings, their lead paragraphs and rows of cards rise into place with `reveal`, tied to the scroll in CSS. Stagger a row with `--i`. Browsers without scroll timelines simply show the content.
- **Main buttons:** `GoArrow` after the label; its shaft draws in on hover.
- **Workflow steps:** the active underline, connecting line, background colour and example change together when a visitor picks a step.
- **Product moments:** highlights cycle through the categories. Hover or focus a portrait to preview its category. A moving stroke connects a new bookmark to the shortlist count. Draw trends as rows come into view. The comparison clips play once with pause controls.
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

- Mobile first; no horizontal scroll at 375px. On phones five portraits form an arc above the title, and the demo shows fewer columns.
- Real buttons, links and labels; visible focus rings; 44px touch targets; text at 4.5:1.

## 10. Before you ship a UI change

- [ ] Nothing from section 2 crept back in
- [ ] Swap the product name for another one: if the screen still fits, the copy or visual isn't specific enough
- [ ] Looks right at 375, 768 and 1440
- [ ] Lint, types and build pass
