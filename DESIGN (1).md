# CreatorBase — UI Design Guide

Read this file before building any UI. Every page and component must follow it.

## 1. Direction

- **Main reference: https://www.modash.io.** Match its feel: clean, white, calm, confident SaaS. Big bold headings, lots of space, real product screenshots, soft rounded cards.
- **Inspired by, not copied.** Don't copy Modash's logo, brand colours, illustrations, copy or exact layouts. Use the tokens below so the result is our own brand.
- Other references for single ideas only:
  - https://hypeauditor.com: quality score badge, trust stats
  - https://influencers.club: tabbed feature section
  - https://qoruz.com: Indian brand context
- Before building, open modash.io in a browser and study spacing, section rhythm, navbar, hero, feature blocks, FAQ and footer. Write down what you'll reuse.

## 2. Principles

1. **Minimal.** One idea per section. Remove anything that doesn't help a brand find creators.
2. **Product first.** Show the real app UI (search, filters, creator table) in the hero and feature sections instead of stock images.
3. **Whitespace is the design.** Generous padding. Never cram.
4. **One accent colour.** Everything else is black, white and greys.
5. **Data looks precise.** Numbers right-aligned, in a tabular or monospaced font, with consistent formats (128K, 4.2%, ₹12,000).
6. **No AI clichés.** No gradient blobs, glowing borders, emojis or "magic" sparkles.

## 3. Tokens

### Colour
| Token | Value | Use |
|---|---|---|
| `bg` | `#FFFFFF` | Page background |
| `bg-subtle` | `#F7F8FA` | Alternate sections, app background |
| `surface` | `#FFFFFF` | Cards, tables |
| `border` | `#E9EAEE` | All borders and dividers |
| `text` | `#0B0B0F` | Headings, main text |
| `text-muted` | `#4A4E59` | Body copy |
| `text-subtle` | `#6B6F7A` | Labels, captions |
| `accent` | `#3B5BFD` | Primary buttons, links, active states |
| `accent-soft` | `#EEF1FF` | Accent backgrounds, badges |
| `success` | `#17643A` on `#E9F7EF` | Approved, high quality |
| `warning` | `#8A5A00` on `#FFF4DB` | Pending |
| `danger` | `#B42318` on `#FDECEC` | Rejected, flagged |
| `dark` | `#0B0B0F` | One dark section (Security), footer CTA |

Text must reach 4.5:1 contrast. Never use colour alone to show status; always add a label.

### Typography
- Font: **Geist** (or Inter as fallback). **Geist Mono** for numbers in tables.
- Headings: weight 600, tight letter-spacing (−0.03em).

| Style | Size / line height |
|---|---|
| Display (hero) | 64 / 1.05 desktop, 40 / 1.1 mobile |
| H2 (section) | 40 / 1.15 desktop, 30 mobile |
| H3 (card title) | 18–20 / 1.3 |
| Body large | 18–19 / 1.55 |
| Body | 15–16 / 1.6 |
| Small / label | 13 / 1.4 |
| Eyebrow | 13, uppercase, +0.08em, accent colour |

### Spacing, radius, shadow
- 4px base scale: 4, 8, 12, 16, 20, 24, 32, 48, 64, 96.
- Section padding 96px desktop, 64px mobile. Content max width 1200px.
- Radius: 10px for buttons and inputs, 16px for cards, 20–24px for large panels, full for pills.
- Shadows: almost none. Use borders. For floating menus only: `0 8px 24px rgba(11,11,15,0.08)`.

## 4. Components (build with shadcn/ui, styled with these tokens)

- **Navbar:** logo left, 5 links centre, "Log in" plus a dark "Book a demo" button right. White background with a bottom border, sticky on scroll.
- **Buttons:** Primary (accent fill, white text), Secondary (white, border), Dark (black fill). Height 44px or more, padding 14×22, weight 500.
- **Inputs:** 44px tall, 1px border, 10px radius, accent focus ring.
- **Filter pills:** grey `#F2F3F5` background, full radius, 13px. Active state uses `accent-soft` with accent text.
- **Cards:** white, 1px border, 16px radius, 28px padding. Icon (22px outline, accent), then title, then 2-line text.
- **Creator table:** avatar with name and city, category, followers, average reel views, engagement, quality badge, and a locked "Unlock · 1 credit" contact. Uppercase 12px grey headers, row dividers only, numbers right-aligned in mono.
- **Quality badge:** pill "91 / 100". Green at 80+, amber at 60–79, red below 60.
- **"Last verified" tag:** small grey text with a calendar icon.
- **Status chips:** Pending, Approved, Rejected, using the status colours above.
- **Pricing cards:** three columns. The middle card has a 2px accent border and a "Most popular" pill.
- **FAQ:** simple list with dividers and an accordion that opens one at a time.
- **Watermark (client data views):** diagonal repeating text of the company name and client ID at 6% opacity over tables.
- **Icons:** Lucide, outline style, 1.75–2 stroke.

## 5. Landing page structure (Modash-style rhythm)

1. Navbar
2. Hero: eyebrow pill, large headline, one-line subhead, two buttons, then a framed product preview of the search bar, filters and creator table
3. Trust strip with client logos, added only when real ones exist
4. "Why us": four feature cards (human-verified, real reel rates, live stats, quality score)
5. Product sections: alternating text and screenshot blocks (Discover, Shortlist, Approve)
6. How it works in three numbered steps
7. Security: one dark section with a grid of six points (maker-checker, no bulk export, watermark, role-based access, audit log, abuse alerts)
8. Free tool teaser: "Instagram Reel Rate Calculator (INR)"
9. Pricing: Starter, Growth, Agency
10. FAQ
11. Closing call to action in a soft accent panel
12. Footer

## 6. App screens (same tokens)

- **Layout:** 240px left sidebar (collapses to a top bar on mobile), page title plus actions at the top, content on `bg-subtle` with white cards.
- **Client:** Discover (search, filters, table), Shortlists, List requests, Billing and credits.
- **Analyst:** Add creator (URL field auto-fills stats with a loading state), My entries.
- **Admin:** Approvals queue, Creators moderation, Audit log, Clients, Analytics.
- Every list has empty, loading (skeletons) and error states.

## 7. Motion

- Subtle only: 150–200ms ease-out on hover, focus and menu open.
- Sections may fade up 8px on scroll, once.
- Respect `prefers-reduced-motion`.

## 8. Responsive and accessibility

- Mobile first, with breakpoints at 640, 768, 1024 and 1280.
- Grids collapse to one column. Tables scroll sideways inside their card.
- Use real `<button>`, `<a>`, `<label>`. Give icon-only buttons an `aria-label`. Make focus states visible. Keep touch targets at 44px or more.

## 9. Content rules

- No lorem ipsum and no invented stats or fake client logos. Use `[PRICE]` style placeholders until real values exist.
- Indian context: ₹, Indian cities and categories, numbers in K and L where natural.
- Keep the tone short, direct and confident.

## 10. Done checklist

- [ ] Matches tokens and component specs above
- [ ] Looks right at 375px, 768px and 1440px
- [ ] No console errors, Lighthouse accessibility 95+
- [ ] Every interactive element has hover, focus and disabled states
