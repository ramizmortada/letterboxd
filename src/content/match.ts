/* The Match tab: a view of the member's profile at /{profile}/?tm=match, inside the profile
   page itself. This module only touches Letterboxd's DOM:
     - injects a "Match" tab after the Profile tab in the profile tab bar;
     - when the tab is current, marks it active (giving it the site's own -active class and
       aria-current, and taking both off the native tab that had them; restored on exit);
     - puts the view section after the profile header inside .content-wrap, marks every other
       child of the wrap tm-match-hide and sets html.tm-match-on (host/match.css hides them and
       places the view). The view holds an empty shadow host; the content script mounts the
       React tree into it while the store says the tab is showing.
   Every function is idempotent and makes no DOM writes once things are in place, so the store's
   mutation observer settles after one extra pass. */
import { el } from "./dom";

export const MATCH_VIEW_ID = "tm-match-view";
const VIEW_CLASS = "tm-match-view";
const HOST_CLASS = "tm-match-host";
const HIDE_CLASS = "tm-match-hide";
const ON_CLASS = "tm-match-on";
const TAB_CLASS = "tm-tab";
const ACTIVE_CLASS = "-active";

export interface MatchDomState {
  profile: string | null;
  /** the page is someone else's profile, so the Match tab exists on it */
  canTab: boolean;
  /** the Match tab is the current view */
  tab: boolean;
}

let tabLi: HTMLLIElement | null = null;
let tabA: HTMLAnchorElement | null = null;
let tabProfile = "";
let view: HTMLElement | null = null;
let activeOn = false;
let stripped: { items: Element[]; anchors: { el: Element; value: string | null }[] } = { items: [], anchors: [] };
let lastKey = "\u0000";
let onOpen: () => void = () => {};

/** store.ts hands us the open handler so this module has no import back to the store. */
export function bindTab(open: () => void) {
  onOpen = open;
}

function navList(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".profile-navigation .navlist");
}

function wrapEl(): HTMLElement | null {
  const header = document.querySelector<HTMLElement>(".content-wrap > .profile-header");
  if (header && header.parentElement) return header.parentElement;
  return document.querySelector<HTMLElement>("#content .content-wrap") || document.querySelector<HTMLElement>(".content-wrap");
}

function dropTab() {
  if (tabLi && tabLi.parentNode) tabLi.parentNode.removeChild(tabLi);
}

function ensureTab(profile: string) {
  if (tabLi && tabA && tabLi.isConnected && tabProfile === profile) return;
  const list = navList();
  if (!list) return;
  if (!tabLi || !tabA || tabProfile !== profile) {
    // a new tab (other profile, or rebuilt after a re-render): the old marks are gone with it
    activeOn = false;
    stripped = { items: [], anchors: [] };
    tabProfile = profile;
    const li = el("li", "navitem " + TAB_CLASS);
    const a = el("a", "navlink", "Match");
    a.href = "/" + profile + "/?tm=match";
    a.setAttribute("aria-controls", MATCH_VIEW_ID);
    a.addEventListener("click", (e) => {
      // modified clicks (new tab, new window) keep the browser's own behaviour
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      onOpen();
    });
    li.append(a);
    tabLi = li;
    tabA = a;
  }
  const items = [...list.children].filter(
    (c): c is HTMLElement => c instanceof HTMLElement && c.classList.contains("navitem") && c !== tabLi
  );
  const own = "/" + profile + "/";
  const profileItem = items.find((item) => {
    if (item.classList.contains("js-page-profile")) return true;
    const a = item.querySelector<HTMLAnchorElement>("a.navlink, a");
    return !!a && a.getAttribute("href") === own;
  });
  if (tabLi.parentNode !== list) {
    if (profileItem) profileItem.after(tabLi);
    else if (items[0]) items[0].before(tabLi);
    else list.append(tabLi);
  } else if (profileItem && profileItem.nextElementSibling !== tabLi) {
    profileItem.after(tabLi);
  }
}

/** Hand the current-tab mark to our tab (active) or back to the page's own tab (inactive).
 *  While our tab is active this also re-checks the bar: Letterboxd's own script may run after
 *  us (it marks the Profile tab during hydration), so a late -active / aria-current is taken
 *  off the page's tab again, keeping what was there first for a faithful restore on exit. */
