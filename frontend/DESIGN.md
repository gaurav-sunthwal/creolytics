# Creolytics: UI Design Guide

Read this before building or changing any UI. The client's rule: **the site must not look AI-generated.** Every choice below exists to keep it looking made by people, for this product.

## 1. Direction

- **Product.** Indian brands and agencies find Instagram creators whose rates, follower quality and contacts two people on our team checked by hand.
- **Character.** Patient, exact, a little warm. Like the heron in the logo: it stands still, watches, and picks one fish.
- **World.** The Kerala backwaters at first light, grey-green mist on still water. This sets the marketing neutrals, the photo in the hero and the tone of the copy.
- **Moments.** Only two places get rich colour and detail: the backwaters photo across the hero, and the live product demo rising out of it. Everything else stays quiet.
- **Signature.** The two-person check: two overlapping initials (the analyst who collected a record, the admin who approved it). It appears wherever a record says it was verified (`CheckedBy` in `hero-preview.tsx`), and nowhere as decoration.
- **Reference.** mixpanel.com for structure: generous space, pill buttons, the real product shown big, one dark section.

## 2. What we never do

These are the tells of generated pages. Don't add them back.

- Gradient text, shimmer, glows, coloured shadows, radial colour washes or blobs behind content.
- A pill badge above the hero headline, or floating chips around the product.
- An uppercase tracked label above every heading. Headings stand alone.
- The same rounded card with an icon tile repeated across a grid. Use hairline lists (`border-t` rows) for sets of points.
- Fade-up on every section, hover-lift on cards, looping or bobbing motion, marquees, count-up stats.
- A row of big numbers with small labels. Real counts go into sentences or typographic lists (see the cities section).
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
| `deep` | `#10241D` | The one dark section (Security) and the closing panel |
| `linen` | `#F3EFE6` | Behind the heron on dark |
| `moss`, `sage`, `sand` | `#466D5B`, `#8FAA87`, `#D4C8AE` | Chart hover and app accents only. Never surface washes, never text on white |
| status | success `#17643A`, warning `#8A5A00`, danger `#B42318` on soft tints | Meaning only |

The app (client, analyst, admin) keeps the plain neutral ramp in `:root`; people look at it for hours, so its surfaces stay grey and the content carries the colour.

### Type
- **Marketing: Schibsted Grotesk** for everything (headlines and body), weights 400 and 500. A grotesk with newspaper roots: exact and a little warm.
- **App:** Geist for the interface, Figtree for page titles, Geist Mono for figures in tables.
- Sentence case everywhere. No italics for emphasis. Tracking −0.025em only on headings 28px and up; zero below 16px.

| Style | Size / line height |
|---|---|
| Hero headline | 40 → 64px / 1.04, at most 4 lines |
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

The layout follows modash.io, the client's reference: a poster hero, then the product full width. It uses our palette, and only real demo data: no logo strip, no testimonials, no invented stats.

- **Poster type:** Anton (`poster` utility: uppercase, line-height 0.92). Use it only for the hero h1, section h2s and step numerals. Body copy and h3s stay in Schibsted.
- **Hero colour:** `bg-hero`, the logo's forest green #2f594b, with linen text. The navbar stays light above it.

1. **Hero:** the poster h1 in two lines, with its words sliding up on load. Under it: subhead, a linen "Start free", an outline "Book a demo", and "10 free unlocks. No card needed." The hero ends in `PixelEdge`, two rows of rounded tiles that drift apart on scroll. It carries no icons. The closing deep panel opens with the same edge.
2. **ScrollStage:** the full `HeroPreview` in a wide Kerala-photo panel. It tilts up as it scrolls in, and visitors can type into it.
3. **City marquee** (in place of a logo strip): poster-type city names.
4. **#profile "Real creators, one search away"** (from Heepsy): centred heading and a horizontal rail of six tall cards, one per niche (Fashion, Food, Fitness, Beauty, Tech, Travel). Each card plays a muted looping Mixkit stock clip (`public/videos/creators`, 600×800, 8s, still poster when reduced motion is on) and shows the category chip, an Instagram badge, the masked name, followers, engagement, quality and the reel rate. 
5. **"Your creators post everywhere"** (from CreatorIQ): a grid of 10 platform marks in brand colours, from `brand-icons.ts` (Simple Icons, CC0) via `BrandIcon`. The copy names only what is true: records start from Instagram, and the look-up reads YouTube and X.
6. **#features:** `StepsScroll`. Step text scrolls on the left past a filling rail. A sticky panel on the right swaps the step's visual and its tint. On mobile it stacks.
7. **Audiences** (photo cards), then "Every kind of creator" counts, then **#security** on `deep`.
8. **Free tools**, then **#pricing**, then the FAQ, then the `deep` closing panel with the creator marquee, then the footer.

## 5. App screens

- **Shell:** 256px sidebar on `subtle`; logo, then a quiet sentence-case "{Role} workspace" label, then nav. The active item is a white pill with a hairline. The sidebar foot is a plain card with the heron and the demo-data note.
- **Top bar:** 64px, translucent with blur. Client search is a rounded field on `subtle`.
- **Content:** max 1320px, 40px padding on desktop, titles via `PageHeader`.
- **Panels** 16px radius with a hairline. **Stats** are separate cards: label, number, note.
- **Charts:** forest bars with 6px tops, moss on hover; trend lines in forest over a faint sage fill.
- Every list keeps empty, loading and error states.

## 6. Motion

Motion either orchestrates one moment or answers what someone did.

- **On load, once:** the hero photo, headline, text, buttons and demo rise in a short CSS stagger (`rise`, `[--d:Nms]`). No JavaScript needed, so the hero never waits on hydration.
- **Product moments:** the demo types its search and unlocks a creator; the DM chat plays once when it comes into view. Both show what the product is about.
- **Answers to the user:** the heron nods when you point at the logo; tabs slide their indicator; menus fade; buttons change colour on hover and scale to 0.98 on press.
- One easing curve, `cubic-bezier(0.22, 1, 0.36, 1)`. Animate colour, opacity and transform only.
- `prefers-reduced-motion` turns it all off (global CSS plus `MotionConfig reducedMotion="user"`).

## 7. Images

- Real, credited photos from India only (`src/assets/photos`, credits at /photo-credits). No generated imagery, no stock illustrations, no 3D blobs.
- Fade a photo into the page with a gradient in the page colour, never a hard rectangle on a different tone.
- Favicon set in `src/app` (`favicon.ico`, `icon.png`, `apple-icon.png`): the heron on a linen tile. Share image: `opengraph-image.tsx`.

## 8. Copy

- Say what the product does for whom, with its own nouns ("rates", "DM", "credit", "analyst"), never "supercharge" or "seamless".
- Buttons say what happens: "Start free", "Book a demo", "Look up", "Unlock · 1 credit".
- Headings, labels and buttons have no trailing period. No exclamation marks.
- Indian context: ₹, K and L, Indian cities, languages and categories.

## 9. Responsive and accessibility

- Mobile first; no horizontal scroll at 375px. On phones the hero photo becomes its own rounded block under the buttons, and the demo shows fewer columns.
- Real buttons, links and labels; visible focus rings; 44px touch targets; text at 4.5:1.

## 10. Before you ship a UI change

- [ ] Nothing from section 2 crept back in
- [ ] Swap the product name for another one: if the screen still fits, the copy or visual isn't specific enough
- [ ] Looks right at 375, 768 and 1440
- [ ] Lint, types and build pass
