# Taste Match — Overview & Roadmap

_Last updated 31 December 2026 · extension v0.4.3_

## What it is

A Chrome/Edge MV3 extension that scores taste match between the signed-in member and another
Letterboxd member on their profile page, and optionally lays Letterboxd out in a wider, cleaner
three-column design. Self-contained: only letterboxd.com requests in your own session, the
`storage` permission only, no server, no analytics.

## Done

| Version | What landed |
|---|---|
| v0.2 – v0.3 | Header stats (Match / Both rated / Both watched) + right-hand sidebar (shadow DOM), floating pill fallback. Composite score — 60% closeness, 25% pattern, 15% likes — with 95% range, visible breakdown, collapsible film sections, avatars. Click-to-compare CTA, 24 h cache. |
| v0.4.0 – v0.4.1 | Three-column profile layout at ≥1000px: left rail = native sidebar, middle = favourites → recent activity → reviews, right rail = recent lists → activity feed. Popup toggle, exact undo, retargeted at the Dec 2026 markup. |
| v0.4.2 | Own-profile fixes: standalone Following moved to the left rail; avatars in a six-column grid filling the rail; recent-list poster strips stretched to the rail width. |
| v0.4.3 | Left rail hides the ad slot and the "Remove Ads" button as well as the banner, so the top hairline is level across the three columns; a standalone Watchlist section is moved into the rail ahead of Diary; Tags stays under Following. |
| repo | First commit on GitHub (`ramizmortada/letterboxd`): docs screenshots dropped, README trimmed, this file added. |

