# Taste Match — Overview & Roadmap

_Last updated 31 December 2026 · extension v0.6.1_

## What it is

A Chrome/Edge MV3 extension that scores taste match between the signed-in member and another
Letterboxd member on their profile page, and optionally lays Letterboxd out in a wider, cleaner
three-column design. Self-contained: only letterboxd.com requests in your own session, the
`storage` + `sidePanel` permissions only, no server, no analytics.

## Done

| Version | What landed |
|---|---|
| v0.2 – v0.3 | Header stats (Match / Both rated / Both watched) + right-hand sidebar (shadow DOM), floating pill fallback. Composite score — 60% closeness, 25% pattern, 15% likes — with 95% range, visible breakdown, collapsible film sections, avatars. Click-to-compare CTA, 24 h cache. |
| v0.4.0 – v0.4.1 | Three-column profile layout at ≥1000px: left rail = native sidebar, middle = favourites → recent activity → reviews, right rail = recent lists → activity feed. Popup toggle, exact undo, retargeted at the Dec 2026 markup. |
| v0.4.2 | Own-profile fixes: standalone Following moved to the left rail; avatars in a six-column grid filling the rail; recent-list poster strips stretched to the rail width. |
| v0.4.3 | Left rail hides the ad slot and the "Remove Ads" button as well as the banner, so the top hairline is level across the three columns; a standalone Watchlist section is moved into the rail ahead of Diary; Tags stays under Following. |
| v0.5.0 | Phase 1 no-flash boot: `src/boot.js` + `src/boot.css` at `document_start` (with `core.js`) add `html.tm-boot` on profile roots ≥1000px before first paint, keep the native `.cols-2` children invisible and lay a static skeleton in the final grid (matching `layout.css` at every breakpoint); `ui.js` calls `TasteMatchBoot.reveal()` once the layout decision is made (150ms fade-out, none under reduced motion), with a 1.5s safety timeout. Setting off, <1000px and other pages untouched; the first layout decision now waits for the stored setting so a switched-off layout never flashes. |
| v0.6.0 | **React rebuild + profile refresh + Match tab page.** Rebuilt on Vite + TypeScript + React 19 + Tailwind v4 + shadcn primitives, still producing one unpacked `dist/` (classic IIFE content script, classic boot script, popup). One token sheet (`src/styles/tokens.css`, `--tm-*`) feeds the popup, the shadow-root Match view (Tailwind `@theme inline`) and the hand-written host CSS (`extension/static/host/{layout,theme,match}.css`); legacy `extension/src/*` removed. Profile refresh under the layout switch: no poster wash; the tab-bar outline removed; header spans the content width; hero grid with native stats top-right, level with avatar and name; our three stats move into their own row under the bio in Letterboxd's stat markup and label classes (Match value orange). Floating pill and right-hand sidebar deleted. **Match** is a profile tab after Profile opening a page at `/<user>/?tm=match` under the header: pushState, Back closes, late native re-marking of Profile corrected, independent of the layout switch, never on your own profile. Page: score figure, range, two columns (340px / fluid, one column under 860px of view width), breakdown, totals, Refresh link, film accordions with remembered state, busy bar, error state with Try again. One button component for popup and page. Tailwind `@property` registrations hoisted to the page head (shadow roots ignore them). |
| v0.6.1 | **Review pass on the refresh + side panel.** Native boxed profile tab bar restored (border, radius, padding and centring kept; only the active Match underline is orange); the Match row now sits right-aligned directly under Letterboxd's own stats (`.tm-hero-stats` wrapper in `.profile-summary`) instead of on a line under the bio; the site header (logo, search, Add) aligned to the content edges via `width: calc(100% - 64px); max-width: 1336px` on `.site-header > section`; no divider hairline above the first section of each column (`tm-first`); every lists section moved to the right rail, Pinned lists first then Recent lists; Following above Tags at the end of the left rail; toolbar icon opens the browser **side panel** (Chrome/Edge 116+) via `sidePanel` + a `background.js` service worker, reusing the popup page at panel width; `docs/letterboxd-structure.md` added as the persistent Letterboxd DOM/CSS reference. |
| repo | First commit on GitHub (`ramizmortada/letterboxd`): docs screenshots dropped, README trimmed, this file added. |

