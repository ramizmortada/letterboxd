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

## Next

### Phase 1 — No-flash layout boot (next)

**Problem.** The content script runs at `document_idle`, so the native page paints first and then
jumps into the three-column layout.

**Approach**
- New `extension/src/boot.js` + `src/boot.css`, a second content-script entry at
  `run_at: "document_start"` on `https://letterboxd.com/*` (`core.js` loaded with it for
  `TasteMatch.profileFromUrl`).
- `boot.js`: on a profile root, viewport ≥1000px and `tm:layout` not false → put `html.tm-boot` on
  `<html>` before first paint. `boot.css`: page background, `.content-wrap` hidden, a small centred
  "Taste Match" mark and spinner. Storage callback (setting off) or a 1.5 s safety timeout removes
  the class.
- `ui.js`: remove `tm-boot` right after `syncLayout()` has applied (or declined) the layout on the
  first pass; short fade-in.
- Setting off, window under 1000px or any other page: the class is never added.

**Done when:** hard reload at 1440 and 1024 shows the loader, then the finished layout — no flash
of the native page; setting off and <1000px look exactly as today; if the script fails, the page
appears within 1.5 s.

**Risks:** a slow storage callback on a cold profile (mitigate: hide first, never show native then
jump); soft navigation (Letterboxd swaps pages without reload) — boot only runs on hard loads.

### Phase 2 — Design foundation: tokens + components

- `src/theme.css`: design tokens (colour scale on Letterboxd's dark palette, spacing 4/8/12/16/24/32,
  radii, type scale, borders/hairlines, focus ring, shadows) and refreshed components, all scoped
  under our own `html.tm-*` class so Letterboxd's page is untouched when the extension is off.
- Components to refresh, in order: buttons (primary, secondary, icon, and Letterboxd's
  `.button`/`.modaltrigger`), the Match pill and sidebar chrome, pills/badges (watched, liked,
  rating chips), profile nav tabs, section headings + "All" links, stat blocks, poster cards
  (radius, hover, focus), review/list cards, tag chips, form fields and selects, tooltips.
- Contrast ≥ AA, no remote fonts or images, no purple gradients/glows.

**Done when:** the profile page and popup use the refreshed components with no layout regression
(44 core tests + smoke, toggle-off restores a clean page).

### Phase 3 — Page-by-page structure + component rollout

Today the overhaul only runs on profile roots: `TasteMatch.profileFromUrl` accepts a single path
segment, so sub-pages and other page types need their own page detection. Each page is its own
milestone: fetch live HTML + CSS → build a mock → scoped page class and CSS → verify 1440/1024 and
toggle-off → screenshots kept out of the repo.

| # | Page | URL | Sketch |
|---|---|---|---|
| 3a | Home | `/` | activity feed in a centred column, popular reviews / podcast / crew lists in a right rail; restyled feed entries and buttons |
| 3b | Film | `/film/<slug>/` (and `/<user>/film/<slug>/`) | wider container; hero with backdrop, poster, title, rating block (average, histogram, your stars, like, watchlist buttons); cast/crew and similar films in a right rail |
| 3c | Review | `/<user>/review/<id>/` | single review in a comfortable reading measure, comments restyled beneath |
| 3d | Lists | `/<user>/lists/`, `/list/<id>/` | card grid + list detail header |
| 3e | Grids | `/<user>/films/`, `/<user>/diary/`, search | poster grid density, filters, pagination |

Order of 3a–3e to be confirmed.

### Phase 4 — Release hygiene

- Version bump in `extension/manifest.json` and `package.json`; add a row to the Done table here.
- `README.md` only for user-facing behaviour; history stays in this file.
- `bun tests/core.test.js`, compile check (`bun build … --outfile=NUL` and delete the stray `NUL`),
  per-page smoke; commit and push.

## Open questions

1. **Component direction** — stay close to Letterboxd's dark palette with our orange accent, or a
   more distinct look (own card treatment, typography pairing)?
2. **Loader look** — dark cover with a small mark + spinner, or simply hide the columns until the
   layout is ready (no visible loader on fast loads)?
3. **Toggles** — one "Taste Match theme" switch, or separate switches for profile layout, page
   layouts and components?
4. **Which page after the profile** — home, film or review?
5. **Width scope** — do the restyle and other page layouts apply only at ≥1000px like the profile
   layout, or at every width?

## Rules that stay constant

- Only letterboxd.com requests in the user's own session; `storage` permission only; no server,
  accounts, analytics or remote code.
- Any layout change must be reversible (`applyLayout` / `undoLayout`, CSS scoped to a `tm-*` class
  on `<html>`), must not clone or rebuild Letterboxd's nodes, and must leave narrow windows and
  other pages alone.
- Content is read from Letterboxd's own markup; when a selector stops matching, degrade (leave the
  page alone or show a clear message) rather than show something wrong.