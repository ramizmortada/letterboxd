# Taste Match for Letterboxd

A small Chrome/Edge (Manifest V3) extension that shows how alike your film taste is to another
member's — a 0–100% **Taste Match** built from how close your star ratings are, whether they move
together, and whether you like the same films — right on their Letterboxd profile page. Everything
runs in your own browser, using your own Letterboxd session: there is no account, no server and no
third party.

Current version: **0.6.1**. What changed and what is planned next: [ROADMAP.md](ROADMAP.md).

## Build and install (unpacked)

1. In the project folder run `bun install` once, then `bun run build`. This writes the unpacked
   extension to `dist/` (popup / side panel page, content script, boot guard, background service
   worker, host CSS and manifest).
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `dist` folder.
4. Signed in to Letterboxd, open any member's profile (`https://letterboxd.com/<username>/`).
5. A row of three stats joins the profile header: **Match**, **Both rated** and **Both watched**,
   labelled exactly like Letterboxd's own stats. With the three-column layout on they sit
   right-aligned directly under Letterboxd's own stats; with it off they take a full-width line
   under the bio. Until you compare, Match reads **Click to compare** beneath it.
6. Click any of the three stats, or the new **Match** tab right after **Profile**. The match page
   opens under the header and reads both film lists; cached lists give the score straight away.
   The browser's Back button returns to the profile. Your own profile gets none of this.
7. Click the extension's toolbar icon to open Taste Match in the browser's **side panel**
   (Chrome/Edge 116+) instead of a popup, so it stays open beside Letterboxd.

