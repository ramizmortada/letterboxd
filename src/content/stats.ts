/* Header stats: our three figures sit in their own .profile-stats row inside Letterboxd's
   .profile-summary, using the site's own stat markup (h4 > a > .value + .definition) and the
   site's own label classes, so the labels read exactly like the default profile stats. This
   module only touches the host page; the values it paints come from the store (paintStats). */
import { count, el } from "./dom";
import type { TmState } from "./store";

const STAT_STYLE_ID = "taste-match-stat-style";
const STAT_STYLE =
  // with the layout overhaul off, the row is a plain child of .profile-summary: put it on a
  // line of its own under the header block, full width, starting at the left edge
  ".profile-summary > .tm-match-row { grid-column: 1 / -1; justify-content: flex-start; margin-block-start: 20px; }" +
  // these apply wherever the row is mounted (directly in .profile-summary, or inside .tm-hero-stats)
  " .tm-match-row .tm-stat a.tm-stat-link { text-decoration: none; cursor: pointer; }" +
  " .tm-match-row .tm-stat a.tm-stat-link:focus-visible { outline: 2px solid var(--tm-focus); outline-offset: 3px; border-radius: 2px; }" +
  " .tm-match-row .tm-stat .value, .tm-match-row .tm-stat .definition { white-space: nowrap; }";

interface StatNode {
  h: HTMLElement;
  a: HTMLAnchorElement;
  value: HTMLElement;
  def: HTMLElement;
}

let row: HTMLDivElement | null = null;
let statNodes: HTMLElement[] = [];
let refs: { match: StatNode; rated: StatNode; watched: StatNode } | null = null;
let onOpen: () => void = () => {};

/** store.ts hands us the click handler so this module has no import back to the store. */
export function bindStats(open: () => void) {
  onOpen = open;
}

function ensureStatStyle() {
  if (document.getElementById(STAT_STYLE_ID)) return;
  const style = el("style");
  style.id = STAT_STYLE_ID;
  style.textContent = STAT_STYLE;
  (document.head || document.documentElement).append(style);
}

/** Build the row once: same markup as Letterboxd's own stats (h4 > a > .value + .definition). */
function buildStats(profile: string) {
  if (statNodes.length) return;
  const mk = (key: string, label: string): StatNode => {
    const h = el("h4", "profile-statistic statistic tm-stat");
    h.setAttribute("data-tm-stat", key);
    const a = el("a", "tm-stat-link");
    a.href = "/" + profile + "/?tm=match";
    a.setAttribute("aria-controls", "tm-match-view");
    a.title = "Open Taste Match";
    const value = el("span", "value", "—");
    // the site's own label classes: 10px caps, 0.75px tracking, #678 — identical to Films / Lists
    const def = el("span", "definition title-all-caps -small", label);
    a.append(value, def);
    a.addEventListener("click", (e) => {
      // modified clicks (new tab, new window) keep the browser's own behaviour
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      onOpen();
    });
    h.append(a);
    return { h, a, value, def };
  };
  const match = mk("match", "Match");
  const rated = mk("rated", "Both rated");
  const watched = mk("watched", "Both watched");
  statNodes = [match.h, rated.h, watched.h];
  refs = { match, rated, watched };
  row = el("div", "profile-stats tm-match-row");
  row.append(match.h, rated.h, watched.h);
}

/** Put our row into the profile summary. Returns true when it is in place. */
export function mountStats(profile: string | null, viewer: string | null): boolean {
  if (!profile || (viewer && viewer === profile)) { unmountStats(); return false; }
  const box = document.querySelector<HTMLElement>(".profile-summary");
  if (!box) { unmountStats(); return false; }
  buildStats(profile);
  if (!row || !refs) return false;
  const href = "/" + profile + "/?tm=match";
  for (const s of [refs.match, refs.rated, refs.watched]) {
    if (s.a.getAttribute("href") !== href) s.a.setAttribute("href", href);
  }
  // under the three-column layout the row lives inside .tm-hero-stats, built by layout.ts
  const host = box.querySelector<HTMLElement>(":scope > .tm-hero-stats") || box;
  if (row.parentNode !== host) {
    ensureStatStyle();
    host.append(row);
  }
  return true;
}

export function unmountStats() {
  if (row && row.parentNode) row.parentNode.removeChild(row);
  const style = document.getElementById(STAT_STYLE_ID);
  if (style) style.remove();
}

export function statsInPlace(): boolean {
  return !!row && row.isConnected;
}

/** Paint the three header stats from the current state. */
export function paintStats(state: TmState) {
  const r = state.result;
  if (!state.inStats || !refs) return;
  const hasScore = !!(r && r.enough);
  const waiting = !r && state.busy;

  // Before any result exists, the Match stat is the way in: "Match - Click to compare".
  // Once a score exists it shows "91% - Match" instead.
  refs.match.value.textContent = hasScore ? r.match + "%" : r ? "—" : "Match";
  refs.match.def.textContent = r ? "Match" : waiting ? "Reading films…" : "Click to compare";
  refs.rated.value.textContent = r ? count(r.ratedShared) : waiting ? "…" : "—";
  refs.watched.value.textContent = r ? count(r.sharedWatched) : waiting ? "…" : "—";
  refs.match.a.title = hasScore
    ? "Taste Match " + r.match + "%" + (r.range ? " (likely " + r.range.low + "–" + r.range.high + "%)" : "") + " — open the Match tab for the breakdown"
    : waiting
      ? "Reading film lists…"
      : "Compare your taste with @" + state.profile + " — open the Match tab";
}
