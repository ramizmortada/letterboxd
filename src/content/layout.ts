/* Profile layout overhaul.
   On wide screens any profile page (your own included) is rearranged into three columns inside
   Letterboxd's own wrapper: the existing wide sidebar becomes the left rail (bio, yearly-stats
   promo, watchlist, diary, ratings, tags, following), the main column keeps the favourites with
   the four most recent films in a row right under them and the reviews below, and a new right
   rail takes the recent lists and the activity feed. The ad banner stays where it is and is
   hidden while the layout is on. Only existing nodes are moved, and every move is recorded so
   the page can be put back exactly. All styling lives in host/layout.css and is scoped to
   html.tm-layout-on, which is set only while the layout is in place. */
import { el } from "./dom";
import { getChrome } from "@/lib/chrome";

export const LAYOUT_KEY = "tm:layout";
export const LAYOUT_MIN = 1000; // below this the site's own narrow layout is left alone

interface Move { node: Node; parent: Node; next: Node | null }
interface LayoutState {
  wrap: HTMLElement; root: HTMLElement; col16: HTMLElement; left: HTMLElement;
  right: HTMLElement | null; lists: HTMLElement | null; moves: Move[];
}

let layoutEnabled = true;   // the setting (default on); read from storage when the script starts
let layoutKnown = false;    // false until storage has answered, so a switch-off never flashes the layout
let layout: LayoutState | null = null; // state while the overhaul is in place; null when it is not
let profile: string | null = null;

/** store.ts tells us which page we are on; layoutWanted() only needs to know one exists. */
export function setLayoutProfile(next: string | null) {
  profile = next;
}

function sectionByHeading(scope: ParentNode | null, re: RegExp): HTMLElement | null {
  if (!scope) return null;
  for (const s of scope.querySelectorAll<HTMLElement>(":scope > section")) {
    const a = s.querySelector<HTMLAnchorElement>("h2 a, h3 a");
    if (a && re.test(a.getAttribute("href") || "")) return s;
  }
  return null;
}

function layoutWanted(): boolean {
  if (!layoutKnown || !layoutEnabled || !profile) return false;
  try { return window.matchMedia("(min-width: " + LAYOUT_MIN + "px)").matches; } catch { return false; }
}

function applyLayout() {
  if (layout) return;
  const wrap = document.querySelector<HTMLElement>("#content .content-wrap");
  if (!wrap) return;
  let root: HTMLElement | null = null;
  for (const c of wrap.children) if (c.classList.contains("cols-2")) { root = c as HTMLElement; break; }
  const col16 = root && root.querySelector<HTMLElement>(":scope > .col-16");
  const left = root && root.querySelector<HTMLElement>(":scope > .wide-sidebar");
  if (!root || !col16 || !left) return; // not the profile layout we know: leave the page alone

  const L: LayoutState = { wrap, root, col16, left, right: null, lists: null, moves: [] };
  layout = L;
  const move = (node: Node | null, parent: Node | null, before?: Node | null) => {
    if (!node || !parent) return;
    if (!L.moves.some((m) => m.node === node)) L.moves.push({ node, parent: node.parentNode!, next: node.nextSibling });
    parent.insertBefore(node, before || null);
  };

  try {
    // DOM order = visual order = tab order: left rail, main, right rail
    const right = el("aside", "wide-sidebar tm-col tm-col-right");
    right.setAttribute("aria-label", "Recent lists and activity");
    L.right = right;
    move(left, root, col16);
    root.insertBefore(right, col16.nextSibling);

    // middle: favourites, then the four most recent films directly under them, then the reviews.
    // The site's own script may already have parked recent activity at the foot of the sidebar
    // (it does on the live page), so look for it wherever it currently is.
    const fav = col16.querySelector<HTMLElement>(":scope > #favourites");
    const recent = root.querySelector<HTMLElement>("#recent-activity");
    if (recent) {
      if (fav) { if (fav.nextElementSibling !== recent) move(recent, col16, fav.nextSibling); }
      else if (recent.parentNode !== col16 || col16.firstElementChild !== recent) move(recent, col16, col16.firstElementChild);
    }

    // right rail: recent lists (tagged so layout.css can style it), then the activity feed
    const lists = sectionByHeading(left, /\/lists\/$/);
    if (lists) {
      lists.classList.add("tm-lists");
      L.lists = lists;
      move(lists, right);
    }
    move(left.querySelector(":scope > .timeline") || sectionByHeading(left, /\/activity\/$/), right);
    if (!right.children.length) {
      // nothing to put there (no lists and no activity feed): fall back to two columns
      right.parentNode!.removeChild(right);
      L.right = null;
      root.classList.add("tm-no-right");
    }

    // left rail: tags + following join the bio, watchlist, diary and ratings. On other members'
    // pages they are paired in a nested two-column block; on your own profile (no tags section)
    // Following is a standalone section in the main column, so look for either shape.
    // A watchlist normally lives in the sidebar already; if the site renders one as a standalone
    // section in the main column, it joins the rail ahead of the diary, as on member pages.
    // The ad banner, ad slot and "Remove Ads" link stay in place and layout.css hides them.
    const watchlist = sectionByHeading(col16, /\/watchlist\/$/);
    if (watchlist) {
      const diary = sectionByHeading(left, /\/diary\/$/);
      move(watchlist, left, diary && diary.parentNode === left ? diary : null);
    }
    const nested = col16.querySelector<HTMLElement>(":scope > .cols-2");
    if (nested) move(nested, left);
    for (const re of [/\/following\/$/, /\/tags\/$/]) move(sectionByHeading(col16, re), left);

    wrap.classList.add("tm-wide");
    root.classList.add("tm-layout");
    col16.classList.add("tm-col", "tm-col-main");
    left.classList.add("tm-col", "tm-col-left");
    document.documentElement.classList.add("tm-layout-on");
  } catch {
    undoLayout(); // half-applied is worse than not applied
    endBoot();
  }
}

