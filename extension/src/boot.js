/* Taste Match — no-flash boot.
   Runs at document_start on letterboxd.com, before the page's first paint. On a profile root in a
   window at least 1000px wide it puts html.tm-boot on <html> straight away: boot.css widens the
   content wrap, keeps the native columns invisible and lays a static skeleton in the same
   three-column grid as the finished layout. ui.js calls TasteMatchBoot.reveal() once it has
   applied the layout (or decided not to), which drops tm-boot and fades the skeleton out. If the
   popup setting is off, the window is narrower, it is not a profile root, or 1.5 s pass without
   ui.js, tm-boot is removed and the native page shows as usual. */
(function () {
  'use strict';

  const BOOT_CLASS = 'tm-boot';
  const MIN_WIDTH = 1000;
  const SAFETY_MS = 1500;
  const FADE_MS = 180;

  const html = document.documentElement;
  if (!html) return;

  let booting = false;
  let observer = null;
  let safety = 0;
  let fadeTimer = 0;
  let skel = null;

  function isProfileRoot() {
    try { return !!(globalThis.TasteMatch && globalThis.TasteMatch.profileFromUrl(location.href)); } catch { return false; }
  }

  function matches(query) {
    try { return !!(window.matchMedia && window.matchMedia(query).matches); } catch { return false; }
  }

  function node(cls) {
    const n = document.createElement('div');
    n.className = cls;
    return n;
  }

  function title() {
    const t = node('tm-skel-title');
    t.appendChild(node('tm-skel-bar'));
    return t;
  }

  function lines(count) {
    const g = node('tm-skel-lines');
    for (let i = 0; i < count; i++) g.appendChild(node('tm-skel-line'));
    return g;
  }

  function posterRow(cls, count) {
    const g = node(cls);
    for (let i = 0; i < count; i++) g.appendChild(node('tm-skel-poster'));
    return g;
  }

  function skelBlock(kind, count) {
    const b = node('tm-skel-block');
    b.appendChild(title());
    if (kind === 'task') {
      b.appendChild(lines(count));
    } else if (kind === 'avatars') {
      const row = node('tm-skel-avatars');
      for (let i = 0; i < 6; i++) row.appendChild(node('tm-skel-avatar'));
      b.appendChild(row);
    } else if (kind === 'posters') {
      b.appendChild(posterRow('tm-skel-posters', 4));
    } else if (kind === 'strip') {
      b.appendChild(posterRow('tm-skel-strip', 5));
      b.appendChild(lines(2));
    }
    return b;
  }

  /* left rail — heading bars, text lines and six avatar circles;
     main — two rows of four 2:3 posters, then two review blocks;
     right rail — two five-poster strips with captions, then text lines. */
  function buildSkeleton() {
    const columns = [
      ['tm-skel-left', [['task', 3], ['avatars'], ['task', 5], ['task', 4]]],
      ['tm-skel-main', [['posters'], ['posters'], ['task', 5], ['task', 3]]],
      ['tm-skel-right', [['strip'], ['strip'], ['task', 4], ['task', 3]]]
    ];
    const root = node('tm-skel');
    root.setAttribute('aria-hidden', 'true');
    for (const [cls, blocks] of columns) {
      const col = node('tm-skel-col ' + cls);
      for (const [kind, count] of blocks) col.appendChild(skelBlock(kind, count));
      root.appendChild(col);
    }
    return root;
  }

  function injectSkeleton() {
    if (skel && skel.isConnected) return true;
    const cols = document.querySelector('#content .content-wrap > .cols-2');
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

  function stop() {
    if (observer) { observer.disconnect(); observer = null; }
    if (safety) { clearTimeout(safety); safety = 0; }
  }

  /* End the boot: drop tm-boot so the real page is visible, and (for a normal hand-over) fade the
     skeleton out over it before removing it. A cancel (setting off, safety timeout) removes the
     skeleton at once so the native page is back immediately. */
  function finish(fade) {
    if (!booting) return;
    booting = false;
    stop();
    html.classList.remove(BOOT_CLASS);
    if (!skel) return;
    const s = skel;
    skel = null;
    if (!fade || matches('(prefers-reduced-motion: reduce)')) {
      if (s.parentNode) s.parentNode.removeChild(s);
      return;
    }
    s.classList.add('tm-skel-out');
    fadeTimer = setTimeout(() => {
      fadeTimer = 0;
      if (s.parentNode) s.parentNode.removeChild(s);
    }, FADE_MS);
  }

  function start() {
    if (booting) return;
    booting = true;
    html.classList.add(BOOT_CLASS);
    watchForColumns();
    safety = setTimeout(() => finish(false), SAFETY_MS);
    // the popup's layout setting (default on): if it is off, never cover the page
    try {
      chrome.storage.local.get({ 'tm:layout': true }, res => {
        if (booting && res && res['tm:layout'] === false) finish(false);
      });
    } catch { /* no storage access: ui.js or the safety timeout still ends the boot */ }
  }

  if (isProfileRoot() && matches('(min-width: ' + MIN_WIDTH + 'px)')) start();

  globalThis.TasteMatchBoot = {
    reveal() { finish(true); },
    cancel() { finish(false); }
  };
})();