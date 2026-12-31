# Taste Match for Letterboxd

A small Chrome/Edge (Manifest V3) extension that shows how alike your film taste is to another
member's — a 0–100% **Taste Match** built from how close your star ratings are, whether they move
together, and whether you like the same films — right on their Letterboxd profile page. Everything
runs in your own browser, using your own Letterboxd session: there is no account, no server and no
third party.

Current version: **0.5.0**. What changed and what is planned next: [ROADMAP.md](ROADMAP.md).

## Install (unpacked)

1. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder in this project.
3. Signed in to Letterboxd, open any member's profile (`https://letterboxd.com/<username>/`).
4. Three stats join the profile header's stats row, after Followers: **Match**, **Both rated** and
   **Both watched**. Until you compare, Match reads **Match · Click to compare**; click it and the
   sidebar opens on the right and reads both film lists. Lists already cached give the numbers
   straight away.
5. On windows 1000px or wider the profile page is also rearranged into three columns (see
   [Profile layout overhaul](#profile-layout-overhaul)). The popup's **Profile page layout**
   checkbox turns that off. Your own profile gets the layout, not the Match stats.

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
you have both rated**. The weights are a judgement call, which is why the sidebar shows every
component.

- **Likely range** — an approximate 95% range under the big number (Fisher-z for r, mean ± 1.96·SE
  for the gap, 1.96/√(N−1) for φ, blended the same way), drawn as a grey band on the bar. About
  16 points wide at 12 shared ratings, about 6 at 60.
- **How the number is built** — each signal with its weight, its 0–100% value, a meter with a tick
  at the 50% mark, and the raw values behind it (average gap, r, φ).

### Header stats and sidebar

- The three stats join Letterboxd's own stats row (same markup, so they look and wrap like the
  native ones). Before any comparison the first is a call to action — **Match** with **Click to
  compare** beneath it in orange — and the other two show a dash. Clicking any of them opens the
  sidebar and reads both lists (the header shows **Reading films…** meanwhile). Once a score
  exists the row reads e.g. **63% Match**, **24 Both rated**, **233 Both watched** — with no
  requests when both lists are cached. Nothing is fetched in the background.
- No stats are added on your own profile. On a page with no `.profile-stats` row to join, a
  floating **Taste match** pill in the bottom-right corner takes their place.
- Sidebar sections, each collapsible (open by default when it holds 10 or fewer films, closed
  when longer; open state remembered): **Same rating**, **Biggest disagreements** (at least 1.5★
  apart, largest first), **Both loved · 4★ or more**, **Both liked**, **Only one liked** (shows
  who liked it, plus both ratings where they exist). Each film links to its Letterboxd page.
- Totals and captions: **Both rated**, **Both watched**, **Overlap** (shared ÷ everything either
  of you watched), **Average rating gap**, **share within 1★**, **Both liked** and **Like
  agreement**.
- **Avatars** — both profile pictures in the sidebar header: the member's from the profile page
  already open, yours fetched once from your own profile and cached for a day. Missing or blocked
  pictures fall back to the member's initial.

## Profile layout overhaul

On any profile page — other members' and your own — on windows **1000px or wider**, Letterboxd's
`.content-wrap` widens from its fixed 950px to at most 1400px and the page becomes three columns:

| Column | Contents |
|---|---|
| Left rail (280px) | the page's own sidebar: bio, yearly-stats promo, watchlist, diary, ratings histogram, then tags and following (paired on member pages, standalone on your own). Following avatars sit in a six-column grid filling the rail. The ad banner, the ad slot and the "Remove Ads" button are hidden, so the first hairline sits level across all three columns |
| Middle (fluid) | favourites, then recent activity (the four most recent films) in a four-across row under them, then the pinned / recent / popular reviews |
| Right rail (368px, new `<aside>`) | recent lists (Letterboxd's own stacked cards, each poster strip spanning the rail), then the activity feed |

- **Widths** step down with the window: 248 / fluid / 312px with 32px gaps from 1120px, and
  232 / fluid / 276px with 24px gaps from 1000px. A profile with neither recent lists nor an
  activity feed loses the right rail and gets two columns.
- **Other pages and narrow windows** are left alone. Below 1000px nothing is changed.
- **Undo is exact.** `applyLayout()` only moves existing nodes and records each move;
  `undoLayout()` replays them in reverse and removes what was injected. Every rule in
  `layout.css` is scoped to `html.tm-layout-on`, so turning the popup checkbox off (or leaving
  the profile) restores Letterboxd's own page immediately. The overhaul makes no requests.
- **No flash on load.** On a hard load of a wide profile page a small boot script runs before the
  first paint: it widens the wrap and keeps the native columns invisible behind a static
  skeleton in the same grid (left rail heading bars, text lines and six avatar circles; four
  poster boxes for favourites and four for recent activity; two five-poster strips on the right).
  The skeleton does not animate. Once the layout is in place it fades out over the finished page
  (about 150ms; instantly with reduced motion). The header is never hidden. If the page is not
  handed over within 1.5s, or the layout setting is off, or the window is under 1000px, the
  native page shows as usual.
- **Look** — one hairline above each section heading (sentence case, no tracking), a 32px
  rhythm between blocks, quiet tabular numbers, and one warm accent: the Match figure.

## How it reads Letterboxd

The extension fetches `/<username>/films/` and its `/page/N/` pages from letterboxd.com in your
own session and parses the poster grid: film ID, the `rated-N` class, the `liked` heart marker and
the poster title/slug. It reads **all** pages of both lists, so the comparison is not biased
toward a subset of either library. Avatars come from the profile page already open and one fetch
of `/<your-username>/`.

- Requests go out one page at a time, about half a second apart. A 1,000-film member takes about
  14 page loads (roughly 7 seconds) the first time.
- Each film list is cached in `chrome.storage.local` for **24 hours**; at most 40 lists are kept.
  **Refresh** in the sidebar or **Clear cached film lists** in the popup forces a fresh read.
- Lists are fetched only when you ask for a comparison (clicking Match or the pill). Private
  profiles, pages you cannot see or a signed-out session show a clear message instead of a score.

## Permissions

| Permission | Why |
|---|---|
| `storage` | Cache film lists, and remember the one layout setting (`tm:layout`). Nothing else. |
| Content script on `https://letterboxd.com/*` | Add the match stats, show the sidebar, rearrange the profile layout on wide screens, and fetch same-origin pages. |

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
  `parseFilmsPage` in `extension/src/core.js` and the selectors in `extension/src/ui.js` /
  `layout.css`. This is page-reading, not an official API or theme.
- **Desktop only, for now.** The overhaul is written for the desktop page; the mobile layout is
  untouched.

## Project layout

```
extension/
  manifest.json             MV3 manifest — one permission, boot guard at document_start, content script at document_idle
  src/core.js               pure logic: URL/username detection, film-grid parser, Pearson/phi, compare()
  src/api.js                film-list fetching, caching, prune/clear (chrome.storage.local)
  src/ui.js                 header stats + sidebar (shadow DOM), pill fallback, applyLayout / undoLayout
  src/boot.js               document_start guard: tm-boot class, static skeleton, 1.5s safety release
  src/boot.css              boot skeleton styles, in the same three-column grid as layout.css
  src/layout.css            three-column profile layout styles, scoped to html.tm-layout-on
  src/popup.html/.css/.js   popup: how it works, layout toggle, cached lists, clear cache
tests/core.test.js          44 tests for the pure logic — no browser needed
tests/fixtures/             trimmed copy of a real /films/ page the parser is tested against
ROADMAP.md                  what is done, what is next, open questions
```

Run the tests with `bun install` once (installs the dev-only `linkedom` parser), then
`bun tests/core.test.js` (or `npm test`). `linkedom` is only used by the tests, never by the
extension.

## Tests and verification

- `bun tests/core.test.js` — 44 tests, all passing; all five scripts (core, api, ui, boot,
  popup) compile.
- Headless-Edge renders against mocks built from live server HTML (Dec 2026) with the CSS linked
  that day: a member profile (`/dave/`) and the owner's own profile, at 1440, 1024 and 1000px —
  header stats, sidebar, three columns, top hairlines level, avatars and list strips filling
  their rails; toggling the setting off restores the original DOM exactly.
- **Boot guard, with the real unpacked extension loaded in headless Edge against the same mocks:**
  hard loads at 1440, 1280, 1279, 1120, 1119, 1024 and 1000px painted the header and skeleton
  first (native columns hidden, wrap already widened, skeleton column positions matching the
  final layout at every breakpoint), then the finished layout — no frame showed the native
  columns. 999px and `/films/` never booted; with the layout setting off neither the skeleton
  nor the layout was painted, and toggling it off and on swapped cleanly; with `ui.js` removed
  the native page returned at 1.5s; reduced motion skipped the fade. The setting is read
  asynchronously, so on a cold start with the layout off the cover can occasionally be painted for
  a frame or two before it cancels.
- **Not verified on live signed-in Letterboxd:** letterboxd.com blocks plain requests from the
  build environment, and the mocks are server HTML without Letterboxd's scripts running, so the
  hydrated page may still differ (for example, if Letterboxd's own scripts rewrote the `<html>`
  class during load, the boot cover could end early; the layout still applies when `ui.js` runs).