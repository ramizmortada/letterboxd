# Taste Match for Letterboxd

A small Chrome/Edge (Manifest V3) extension that shows how alike your film taste is to another
member's — a 0–100% **Taste Match** built from how close your star ratings are, whether they move
together, and whether you like the same films — right on their Letterboxd profile page. Everything
runs in your own browser, using your own Letterboxd session — there is no account, no server, and
no third party.

## Install (unpacked)

1. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and select the `extension` folder in this project.
3. Make sure you are signed in to Letterboxd, then open any member's profile
   (`https://letterboxd.com/<username>/`), for example a friend's.
4. Three stats appear in the profile header's stats row, next to Films and Followers: **Match**,
   **Both rated** and **Both watched**. Until you have compared, Match reads **Match · Click to
   compare** and the other two show a dash; click any of them and the sidebar opens on the right
   and starts the comparison there. If both film lists are already cached the numbers are there
   straight away.
5. On screens 1000px or wider any profile page (your own included) is also rearranged into three
   columns (see [Profile layout overhaul](#profile-layout-overhaul-v040-revised-in-v041-v042-and-v043)); the
   popup's **Profile page layout** checkbox turns that off.

Chrome will warn about developer-mode extensions when it starts; that is normal for unpacked extensions.

## What it shows

- **Profile layout overhaul** — on windows 1000px or wider, any profile page is widened and
  arranged into three columns: bio and profile details on the left, favourites with recent
  activity in a row under them and the reviews below in the middle, recent lists and the activity
  feed on the right. Toggle it in the popup. See
  [Profile layout overhaul](#profile-layout-overhaul-v040-revised-in-v041-v042-and-v043).
- **Header stats** — on a member's profile page the extension adds three stats to Letterboxd's own
  stats row (after Followers), built from the same `h4.profile-statistic.statistic > a > .value +
  .definition` markup, so they look and wrap like the native ones. Before any comparison has been
  run, the first stat is a call to action: **Match** with **Click to compare** beneath it in
  orange, while the other two show a dash. Clicking it opens the sidebar and reads both film
  lists, with progress shown in the sidebar (the header reads **Reading films…** meanwhile); the
  first visit to a pair takes a few seconds. Once a score exists the row reads **63% Match**,
  **24 Both rated**, **233 Both watched** — immediately, with no requests, when both lists are
  already cached. On narrow screens they wrap with the other stats. Clicking any of the three
  opens the sidebar; hovering Match shows the likely range. The stats are not added on your own
  profile (the layout is). If a page has no `.profile-stats` row to join, a floating **Taste
  match** pill in the bottom-right corner takes their place and loads on click.
- **Match %** — a weighted blend of three signals, each scored 0–100% with **50% = no
  relationship** and **100% = a complete match**:

  | Signal | Weight | What it measures | 0% | 50% | 100% |
  |---|---|---|---|---|---|
  | Rating closeness | 60% | how near your stars are: `1 − average gap ÷ 4.5` | 4.5★ apart on average | 2.25★ apart | same rating every time |
  | Rating pattern | 25% | whether your ratings rise and fall together (Pearson r, mapped `(r+1)/2`) | opposite ordering | unrelated (`r = 0`) | lockstep |
  | Like agreement | 15% | whether you heart the same films more often than chance (φ of the 2×2 like table over shared watched films, mapped `(φ+1)/2`) | hearts never coincide | independent | identical hearts |

  If a signal has nothing to measure (one of you rated everything the same, or nobody liked
  anything) it is left out and the remaining weights are shared out between the rest.
  In v0.3.0 this replaced `clamp(Pearson r) × 100`, which read far too harshly: two people whose
  ratings are close on average but only loosely ordered together used to score near 0%.
- **Likely range** — an approximate 95% range under the big number (Fisher-z interval for r, mean
  ± 1.96·SE for the gap, 1.96/√(N−1) for φ, blended the same way). It is drawn as a grey band on
  the bar and makes the uncertainty of a small sample visible: about 16 points wide at 12 shared
  ratings, about 6 at 60.
- **How the number is built** — a visible breakdown: each signal with its weight, its 0–100% value
  and a meter with a tick at the 50% "no relationship" mark, plus the raw average gap, Pearson r
  and φ behind it.
- **Both rated / Both watched / Overlap** — the shared rated films, all shared watched films, and
  shared ÷ everything either of you has watched; the caption says what share of shared watched
  films both of you rated.
- **Average rating gap** and **share within 1★** — plain-language agreement numbers.
- **Same rating** — every shared film you gave the exact same number of stars, best rated first,
  each linked to its Letterboxd film page.
- **Biggest disagreements** — shared films whose ratings are **at least 1.5★ apart**, largest gap
  first, with both your ratings and how far apart you are. Half-star and one-star differences are
  normal noise and are not listed here (the "Within 1★" row still counts them).
- **Both loved · 4★ or more** — shared films you both rated 4★ or higher, strongest combined
  rating first.
- **Both liked** and **Only one liked** — the heart toggle, which Letterboxd keeps separate from the
  rating: shared films you both liked, and shared films only one of you liked (showing who, plus
  both ratings where they exist). The stats block also shows **Both liked** (a count) and
  **Like agreement** — of the shared films either of you liked, the share you both liked. Hearts
  also feed the score's like-agreement component (15%), chance-corrected so that two people who
  like almost everything are not rewarded for it.
- **Avatars** — both members' profile pictures in the sidebar header. The member's picture is
  read from the profile page you are already on; yours is read once from your own profile page
  and cached for a day. If a picture is missing or blocked, the member's initial is shown instead.

The three film lists sit in collapsible sections of the sidebar; a section opens by default when it
has 10 or fewer films and starts closed when it is longer.

A score needs at least **10 films you have both rated** (so the closeness and pattern signals
exist; the like signal alone never produces a score). With 10–24 shared ratings the sidebar shows a
"small sample" note and a wide range. Flat ratings are no longer a dead end: when one of you gave
every shared film the same rating there is no pattern to measure, the pattern weight is shared out,
and closeness carries the score.

### Profile layout overhaul (v0.4.0, revised in v0.4.1, v0.4.2 and v0.4.3)

On any profile page — other members' and your own — on windows **1000px or wider**, the page is
rearranged into three columns inside Letterboxd's own `.content-wrap`, which widens from the
site's fixed 950px to at most 1400px:

| Column | Contents |
|---|---|
| Left rail (280px) | the page's existing wide sidebar: bio, yearly-stats promo, watchlist, diary, ratings histogram, then tags and following — paired in a nested block on other members' pages, or as a standalone Following section on your own profile. The following avatars sit in a six-column grid that fills the rail. The ad banner, the ad slot and the "Remove Ads" upgrade button stay where they are in the DOM and are hidden while the layout is on, so the first section's hairline sits at the top of the rail, level with the other columns |
| Middle (fluid) | favourites, then recent activity (the four most recent films) in a four-across row directly under them, then the pinned / recent / popular reviews |
| Right rail (368px, new `<aside>`) | recent lists (Letterboxd's own stacked list cards, each five-poster strip spanning the rail's full width), then the activity feed |

Column widths step down with the window — 248 / fluid / 312px with 32px gaps from 1120px,
232 / fluid / 276px with 24px gaps from 1000px — and a profile with neither recent lists nor an
activity feed loses the right rail and gets two columns instead. Below 1000px and on any other
page the extension leaves the layout alone. On your own profile the layout applies; the Match
stats do not.

**What changed in v0.4.1.** The first cut of v0.4.0 was built against a 2025 archived profile.
By December 2026 Letterboxd's profile markup had changed — favourites and recent activity are now
`div.poster-grid > ul.grid.-p150 > li.griditem` with a CSS grid of `repeat(auto-fill, 150px)`
instead of the old floating `.poster-list.-horizontal`. The v0.4.0 styles and mock had been
written against that older poster list, so on the live site the fourth favourite wrapped onto a
second line. v0.4.1 targets the current markup (the old one is still supported as a fallback) and
acts on the rest of the feedback: recent activity moved out of the right rail into the middle
column under favourites, recent lists moved from the middle column to the right rail, the ad
banner is hidden, the layout is applied to your own profile too, and the header's Match stat is
now a call to action rather than dots. The mock was rebuilt from a 9 December 2026 archive
snapshot with the CSS live at that date (`main-Dg87RWcV.css`), plus a "live-like" variant in
which `#recent-activity` has been appended to the sidebar, as Letterboxd's script does.

**What changed in v0.4.3.** Three changes on the user's own profile, checked against the live
server HTML of that profile (fetched 31 December 2026):

- **"Remove Ads" box in the left rail.** The sidebar's first children are the 250px ad banner,
  an ad slot (`div.pw-div`) and an upgrade button (`div.upgrade-kicker` holding the
  "Remove Ads" button). v0.4.1 hid only the banner, so the other two showed at the top of the
  left rail. All three are now hidden while the layout is on (they stay in the DOM, and come
  back the moment the layout is turned off or the window narrows below 1000px).
- **Top dividers out of line.** Those same two extra blocks pushed the Diary section — the first
  visible block in the rail — about 20px lower than the top of the middle and right columns, so
  its hairline sat below the "Favorite films" and "Recent lists" hairlines. With them hidden,
  the first heading in every column starts at the top of its column: measured at 1440, 1024 and
  1000px wide, "Diary", "Favorite films" and "Recent lists" all sit at the same y with the same
  1px hairline and 16px top padding (and on member pages, "Bio" matches the other two).
- **Watchlist.** On your own profile the Watchlist section was not visible in the layout. It is
  not hidden by the extension — the live server HTML of your own profile contains no Watchlist
  section at all (only the "Watchlist" link in the profile navigation); other members' pages do
  have one (`section.watchlist-aside`), which already sits in the sidebar and therefore in the
  left rail. In case the signed-in page renders a standalone Watchlist section in the main
  column, `applyLayout()` now moves it into the left rail ahead of Diary, matching the order on
  member pages (Watchlist → Diary → Ratings). Following and a standalone Tags section, moved in
  v0.4.2, keep their place after Ratings: Following first (avatars), then Tags (chips).

**What changed in v0.4.2.** Three fixes from feedback on the user's own profile, checked against
the live server HTML of that profile (fetched 31 December 2026) and the CSS it links
(`main-C9wFWCZj.css`):

- **Following on your own profile** was left in the middle column. On other members' pages Tags
  and Following sit together in a nested `div.cols-2` block which v0.4.1 already moved to the
  left rail; your own profile has no Tags section, so Following is a standalone `section.section`
  in the main column and nothing matched it. `applyLayout()` now also looks for standalone
  sections headed by a `/following/` or `/tags/` link and moves them into the left rail, after
  Ratings. (As a side effect the live profile's 14-column avatar list, `-cols14`, is handled the
  same as the 6-column `-cols6` list on member pages.)
- **Following avatars** were fixed 40px circles with a 2–5px gutter, a layout sized for
  Letterboxd's own 630px column, which left a ragged right edge and about 30px of slack in a
  280px rail. In the left rail they now sit in a six-column CSS grid (`repeat(6, minmax(0, 1fr))`,
  6px gaps, circles that scale with the column) so every row ends exactly on the rail's right
  edge: 42px avatars at 1440px, 34px at 1024px.
- **Recent lists in the right rail** had five-poster strips 322px wide in a 368px column.
  Letterboxd's overlap formula `max((count × width − 100cqw) / (count − 1), 10% of width)`
  floors the overlap at 7px, which suits its own 250px sidebar but is wrong in a wider rail
  (the strip stops 46px short). The right rail now uses the plain formula, so the overlap
  shrinks to zero at 350px and goes slightly negative above that (small gaps instead of overlap):
  the first poster sits on the left edge and the last on the right edge at every rail width
  (368px at 1440, 276px at 1024), lined up with the list title below.

The look follows one brief — *a repertory cinema foyer after the last screening: charcoal walls,
lit poster cases, one warm box-office light*:

- **Quiet chrome.** Each rail section gets a hairline above it and a sentence-case heading
  (15px Graphik semibold, no uppercase, no letter-spacing) instead of boxes, and the
  "All / 153 / More" links drop to plain 12px case. Blocks sit on a 32px vertical rhythm and a
  4px spacing grid. Section headings and body text use Letterboxd's own palette (`#d8e0e8`,
  `#b8c4d0`, `#89a`, `#678`).
- **Lit poster cases.** Favourites and recent activity share one grid: four equal columns that
  fill the column width (12px gaps), at 2:3. Both rows have the same four column positions, so the
  favourite films and the four most recent films read as two aligned rows at every width, and the
  fourth poster never wraps. Reviews keep their 70px poster and body text given the full column
  width. Recent lists in the right rail keep Letterboxd's own stacked cards, with each poster
  strip stretched to the rail's full width so it lines up with the list title; following avatars
  in the left rail are circles in a six-column grid that fills the rail.
- **One warm accent.** The Match figure in the header is the only orange on the page
  (`#ff8000`); every other number is quiet and tabular. Before a score exists the orange sits on
  the **Click to compare** line under a plain **Match** instead. The stats row now wraps
  (right-aligned) so the three extra stats never overflow the header.
- **The middle reads top to bottom.** Favourites, then recent activity, then the pinned / recent /
  popular reviews.

**How it undoes itself.** `applyLayout()` in `ui.js` only *moves existing nodes* — never clones
or rebuilds them — and records every move with its original parent and next sibling.
`undoLayout()` replays the moves in reverse, removes the injected right rail and the
`tm-layout-on` / `tm-wide` / `tm-layout` / `tm-col*` classes. Every rule in `layout.css` is scoped
to `html.tm-layout-on`, so once the class is gone the page is exactly Letterboxd's own. The
overhaul switches off, and the original layout comes back, when:

- you untick **Profile page layout → Three-column profile layout** in the popup (stored as
  `tm:layout`, default on; open profile tabs follow the change immediately through
  `chrome.storage.onChanged`);
- the window narrows below 1000px (a `matchMedia` listener applies it again when widened);
- you navigate to another page or profile (the next sync re-applies it there if it qualifies).

If Letterboxd's markup is not the `.cols-2 > .col-16 + .wide-sidebar` structure the overhaul
expects, it does nothing rather than half-applying, and a re-render that drops the nodes it moved
is detected on the next sync and the layout is rebuilt. If the site changes those class names,
`applyLayout()` in `extension/src/ui.js` is the place to adjust; all styling is in
`extension/src/layout.css`.

## How it reads Letterboxd

The extension fetches `/<username>/films/` (and its `/page/N/` pages) from letterboxd.com in
your own session and parses the poster grid: the film ID, the `rated-N` class on each rating,
the `liked` heart marker (`icon-liked` / `liked-micro` classes, never `not-liked`), and the
poster title/slug. It reads **all** pages of both film lists, not just the first one, so
the comparison is not biased toward a subset of either library. Avatars come from the profile
page already open (the member) and one fetch of `/<your-username>/` (yours), cached the same way.

- Requests go out one page at a time, about half a second apart.
- Each member's film list is cached in `chrome.storage.local` for **24 hours**; at most 40 lists are
  kept (oldest dropped first). **Refresh** at the bottom of the sidebar or **Clear cached film lists** in the popup
  forces a fresh read.
- Film lists are only fetched when you ask for a comparison: clicking the Match stat (or the
  floating-pill fallback) opens the sidebar and reads both lists there. If both lists are already
  cached, the numbers appear without any request, and nothing is fetched in the background while
  you read the page. **Refresh** in the sidebar forces a fresh read.
- Private profiles, profile pages you cannot see, or a signed-out session produce a clear message
  instead of a score.
- The layout overhaul makes no requests at all: it only rearranges nodes already on the page.

## Permissions

| Permission | Why |
|---|---|
| `storage` | Cache film lists, and remember the one layout setting (`tm:layout`). Nothing else. |
| Content script on `https://letterboxd.com/*` | Add the match stats to profile pages, show the sidebar, rearrange the profile layout on wide screens, and fetch same-origin pages. |

No `cookies`, `tabs`, `scripting`, no `<all_urls>`, no host permission beyond the content-script
match, and no network destination other than letterboxd.com. The score, cache, and UI are all local.

## Honest limits

- **The weights are a judgement call.** 60/25/15 (closeness / pattern / likes) is a reasonable
  reading of "how alike is our taste", not an official truth — which is why the sidebar shows every
  component so you can see what drove the number.
- **A small rated sample is the biggest caveat.** A pair who have both watched 1,000 films but only
  rated 24 of them is scored on those 24 (whichever films both chose to rate), not on the library.
  The range says how much that could move; rating more shared films is what narrows it.
- **Likes are sparse and everyone likes a lot.** The like signal is chance-corrected, so raw "both
  liked" counts never inflate the score; but when one of you likes almost everything (or almost
  nothing) the signal has no variance and is left out.
- **Watchlists, reviews and "watched without a rating"** do not affect the percentage; watched-only
  films count toward overlap and toward the like signal.
- **Letterboxd markup can change.** The parser reads the film grid through `[data-film-id]` and
  `scope .rating` and understands both grid shapes Letterboxd has used — the current one
  (`li.griditem > .react-component[data-film-id]` with `data-item-slug` / `data-item-name`, 2025) and
  the older `li.poster-container > .poster[data-film-id]` one. This is still page-reading, not an
  official API. If Letterboxd changes the grid again, the extension reports "Couldn't read …'s film
  list" rather than showing a wrong number, and `parseFilmsPage` in `extension/src/core.js` is the one
  place to adjust.
- **The layout overhaul leans on Letterboxd's class names.** It looks for
  `.content-wrap > .cols-2 > .col-16 + .wide-sidebar`, `#favourites`, `#recent-activity`
  (wherever the site has put it), the aside's `.timeline` / `/activity/` section and the
  `/lists/` heading link, and styles the result through those same classes — the current poster
  grid (`.poster-grid > .grid > .griditem`) and, as a fallback, the older
  `.poster-list.-horizontal > .posteritem`. This is page-reading, not an official API or
  theme: when Letterboxd changes its profile markup, as it did between the 2025 and December 2026
  snapshots, selectors may stop matching until they are updated. If the outer structure is missing
  the overhaul does not apply at all (the header stats and sidebar are unaffected). It is also
  written for the desktop page: the mobile layout and windows under 1000px are left untouched, and
  a popup checkbox turns it off entirely.
- **Built to be polite, so not instant on first run.** A 1,000-film member takes about 14 page loads,
  roughly 7 seconds; after that the list is cached for a day.

## Project layout

```
extension/
  manifest.json        MV3 manifest — one permission, three content-script files and one stylesheet
  src/core.js          pure logic: URL/username detection, film-grid parser, Pearson/phi + composite compare()
  src/api.js           film-list fetching, caching, prune/clear (chrome.storage.local)
  src/ui.js            header stats + right-hand sidebar (shadow DOM), floating-pill fallback, layout overhaul (applyLayout / undoLayout)
  src/layout.css       three-column profile layout styles, all scoped to html.tm-layout-on
  src/popup.html/.css/.js   popup: how it works, profile layout toggle, cached lists, clear cache
tests/core.test.js     44 tests for the pure logic, film-grid likes, composite scoring, range, avatars — no browser needed
tests/fixtures/        a trimmed copy of a real /films/ page (archived Oct 2025) the parser is tested against
```

Run the tests with `bun install` once (installs the dev-only `linkedom` HTML parser), then
`bun tests/core.test.js` (or `npm test`). `linkedom` is only used by the tests, never by the extension.

## What is and isn't verified against live Letterboxd

- **Verified in a real browser (v0.2.0):** the pill appeared on a member's profile page with the
  right two usernames (the signed-in member is detected from the page header). **Seen on live
  Letterboxd (v0.3.1, user's screenshot):** the header row with eight native stats plus Match
  (76%), Both rated and Both watched, all on one line at the site's 950px width, Match in orange.
  **Live feedback on v0.4.0 (user's screenshots and notes):** on the live profile the fourth
  favourite wrapped onto a second line, recent activity sat 2 × 2 in the right rail, lists were in
  the middle, the ad banner had been moved into the left rail, the layout was not applied to the
  user's own profile, and the Match stat sat on dots while loading. v0.4.1 addresses each of
  these, but has not itself been seen on live Letterboxd — see the mock note below.
- **Verified by test:** the film-grid parser is tested against a trimmed copy of a real
  `/<member>/films/` page from the Wayback Machine (28 Oct 2025): 72 films, `rated-N` classes,
  liked and unrated entries, pagination up to page 35. Letterboxd's current grid
  (`li.griditem > .react-component[data-film-id]`) had dropped the older `.poster-container` class,
  which is what the first version of this extension looked for. A live page in Dec 2026 then showed
  the grid carries `data-item-uid="film:<id>"` but no `data-film-id` at all, so the parser no longer
  depends on any single attribute: it reads the id from `data-film-id`, `data-item-uid`,
  `data-film-uid` or `data-postered-identifier`, and falls back to the film slug as the key if no
  numeric id exists. When a page still cannot be read, the sidebar's "Details (for debugging)" shows
  counts and the first poster element's opening tag.
- **Verified by test:** the sidebar film lists (same rating, biggest disagreements, both loved, both
  liked, only one liked), the 1.5★ disagreement threshold, like parsing from the real film grid,
  like agreement, and avatar URL parsing / host allow-listing are unit-tested through `compare()`
  and the parser helpers. The composite score is covered too: the phi helper and its zero-variance
  cases, the weights, the "no correlation lands mid-range, not at the bottom" case (67%), opposite
  ratings bottoming out the pattern signal (31%), flat ratings falling back to closeness alone,
  identical ratings with disagreeing hearts landing at 90%, a reported-style pair (r ≈ 0.03, 1.1★
  average gap, likes below chance) landing at 63% with range 53–73% where the old formula gave 3%,
  and the range narrowing from 10 to 60 shared films. The avatar markup (`.profile-avatar .avatar img`, `og:image`) was checked
  against an archived Oct 2025 profile page; the signed-in viewer's header avatar is fetched from
  their profile page rather than guessed from the nav.
- **Verified by a DOM smoke test (linkedom, synthetic data):** the three stats are appended after
  the page's own stats inside `.profile-stats`; before any comparison the Match stat reads
  **Match** / **Click to compare** (with the `tm-cta` class) and the other two show a dash; while
  a run is in flight they read "Reading films…" and "…", then 63% / 24 / 233; clicking toggles the
  sidebar and updates `aria-expanded`; own profiles get no stats (pill only); pages without
  `.profile-stats` fall back to the pill; stats dropped by a re-render are put back on the next
  sync. The Letterboxd CSS rules behind the look (`.profile-stats` flex row, the divider before
  each `.statistic + .statistic`, `.profile-statistic .value/.definition` type) were read from
  the archived Letterboxd CSS (`main-Q26_BTv0.css` for the 2025 page, `main-Dg87RWcV.css` for
  the Dec 2026 page, where `.profile-stats` already wraps).
- **Verified in a headless-Edge mock of the profile page (v0.4.1 layout):** a `/dave/` profile
  from the Wayback Machine's 9 December 2026 snapshot, served locally with the CSS live at that
  date and the extension injected with synthetic film data (63% Match, 24 both rated, 233 both
  watched). Two variants were run: the archived HTML as served (recent activity in the main
  column) and a "live-like" variant with `#recent-activity` appended to the sidebar, which is
  where Letterboxd's own script puts it after hydration.
  - At 1440×1000 the grid resolved to 280px / 608px / 368px inside a 1336px wrapper (was 950px
    fixed). Left rail: Bio → Stats for 2026 → Watchlist → Diary → Ratings → Tags/Following; the
    banner is still in the sidebar DOM but `display: none`. Middle: Favourites (4 posters, one
    row: x = 372 / 527 / 682 / 837, each 143×215) → Recent activity (the same four x positions,
    one row directly below) → pinned / recent / popular reviews. Right rail: Recent lists (3
    stacked cards) → activity feed. Page height 2984px against 3256px native.
  - On the live-like variant the same result held: `#recent-activity` was taken from the foot of
    the sidebar and placed directly under the favourites, its posters lined up with the
    favourites' columns, and undoing put it back at the foot of the sidebar.
  - At 1024×900 the columns resolved to 232px / 420px / 276px (posters 96px wide, still four in a
    row and aligned); at 1000px it applied; at 900px it did not, and the page was left native.
  - The popup's setting, simulated through `chrome.storage.onChanged`, put back the exact original
    DOM order (every moved node at its recorded position, right rail removed, no `tm-` classes,
    banner visible again, height back to the native 3406px on the live-like variant) and
    re-applied it; turning it off before load, and a 900px viewport, both left the page untouched.
  - On an own profile (viewer = profile) the layout applied as usual with zero Match stats added.
  - Header Match stat: idle "Match / Click to compare" in orange (`tm-cta`), then
    "Match / Reading films…" after the click while the sidebar opened ("Comparing…"), then
    "63% / Match" when the run finished ("63% match" on the pill label); with both film lists
    already cached the 63% was there on load with no click and no request.
  - With six extra stats injected into the header the row wrapped to two lines, right-aligned and
    inside the wrapper at 1000px (stats box 270–976), and stayed on one row at 1440px. With recent
    lists and the activity feed removed (and recent activity absent) the right rail was dropped,
    the grid became 280px / 1016px, and the favourites still sat four across in one row.
  - A linkedom smoke test (15 checks at the time of v0.4.1, against both variants) drove the same apply / undo paths
    for a member profile, the own profile, a non-profile page, a 900px window, the setting on/off
    and crossing the 1000px breakpoint both ways; all passed.
- **Verified in a headless-Edge mock of the user's own profile (v0.4.2 layout):** built from the
  live server HTML of `letterboxd.com/ramizmortada/` (fetched 31 December 2026 through a reader
  proxy; scripts stripped, viewer set to the profile owner) with the CSS it links that day
  (`main-C9wFWCZj.css`).
  - As served, the main column held Favourites → Recent activity → a standalone Following section
    (`ul.avatar-list.-a40.-stacked.clear.-cols14`, 28 avatars as fixed 40px circles in 14
    columns) and the sidebar's two lists showed five-poster strips 322px wide in the 368px rail —
    the two faults reported.
  - With the extension at 1440×1000 the grid was 280 / 608 / 368. Left rail: (banner, ad slot and
    upgrade link still in the DOM) → Diary → Ratings → Following. Following's avatars resolved to
    six columns of 41.7px circles with 6px gaps, the first at x = 52 and the sixth ending at
    x = 332 — the rail's right edge — four rows of six and a last row of four. Right rail: Recent
    lists → Activity; each list's `.posterlist` was 368px wide (x 1020 → 1388 = the rail's right
    edge), posters at x = 1020 / 1095 / 1169 / 1244 / 1318 with 4–5px gaps instead of overlap, and
    the list title aligned to the same edges.
  - At 1024×900 and 1000×800: columns 232 / 420 / 276; avatars 33.7px in six columns from x = 24 to
    256 (= rail right edge); list strips 276px wide (724 → 1000), posters overlapping by 18px. No
    horizontal overflow at any width; zero Match stats and no sidebar on the own profile.
  - On the member mock (`/dave/`, live-like) the same rules now fill the rail too: the `-cols6`
    avatar list became six columns of 42px (x = 52 → 332) instead of fixed 40px with a ragged
    edge, and the three list strips 368px (276px at 1024). (The `-cols6` list needed the rail's
    `margin: 0` to beat Letterboxd's `.wide-sidebar .avatar-list.-a40.-cols6 { margin-left: -2px }`,
    which had shifted the grid 2px left.)
  - Toggling the setting off put back the exact original structure — compared on the own-profile
    mock as an identical DOM snapshot: Following back as the third child of the main column after
    Recent activity, lists and activity back in the sidebar, no `tm-` classes, banner visible,
    content height back to the native 1690px (from 1021px) — and toggling it on re-applied the
    layout. On the member mock the content height went 3406 ↔ 2330px.
  - A linkedom smoke test (27 checks against both variants) drove the apply / undo paths for the
    own profile and a member profile, the setting off at load, a 900px window, crossing the
    1000px breakpoint both ways and a non-profile page; all passed. `bun tests/core.test.js`:
    44 passed; all four scripts compile.
- **Verified in a headless-Edge mock of the user's own profile (v0.4.3 layout):** the same own-profile
  mock and CSS as v0.4.2, plus a variant with standalone Tags and Watchlist sections appended to
  its main column (copied from the member mock's markup) to drive the new move.
  - Before the fix, the rail's first visible block was the "Remove Ads" upgrade button above
    the Diary hairline; after it, the banner, `.pw-div` and `.upgrade-kicker` were all
    `display: none` in the rail (their computed display read `none` and their rects were empty,
    and they came back as `block` when the setting was turned off).
  - Top dividers aligned at every width tested — 1440×1000, 1024×900 and 1000×800: "Diary"
    (left), "Favorite films" (middle) and "Recent lists" (right) each had their 1px
    `rgba(216,224,232,.12)` top border at the same y (306 at all three widths), with the same
    16px top padding and 37px heading box. On the member mock (`/dave/`), "Bio", "Favorite
    films" and "Recent lists" likewise shared the same top (674) at 1440 and 1024.
  - On the variant with standalone sections: the left rail became Watchlist → Diary → Ratings →
    Following → Tags (Watchlist moved ahead of Diary, Tags after Following), Watchlist's
    five-poster strip spanning the 280px / 232px rail, Tags' chips wrapping in the rail, and the
    three top headings still aligned (306) at 1440 and 1024. No horizontal overflow.
  - Toggling the layout setting off and on: with it off the ad slot, upgrade button and banner
    were visible again in the native sidebar and no `tm-` classes remained; with it on they
    were hidden again and the rail classes were back. `bun tests/core.test.js`: 44 passed; all
    four scripts compile.
- **Not verified on live Letterboxd (v0.4.1 – v0.4.3):** letterboxd.com blocks plain requests from
  the build environment, and the Dec 2026 snapshots — including the live own-profile HTML used for
  v0.4.2 – v0.4.3, which came through a reader proxy while signed out — are the server HTML without
  Letterboxd's scripts running, so the logged-in, hydrated page was not rendered here. The
  "live-like" variant models the one DOM change known to happen after hydration (recent activity
  appended to the sidebar); other re-renders, extra aside sections or fonts may still differ. A
  quick check after reloading the extension: a member's profile on a wide window should show
  favourites and recent activity as two aligned four-poster rows, recent lists and the activity
  feed in the right rail, and no ad banner; your own profile should get the same layout without
  Match stats, no "Remove Ads" box or ad slot at the top of the left rail (Diary's hairline level
  with "Favorite films" and "Recent lists"), Following in the left rail under Ratings (avatars
  filling the rail's width, in six columns) and each recent list's poster strip reaching the
  right rail's edge; unticking the popup checkbox should give back Letterboxd's own layout at
  once; the console should stay clean.
- **Not verified visually from the build environment:** the sidebar's custom thin scrollbar
  (`overflow-y: scroll` + `scrollbar-gutter: stable` + `::-webkit-scrollbar`) compiles and is set up
  so the gutter is always reserved, but its appearance in the live page was not screenshotted here.
- **Not exercised end to end from the build environment:** letterboxd.com blocks plain requests
  from here (Cloudflare), so fetching all pages of two real libraries, rendering the score and
  clicking through the sidebar was not run by the author. If the sidebar reports a read error on a
  public profile, the place to adjust is `parseFilmsPage` / `detectViewer` in `extension/src/core.js`.