function applyTabActive(active: boolean) {
  if (!tabLi || !tabA) return;
  if (active === activeOn) {
    if (!active) return;
    const scope: ParentNode = tabLi.parentElement || document;
    let clean = tabLi.classList.contains(ACTIVE_CLASS) && tabA.getAttribute("aria-current") === "page";
    if (clean) {
      for (const item of scope.querySelectorAll(".navitem." + ACTIVE_CLASS)) {
        if (item !== tabLi) { clean = false; break; }
      }
    }
    if (clean) {
      for (const a of scope.querySelectorAll("a[aria-current]")) {
        if (a !== tabA && !tabLi.contains(a)) { clean = false; break; }
      }
    }
    if (clean) return;
  }
  if (active) {
    if (!activeOn) stripped = { items: [], anchors: [] };
    const scope: ParentNode = tabLi.parentElement || document;
    for (const item of scope.querySelectorAll(".navitem." + ACTIVE_CLASS)) {
      if (item === tabLi) continue;
      if (!stripped.items.includes(item)) stripped.items.push(item);
      item.classList.remove(ACTIVE_CLASS);
    }
    for (const a of scope.querySelectorAll("a[aria-current]")) {
      if (a === tabA || tabLi.contains(a)) continue;
      if (!stripped.anchors.some((x) => x.el === a)) stripped.anchors.push({ el: a, value: a.getAttribute("aria-current") });
      a.removeAttribute("aria-current");
    }
    tabLi.classList.add(ACTIVE_CLASS);
    tabA.setAttribute("aria-current", "page");
    activeOn = true;
  } else {
    tabLi.classList.remove(ACTIVE_CLASS);
    tabA.removeAttribute("aria-current");
    for (const item of stripped.items) {
      if (item.isConnected && !item.classList.contains(ACTIVE_CLASS)) item.classList.add(ACTIVE_CLASS);
    }
    for (const a of stripped.anchors) {
      if (a.el.isConnected && a.value != null && !a.el.hasAttribute("aria-current")) a.el.setAttribute("aria-current", a.value);
    }
    stripped = { items: [], anchors: [] };
    activeOn = false;
  }
}

function ensureView(active: boolean) {
  const doc = document.documentElement;
  if (!active) {
    if (view && view.parentNode) view.parentNode.removeChild(view);
    view = null;
    if (doc.classList.contains(ON_CLASS)) doc.classList.remove(ON_CLASS);
    for (const n of document.querySelectorAll("." + HIDE_CLASS)) n.classList.remove(HIDE_CLASS);
    return;
  }
  const wrap = wrapEl();
  if (!wrap) return;
  if (!view) {
    view = el("section", VIEW_CLASS);
    view.id = MATCH_VIEW_ID;
    view.setAttribute("aria-label", "Taste Match");
    view.append(el("div", HOST_CLASS));
  }
  if (view.parentNode !== wrap) {
    const header = wrap.querySelector<HTMLElement>(":scope > .profile-header");
    if (header) header.after(view);
    else wrap.append(view);
  }
  for (const child of [...wrap.children]) {
    if (child === view || child.classList.contains("profile-header")) continue;
    if (!child.classList.contains(HIDE_CLASS)) child.classList.add(HIDE_CLASS);
  }
  if (!doc.classList.contains(ON_CLASS)) doc.classList.add(ON_CLASS);
}

/**
 * Bring the tab bar and the view in line with the store. Cheap no-op when nothing changed;
 * pass force=true after the page may have re-rendered its own DOM.
 */
export function syncMatchDom(s: MatchDomState, force = false) {
  const wantsTab = !!(s.profile && s.canTab);
  const key = (wantsTab ? s.profile : "") + "|" + (s.tab && wantsTab ? 1 : 0);
  if (!force && key === lastKey) return;
  lastKey = key;
  if (!wantsTab || !s.profile) {
    ensureView(false);
    applyTabActive(false);
    dropTab();
    return;
  }
  ensureTab(s.profile);
  applyTabActive(!!s.tab);
  ensureView(!!s.tab);
}
