/* Content-script state shared by the injected React UI and the host-page modules.
   Plain module store + useSyncExternalStore: the React tree never owns anything the host
   page needs; it renders from this snapshot and calls these actions. */
import { useSyncExternalStore } from "react";
import T from "@/lib/core";
import A from "@/lib/api";
import { bindStats, mountStats, paintStats, statsInPlace, unmountStats } from "./stats";
import { endBoot, initLayout, setLayoutProfile, syncLayout, undoLayout } from "./layout";
import { bindTab, syncMatchDom } from "./match";

export interface Progress {
  user: string;
  page: number;
  maxPage: number;
}

export type TmResult = any;

export interface TmState {
  profile: string | null;
  viewer: string | null;
  /** the Match tab view is showing */
  tab: boolean;
  /** the page is someone else's profile, so the Match tab and its view exist here */
  canTab: boolean;
  busy: boolean;
  progress: Progress | null;
  result: TmResult | null;
  resultTs: number;
  error: string | null;
  diag: unknown;
  avatars: { viewer: string; profile: string };
  secOpen: Record<string, boolean>;
  /** whether our three stats are attached to the profile summary */
  inStats: boolean;
}

let state: TmState = {
  profile: null,
  viewer: null,
  tab: false,
  canTab: false,
  busy: false,
  progress: null,
  result: null,
  resultTs: 0,
  error: null,
  diag: null,
  avatars: { viewer: "", profile: "" },
  secOpen: {},
  inStats: false,
};

const listeners = new Set<() => void>();
let snapshot: TmState = state;

