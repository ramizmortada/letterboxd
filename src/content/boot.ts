/* Taste Match - no-flash boot (document_start, classic script; built to dist/boot.js).
   On a profile root in a window at least 1000px wide it puts html.tm-boot on <html> straight away:
   host/boot.css widens the content wrap, keeps the native columns invisible and lays a static
   skeleton in the same three-column grid as the finished layout. The content script calls
   TasteMatchBoot.reveal() once it has applied the layout (or decided not to), which drops tm-boot
   and fades the skeleton out. If the popup setting is off, the window is narrower, it is not a
   profile root, the URL asks for the Match tab (?tm=match, which opens on a page of its own),
   or 1.5 s pass without the content script, tm-boot is removed and the native page shows as
   usual. */
import T from "@/lib/core";
import { getChrome } from "@/lib/chrome";

const BOOT_CLASS = "tm-boot";
const MIN_WIDTH = 1000;
const SAFETY_MS = 1500;
const FADE_MS = 180;

const html = document.documentElement;

let booting = false;
let observer: MutationObserver | null = null;
let safety = 0;
let fadeTimer = 0;
let skel: HTMLDivElement | null = null;

const state = globalThis as typeof globalThis & { TasteMatchBoot?: { reveal(): void; cancel(): void } };

function stop() {
  if (observer) { observer.disconnect(); observer = null; }
  if (safety) { clearTimeout(safety); safety = 0; }
}

function matches(query: string) {
  try { return !!(window.matchMedia && window.matchMedia(query).matches); } catch { return false; }
}

function isProfileRoot() {
  try { return !!T.profileFromUrl(location.href); } catch { return false; }
}

function isMatchTab() {
  try { return new URLSearchParams(location.search).get("tm") === "match"; } catch { return false; }
}

function node(cls: string) {
  const n = document.createElement("div");
  n.className = cls;
  return n;
}

function title() {
  const t = node("tm-skel-title");
  t.appendChild(node("tm-skel-bar"));
  return t;
}

function lines(count: number) {
  const g = node("tm-skel-lines");
  for (let i = 0; i < count; i++) g.appendChild(node("tm-skel-line"));
  return g;
}

function posterRow(cls: string, count: number) {
  const g = node(cls);
  for (let i = 0; i < count; i++) g.appendChild(node("tm-skel-poster"));
  return g;
}

function skelBlock(kind: string, count: number) {
  const b = node("tm-skel-block");
  b.appendChild(title());
  if (kind === "task") b.appendChild(lines(count));
  else if (kind === "avatars") {
    const row = node("tm-skel-avatars");
    for (let i = 0; i < 6; i++) row.appendChild(node("tm-skel-avatar"));
    b.appendChild(row);
  } else if (kind === "posters") b.appendChild(posterRow("tm-skel-posters", 4));
  else if (kind === "strip") {
    b.appendChild(posterRow("tm-skel-strip", 5));
    b.appendChild(lines(2));
  }
  return b;
}

/* left rail - heading bars, text lines and six avatar circles;
   main - two rows of four 2:3 posters, then two review blocks;
   right rail - two five-poster strips with captions, then text lines. */
function buildSkeleton() {
  const columns: [string, [string, number][]][] = [
    ["tm-skel-left", [["task", 3], ["avatars", 0], ["task", 5], ["task", 4]]],
    ["tm-skel-main", [["posters", 0], ["posters", 0], ["task", 5], ["task", 3]]],
    ["tm-skel-right", [["strip", 0], ["strip", 0], ["task", 4], ["task", 3]]],
  ];
  const root = node("tm-skel");
  root.setAttribute("aria-hidden", "true");
  for (const [cls, blocks] of columns) {
    const col = node("tm-skel-col " + cls);
    for (const [kind, count] of blocks) col.appendChild(skelBlock(kind, count));
    root.appendChild(col);
  }
  return root;
}

function injectSkeleton() {
  if (skel && skel.isConnected) return true;
  const cols = document.querySelector("#content .content-wrap > .cols-2");
  if (!cols) return false;
  skel = buildSkeleton();
  cols.appendChild(skel);
  return true;
}

/* Stays on watch until the hand-over: if the page re-renders .cols-2 while booting, the
   skeleton goes into the new node too. stop() disconnects it as soon as the boot ends. */
function watchForColumns() {
  injectSkeleton();
  observer = new MutationObserver(() => { if (booting) injectSkeleton(); });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

/* End the boot: drop tm-boot so the real page is visible, and (for a normal hand-over) fade the
   skeleton out over it before removing it. A cancel (setting off, safety timeout) removes the
   skeleton at once so the native page is back immediately. */
function finish(fade: boolean) {
  if (!booting) return;
  booting = false;
  stop();
  html.classList.remove(BOOT_CLASS);
  if (!skel) return;
  const s = skel;
  skel = null;
  if (!fade || matches("(prefers-reduced-motion: reduce)")) {
    if (s.parentNode) s.parentNode.removeChild(s);
    return;
  }
  s.classList.add("tm-skel-out");
  fadeTimer = window.setTimeout(() => {
    fadeTimer = 0;
    if (s.parentNode) s.parentNode.removeChild(s);
  }, FADE_MS);
}

function start() {
  if (booting) return;
  booting = true;
  html.classList.add(BOOT_CLASS);
  watchForColumns();
  safety = window.setTimeout(() => finish(false), SAFETY_MS);
  // the popup's layout setting (default on): if it is off, never cover the page
  try {
    getChrome()?.storage?.local.get({ "tm:layout": true }, (res) => {
      if (booting && res && res["tm:layout"] === false) finish(false);
    });
  } catch { /* no storage access: the content script or the safety timeout still ends the boot */ }
}

if (html && isProfileRoot() && !isMatchTab() && matches("(min-width: " + MIN_WIDTH + "px)")) start();

state.TasteMatchBoot = {
  reveal() { finish(true); },
  cancel() { finish(false); },
};