On windows 1000px or wider the profile page is also rearranged into three columns (see
[Profile layout overhaul](#profile-layout-overhaul)). The side panel's **Three-column profile
layout** switch turns that off; the Match tab and page work either way.

Chrome warns about developer-mode extensions at startup; that is normal for unpacked extensions.

## Taste Match

### The score

A weighted blend of three signals, each scored 0–100% with **50% = no relationship** and
**100% = a complete match**:

| Signal | Weight | What it measures | 0% | 50% | 100% |
|---|---|---|---|---|---|
| Rating closeness | 60% | how near your stars are: `1 − average gap ÷ 4.5` | 4.5★ apart on average | 2.25★ apart | same rating every time |
| Rating pattern | 25% | whether your ratings rise and fall together (Pearson r, mapped `(r+1)/2`) | opposite ordering | unrelated | lockstep |
| Like agreement | 15% | whether you heart the same films more often than chance (φ of the 2×2 like table, mapped `(φ+1)/2`) | hearts never coincide | independent | identical hearts |

If a signal has nothing to measure (one of you rated everything the same, nobody liked anything)
it is left out and its weight is shared out between the rest. A score needs at least **10 films
you have both rated**. The weights are a judgement call, which is why the Match page shows every
component.

- **Likely range** — an approximate 95% range under the big number (Fisher-z for r, mean ± 1.96·SE
  for the gap, 1.96/√(N−1) for φ, blended the same way), drawn as a grey band on the bar. About
  16 points wide at 12 shared ratings, about 6 at 60.
- **How the number is built** — each signal with its weight, its 0–100% value, a meter with a tick
  at the 50% mark, and the raw values behind it (average gap, r, φ).

### Header stats

- The three stats use Letterboxd's own stat markup and label classes — so **MATCH**, **BOTH
  RATED** and **BOTH WATCHED** read exactly like **FILMS**, **THIS YEAR** and **FOLLOWING** above
  them. With the three-column layout on they sit right-aligned directly under the default stats
  (same right edge as the content); with the layout off they keep a full-width line of their own
  under the bio. With the layout on, the Match figure is the one warm accent; the other values
  are the native off-white.
- Before any comparison Match reads **Match** with **Click to compare** beneath it, and the other
  two show a dash. While the lists are read the row shows **Reading films…**. Once a score exists
  it reads e.g. **63% Match**, **24 Both rated**, **233 Both watched** — with no requests when both
  lists are cached. Nothing is fetched in the background.
- Clicking any of the three opens the Match page (a modified click still opens it in a new tab).
  No stats, tab or page appear on your own profile.

### Match tab and page

- **Tab.** A **Match** tab is added right after Letterboxd's **Profile** tab on member profiles and
  links to `/<username>/?tm=match`. Opening it pushes that URL into history, makes Match the
  active tab (orange underline) and clears the active mark from Profile; Back restores the native
  tab. If Letterboxd's own script re-marks Profile after a late hydration, the mark is taken off
  again. No tab is added on your own profile, even at `?tm=match`.
- **Page.** The profile header stays where it is; everything under it is hidden and a Taste Match
  page takes its place in the content wrap — full content width, at any window size, whether or
  not the three-column layout is on. The view is a small React app mounted in a shadow root, so
  its styles never reach the rest of the page.
- **Layout.** On a wide view the page is two columns: on the left the big score figure with its
  likely range and sample sentence, the 0–100% bar, **How the N% is built** (the three signals with
  weight, value and meter), the totals, the read time with a **Refresh** link, and a short
  explainer; on the right the film sections. Under 860px of view width it becomes one column with
  the sections under the score. A pair with no films in common gets a single column with just the
  message and the totals.
- **Film sections**, each collapsible (open by default when it holds 10 or fewer films, closed
  when longer; the open state is remembered, including across **Refresh**): **Same rating**,
  **Biggest disagreements** (at least 1.5★ apart, largest first), **Both loved · 4★ or more**,
  **Both liked**, **Only one liked** (shows who liked it, plus both ratings where they exist).
  Each film links to its Letterboxd page.
- **Totals and captions:** **Both rated**, **Both watched**, **Overlap** (shared ÷ everything
  either of you watched), **Average rating gap**, **share within 1★**, **Both liked** and **Like
  agreement**.
- **Avatars** — both profile pictures head the Match page: the member's from the profile page
  already open, yours fetched once from your own profile and cached for a day. Missing or blocked
  pictures fall back to the member's initial.
- **States** — while reading, a thin sliding bar under the heading and **Reading @you's films…**;
  fewer than 10 shared ratings shows "Not enough shared ratings yet" (or "No shared ratings yet")
  with the totals instead of a score; on failure, the message with **Try again** and **Copy
  details**, plus the technical details folded away. **Refresh** forces a fresh read of both lists.
- The old right-hand sidebar and the floating bottom-right pill are gone; there is no close button
  on the page — Back or the Profile tab returns to the profile.

### Buttons

One button component serves the side panel and the Match page: 8px radius, 36px tall (32 small, 28
extra-small, 40 large), 14px/500 labels with single-line leading, off-white primary, bordered
secondary, and a quiet underlined text link for **Refresh**. Orange never fills a button.

## Profile layout overhaul

On any profile page — other members' and your own — on windows **1000px or wider**, Letterboxd's
`.content-wrap` widens from its fixed 950px to at most 1400px and the page becomes three columns:

| Column | Contents |
|---|---|
| Left rail (280px) | the page's own sidebar: bio, yearly-stats promo, watchlist, diary, ratings histogram, then **following, then tags** (paired on member pages, standalone Following on your own). Following avatars sit in a six-column grid filling the rail. The ad banner, the ad slot and the "Remove Ads" button are hidden, so the first section sits level across all three columns |
| Middle (fluid) | favourites, then recent activity (the four most recent films) in a four-across row under them, then the pinned / recent / popular reviews |
| Right rail (368px, new `<aside>`) | **every lists section — Pinned lists first, then Recent lists** (Letterboxd's own stacked cards, each poster strip spanning the rail) — then the activity feed |

- **Header and hero.** The header is left on the page background — no poster wash — and spans the
  full content width, the same edges as the columns below: Letterboxd's own top bar (logo, search,
  Add) is widened to match, not only the profile header. Avatar, name with its actions and the bio
  form the left of the hero; Letterboxd's own stats sit top-right, their tops level with the avatar
  and name; our Match row sits right-aligned directly below those stats.
- **Tab bar.** Letterboxd's native boxed tab bar is kept as it is (border, radius, centred tabs);
  only the active **Match** tab's underline is recoloured orange.
- **Widths** step down with the window: 248 / fluid / 312px with 32px gaps from 1120px, and
  232 / fluid / 276px with 24px gaps from 1000px. A profile with neither lists nor an activity
  feed loses the right rail and gets two columns.
- **Undo is exact.** `applyLayout()` only moves existing nodes and records each move;
  `undoLayout()` replays them in reverse and removes what was injected. Every rule in
  `layout.css` is scoped to `html.tm-layout-on`, so turning the switch off (or leaving the profile)
  restores Letterboxd's own page immediately — while a Match page is open, the tab and page stay
  and only the layout rules drop out. The overhaul makes no requests.
- **No flash on load.** On a hard load of a wide profile page a small boot script runs before the
  first paint: it widens the wrap and keeps the native columns invisible behind a static
  skeleton in the same grid. Once the layout is in place it fades out over the finished page
  (about 150ms; instantly with reduced motion). The header is never hidden, and a direct load of
  `?tm=match` skips the skeleton. If the page is not handed over within 1.5s, the setting is off,
  or the window is under 1000px, the native page shows as usual.
- **Look** — one hairline above each section heading (sentence case, no tracking) except the first
  section in each column, which has no divider line above it; a 32px rhythm between blocks, quiet
  tabular numbers, and one warm accent: the Match figure and the Match tab.

## How it reads Letterboxd

The extension fetches `/<username>/films/` and its `/page/N/` pages from letterboxd.com in your
own session and parses the poster grid: film ID, the `rated-N` class, the `liked` heart marker and
the poster title/slug. It reads **all** pages of both lists, so the comparison is not biased
toward a subset of either library. Avatars come from the profile page already open and one fetch
of `/<your-username>/`.

- Requests go out one page at a time, about half a second apart. A 1,000-film member takes about
  14 page loads (roughly 7 seconds) the first time.
- Each film list is cached in `chrome.storage.local` for **24 hours**; at most 40 lists are kept.
  **Refresh** on the Match page or **Clear cached film lists** in the side panel forces a fresh
  read.
- Lists are fetched only when you ask for a comparison: clicking a stat or the Match tab with no
  result yet, or opening `/<username>/?tm=match`. Private profiles, pages you cannot see or a
  signed-out session show a clear message instead of a score.

## Permissions

| Permission | Why |
|---|---|
| `storage` | Cache film lists, and remember the one layout setting (`tm:layout`). Nothing else. |
| `sidePanel` | Open the extension in the browser's side panel when the toolbar icon is clicked. The popup page is reused as the panel. |
| Background service worker | Sets `sidePanel.setPanelBehavior({ openPanelOnActionClick: true })` once; no network, no other work. |
| Content script on `https://letterboxd.com/*` | Add the hero stats row, the Match tab and its page, rearrange the profile layout on wide screens, and fetch same-origin pages. |

No `cookies`, `tabs`, `scripting`, no `<all_urls>`, no host permission beyond the content-script
match, and no network destination other than letterboxd.com. The score, cache and UI are local.

## Honest limits

- **The weights are a judgement call.** 60/25/15 is a reasonable reading of "how alike is our
  taste", not an official truth — hence the visible breakdown.
- **A small rated sample is the biggest caveat.** A pair who both watched 1,000 films but rated 24
  is scored on those 24. The range shows how much that could move.
- **Likes are sparse and everyone likes a lot.** The like signal is chance-corrected, so raw
  "both liked" counts never inflate the score; when one of you likes almost everything or almost
  nothing the signal is left out.
- **Watchlists, reviews and watched-without-rating** do not affect the percentage; watched-only
  films count toward overlap and the like signal.
- **Letterboxd markup can change.** The film-grid parser and the layout both read Letterboxd's
  class names (current markup: Dec 2026). When they stop matching the extension reports a read
  error or leaves the layout alone rather than showing a wrong result; the places to adjust are
  `parseFilmsPage` in `src/lib/core.ts`, the selectors in `src/content/*.ts` and the host CSS in
  `extension/static/host/`. The DOM and CSS facts the extension relies on are written down in
  [docs/letterboxd-structure.md](docs/letterboxd-structure.md). This is page-reading, not an
  official API or theme.
- **Desktop only, for now.** The overhaul is written for the desktop page; the mobile layout is
  untouched.

## Project layout

```
extension/
  manifest.json             MV3 manifest — storage + sidePanel, background worker, side panel page, boot guard at document_start, content script at document_idle
  static/host/layout.css    three-column profile layout, site header width, section hairlines (scoped to html.tm-layout-on)
  static/host/theme.css     hero grid, profile buttons and Match row placement (layout-on)
  static/host/match.css     Match tab underline and Match page rules, always on (independent of the layout switch)
  static/host/boot.css      boot skeleton styles, in the same three-column grid as layout.css
docs/
  letterboxd-structure.md   persistent reference: Letterboxd DOM, native CSS facts, selectors the extension depends on
src/
  background.ts             service worker: clicking the toolbar icon opens the side panel
  lib/core.ts               pure logic: URL/username detection, film-grid parser, Pearson/phi, compare()
  lib/api.ts                film-list fetching, caching, prune/clear (chrome.storage.local)
  content/boot.ts           document_start guard: tm-boot class, static skeleton, 1.5s safety release
  content/index.tsx         content entry: mounts the React Match view in a shadow root, hoists Tailwind's @property rules
  content/store.ts          state, storage watch, URL sync (pushState / popstate)
  content/layout.ts         applyLayout / undoLayout (columns, lists, Following/Tags order, hero wrapper, tm-first)
  content/stats.ts          header stats row
  content/match.ts          Match tab + page insertion, active-tab guard
  content/ui/               React Match page: MatchView, ResultView, Breakdown, FilmSection, BusyView, ErrorView, AvatarChip
  popup/                    popup + side panel page: how it works, layout switch, cached lists, clear cache
  components/ui/            shadcn-style primitives (button, accordion, switch, card, …)
  styles/tokens.css         one token sheet (--tm-*), shared by the popup, the shadow view and the host CSS
  styles/app.css            Tailwind v4 entry, @theme mapping and Match-page CSS (container query, progress bar)
scripts/postbuild.mjs       copies manifest, tokens.css and host CSS into dist/, checks the 10 outputs
tests/core.test.js          44 tests for the pure logic — no browser needed
tests/fixtures/             trimmed copy of a real /films/ page the parser is tested against
```

## Scripts and tests

- `bun run build` — Vite builds the popup / side panel page, content script, boot guard and
  background service worker, then `postbuild.mjs` copies the manifest, tokens and host CSS into
  `dist/` and checks all ten required files.
- `bun run typecheck` — `tsc --noEmit`.
- `bun run test` — 44 tests for `src/lib/core.ts`, all passing; `linkedom` is a dev-only
  dependency used by the tests, never by the extension.
- `dist/` is build output and is not committed. Screenshots and mocks used during review live
  outside the repo.

## Tests and verification

- `bun run typecheck` clean, `bun run test` 44/44, `bun run build` reports all ten outputs
  (`background.js` included).
- **Built extension loaded unpacked in headless Edge against mock profiles** (Dec 2026 server
  HTML plus Letterboxd's CSS; `mock2026-pinned.html` adds a Pinned lists section before Recent
  lists), 50 checks passing:
  - site header section edges, logo left and search right equal the wrap's content edges and the
    columns' edges at 1440px; native tab bar box (1px `#24303c`, 3px radius), native tab padding
    and centred tabs; no divider above the first section of each column while later sections keep
    their hairline;
  - hero: native stats and Match row inside `.tm-hero-stats`, both right-aligned to the content
    edge, row 10px under the native stats, stats top level with avatar and name; Match value
    orange, row link not underlined;
  - right rail order Pinned lists → Recent lists → Activity (both lists sections tagged
    `.tm-lists`); left rail ends with the nested block ordered Following above Tags;
  - Match tab opens the view, turns the active underline orange (2px) and clears Profile's mark;
    Back restores Profile and removes the view;
  - layout switch off restores the native page exactly (no `.tm-hero-stats`, native stats back
    in `.profile-info`, row back in `.profile-summary` on its own full-width line, no
    `.tm-first` / `.tm-lists`, no right rail, 950px header); switching on restores everything;
  - own profile: layout on, hero wrapper built, no Match row or tab, Following in the left rail,
    Recent lists and Activity in the right rail;
  - side panel: `chrome.sidePanel.getPanelBehavior()` returns `{ openPanelOnActionClick: true }`
    (set by the service worker); manifest has `sidePanel`, `background.service_worker`,
    `side_panel.default_path` and no `default_popup`; the popup page is 380px wide by default
    and, with `html.tm-sidepanel`, fills a 500px viewport without horizontal overflow (the class
    is set from `chrome.runtime.getContexts` when running in a side panel);
  - no console or page errors.
- **Not verified on live signed-in Letterboxd:** live pages return 403 to this machine and no
  browser session is connected, so the mocks are server HTML without Letterboxd's own scripts.
  In particular the live Pinned lists markup and position could not be inspected (the code
  recognises it by its `/lists/` link or heading text and orders Pinned before Recent), the
  browser side panel itself was not opened in headless Edge (verified through the stored panel
  behaviour, the manifest and the page's fluid-width class), and the no-flash boot timing was
  measured in an earlier run of the Phase 1 build.