Still open from the Match side: not verified on live signed-in Letterboxd (tests run on
headless-Edge mocks built from server HTML fetched 31 Dec 2026 plus that day's CSS).

## Decisions (31 December 2026)

- **Component direction:** keep Letterboxd's typography (Graphik / Tiempos) and its dark palette.
  Refresh only the **button** and the **profile tab** components, using the *unslop* checklist
  (Damir Sokolovsky, CC BY 4.0) as the brief: quiet chrome, one accent, off-white primary button,
  one shared control radius, named transitions, visible focus ring, no glows or hue gradients.
- **Header wash:** the first favourite film's poster becomes a soft, heavily blurred colour wash
  behind the top of the profile header (CSS-only, no pixel reading).
- **Loader:** a quiet skeleton of the content columns, not a spinner. Static blocks (no looping
  shimmer), laid out in the same three-column grid as the final layout, so the real content
  replaces them in place. The header stays Letterboxd's own.
- **Match surface:** the sidebar is replaced by an inline **Match view** opened from a new
  "Match" tab in the profile tab bar (Phase 3).

### Design direction

- **Product.** A taste-comparison extension for Letterboxd members who want to know how closely
  their ratings agree with someone else's.
- **Character.** Quiet, exact, a little warm.
- **World.** A dark cinema — midnight blue-grey screens, poster light, amber marquee.
- **Moments.** The poster wash at the top of the profile; the Match figure with its range bar.
- **Signature.** The hairline + sentence-case section heading used everywhere, and orange kept
  for the Match number and the active Match tab only.

### Component notes

**Buttons** (`.button`, `.button-neue`, `.button-green`, `.button-action`, `.ajax-click-action.button`)
- One shape: 8px radius, 36px tall (32px small), 14–16px side padding, 14px/500 label.
- Primary: off-white from the neutral ramp with dark `#14181c` text. Secondary: transparent with a
  hairline border at ~14% of the text colour; hover steps the surface. Text link: quiet, underline
  on hover.
- Green stays a semantic state (watched / liked), not a button fill; orange never fills a button.
- Focus: 2px ring offset 2px. Transitions name only what changes (`background-color`,
  `border-color`, `color`, `transform`), ~120ms, one easing curve.

**Profile tabs** (`nav.profile-navigation > ul.navlist > li.navitem > a.navlink`)
- One hairline under the bar; tabs 40px tall, 0 12px padding, 15px/500, sentence case; inactive
  text `#9ab`, hover `#d8e0e8`.
- Active: text `#eaf0f5` plus a 2px underline on the hairline — off-white for native tabs, orange
  for our Match tab. Search and RSS icons stay quiet 16px icons in the same row. No pills.

**Poster wash** — the first favourite poster (`#favourites .poster-grid img`) sits in an
`aria-hidden` layer behind the header content: `object-fit: cover`, `filter: blur(56px)
saturate(1.25)`, `scale(1.3)`, masked to fade out by ~70% of the header height, with a dark
overlay keeping header text ≥ AA contrast. No favourites or a blocked image → no wash. Pixel
reading is not possible from a content script (cross-origin posters taint a canvas and send no
CORS), so the poster itself, blurred, is the wash — same effect, zero extra requests.

## Next

### Phase 1 — No-flash boot with skeleton (next)

**Problem.** The content script runs at `document_idle`, so the native page paints first and then
jumps into the three-column layout.

**Approach**
- `extension/src/boot.js` + `src/boot.css`, a second content-script entry at
  `run_at: "document_start"` on `https://letterboxd.com/*` (`core.js` loaded with it for
  `TasteMatch.profileFromUrl`).
- Profile root, viewport ≥1000px, `tm:layout` not false → `html.tm-boot` on `<html>` before first
  paint; the children of `.cols-2` are hidden and a skeleton (injected by `boot.js` once the
  parser has produced `.cols-2`) fills the same grid: left rail — heading bars, text lines, six
  avatar circles; main — heading + four 2:3 poster boxes + heading + four poster boxes; right
  rail — two five-poster strips and text lines. Same breakpoints as `layout.css`
  (280 / 1fr / 368 → 248 / 312 → 232 / 276), so nothing moves when the real nodes appear.
- Storage callback (setting off) or a 1.5 s safety timeout removes `html.tm-boot`; `ui.js`
  removes it right after `syncLayout()` on the first pass. One short fade-in (~150ms); none under
  `prefers-reduced-motion`.
- The header stays Letterboxd's own and is never hidden. The skeleton is static — no looping
  pulse or shimmer.
- Setting off, window under 1000px or any other page: the class is never added.

**Done when:** hard reload at 1440 and 1024 shows header + skeleton, then the finished layout in
place — no flash of the native columns and no layout shift; setting off and <1000px look exactly
as today; if the script fails, the real page shows within 1.5 s.

**Risks:** storage callback slower than first paint on a cold profile (hide first; never show
native then jump); soft navigation (Letterboxd swaps pages without reload) — boot runs on hard
loads only.

### Phase 2 — Component refresh: buttons, tabs, poster wash

- Styles in `src/theme.css` (or `layout.css`), scoped to a `tm-*` class on `<html>`, active on
  profile pages while the layout is on. Typography, palette and all other components stay
  Letterboxd's.
- Verify in the `/dave/` and own-profile mocks: button states (default, hover, focus, active,
  small, disabled), tab states (inactive, hover, active, focus, with icons), wash (with poster,
  without favourites, blocked image), 1024 layout, contrast check.

**Done when:** states render as specified in the mock; header text contrast stays ≥ AA with the
wash on; toggle-off restores Letterboxd's own styles; 44 tests pass.

### Phase 3 — Match view as a profile tab (replaces the sidebar)

- **Tab.** Inject `li.navitem.tm-tab > a.navlink` ("Match") into `ul.navlist` right after the
  `Profile` item, on member profile roots only (never on your own profile, never on sub-pages).
  Clicking it does not navigate: it sets `aria-current="page"`, pushes `?tm=match` into history
  and flips the view. `Profile` is a real link back; browser Back closes the view too.
- **View.** `.profile-header` stays; everything under it (`.cols-2`) is hidden while the view is
  active and a `<section class="tm-match-view">` is mounted in `.content-wrap` — full content
  width, at every window width, independent of the layout toggle.
- **Layout.** Two columns on wide screens: left (320–360px) — score figure, range bar, three-signal
  breakdown, totals; right (fluid) — the film sections (Same rating, Biggest disagreements, Both
  loved, Both liked, Only one liked) as collapsible rows with room to breathe. One column under
  ~900px.
- **Content** is the existing sidebar rendering moved into a shadow root on the view (style
  isolation, code reuse); "Reading films…" progress becomes a thin bar under the heading.
- **Header stats** stay as the at-a-glance row and the CTA: clicking Match opens the view (and
  scrolls to the top). The floating pill fallback opens the same view (overlay when there is no
  main column to swap).
- **Removed:** the right-hand overlay sidebar and its open/close state.

**Done when:** tab and view work on the member mock and at 950px (no layout); `?tm=match` opens
the view; Back closes it; toggle-off leaves no trace; sections collapse and remember state as
today.

### Phase 4 — Page-by-page structure + components

Today the overhaul only runs on profile roots: `TasteMatch.profileFromUrl` accepts a single path
segment, so sub-pages and other page types need their own page detection. Each page is its own
milestone: fetch live HTML + CSS → build a mock → scoped page class and CSS → verify 1440/1024 and
toggle-off → screenshots kept out of the repo.

| # | Page | URL | Sketch |
|---|---|---|---|
| 4a | Home | `/` | activity feed in a centred column, popular reviews / podcast / crew lists in a right rail; restyled feed entries and buttons |
| 4b | Film | `/film/<slug>/` (and `/<user>/film/<slug>/`) | wider container; hero with backdrop, poster, title, rating block (average, histogram, your stars, like, watchlist buttons); cast/crew and similar films in a right rail |
| 4c | Review | `/<user>/review/<id>/` | single review in a comfortable reading measure, comments restyled beneath |
| 4d | Lists | `/<user>/lists/`, `/list/<id>/` | card grid + list detail header |
| 4e | Grids | `/<user>/films/`, `/<user>/diary/`, search | poster grid density, filters, pagination |

Order of 4a–4e to be confirmed.

### Phase 5 — Release hygiene

- Version bump in `extension/manifest.json` and `package.json`; add a row to the Done table here.
- `README.md` only for user-facing behaviour; history stays in this file.
- `bun tests/core.test.js`, compile check (`bun build … --outfile=NUL` and delete the stray `NUL`),
  per-page smoke; commit and push.

## Open questions

1. **Toggles** — one "Taste Match" switch, or separate switches for profile layout, Match view and
   the component refresh?
2. **Which page after the profile** — home, film or review?
3. **Width scope** — do other page layouts apply only at ≥1000px like the profile layout, or at
   every width?
4. **Match tab position** — right after "Profile" (recommended) or at the end, before search/RSS?
5. **Primary button colour** — off-white with dark text (recommended) or keep Letterboxd's green
   action fill?

## Rules that stay constant

- Only letterboxd.com requests in the user's own session; `storage` permission only; no server,
  accounts, analytics or remote code.
- Any layout change must be reversible (`applyLayout` / `undoLayout`, CSS scoped to a `tm-*` class
  on `<html>`), must not clone or rebuild Letterboxd's nodes, and must leave narrow windows and
  other pages alone.
- Content is read from Letterboxd's own markup; when a selector stops matching, degrade (leave the
  page alone or show a clear message) rather than show something wrong.