**v0.6.0 check** (real unpacked `dist/` extension in headless Edge, mocks built from server HTML
fetched 31 Dec 2026 + that day's CSS, `/dave/` member profile and `/ramizmortada/` own profile):

- Hero: no wash, no `#taste-match` pill, header edges equal to the columns ([52, 1388] at 1440),
  avatar / name / native stats tops all at 472, Match row at y 592 full width; tab-bar border 0
  on all four sides; labels computed identical to native (GraphikWeb 10px, 0.75px tracking,
  #667788, uppercase), Match value orange only once a score exists; 0 film requests before asking.
- Tab: index 1 after Profile, `href="/dave/?tm=match"`, `aria-controls="tm-match-view"`; click
  pushes history 2→3, Match `-active` + orange underline, Profile stripped, view after the header
  with `cols-2` hidden and `tm-match-hide`, busy bar (2px, sliding) + "Reading @ramizmortada's
  films…"; result 91% (84–97%) in two columns at 1336px view width (340 / 948, gap 48), stacked
  single column at 700px (container query works on the view's own width); accordion state kept
  across Refresh (2 movie-list fetches); error 500 → Try again → result; stat click reopens with
  0 fetches; late native rehydrate → only Match active; Back restores profile + Profile tab,
  Forward reopens the cached result.
- Layout switch off while the page is open: `tm-layout-on` / `tm-wide` drop, tab + page stay,
  native nav border returns, Match row spans `1 / -1`, view two columns at 1440 (340 / 732) and
  1000 (340 / 572); switch on again re-applies the layout with the page still open.
- Direct load `/dave/?tm=match`: skeleton skipped, cached result, 0 fetches. Own profile at
  `/ramizmortada/?tm=match`: no stats row, no tab, no view, 0 fetches. Popup 380px wide, copy
  has no pill/sidebar wording, switch writes `tm:layout`.
- Errors in probe: none.

Still open from the Match side: not verified on live signed-in Letterboxd — the build environment
had no connected browser session to inspect the live DOM, and the mocks are server HTML without
Letterboxd's scripts, so late native hydration was emulated. The v0.5.0 boot-timing measurement
was taken on the Phase 1 build; the v0.6.0 boot script was only checked for skipping the skeleton
on `?tm=match`.

**v0.6.1 check** (real unpacked `dist/` in headless Edge, Dec 2026 mocks +
`mock2026-pinned.html`, which clones a Pinned lists section before Recent lists, `/dave/` and
`/ramizmortada/`; 50 checks passing):

- Header alignment at 1440px: site header section, wrap content box and columns all span
  [52, 1388]; logo left and search right land on the same edges; with the layout off the header
  section is the native 950px content-box again.
- Native tab bar kept: 1px `#24303c` on all four sides, 3px radius, native `12px 9px` tab padding,
  tabs still centred (first tab 281px inside the nav's left edge); only the active Match tab's
  underline turns orange (`rgb(255, 128, 0)`, 2px, opacity 1) while Profile's mark is cleared,
  restored on Back.
- Hero: `.tm-hero-stats` holds the native stats then the Match row; both right edges equal the
  content edge, the row top sits 10px under the native stats, stats top level with avatar and
  name; Match value orange; no underline on the row link.
- First section in the left, main and right columns has a transparent heading top border while
  the second section keeps the `rgba(216, 224, 232, 0.12)` hairline; exactly three `tm-first`.
- Right rail order Pinned lists → Recent lists → Activity, both lists sections tagged `tm-lists`;
  the left rail ends with the nested block ordered Following above Tags; no lists section left in
  the main column.
- Layout switch off: no hero wrapper (native stats back in `.profile-info`, row back in
  `.profile-summary` at `margin-top: 20px`, left-aligned), no `tm-first` / `tm-lists`, no right
  rail, 950px header; switch on restores everything.
- Own profile: layout on, hero wrapper built with native stats only, no Match row or tab,
  Following standalone at the end of the left rail, Recent lists + Activity in the right rail.
- Side panel: `chrome.sidePanel.getPanelBehavior()` returns `{ openPanelOnActionClick: true }`
  (set by `background.js`); the manifest has `sidePanel`, `background.service_worker`,
  `side_panel.default_path: "popup.html"`, no `action.default_popup`, minimum Chrome 116; the
  popup page is 380px wide by default and, with `html.tm-sidepanel` (set from
  `chrome.runtime.getContexts`), fills a 500px viewport without horizontal overflow.
- Errors in probe: none. `bun run typecheck` clean, 44/44 tests, build reports ten outputs.

Not seen live in v0.6.1: the real Pinned lists markup and position (the code matches `/lists/` or
`/lists/pinned/` links and "Pinned lists" / "Recent lists" headings, and orders Pinned before the
rest), the side panel UI itself (headless Edge cannot open it; verified through the stored panel
behaviour, the manifest and the fluid-width class), and the no-flash boot timing (measured on the
Phase 1 build, not re-measured here).

## Decisions (31 December 2026)

- **Component direction:** keep Letterboxd's typography (Graphik / Tiempos) and its dark palette.
  Refresh only the **button** and the **profile tab** components, using the *unslop* checklist
  (Damir Sokolovsky, CC BY 4.0) as the brief: quiet chrome, one accent, off-white primary button,
  one shared control radius, named transitions, visible focus ring, no glows or hue gradients.
- **Header wash — dropped.** A poster wash behind the profile header was built and then removed at
  the user's request: no custom gradient, the header sits on the page background.
- **Loader:** a quiet skeleton of the content columns, not a spinner. Static blocks (no looping
  shimmer), laid out in the same three-column grid as the final layout, so the real content
  replaces them in place. The header stays Letterboxd's own.
- **Match surface — built as a tab page:** the sidebar is replaced by a Match page opened from a
  **Match** tab in the profile tab bar.
- **Floating pill — dropped.** There is no fallback button; without a profile summary there are no
  stats and no tab.
- **Rebuild, not patch.** The legacy hand-written JS/CSS extension was rebuilt on Vite + React +
  Tailwind v4 + shadcn-style primitives; the old files were kept for reference until this release
  and then deleted (they remain in git history at tag `v0.5.0`).

### Refinements after the first refresh review

- **No wash, no tab-bar outline.** The full-width hairline / outline around
  `.profile-navigation` is removed under the layout and the active tab underline sits on the
  bar's bottom edge; the top hairline of each content section stays.
- **Hero grid.** `.profile-summary` is `100px minmax(0,1fr) auto` with areas
  `avatar name stats / avatar info stats / avatar bio bio / avatar mutuals mutuals / match match
  match`; `.profile-info { display: contents }`; Letterboxd's stats sit top-right with their top
  level with avatar and name; bio and mutuals follow; our row owns the last line.
- **Header = content width.** `.tm-wide > .profile-header` gets `margin: 0 0 32px`, undoing the
  `-col14` gutter inset so the header's edges equal the columns'.
- **Our stats speak the native stat language.** `div.profile-stats.tm-match-row` appended to
  `.profile-summary`, holding three `h4.profile-statistic.statistic.tm-stat[data-tm-stat]` with
  `span.definition.title-all-caps.-small` labels; figures and labels are otherwise Letterboxd's.
  Under `tm-layout-on` only the Match value is orange; with the layout off everything is native
  grey and the row spans `1 / -1` at the left edge, 20px under the header block. Links point at
  `/<user>/?tm=match` and open the page on click (modified clicks keep browser behaviour).
- **Match moves to its own tab page.** `li.navitem.tm-tab > a.navlink` ("Match") after Profile,
  `aria-controls="tm-match-view"`. Clicking pushes `/<user>/?tm=match` with
  `history.pushState`, scrolls to the top and starts a compare when no result exists yet. The view
  is `section#tm-match-view.tm-match-view[aria-label="Taste Match"] > div.tm-match-host` placed
  after `.profile-header`; the other children of `.content-wrap` get `tm-match-hide`; `html`
  gets `tm-match-on`. Works the same with the layout switch off. No close button.
- **Tabs are ours while the page is open.** `applyTabActive()` strips `-active` and
  `aria-current` from the other tabs and records what it stripped; when the bar is already clean
  it writes nothing. The store's MutationObserver now watches `class` and `aria-current` too, so
  a late native re-mark of Profile is noticed (300ms debounce) and removed again; Back / Forward
  sync from `popstate`.
- **Direct loads.** `boot.ts` skips the skeleton when the URL carries `?tm=match`; the store
  derives the tab state from the URL, so a reload or shared link lands on the Match page.
- **One button component** (`src/components/ui/button.tsx`): `text-sm font-medium tracking-normal`
  in the base; `leading-none` lives in each size string after its text size because
  tailwind-merge treats a later font size as clobbering an earlier line-height. Sizes 36 / 32 / 28 /
  40px tall; the `link` variant is a quiet underlined text button (`border-0 bg-transparent
  px-0`, 1px underline, 3px offset, `h-auto`).
- **Shadow root + Tailwind v4.** The Match view is a React root inside the view's shadow root
  (`<style data-tm-ui>` = compiled `app.css`, `[data-tm-root]`). Because browsers ignore
  `@property` rules inside shadow roots — and Tailwind's `border` reads the registered
  `--tw-border-style` — `index.tsx` extracts the 47 `@property` rules from the compiled sheet and
  injects them once into `document.head` (`style[data-tm-props]`) before mounting. Verified:
  borders on `dl` and `border-t` compute 1px solid inside the shadow root.
- **Match page layout.** `.tm-view-cols { container-type: inline-size; container-name: tm-view }`;
  `.tm-view-two` is one column with 24px row gap, and at container ≥860px becomes
  `340px minmax(0,1fr)` with a 48px column gap. Left: 54px/800 score, "% match", likely range,
  sample sentence, bar + gauge labels, **How the N% is built**, totals `dl`, notes, read-time row
  with the **Refresh** link, explainer. Right: film sections (`mt-4` + top hairline, first at 0).
  No shared films → single column. Busy: 2px track with a sliding 38% orange segment (static under
  reduced motion).
- **Popup copy** describes the stats row under the bio, the Match tab beside Profile and the
  browser Back button; it no longer mentions a pill or a sidebar.

### v0.6.1 review pass (supersedes parts of the review above)

- **Native tab bar restored.** Removing the bar's outline (v0.6.0) was reverted at the user's
  request: no `.profile-navigation` border, radius, padding or centring overrides remain; only
  `match.css` recolours the active Match tab underline to `var(--tm-accent)`. The custom tab bar
  block was deleted from `theme.css`.
- **Match row under the native stats, not under the bio.** `layout.ts` wraps the native
  `.profile-stats` and our `.tm-match-row` in `div.tm-hero-stats` at the end of
  `.profile-summary` (grid area `stats`, column flex, `align-items: flex-end`, `row-gap: 10px`),
  so the native stats stay top-right level with avatar and name and the Match row hangs directly
  below them on the same right edge. `stats.ts` mounts into `:scope > .tm-hero-stats` when
  present and falls back to `.profile-summary` (layout off → own full-width line,
  `margin-top: 20px`). `undoLayout()` moves the native stats back into `.profile-info` and
  rescues the row before removing the wrapper.
- **"Content width" now includes the site header.** Letterboxd's `.site-header > section` is
  950px/centred with absolutely positioned children anchored to its padding box (search
  `right: 0`, Add `right: 23px`). Padding it pushed those controls 32px past the content;
  instead under `tm-layout-on` it gets `box-sizing: border-box; width: calc(100% - 64px);
  max-width: 1336px` (48px at ≤1119px, matching the wrap's padding), so the logo, search and
  columns share one left and right edge.
- **No divider at the top of a column.** `markFirstSection()` tags the first visible
  direct-child `section` of each column with `tm-first`; `layout.css` makes its `.section-heading`
  top border transparent (also yir-promo and the ratings `.section-header > .section-heading`).
  Visibility is `hidden` + `display: none` only; `visibility` is deliberately not checked because
  the boot guard hides columns with `visibility`.
- **All lists in the right rail.** `layout.ts` moves every direct-child section linking `/lists/`
  or `/lists/pinned/` (or headed "Pinned lists" / "Recent lists") out of the left rail and main
  column into the right rail, Pinned first and then Recent, tagged `tm-lists`; the activity feed
  follows. The right rail's `aria-label` is "Lists and activity".
- **Following above Tags.** The nested `.cols-2` (Tags + Following) moves to the end of the left
  rail, with its Following column moved before its Tags column (recorded move, replayed in undo).
  Standalone `/following/` and `/tags/` sections are still handled for the own profile.
- **Toolbar icon opens the side panel.** Manifest v0.6.1 adds `sidePanel`, a
  `background.service_worker` (`src/background.ts` → `dist/background.js`, IIFE build mode) that
  calls `chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })`, and
  `side_panel.default_path: "popup.html"`; `action` keeps only `default_title`. Minimum Chrome
  116. The popup page is reused: `popup/main.tsx` adds `html.tm-sidepanel` when
  `chrome.runtime.getContexts({ contextTypes: ["SIDE_PANEL"] })` is non-empty, and `popup.css`
  drops the fixed 380px body in the panel so it fills the panel width.
- **Structure reference in the repo.** `docs/letterboxd-structure.md` records the page skeleton,
  tab bar and hero markup/CSS, native column order, the live-unknown Pinned lists note, the
  selector checklist and the layout rules; update it whenever a host selector changes.

### Design direction

- **Product.** A taste-comparison extension for Letterboxd members who want to know how closely
  their ratings agree with someone else's.
- **Character.** Quiet, exact, a little warm.
- **World.** A dark cinema — midnight blue-grey screens, poster light, amber marquee.
- **Moments.** The Match figure with its range bar; the Match tab opening into the page.
- **Signature.** The hairline + sentence-case section heading used everywhere, and orange kept
  for the Match number and the active Match tab only.

### Component notes

**Buttons** (`.button`, `.button-neue`, `.button-green`, `.button-action`, `.ajax-click-action.button`)
- One shape: 8px radius, 36px tall (32px small), 14–16px side padding, 14px/500 label.
- Primary: off-white from the neutral ramp with dark `#14181c` text. Secondary: transparent with a
  hairline border at ~14% of the text colour; hover steps the surface. Text link: quiet, underlined.
- Green stays a semantic state (watched / liked), not a button fill; orange never fills a button.
- Focus: 2px ring offset 2px. Transitions name only what changes (`background-color`,
  `border-color`, `color`, `transform`), ~120ms, one easing curve.

**Profile tabs** (`nav.profile-navigation > ul.navlist > li.navitem > a.navlink`)
- Letterboxd's native boxed bar is kept under the layout: 1px `#24303c` border, 3px radius,
  native `12px .5625rem` tab padding, tabs centred through the native auto margins on the first
  item and the item before the search icon. No custom height, padding or outline.
- Active: native 2px underline on the bar's bottom edge — off-white for native tabs, orange
  (`--tm-accent`) only for our Match tab (recoloured in `match.css`). Search and RSS icons stay
  native quiet icons in the same row.

**Poster wash — dropped.** Built in the first refresh pass (blurred first favourite poster behind
the header) and removed at the user's request; the theme no longer paints any header background.

## Next

### Phase 2 — Component refresh: buttons, tabs (done in v0.6.0)

Shipped: button system, tab refresh, hero grid. Poster wash dropped. Host CSS lives in
`extension/static/host/{layout,theme,match}.css`, scoped to `tm-*` classes on `<html>`.

### Phase 3 — Match view as a profile tab (done in v0.6.0)

As built:

- **Tab.** `li.navitem.tm-tab > a.navlink` right after Profile, member profile roots only.
  `aria-current="page"` + `-active` on Match while open; `?tm=match` pushed into history; Back,
  Forward and Profile restore the native tab. Late native hydration of Profile is corrected.
- **View.** `.profile-header` stays; the other wrap children are hidden and
  `section#tm-match-view` is mounted in `.content-wrap` — full content width at every window
  size, independent of the layout switch.
- **Layout.** Two columns: left 340px — score, range bar, breakdown, totals, notes, Refresh;
  right fluid — film sections. One column under 860px of view width. No shared films → single
  column.
- **Content** is the sidebar rendering rebuilt as React components in a shadow root on the view.
  Busy is a thin sliding bar under the heading. **Refresh** lives in the left column's read-time
  row. Sections collapse and remember state as before.
- **Header stats** stay as the at-a-glance row and the way in: clicking any of the three opens the
  page and scrolls to the top.
- **Removed:** the right-hand overlay sidebar, its open/close state, the floating pill fallback
  and the poster wash.

Verified in the `/dave/` mock at 1440 and 1000px with the layout on and off, at 700px container
width, direct `?tm=match` load, and the own-profile mock (see **v0.6.0 check** above).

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
- `bun run typecheck`, `bun run test` (44 tests), `bun run build` → `postbuild: dist/ ready (10
  required files present)`; headless-Edge probe run against the mocks; `git status` review;
  commit only intended files (`dist/` is ignored, screenshots/mocks stay in temp); push.
- Bump the version in both files together — the v0.6.1 commit carries 0.6.1 in
  `extension/manifest.json` and `package.json`.

## Open questions

1. **Toggles** — settled for now: one switch (in the side panel page, the reused popup) governs
   the three-column profile layout only; the Match tab and page are always available and need no
   switch. The component refresh uses the same `tm-layout-on` scope, so switch-off returns
   Letterboxd's own styling.
2. **Which page after the profile** — home, film or review?
3. **Width scope** — do other page layouts apply only at ≥1000px like the profile layout, or at
   every width?
4. **Match tab position** — settled: right after Profile.
5. **Live check** — run the built `dist/` against signed-in letterboxd.com on a machine with a
   browser session before calling v0.6.1 verified: the Match tab against hydrated Letterboxd
   scripts and `-col14` header margins, the real Pinned lists markup and position in the right
   rail, and the side panel opening on a toolbar click (Chrome/Edge 116+).

## Rules that stay constant

- Only letterboxd.com requests in the user's own session; `storage` + `sidePanel` permissions
  only; no server, accounts, analytics or remote code.
- Any layout change must be reversible (`applyLayout` / `undoLayout`, CSS scoped to a `tm-*` class
  on `<html>`), must not clone or rebuild Letterboxd's nodes, and must leave narrow windows and
  other pages alone.
- Content is read from Letterboxd's own markup; when a selector stops matching, degrade (leave the
  page alone or show a clear message) rather than show something wrong.
- Screenshots and mocks stay in temp, never in the repo.
