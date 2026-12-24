# Creolytics: UI Design Guide

Read this file before building any UI. Every page and component must follow it. Tokens live in `src/app/globals.css`; use the Tailwind names in the tables, never raw hex in components.

## 1. Direction

- **Main reference: https://mixpanel.com/home/.** The client asked for this look. Match its feel: white and off-white sections, big medium-weight headlines, pill buttons, product UI shown in soft gradient frames, one deep dark section, and generous space.
- **Our colours, not theirs.** Mixpanel is purple. We use the heron logo's palette (section 3). Don't copy Mixpanel's logo, copy or illustrations.
- **The heron is the brand.** The logo is `src/assets/logo-mark.png` (transparent PNG, cut from `Creolytics official logo.png`). Always render it through `<Logo />` in `src/components/brand.tsx`. Never redraw, recolour or stretch it.

## 2. Principles

1. **Product first.** Show the real app UI (search, filters, creator table) instead of stock imagery. Photos only where real people help the story (How it works).
2. **Whitespace is the design.** Sections breathe: 112px desktop, 64px mobile.
3. **One brand colour.** Forest green for actions and emphasis. Sage and sand are supporting tints, never for text on white.
4. **Data looks precise.** Numbers right-aligned, consistent formats (128K, 4.2%, ₹12,000, 1.2L).
5. **No invented proof.** No fake logos, testimonials, ratings or stats. Numbers on the site come from real data (the demo counts) or say they are samples.

## 3. Tokens

