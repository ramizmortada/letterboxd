# Letterboxd page structure (reference)

Last checked: **31 December 2026**, against archived profile pages and Letterboxd's stylesheet
`main-C9wFWCZj.css`. Keep this file current whenever a selector in `src/content/*`,
`src/lib/core.ts` or `extension/static/host/*.css` is touched, so nobody has to re-derive the
markup from scratch.

> How this was gathered: the live site returned **403** (Cloudflare) to this machine and no
> signed-in browser session was connected, so the DOM facts below come from archived server HTML
> (mock profiles) plus Letterboxd's own CSS. Anything marked **(live?)** was not seen in the mock
> and is handled defensively in code.

## Where the working copies live (not in the repo)

| What | Path |
|---|---|
| Profile mock (member `/dave/`, Dec 2026) | `C:/Users/Ramiz/AppData/Local/Temp/opencode/mock/mock2026-live.html` |
| Same mock with a cloned **Pinned lists** section before Recent lists | `.../mock/mock2026-pinned.html` |
| Own-profile mock (`/ramizmortada/`) | `.../mock/mock2026-own.html` |
| Letterboxd CSS | `.../css/main-C9wFWCZj.css` |
| Mock builders + DOM dump helpers | `.../mock/dump-*.js`, `.../pw/make-pinned-mock.js` |
| Headless-Edge probes (real unpacked `dist/`) | `.../pw/v07-probe.js` (+ `v07-check.js`, output `v07-out.json`, shots `v07-shots/`) |
| Older probes | `.../pw/tab-probe.js`, `boot-probe.js`, `probe*.js` |

To refresh the mock when Letterboxd changes: save the live profile HTML + its CSS into those
paths, re-run `make-pinned-mock.js` (it splices lines 2151–2406 of `mock2026-live.html`; adjust
if the file changed), then run the probe from `.../pw` after building `dist/`.

## Page skeleton

```
html.context-client-web.no-mobile.js
body.screen-member-profile.js-instant-backdrop.backdropped
  ul.nav-account
  div.backdrop-container > div#backdrop.backdrop-wrapper.backdrop-fade-in > .backdropimage + .backdropmask
  header#header.site-header
    div.site-header-bg
    section                         ← 950px wide, centred, position:relative
      h1.site-logo > a.logo         (float left)
      div.react-component …         (sign-in / add-menu holes)
      form#signin.signin.signin-form
      form#search.search-form       (position:absolute; right:0; top:21px)
      nav.main-nav                  (position:absolute; top:22px; right:110px)
      .button-add                   (position:absolute; top:24px; right:23px)
      .add-menu-wrapper             (position:absolute; top:24px; right:0)
  main#content.site-body.-backdrop   (padding-top:400px for the backdrop)
    div.content-wrap                 ← 950px centred (or .-col14 on wide profiles, see CSS)
      section.profile-header.js-profile-header.-is-not-mini-nav
        div.profile-summary
          div.profile-avatar        → span.avatar.-a110.-large > a#avatar-zoom …
          div.profile-name-and-actions
            h1.person-display-name → span.displayname + span.tail
            div.profile-actions    (.follow-button-wrapper, .profile-actions-menu.dropdown-wrapper)
          div.profile-info
            div.profile-stats      (5 × h4.profile-statistic.statistic > a > span.value + span.definition)
            div.profile-metadata   (div.metadatum.-has-label …)
            div.bio / .bio-text    (optional)
            (mutuals strip, optional)
        nav.profile-navigation > ul.navlist   (see Tabs)
      div.cols-2.tm-layout (was: div.cols-2)
        div.col-16.tm-col.tm-col-main
        aside.wide-sidebar.tm-col.tm-col-left   ← was the native sidebar, moved before col-16
        aside.wide-sidebar.tm-col.tm-col-right  ← created by the extension
  footer#page-footer.page-footer
  (modals: #poster-picker-modal, #backdrop-picker-modal, #remove-ads-modal …)
```

## Profile tabs

`nav.profile-header .profile-navigation > ul.navlist > li.navitem > a.navlink`:

| Order | Label | href | Notes |
|---|---|---|---|
| 1 | Profile | `/<user>/` | `li.navitem.js-page-profile`, gets `-active` + `aria-current="page"` from Letterboxd's JS |
| — | **Match** | `/<user>/?tm=match` | inserted by `src/content/match.ts` right after Profile: `li.navitem.tm-tab` |
| 2 | Activity | `/<user>/activity/` | `.hide-for-owner` on member pages, `.show-for-owner` `/activity/` on your own |
| 3–13 | Films, Diary, Reviews, Watchlist, Lists, Likes, Tags, Network (Following), Stats | `/<user>/films/`, `/diary/`, `/reviews/`, `/watchlist/`, `/lists/`, `/likes/films/`, `/tags/`, `/following/`, `/stats/` | Labels may change; code matches by position/class, not by these words |
| icon | Search | `#` | `li#profile-search.navitem.-navicon.-search` |
| icon | RSS | `/<user>/rss/` | `li.navitem.-navicon.-rss` |

Native CSS:
- `.profile-header.-is-not-mini-nav .profile-navigation { border: 1px solid #24303c; border-radius: 3px }`
- `.profile-navigation .navlist { display: flex; flex-wrap: nowrap; overflow: auto hidden; white-space: nowrap; box-sizing: border-box }`
- `.navitem .navlink { padding: 12px .5625rem; color: #9ab; font-size: .9375rem; line-height: 1.33333; display: block; position: relative }`
- `.navlink::before { content: ""; opacity: 0; background-color: #00e054; height: 0; position: absolute; bottom: -1px; left: 1rem; right: 1rem }`
- active (`.navitem.-active` or `[aria-current="page"]`): text `#fff`, `::before` `opacity: 1; height: 2px`
- centring comes from `.navitem:first-child { margin-left: auto }` and `.navitem:has(+ .-search) { margin-right: auto }` (the item before the search icon)
- `.-navicon { padding: 12px .5625rem }`; hover `#40bcf4`

The extension keeps this native bar and box. Only `match.css` recolours the active **Match**
tab's underline to `var(--tm-accent)` (selector is more specific than the native green rule).
Never override the bar's border/radius/padding or tab centring again: v0.6.0 flattened it and a
review asked for the native box back.

## Hero (profile header)

- Native stats: `div.profile-stats` inside `div.profile-info`, five `h4.profile-statistic.statistic`,
  each `a > span.value + span.definition` (link goes to /films/, /diary/for/<year>/, /lists/,
  /following/, /followers/ in the Dec 2026 mock).
- Native CSS: `.profile-summary .profile-stats { display: flex; flex-wrap: wrap; --column-gap: 1.25rem; --padding-inline: 0 }`;
  `.statistic:not(:first-child)` draws the dotted divider with a background-image;
  `.value { font: 700 1.3125rem Tiempos; color: #d8e0e8 }`, `.definition { color: #678 }`.
  `.no-mobile .profile-summary .profile-info { display: grid; grid-template-areas: var(--template-areas) }`
  with variants `"bio stats" "mutuals mutuals"`, `"bio stats" "metadata stats" "mutuals mutuals"`,
  `"metadata stats" "mutuals mutuals"`, `"mutuals stats"`; `.profile-info .profile-stats { grid-area: stats; place-self: flex-start flex-end }`.

What the extension does under `html.tm-layout-on`:
- `.profile-summary` becomes a 3-column grid: `100px minmax(0,1fr) auto`, areas
  `"avatar name stats" / "avatar info stats" / "avatar bio bio" / "avatar mutuals mutuals"`.
- `.profile-info { display: contents }` so metadata / bio / mutuals join the grid.
- `layout.ts` creates `div.tm-hero-stats` at the end of `.profile-summary` and moves the native
  `.profile-info > .profile-stats` into it, then our `div.profile-stats.tm-match-row`.
  `.tm-hero-stats { grid-area: stats; justify-self: end; display: flex; flex-direction: column; align-items: flex-end; row-gap: 10px }`.
  Result: Match row right-aligned directly under the default stats (same right edge as the content).