/** Put every moved node back where it came from and drop our classes. Safe to call at any time. */
export function undoLayout() {
  const L = layout;
  if (!L) return;
  layout = null;
  for (let i = L.moves.length - 1; i >= 0; i--) {
    const m = L.moves[i];
    try {
      if (m.next && m.next.parentNode === m.parent) m.parent.insertBefore(m.node, m.next);
      else m.parent.appendChild(m.node);
    } catch { /* the page changed under us; nothing sensible left to restore */ }
  }
  if (L.right && L.right.parentNode) L.right.parentNode.removeChild(L.right);
  L.wrap.classList.remove("tm-wide");
  L.root.classList.remove("tm-layout", "tm-no-right");
  L.col16.classList.remove("tm-col", "tm-col-main");
  L.left.classList.remove("tm-col", "tm-col-left");
  if (L.lists) L.lists.classList.remove("tm-lists");
  document.documentElement.classList.remove("tm-layout-on");
  endBoot();
}

/** Hand over from the document_start boot guard: fade its skeleton and drop html.tm-boot. */
export function endBoot() {
  try {
    const boot = (globalThis as { TasteMatchBoot?: { reveal?: () => void } }).TasteMatchBoot;
    if (boot && typeof boot.reveal === "function") { boot.reveal(); return; }
  } catch { /* fall through to removing the class directly */ }
  document.documentElement.classList.remove("tm-boot");
}

/** Apply or undo the overhaul to match the page, the window width and the setting. */
export function syncLayout() {
  try {
    if (layoutWanted()) {
      // the page may have re-rendered and dropped the nodes we moved: rebuild from scratch
      if (layout && (!layout.root.isConnected || !layout.left.isConnected)) undoLayout();
      if (!layout) applyLayout();
    } else if (layout) {
      undoLayout();
    }
  } catch { undoLayout(); }
  if (layoutKnown) endBoot(); // while the setting is still unknown the boot guard keeps covering the page
}

/** Read the popup's "Three-column profile layout" setting, tm:layout (default on). */
export function readLayoutSetting() {
  const c = getChrome();
  try {
    if (!c?.storage?.local) { layoutKnown = true; syncLayout(); return; }
    c.storage.local.get({ [LAYOUT_KEY]: true }, (res) => {
      layoutKnown = true;
      layoutEnabled = !(res && res[LAYOUT_KEY] === false);
      syncLayout();
    });
  } catch { layoutKnown = true; syncLayout(); /* no storage access: keep the default, on */ }
}

/** Follow live setting changes, the 1000px breakpoint, and lazy-loaded poster swaps. */
export function initLayout() {
  readLayoutSetting();

  try {
    const c = getChrome();
    c?.storage?.onChanged?.addListener((changes, area) => {
      if (area !== "local" || !changes[LAYOUT_KEY]) return;
      layoutKnown = true;
      layoutEnabled = changes[LAYOUT_KEY].newValue !== false;
      syncLayout();
    });
  } catch { /* storage events unavailable */ }

  // widening or narrowing the window across the breakpoint switches between the overhaul and the site's own layout
  try {
    const mq = window.matchMedia("(min-width: " + LAYOUT_MIN + "px)");
    if (mq.addEventListener) mq.addEventListener("change", syncLayout);
    else if ((mq as MediaQueryList & { addListener?: (fn: () => void) => void }).addListener) {
      (mq as MediaQueryList & { addListener: (fn: () => void) => void }).addListener(syncLayout);
    }
  } catch { /* no matchMedia: leave the site's own layout alone */ }
}