### Colour (sampled from the logo)
| Token (Tailwind) | Value | Use |
|---|---|---|
| `background` | `#FFFFFF` | Page |
| `subtle` | `#F8F7F3` | Alternate sections (Mixpanel's off-white, warmed) |
| `linen` | `#F3EFE6` | Gradient frames, icon tile, behind the heron on dark |
| `foreground` / `dark` | `#141816` | Headings, dark buttons (the logo's outline) |
| `body` | `#4B524E` | Body copy |
| `muted-foreground` | `#676D69` | Labels, captions |
| `primary` | `#2F594B` | Forest. Primary buttons, links, active states, focus ring |
| `primary-hover` | `#244539` | Hover on primary |
| `moss` | `#466D5B` | Gradient mid-tone |
| `sage` | `#8FAA87` | Gradient tint, eyebrow on dark, chart second colour |
| `sand` | `#D4C8AE` | Gradient tint only |
| `secondary` | `#E6F0EC` | Mint. Soft accent backgrounds, active pills, icon tiles |
| `muted` | `#F1EFE9` | Inactive pills, select backgrounds |
| `border` / `border-strong` | `#E7E5DF` / `#D1CEC5` | Dividers / input and outline-button borders |
| `deep` | `#10241D` | The one dark section (Security), closing CTA panel, overlays |
| `success` | `#17643A` on `#E9F7EF` | Approved, high quality |
| `warning` | `#8A5A00` on `#FFF4DB` | Pending |
| `destructive` | `#B42318` on `#FDECEC` | Rejected, flagged |

Text must reach 4.5:1. Never put sage or sand text on white. Never show status by colour alone.

**Brand gradients** (utilities in `globals.css`):
- `frame-brand`: linen with sage and sand glows. The panel behind every product shot.
- `text-brand-gradient` + `animate-shimmer`: forest-to-sage moving text. One phrase per page, in the hero only.

### Typography
- **Schibsted Grotesk everywhere**, on the website and in all four portals, numbers included. The client asked for one typeface on 24 Dec 2026, so don't add a second.
- Page titles are 24px and headings stay small: the client wants the content on the first screen.

| Style | Size / line height |
|---|---|
| Hero (`text-display`) | clamp 28 → 36px / 1.12 |
| H2 (`text-h2`) | clamp 24 → 30px / 1.15 |
| Card title | 20–28px / 1.2 |
| Lead (`text-lead`) | 17–19px / 1.55 |
| Body | 15–16px / 1.6 |
| Small (`text-small`) | 13px |
| Eyebrow (`text-eyebrow`, `<Eyebrow>`) | 12px, uppercase, +0.16em, primary |

### Shape and depth
- Buttons and pills: **fully rounded** (Mixpanel style). Height 44px (40px in navbar).
- Inputs: 10px radius. Cards: 20px. Product frames and big panels: 28–32px.
- Shadows: borders by default. `shadow-lift` for floating cards and hover; `shadow-float` for menus.
- Content width 1248px (`wrap`), 24px gutter, 16px on phones.

## 4. Components

- **Navbar:** sticky, white at 85% with background blur, bottom border. Logo left; Product and Free tools menus, Pricing, For agencies, FAQ in the centre; Log in, outline "Book a demo" (xl and up), primary "Get started free" right.
- **Buttons:** `default` (forest), `outline` (white, strong border), `dark` (ink), `ghost`, `link`. On dark panels use a white button plus a transparent white-outline one.
- **Cards:** white, 1px border, 20px radius, 28–32px padding. Interactive cards lift 4px with `shadow-lift` on hover.
- **Icon tile:** 44px mint square (`bg-secondary`), 12px radius, forest Lucide icon at 1.75 stroke. Tilts slightly on card hover.
- **Product frame:** `frame-brand` panel, 28–32px radius, the white app UI inside with `shadow-lift`.
- **Floating chips:** small white cards with an icon and one fact, bobbing on `animate-float`. Hero only, hidden below 768px.
- **Eyebrow pill (hero):** white pill, border, a pulsing forest dot, short text and an arrow.
- **Stats band:** large forest numbers counting up (`CountUp`) with a one-line label, divided by vertical rules.
- **Dark section:** `bg-deep`, sage glow in one corner, translucent white cards (`bg-white/[0.04]`, `border-white/10`).
- **Closing CTA:** `deep` panel, 28px radius, centred headline, the heron standing on a linen tab at the bottom right.
- Quality badge, status chips, creator table, watermark: unchanged, built on the tokens above.

## 5. Landing page order (Mixpanel rhythm)

1. Navbar
2. Hero: eyebrow pill, headline with one gradient phrase, subhead, two pill CTAs, "no card required" note, then the live product preview in a brand frame with floating chips
3. Two tool cards: profile look-up and reel rate calculator
4. Product tabs: Discover, Verify, Shortlist, Approve
5. Why Creolytics: heading and demo button left, four icon cards right
6. The problem: animated DM chat beside three pain points
7. What you see on every creator (profile anatomy)
8. Stats band from real demo data, plus a city marquee
9. How it works: three photo cards
10. Security (dark)
11. For brands and For agencies cards
12. Pricing, FAQ, closing CTA, footer

## 5b. App screens (client, analyst, admin)

- **Sign-in screens:** the same in all four portals. A white card in a pale frame, centred on forest green, with creator portraits joined by moving lines and a pause button. Schibsted Grotesk and Instrument Serif load here only. Phones show the lines without the portraits. A change to one portal's sign-in belongs in all four. The join page keeps its words beside the form, so it shows no pictures and the lines fade out before the text.
- **Shell:** the same in all four portals. 256px sidebar on `rail`, a light tint of the homepage's mist (a drawer on phones, same tint): logo, then short groups of pages under quiet sentence-case labels. The active page is a white pill that slides between items. No picture in the sidebar.
- **Top bar:** 64px, white at 85% with background blur. Client search is a rounded-full field on `subtle`.
- **Content:** white page, max 1320px, 40px padding on desktop. Page titles use the heading font at 28–36px (`PageHeader`).
- **Panels:** `Panel` cards: white, 1px border, 16px radius, heading-font titles.
- **Stats:** one bordered strip split by hairlines (`Stats`, `Stat`): label, number, note. No icons, no filled card.
- **Feather bar** (`Bands`): the signature of the app screens. One bar in the heron's feather colours, split by real shares, with every part named and counted below. At most one on a page.
- **Home pages:** what is waiting for this person comes first, then their numbers, then charts.
- **Charts** (`charts.tsx`): forest bars with 6px rounded tops, moss on hover; trend lines are forest with a sage gradient fill.
- Every list keeps its empty, loading (skeleton) and error states.

## 6. Motion

Cute, quick and never in the way.
- Hero content enters with the CSS `rise` utility (stagger with `[--d:80ms]`), so it never waits on JavaScript.
- Below the fold, `<Reveal>` fades content up 8px once.
- Small delights: the heron nods on logo hover (`animate-nod`), hero chips float, the chat types message by message, rate bars grow, stats count up, the city marquee pauses on hover.
- Hovers 150–300ms ease-out. Nothing loops faster than 5s except typing dots.
- `prefers-reduced-motion` turns animations off (global CSS plus `MotionConfig reducedMotion="user"`).

## 7. Icons and assets

- Favicon set lives in `src/app`: `favicon.ico` (16/32/48), `icon.png` (512) and `apple-icon.png` (180): the heron on a linen tile so the black outline shows on dark tabs. The share image is `opengraph-image.tsx`. Browser theme colour is forest `#2F594B`.
- UI icons: Lucide, outline, 1.75–2 stroke.

## 8. Responsive and accessibility

- Mobile first; breakpoints 640, 768, 1024, 1280. No horizontal scroll at 375px.
- Grids collapse to one column; tables scroll inside their card.
- Real `<button>`, `<a>`, `<label>`; `aria-label` on icon-only buttons; visible focus rings; 44px touch targets.

## 9. Content rules

- No lorem ipsum, no invented stats, ratings, testimonials or client logos. Use `₹[PRICE]` placeholders until real prices exist.
- Indian context: ₹, Indian cities and categories, K and L.
- Short, direct and warm.

## 10. Done checklist

- [ ] Uses tokens, no raw hex in components
- [ ] Looks right at 375px, 768px and 1440px
- [ ] No console errors; lint, types and build pass
- [ ] Every interactive element has hover, focus and disabled states
- [ ] Motion respects reduced-motion