- Our row uses the site's own stat markup and classes:
  `h4.profile-statistic.statistic.tm-stat[data-tm-stat="match|rated|watched"] > a.tm-stat-link > span.value + span.definition.title-all-caps.-small`.
  `stats.ts` mounts it into `:scope > .tm-hero-stats` when present, otherwise appends it to
  `.profile-summary` (layout off → `STAT_STYLE` puts it on its own line, `grid-column: 1/-1`,
  `margin-block-start: 20px`).
- `undoLayout()` restores the native stats to `.profile-info` (recorded move), rescues any row
  mounted into `.tm-hero-stats` back to `.profile-summary`, then removes the wrapper.

## Columns (native)

`div.cols-2` contains `div.col-16` (main) and `aside.wide-sidebar` (sidebar).

**`div.col-16` direct children (Dec 2026 mock, in order):**
1. `section#favourites.section` — "Favorite films", `div.poster-grid > ul.grid > li.griditem` (4 posters)
2. `section.section` — "Pinned reviews"
3. `section.section` — "Recent reviews"
4. `section.section` — "Popular reviews"
5. `div.cols-2` — nested pair:
   - `div.col-7` → `section.section` with `h3.section-heading > a[href="/<user>/tags/"]` ("Tags")
   - `div.col-7.col-right` → `section.section` with `h3.section-heading > a[href="/<user>/following/"]` ("Following")

On member pages Letterboxd's script may move `section#recent-activity` ("Recent activity", poster
grid) to the foot of the sidebar; on the own profile the sidebar holds a standalone
`section` "Following" with no Tags section. Other possible standalone sections in `col-16`:
Watchlist (`/watchlist/`).

**`aside.wide-sidebar` direct children (Dec 2026 mock, in order):**
1. `section.profile-person-bio.section` — "Bio" (absent on some profiles, e.g. Patron page in the
   live screenshot)
2. `section.section.profile-person-yir-promo` — "Stats for <year>" (`h2.section-heading.-omitdivider`,
   `.yir-selector` wraps it)
3. `div.banner.banner-250` — ad banner (also possible: `div.pw-div`, `div.upgrade-kicker`)
4. `section.section.watchlist-aside` — "Watchlist" (`a.all-link`, `.poster-list-overlapped`)
5. `section.section` — "Diary" (`/diary/`)
6. `section.section.ratings-histogram-chart` — "Ratings"
   (`header.section-header > h2.section-heading + .aside > .accessory`, `.rating-histogram`)
7. `section.section` — "Recent lists" (`h2.section-heading > a[href="/<user>/lists/"]`, `a.all-link`,
   `div.list-grid.-vertical` of `section.list.js-list.-overlapped.-stacked.-ellipsis-250`)
8. `section.section.timeline` — "Activity" (`h2.section-heading > a[href="/<user>/activity/"]`,
   `ul.activity-timeline`)
9. `section#recent-activity.section.-tinyicons` — "Recent activity" (when Letterboxd left it here)