export function getState(): TmState {
  return snapshot;
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Re-render the injected UI whenever the store changes. */
export function useTm(): TmState {
  return useSyncExternalStore(subscribe, getState, getState);
}

function set(patch: Partial<TmState>) {
  state = { ...state, ...patch };
}

/** Publish the current state: recompute whether the header stats are in place, repaint them,
   bring the Match tab / view in line with the state, then wake the React tree. Every action
   ends with one of these. */
function emit() {
  snapshot = { ...state, inStats: statsInPlace() };
  paintStats(snapshot);
  syncMatchDom(snapshot);
  // newest subscribers first: React's own store listeners run before index.tsx unmounts a
  // closed view, so React never hears about a state change after its root is gone
  for (const fn of [...listeners].reverse()) fn();
}

/* ---------- tabs and sections ---------- */

function tabFromUrl(): boolean {
  try { return new URLSearchParams(location.search).get("tm") === "match"; } catch { return false; }
}

function pushMatchUrl() {
  const profile = state.profile;
  if (!profile) return;
  try {
    if (new URLSearchParams(location.search).get("tm") === "match") return;
    history.pushState({ tm: "match" }, "", "/" + profile + "/?tm=match");
  } catch { /* history unavailable: the view still opens, just without a URL of its own */ }
}

/**
 * Open or close the Match tab view. Opening gives the view its own history entry
 * (/{profile}/?tm=match) and scrolls to the top; closing (browser Back) leaves the URL alone.
 */
export function setTab(on: boolean) {
  const next = on && state.canTab;
  if (state.tab === next) return;
  set({ tab: next });
  if (next) {
    pushMatchUrl();
    try { window.scrollTo(0, 0); } catch { /* nothing to scroll */ }
    if (!state.result && !state.busy && !state.error) {
      // run() flips busy and emits before its first await, so the view never sits empty
      emit();
      void run(false);
      return;
    }
  }
  emit();
}

/** A URL-driven tab change (popstate, or a re-render while the URL says ?tm=match). */
function applyUrlTab(want: boolean) {
  if (state.tab === want) return;
  set({ tab: want });
  emit();
  if (want && !state.result && !state.busy && !state.error) void run(false);
}

export function setSectionOpen(key: string, open: boolean) {
  if (state.secOpen[key] === open) return;
  set({ secOpen: { ...state.secOpen, [key]: open } });
  emit();
}

export function setSecOpen(next: Record<string, boolean>) {
  set({ secOpen: { ...state.secOpen, ...next } });
  emit();
}

/* ---------- comparison ---------- */

let epoch = 0;
let runSeq = 0;

export async function run(force = false) {
  const { viewer, profile } = state;
  if (!viewer || !profile || viewer === profile) return;
  const myEpoch = epoch;
  const token = ++runSeq;
  if (force) void loadAvatars(myEpoch, true); // Refresh re-reads avatars as well, without waiting for them
  set({ busy: true, error: null, diag: null, progress: null });
  emit();
  const onProgress = (p: Progress) => {
    if (myEpoch !== epoch || token !== runSeq) return;
    set({ progress: p });
    emit();
  };
  try {
    const mine = await A.fetchFilms(viewer, { force, onProgress });
    if (myEpoch !== epoch || token !== runSeq) return;
    const theirs = await A.fetchFilms(profile, { force, onProgress });
    if (myEpoch !== epoch || token !== runSeq) return;
    set({ result: T.compare(mine.films, theirs.films), resultTs: Math.min(mine.ts, theirs.ts) });
  } catch (err: any) {
    if (myEpoch !== epoch || token !== runSeq) return;
    set({
      result: null,
      error: (err && err.message) || "Something went wrong.",
      diag: (err && err.diag) || null,
    });
  } finally {
    if (myEpoch === epoch && token === runSeq) {
      set({ busy: false, progress: null });
      emit();
    }
  }
}

/**
 * Find both avatars: the member's is already on the profile page we sit on (no request needed);
 * the signed-in viewer's comes from their own profile page, cached for a day. Failures are silent -
 * the heading just keeps showing initials.
 */
async function loadAvatars(myEpoch: number, force: boolean) {
  const { viewer, profile } = state;
  if (!viewer || !profile || viewer === profile) return;
  const put = (who: "viewer" | "profile", url: string) => {
    if (myEpoch !== epoch || !url || state.avatars[who] === url) return;
    set({ avatars: { ...state.avatars, [who]: url } });
    emit();
  };
  let pageUrl = "";
  try { pageUrl = T.avatarFromDocument(document) || ""; } catch { pageUrl = ""; }
  if (pageUrl) put("profile", pageUrl);
  const jobs: Promise<void>[] = [];
  if (!pageUrl) jobs.push(A.fetchAvatar(profile, { force }).then((url: string) => put("profile", url)).catch(() => {}));
  jobs.push(A.fetchAvatar(viewer, { force }).then((url: string) => put("viewer", url)).catch(() => {}));
  await Promise.all(jobs);
}

/** Show a score in the header stats straight away when both film lists are already cached. */
async function hydrate(myEpoch: number) {
  try {
    const [mine, theirs] = await Promise.all([A.readCache(state.viewer), A.readCache(state.profile)]);
    if (myEpoch !== epoch || state.result || state.busy || state.error) return;
    if (mine && theirs) {
      set({ result: T.compare(mine.films, theirs.films), resultTs: Math.min(mine.ts, theirs.ts) });
      emit();
    }
  } catch { /* cache is best-effort */ }
}

/* ---------- page sync ---------- */

let signature: string | null = null;

export function sync() {
  const viewer: string | null = T.detectViewer(document);
  const profile: string | null = T.profileFromUrl(location.href);
  const sig = (viewer || "") + "|" + (profile || "");
  if (sig === signature) {
    // Same page: the header or the tab bar may have been re-rendered and dropped our nodes.
    const had = statsInPlace();
    mountStats(state.profile, state.viewer);
    syncLayout();
    const want = tabFromUrl() && state.canTab;
    if (want !== state.tab) {
      applyUrlTab(want); // emits, which also puts the DOM back in line
      return;
    }
    if (had !== statsInPlace()) emit();
    else syncMatchDom(snapshot, true);
    return;
  }

  signature = sig;
  epoch++;
  runSeq++;
  undoLayout(); // if the page swapped its DOM (or this is a soft navigation), put the old one back first
  setLayoutProfile(profile);
  const member = !!profile && viewer !== profile;
  const urlTab = tabFromUrl();
  set({
    profile,
    viewer,
    canTab: member,
    tab: urlTab && member,
    busy: false,
    progress: null,
    result: null,
    resultTs: 0,
    error: null,
    diag: null,
    avatars: { viewer: "", profile: "" },
    secOpen: {},
  });

  if (!profile) {
    unmountStats();
    endBoot();
    emit();
    return;
  }
  mountStats(profile, viewer);
  emit();
  syncLayout();
  if (member) {
    void loadAvatars(epoch, false);
    // The Match tab open (?tm=match): compare away. Otherwise only a cached score goes into the
    // header stats, and the comparison starts when the tab (or a Match stat) is clicked, so
    // nothing is fetched in the background and no stat sits on dots.
    if (state.tab) void run(false);
    else void hydrate(epoch);
  }
}

/* ---------- wiring ---------- */

export function startStore() {
  bindStats(() => setTab(true));
  bindTab(() => setTab(true));
  initLayout();
  sync();

  let timer = 0;
  try {
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => sync(), 300);
      // class / aria-current too: if the page's own script marks its Profile tab after we opened
      // the Match tab (hydration), the store hears about it and takes the mark off again
    }).observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "aria-current"],
    });
  } catch { /* observer unavailable: stats still mount on load and on popstate */ }

  window.addEventListener("popstate", () => sync());
}