**(live?) Pinned lists.** Patron profiles show a "Pinned lists" section above "Recent lists" in
the right rail (seen in the user's screenshot). Its DOM position/href were not inspectable; the
code (`isListsSection` / `isPinnedLists` in `layout.ts`) recognises a lists section by heading
link matching `/lists/` or `/lists/pinned/` **or** by heading text "Pinned lists" /
"Recent lists", and puts Pinned sections before the other lists sections regardless of which
column they started in. The mock `mock2026-pinned.html` clones Recent lists as Pinned lists
(href `/dave/lists/pinned/`, heading "Pinned lists") to exercise this.

### What the overhaul does to the columns

- `div.cols-2` → adds `.tm-layout`; grid `280px minmax(0,1fr) 368px`, gap 40px; at ≤1279px
  `248 / 1fr / 312` gap 32px; at ≤1119px `232 / 1fr / 276` gap 24px. Two columns
  (`.tm-no-right`) when the right rail would be empty.
- DOM order = visual order: `left`, `col16`, `right`. `aside.wide-sidebar.tm-col.tm-col-left`
  is moved before `col16`; the new `aside.wide-sidebar.tm-col.tm-col-right`
  (`aria-label="Lists and activity"`) is inserted after `col16`.
- **Left rail** = the native sidebar, plus:
  - the nested `div.cols-2` (Tags + Following) moved to the end of the rail, with the **Following
    column moved before the Tags column** inside it;
  - a standalone `/watchlist/` section from `col-16` inserted before Diary if present;
  - standalone `/following/` and `/tags/` sections from `col-16` (own profile) appended.
  - `.tm-col-left > .cols-2 { display: block }` stacks its two `.col-7` children (Following first,
    then Tags). Ad banner / `.pw-div` / `.upgrade-kicker` are hidden (`display: none !important`).
- **Main column**: `#favourites`, then `#recent-activity` moved directly under it if Letterboxd
  parked it elsewhere, then everything else unchanged. Poster grids are forced to 4 equal columns.
- **Right rail**: every lists section (Pinned first, then Recent, each in document order), tagged
  `.tm-lists`, then the activity feed (`.timeline` or a section linking `/activity/`).
- **No divider above the first section of each column**: after all moves, `markFirstSection()`
  adds `.tm-first` to the first direct-child `section` of each column whose computed
  `display` is not `none` and that is not `hidden` (do **not** check `visibility`: the boot
  guard hides the columns with visibility while the layout runs). `layout.css` sets
  `border-top-color: transparent !important` on that section's `.section-heading` (including
  the yir-promo and ratings `.section-header > .section-heading` variants); padding and
  `.all-link` positions stay the same. `undoLayout()` strips `.tm-first`.

```
div.cols-2.tm-layout
  section.profile-header …                  (unchanged position, before the columns)
  aside.wide-sidebar.tm-col.tm-col-left     (bio, yir, [hidden ads], watchlist, diary, ratings, [cols-2: Following, Tags])
  div.col-16.tm-col.tm-col-main             (favourites, recent activity, reviews…)
  aside.wide-sidebar.tm-col.tm-col-right    (Pinned lists?, Recent lists, Activity)
```

Section heading markup: `h2.section-heading` (main, ratings, lists, timeline, reviews),
`h3.section-heading` (tags/following inside the nested `.cols-2`),
`header.section-header > h2.section-heading` (ratings histogram), yir-promo's own heading.
`.all-link` sits top-right of a section ("All", "More", counts).

## Native CSS facts worth remembering

- `.site-header section { width: 950px; height: 72px; margin: 0 auto; position: relative }`
  with absolute children positioned from the section's padding box (`right: 0` for
  `.search-form` and `.add-menu-wrapper`, `right: 23px` for `.button-add`, `right: 110px` for
  `.main-nav`). **Therefore never pad the header section to align it** — its absolute right-hand
  items would stick out by the padding. Under `tm-layout-on` the section instead gets
  `width: calc(100% - 64px); max-width: 1336px` (48px and ≤1119px), which equals the wrap's
  content box (wrap `max-width: 1400px` incl. 2×32px padding), so logo left and search right
  land exactly on the columns' edges.
- `.site-header { z-index: 1100; height: 72px; position: relative }`;
  `.site-body.-backdrop { background-image: none; padding-top: 400px }`.
- `.content-wrap { width: 950px; margin: 0 auto }`;
  `.content-wrap.-col14 { box-sizing: content-box; width: auto; max-width: 1120px; padding-inline: var(--layout-content-gutter) }`
  plus `.no-mobile .content-wrap.-col14 { width: 960px }` and
  `.content-wrap.-col14 > .profile-header { margin-inline: var(--spacing-grid-gutter) }`.
  Under `tm-layout-on` the wrap is `.tm-wide`: `width: auto; max-width: 1400px; margin-inline: auto;
  padding-inline: 32px (24px ≤1119px); box-sizing: border-box`, and
  `.tm-wide > .profile-header { margin-left: 0; margin-right: 0; margin-bottom: 32px }`.
- Tab bar, hero and `.profile-info` rules are listed above.
- Sections: Letterboxd's own section box is neutralised under `tm-layout-on`
  (`margin: 0 0 32px !important; padding: 0 !important`), headings become
  `15px/600 Graphik, sentence case, #d8e0e8` with `border-top: 1px solid rgba(216,224,232,.12)`,
  `padding: 16px 0 0`, `margin: 0 0 16px`; `.all-link { top: 19px; right: 0; font-size: 12px; color: #89a }`.
- `.list-grid.-vertical` holds the lists cards; their five-poster strips use
  `--poster-overlap` (see `layout.css` right-rail rules).

## Selectors the extension depends on (change checklist)

| File | Reads / relies on |
|---|---|
| `src/content/layout.ts` | `#content .content-wrap`; direct child `.cols-2`; `:scope > .col-16`; `:scope > .wide-sidebar`; `:scope > #favourites`; `#recent-activity` (anywhere in `.cols-2`); `:scope > .timeline`; section heading links `h2 a, h3 a` vs `/lists/(pinned/)?`, `/activity/`, `/watchlist/`, `/diary/`, `/following/`, `/tags/`; heading text "Pinned lists"/"Recent lists"; `:scope > .cols-2` nested pair; `.profile-summary`; `:scope > .profile-info > .profile-stats`; `:scope > .tm-match-row` |
| `src/content/stats.ts` | `.profile-summary`; `:scope > .tm-hero-stats`; stat classes `profile-statistic statistic`, `value`, `definition title-all-caps -small` |
| `src/content/match.ts` | `.profile-navigation .navlist`; `.navitem`, `.navlink`, `.js-page-profile`, `.-active`, `aria-current`; `.profile-header`; `.content-wrap` children; `.tm-match-hide`; `#tm-match-view` |
| `src/lib/core.ts` | `/films/` pages: `.poster-grid` (also `ul.grid`, `.griditem`, `data-film-id`, `data-item-slug`, `.poster`), rating class `rated-N`, `.liked`; profile URL = single path segment |
| `src/content/boot.ts` | profile root detection, `#content .content-wrap > .cols-2`, `?tm=match` skip |
| `extension/static/host/layout.css` | classes `.tm-wide`, `.tm-layout`, `.tm-no-right`, `.tm-col-left/main/right`, `.tm-first`, `.tm-lists`; native `.site-header > section`, `.profile-header`, `.content-wrap.-col14`, `.banner`, `.pw-div`, `.upgrade-kicker`, `.avatar-list`, `.ratings-histogram-chart`, `.profile-person-yir-promo`, `.yir-selector`, `.list-grid.-vertical`, `.poster-list-overlapped`, `.timeline`, `.poster-grid > .grid` |
| `extension/static/host/theme.css` | `.profile-summary`, `.profile-info`, `.tm-hero-stats`, `.tm-match-row`, `.profile-actions`, `.button`, `.button-neue` |
| `extension/static/host/match.css` | `.profile-navigation .navlist > .navitem.tm-tab`, `.tm-match-hide`, `#tm-match-view` |

## Profile URL detection

`TasteMatch.profileFromUrl` (in `src/lib/core.ts`) accepts only a single path segment:
`https://letterboxd.com/<user>/` (with optional query/hash; not `/films/`, `/lists/` etc.).
Sub-pages are Phase 4 work and need their own detection.

## Rules when touching the layout

- Move existing nodes only; never clone or rebuild Letterboxd's markup. Record every move in
  `L.moves` (`{ node, parent, next }`) and replay in reverse in `undoLayout()`.
- New nodes are ours: `.tm-hero-stats`, the right-rail `aside`, the Match row / tab / view.
  Clean them up in `undoLayout()` / `unmountStats()`.
- All layout/theme CSS is scoped to `html.tm-layout-on`, which is set only when the layout is
  actually in place; `match.css` is independent of it.
- Hidden sections are detected with `hidden` + computed `display === "none"` only (the boot
  guard uses `visibility: hidden` while `applyLayout()` runs).
- After a structural change, add a check to the probe and run it in headless Edge against the
  mocks; keep screenshots and mocks in temp, never in the repo.
