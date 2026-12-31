/* Taste Match — the on-page widget. On Letterboxd profile pages it adds a "Match" stat (plus
   both-rated and both-watched counts) to the profile header's own stats row, in the site's own
   stat markup; clicking any of them opens a right-hand sidebar with the score breakdown and
   film lists. If the page has no stats row to join, a floating pill in the bottom-right corner
   takes its place. */
(() => {
  'use strict';
  if (globalThis.__tasteMatchUiLoaded) return;
  globalThis.__tasteMatchUiLoaded = true;

  const T = globalThis.TasteMatch;
  const A = globalThis.TasteMatchApi;

  const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  const COLORS = { bg: '#14181c', card: '#1b2229', border: '#2c3440', line: '#222b33', text: '#e6edf3', muted: '#9ab', dim: '#678', accent: '#ff8000', green: '#00e054', red: '#ff4d5e', soft: '#ff929c' };

  let host = null, root = null, drawer = null, pill = null, dot = null, pillLabel = null;
  let statNodes = [], statRefs = null; // our three stats in the page header (empty until injected)
  let signature = null;   // "viewer|profile" currently shown
  let epoch = 0;          // bumped on navigation; stale async work checks this
  let runSeq = 0;         // bumped per comparison run

  const state = {
    profile: null, viewer: null,
    open: false, busy: false, progress: null, result: null, resultTs: 0, error: null, diag: null,
    avatars: { viewer: '', profile: '' }, // avatar URLs; '' until known or when there is none
    secOpen: {}                            // section key -> open/closed, remembered across redraws
  };

  /* ---------- tiny DOM helpers (text only — never innerHTML) ---------- */

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(label, className, onClick) {
    const b = el('button', className, label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function plural(n, one, many) {
    return n + ' ' + (n === 1 ? one : many);
  }

  function scoreColor(score) {
    return score >= 70 ? COLORS.green : score >= 40 ? COLORS.accent : COLORS.red;
  }

  function diagnosticsText(diag) {
    try { return JSON.stringify(diag, null, 1); } catch { return String(diag); }
  }

  /* ---------- styles (scoped to the shadow root) ---------- */

  const CSS = `
    :host { all: initial; }
    *, *::before, *::after { box-sizing: border-box; }
    .pill {
      font: 650 13px/1 ${FONT}; color: ${COLORS.text}; background: ${COLORS.card};
      border: 1px solid ${COLORS.border}; border-radius: 999px; height: 40px;
      padding: 0 14px 0 12px; display: flex; align-items: center; gap: 8px; cursor: pointer;
      box-shadow: 0 6px 22px rgba(0,0,0,.45); white-space: nowrap;
    }
    .pill:hover { background: #232c36; }
    .pill[hidden] { display: none; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: ${COLORS.accent}; flex: none; }
    .drawer {
      position: fixed; top: 0; right: 0; bottom: 0; width: min(420px, 100vw);
      overflow-y: scroll; overscroll-behavior: contain; text-align: left;
      scrollbar-gutter: stable;
      background: ${COLORS.bg}; color: ${COLORS.text}; border-left: 1px solid ${COLORS.border};
      box-shadow: -18px 0 60px rgba(0,0,0,.55); font: 13px/1.45 ${FONT}; z-index: 1;
    }
    .drawer[hidden] { display: none; }
    /* Thin, faint scrollbar in its own reserved gutter: it never covers the text, and the content
       neither jumps nor gets narrower when the list grows long enough to scroll. */
    .drawer::-webkit-scrollbar { width: 8px; }
    .drawer::-webkit-scrollbar-track { background: transparent; }
    .drawer::-webkit-scrollbar-thumb { background: rgba(154,187,204,.2); border-radius: 999px; border: 2px solid transparent; background-clip: padding-box; }
    .drawer::-webkit-scrollbar-thumb:hover { background: rgba(154,187,204,.42); border: 2px solid transparent; background-clip: padding-box; }
    .drawer:focus { outline: none; }
    .dhead {
      position: sticky; top: 0; z-index: 2; display: flex; justify-content: space-between;
      align-items: flex-start; gap: 12px; padding: 15px 18px 12px;
      background: ${COLORS.bg}; border-bottom: 1px solid ${COLORS.line};
    }
    .dtitle { min-width: 0; }
    .eyebrow { display: block; font-size: 10px; font-weight: 700; letter-spacing: 1.3px; color: ${COLORS.muted}; text-transform: uppercase; }
    .people { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 7px; margin-top: 5px; }
    .who { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
    .who .uname { overflow-wrap: anywhere; }
    .vs { color: ${COLORS.dim}; font-weight: 700; }
    .face { width: 24px; height: 24px; border-radius: 50%; flex: none; overflow: hidden; display: inline-flex; align-items: center; justify-content: center; background: #2a3643; color: #c7d3de; font-size: 11px; font-weight: 700; line-height: 1; user-select: none; }
    .face img { width: 100%; height: 100%; object-fit: cover; display: block; }
    h2 { font-size: 16px; line-height: 1.25; margin: 3px 0 0; font-weight: 700; overflow-wrap: anywhere; }
    button { font: inherit; cursor: pointer; }
    button:focus-visible, a:focus-visible, summary:focus-visible { outline: 2px solid ${COLORS.accent}; outline-offset: 2px; }
    .close { border: 0; background: none; color: ${COLORS.muted}; font-size: 24px; line-height: 1; width: 36px; height: 36px; border-radius: 8px; flex: none; }
    .close:hover { background: #1f2730; color: ${COLORS.text}; }
    .dbody { padding: 16px 18px 26px; }
    .hero { display: flex; align-items: baseline; gap: 9px; }
    .hero b { font-size: 54px; line-height: 1; font-weight: 800; letter-spacing: -2px; }
    .hero span { color: ${COLORS.muted}; font-size: 14px; }
    .range { color: ${COLORS.muted}; font-size: 12.5px; margin-top: 5px; }
    .range b { color: ${COLORS.text}; font-weight: 600; }
    .title-mid { font-size: 20px; font-weight: 700; margin: 0; line-height: 1.25; }
    .caption { color: ${COLORS.muted}; margin: 6px 0 0; }
    .bar { position: relative; height: 6px; border-radius: 3px; background: ${COLORS.border}; margin: 16px 0 4px; overflow: hidden; }
    .bar .band { position: absolute; top: 0; bottom: 0; background: rgba(230,237,243,.24); border-radius: 3px; }
    .bar i { position: relative; display: block; height: 100%; border-radius: 3px; }
    .scale { display: grid; grid-template-columns: 1fr auto 1fr; gap: 6px; color: ${COLORS.dim}; font-size: 10px; margin-bottom: 14px; }
    .scale span:nth-child(2) { text-align: center; }
    .scale span:last-child { text-align: right; }
    .parts { margin: 0 0 16px; }
    .parts h3 { margin: 0 0 6px; font-size: 10px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: ${COLORS.muted}; }
    .part { padding: 8px 0; border-top: 1px solid ${COLORS.line}; }
    .parts h3 + .part { border-top: 0; padding-top: 2px; }
    .pl { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
    .pn { color: ${COLORS.text}; font-weight: 600; }
    .pw { color: ${COLORS.dim}; font-weight: 500; font-size: 11px; margin-left: 6px; }
    .pv { font-weight: 700; white-space: nowrap; }
    .pv.missing { color: ${COLORS.dim}; font-weight: 500; font-size: 11.5px; }
    .meter { position: relative; height: 4px; border-radius: 2px; background: ${COLORS.border}; margin-top: 6px; overflow: hidden; }
    .meter i { display: block; height: 100%; border-radius: 2px; }
    .meter::after { content: ''; position: absolute; left: 50%; top: 0; bottom: 0; width: 1px; background: rgba(230,237,243,.35); }
    .pd { color: ${COLORS.muted}; font-size: 11.5px; margin: 5px 0 0; }
    .rows { display: grid; gap: 1px; background: ${COLORS.line}; border: 1px solid ${COLORS.line}; border-radius: 10px; overflow: hidden; margin: 0; }
    .row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; background: ${COLORS.card}; padding: 8px 11px; }
    .row dt { color: ${COLORS.muted}; }
    .row dd { margin: 0; text-align: right; font-weight: 600; }
    .sec { margin-top: 18px; padding-top: 13px; border-top: 1px solid ${COLORS.line}; }
    .sec > summary { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; cursor: pointer; list-style: none; }
    .sec > summary::-webkit-details-marker { display: none; }
    .sech { font-weight: 700; font-size: 13px; }
    .secc { color: ${COLORS.muted}; font-size: 11.5px; white-space: nowrap; }
    .secc::after { content: '  +'; color: ${COLORS.dim}; font-weight: 700; }
    .sec[open] .secc::after { content: '  –'; }
    .films { list-style: none; margin: 9px 0 0; padding: 0; }
    .film { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 7px 0; border-top: 1px solid #1a2128; }
    .film:first-child { border-top: 0; }
    .ft { color: ${COLORS.text}; text-decoration: none; min-width: 0; overflow-wrap: anywhere; }
    a.ft:hover { text-decoration: underline; text-underline-offset: 2px; }
    .rr { flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
    .rt { color: ${COLORS.muted}; font-size: 12px; white-space: nowrap; }
    .rt b { color: ${COLORS.text}; font-weight: 600; }
    .gapb { color: ${COLORS.soft}; font-size: 11px; font-weight: 700; white-space: nowrap; }
    .empty { color: ${COLORS.muted}; font-size: 12px; margin: 8px 0 0; }
    .note { color: ${COLORS.muted}; font-size: 12px; margin: 12px 0 0; }
    .note a { color: ${COLORS.text}; text-underline-offset: 2px; }
    .error { color: ${COLORS.soft}; margin: 0; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
    .btn { border: 1px solid ${COLORS.border}; background: ${COLORS.card}; color: ${COLORS.text}; border-radius: 9px; padding: 7px 13px; font-size: 12.5px; font-weight: 600; }
    .btn:hover { background: #232c36; }
    .foot { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-top: 18px; padding-top: 11px; border-top: 1px solid ${COLORS.line}; color: ${COLORS.dim}; font-size: 11px; }
    .link { background: none; border: 0; padding: 2px 0; color: ${COLORS.muted}; text-decoration: underline; text-underline-offset: 2px; font-size: 11px; }
    .link:hover { color: ${COLORS.text}; }
    .diag { margin-top: 12px; color: ${COLORS.muted}; font-size: 11.5px; }
    .diag summary { cursor: pointer; }
    .diag pre { margin: 8px 0 0; padding: 9px 10px; max-height: 180px; overflow: auto; background: #0e1216; border: 1px solid ${COLORS.line}; border-radius: 8px; color: ${COLORS.muted}; font: 10.5px/1.4 ui-monospace, Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
    .spinner { display: inline-block; width: 12px; height: 12px; margin-right: 7px; border: 2px solid ${COLORS.border}; border-top-color: ${COLORS.accent}; border-radius: 50%; vertical-align: -2px; animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
  `;

  /* ---------- mount ---------- */

  function ensureMounted() {
    if (host && host.isConnected) return;
    if (!host) {
      host = el('div');
      host.id = 'taste-match';
      host.style.cssText = 'all:initial!important;position:fixed!important;bottom:22px!important;right:20px!important;z-index:2147483600!important;';
      root = host.attachShadow({ mode: 'open' });
      const style = el('style');
      style.textContent = CSS;
      drawer = el('aside', 'drawer');
      drawer.id = 'tm-drawer';
      drawer.hidden = true;
      drawer.tabIndex = -1;
      drawer.setAttribute('aria-label', 'Taste Match');
      pill = el('button', 'pill');
      pill.type = 'button';
      pill.setAttribute('aria-controls', 'tm-drawer');
      pill.setAttribute('aria-expanded', 'false');
      dot = el('span', 'dot');
      pillLabel = el('span');
      pill.append(dot, pillLabel);
      pill.addEventListener('click', () => setOpen(!state.open));
      root.append(style, drawer, pill);
      window.addEventListener('keydown', e => {
        if (e.key === 'Escape' && state.open) { e.stopPropagation(); setOpen(false); }
      }, true);
    }
    document.documentElement.append(host);
  }

  /* ---------- header stats (in the page's own .profile-stats row) ---------- */

  const STAT_STYLE_ID = 'taste-match-stat-style';
  const STAT_STYLE = '.profile-stats .tm-stat a.tm-stat-link { text-decoration: none; cursor: pointer; }'
    + ' .profile-stats .tm-stat a.tm-stat-link:focus-visible { outline: 2px solid ' + COLORS.accent + '; outline-offset: 3px; border-radius: 2px; }'
    + ' .profile-stats .tm-stat .value, .profile-stats .tm-stat .definition { white-space: nowrap; }';

  function ensureStatStyle() {
    if (document.getElementById(STAT_STYLE_ID)) return;
    const style = el('style');
    style.id = STAT_STYLE_ID;
    style.textContent = STAT_STYLE;
    (document.head || document.documentElement).append(style);
  }

  /** Build the three stat nodes once. Same markup as Letterboxd's own stats (h4 > a > .value + .definition). */
  function buildStats() {
    if (statNodes.length) return;
    const mk = (key, label) => {
      const h = el('h4', 'profile-statistic statistic tm-stat');
      h.setAttribute('data-tm-stat', key);
      const a = el('a', 'tm-stat-link');
      a.href = '#';
      a.setAttribute('role', 'button');
      a.setAttribute('aria-haspopup', 'dialog');
      a.setAttribute('aria-expanded', 'false');
      a.title = 'Open Taste Match';
      const value = el('span', 'value', '—');
      const def = el('span', 'definition', label);
      a.append(value, def);
      a.addEventListener('click', e => { e.preventDefault(); setOpen(!state.open); });
      a.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); setOpen(!state.open); } });
      h.append(a);
      return { h, a, value, def };
    };
    const match = mk('match', 'Match');
    const rated = mk('rated', 'Both rated');
    const watched = mk('watched', 'Both watched');
    statNodes = [match.h, rated.h, watched.h];
    statRefs = {
      match: match.value, rated: rated.value, watched: watched.value,
      defs: { match: match.def, rated: rated.def, watched: watched.def },
      anchors: [match.a, rated.a, watched.a], matchAnchor: match.a
    };
  }

  /** Put our stats into the profile header row (after Followers). Returns true when they are in place. */
  function mountStats() {
    if (!state.profile || (state.viewer && state.viewer === state.profile)) { unmountStats(); return false; }
    const box = document.querySelector('.profile-stats');
    if (!box) { unmountStats(); return false; }
    buildStats();
    if (statNodes[0].parentNode !== box) {
      ensureStatStyle();
      box.append(statNodes[0], statNodes[1], statNodes[2]);
    }
    return true;
  }

  function unmountStats() {
    for (const n of statNodes) if (n.parentNode) n.parentNode.removeChild(n);
    const style = document.getElementById(STAT_STYLE_ID);
    if (style) style.remove();
  }

  function statsInPlace() {
    return statNodes.length > 0 && statNodes[0].isConnected;
  }

  const count = n => Math.round(n).toLocaleString('en-US');

  /* ---------- profile layout overhaul ----------
     On wide screens any profile page (your own included) is rearranged into three columns inside
     Letterboxd's own wrapper: the existing wide sidebar becomes the left rail (bio, yearly-stats
     promo, watchlist, diary, ratings, tags, following), the main column keeps the favourites with
     the four most recent films in a row right under them and the reviews below, and a new right
     rail takes the recent lists and the activity feed. The ad banner stays where it is and is
     hidden while the layout is on. Only existing nodes are moved, and every move is recorded so
     the page can be put back exactly. All styling lives in layout.css and is scoped to
     html.tm-layout-on, which is set only while the layout is in place. */

  const LAYOUT_KEY = 'tm:layout';
  const LAYOUT_MIN = 1000;      // below this the site's own narrow layout is left alone
  let layoutEnabled = true;     // the setting (default on); read from storage when the script starts
  let layoutKnown = false;      // false until storage has answered, so a switch-off never flashes the layout
  let layout = null;            // state while the overhaul is in place; null when it is not

  function sectionByHeading(scope, re) {
    if (!scope) return null;
    for (const s of scope.querySelectorAll(':scope > section')) {
      const a = s.querySelector('h2 a, h3 a');
      if (a && re.test(a.getAttribute('href') || '')) return s;
    }
    return null;
  }

  function layoutWanted() {
    if (!layoutKnown || !layoutEnabled || !state.profile) return false;
    try { return window.matchMedia('(min-width: ' + LAYOUT_MIN + 'px)').matches; } catch { return false; }
  }

  function applyLayout() {
    if (layout) return;
    const wrap = document.querySelector('#content .content-wrap');
    if (!wrap) return;
    let root = null;
    for (const c of wrap.children) if (c.classList.contains('cols-2')) { root = c; break; }
    const col16 = root && root.querySelector(':scope > .col-16');
    const left = root && root.querySelector(':scope > .wide-sidebar');
    if (!root || !col16 || !left) return; // not the profile layout we know: leave the page alone

    const L = { wrap, root, col16, left, right: null, lists: null, moves: [] };
    layout = L;
    const move = (node, parent, before) => {
      if (!node || !parent) return;
      if (!L.moves.some(m => m.node === node)) L.moves.push({ node, parent: node.parentNode, next: node.nextSibling });
      parent.insertBefore(node, before || null);
    };

    try {
      // DOM order = visual order = tab order: left rail, main, right rail
      const right = el('aside', 'wide-sidebar tm-col tm-col-right');
      right.setAttribute('aria-label', 'Recent lists and activity');
      L.right = right;
      move(left, root, col16);
      root.insertBefore(right, col16.nextSibling);

      // middle: favourites, then the four most recent films directly under them, then the reviews.
      // The site's own script may already have parked recent activity at the foot of the sidebar
      // (it does on the live page), so look for it wherever it currently is.
      const fav = col16.querySelector(':scope > #favourites');
      const recent = root.querySelector('#recent-activity');
      if (recent) {
        if (fav) { if (fav.nextElementSibling !== recent) move(recent, col16, fav.nextSibling); }
        else if (recent.parentNode !== col16 || col16.firstElementChild !== recent) move(recent, col16, col16.firstElementChild);
      }

      // right rail: recent lists (tagged so layout.css can style it), then the activity feed
      const lists = sectionByHeading(left, /\/lists\/$/);
      if (lists) {
        lists.classList.add('tm-lists');
        L.lists = lists;
        move(lists, right);
      }
      move(left.querySelector(':scope > .timeline') || sectionByHeading(left, /\/activity\/$/), right);
      if (!right.children.length) {
        // nothing to put there (no lists and no activity feed): fall back to two columns
        right.parentNode.removeChild(right);
        L.right = null;
        root.classList.add('tm-no-right');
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
      const nested = col16.querySelector(':scope > .cols-2');
      if (nested) move(nested, left);
      for (const re of [/\/following\/$/, /\/tags\/$/]) move(sectionByHeading(col16, re), left);

      wrap.classList.add('tm-wide');
      root.classList.add('tm-layout');
      col16.classList.add('tm-col', 'tm-col-main');
      left.classList.add('tm-col', 'tm-col-left');
      document.documentElement.classList.add('tm-layout-on');
      applyWash(L);
    } catch (err) {
      undoLayout(); // half-applied is worse than not applied
    }
  }

  /** Put every moved node back where it came from and drop our classes. Safe to call at any time. */
  function undoLayout() {
    const L = layout;
    if (!L) return;
    layout = null;
    removeWash();
    for (let i = L.moves.length - 1; i >= 0; i--) {
      const m = L.moves[i];
      try {
        if (m.next && m.next.parentNode === m.parent) m.parent.insertBefore(m.node, m.next);
        else m.parent.appendChild(m.node);
      } catch { /* the page changed under us; nothing sensible left to restore */ }
    }
    if (L.right && L.right.parentNode) L.right.parentNode.removeChild(L.right);
    L.wrap.classList.remove('tm-wide');
    L.root.classList.remove('tm-layout', 'tm-no-right');
    L.col16.classList.remove('tm-col', 'tm-col-main');
    L.left.classList.remove('tm-col', 'tm-col-left');
    if (L.lists) L.lists.classList.remove('tm-lists');
    document.documentElement.classList.remove('tm-layout-on');
    endBoot();
  }

  /* ---------- poster wash ----------
     The first favourite poster becomes a soft, heavily blurred wash behind the top of the page,
     bleeding past the header and the wrap's edges. ui.js only adds an aria-hidden layer holding
     a copy of that poster as the first child of the three-column wrap; all of the look lives in
     theme.css (blur, scale, fade mask, dark veil). The poster URL is read from the image the
     page already shows, so nothing is fetched. No favourites, or an image that fails to load,
     means no wash. */

  let wash = null; // { layer, img, src } while the layer is in the wrap; null otherwise

  function favPosterSrc() {
    const img = document.querySelector('#favourites .poster-grid img');
    if (!img) return '';
    const src = img.currentSrc || img.getAttribute('src') || img.src || '';
    return /^https?:\/\//i.test(src) ? src : '';
  }

  function applyWash(L) {
    if (wash) return;
    const layer = el('div', 'tm-wash');
    layer.setAttribute('aria-hidden', 'true');
    const img = el('img', 'tm-wash-img');
    img.alt = '';
    img.decoding = 'async';
    img.setAttribute('referrerpolicy', 'no-referrer');
    // only show the layer once the poster has actually decoded; a blocked or broken image leaves the page plain
    img.addEventListener('load', () => { if (wash && wash.img === img && wash.src) wash.layer.classList.add('tm-wash-on'); });
    img.addEventListener('error', () => { if (wash && wash.img === img) wash.layer.classList.remove('tm-wash-on'); });
    layer.appendChild(img);
    L.wrap.insertBefore(layer, L.wrap.firstChild);
    wash = { layer, img, src: '' };
    syncWash();
  }

  function removeWash() {
    if (!wash) return;
    if (wash.layer.parentNode) wash.layer.parentNode.removeChild(wash.layer);
    wash = null;
  }

  /** Keep the layer attached and pointed at the first favourite poster (the page may swap it in lazily). */
  function syncWash() {
    if (!wash || !layout) return;
    if (wash.layer.parentNode !== layout.wrap) layout.wrap.insertBefore(wash.layer, layout.wrap.firstChild);
    const src = favPosterSrc();
    if (src === wash.src) return;
    wash.src = src;
    wash.layer.classList.remove('tm-wash-on');
    if (src) wash.img.src = src;
    else wash.img.removeAttribute('src');
  }

  /** Apply or undo the overhaul to match the page, the window width and the setting. */
  function syncLayout() {
    try {
      if (layoutWanted()) {
        // the page may have re-rendered and dropped the nodes we moved: rebuild from scratch
        if (layout && (!layout.root.isConnected || !layout.left.isConnected)) undoLayout();
        if (!layout) applyLayout();
        else syncWash();
      } else if (layout) {
        undoLayout();
      }
    } catch { undoLayout(); }
    if (layoutKnown) endBoot(); // while the setting is still unknown the boot guard keeps covering the page
  }

  /** Hand over from the document_start boot guard: fade its skeleton and drop html.tm-boot. */
  function endBoot() {
    try {
      if (globalThis.TasteMatchBoot && typeof globalThis.TasteMatchBoot.reveal === 'function') {
        globalThis.TasteMatchBoot.reveal();
        return;
      }
    } catch { /* fall through to removing the class directly */ }
    document.documentElement.classList.remove('tm-boot');
  }

  /** Read the popup's "Three-column profile layout" setting, tm:layout (default on). */
  function readLayoutSetting() {
    try {
      chrome.storage.local.get({ [LAYOUT_KEY]: true }, res => {
        layoutKnown = true;
        layoutEnabled = !(res && res[LAYOUT_KEY] === false);
        syncLayout();
      });
    } catch { layoutKnown = true; /* no storage access (outside the extension): keep the default, on */ }
  }

  /* ---------- rendering ---------- */

  function draw() {
    if (!host || !host.isConnected) return;
    const r = state.result;
    const hasScore = !!(r && r.enough);
    const inStats = statsInPlace();

    // floating pill — only used when the page has no profile stats row to join
    pillLabel.textContent = state.busy ? 'Comparing…' : (hasScore ? r.match + '% match' : 'Taste match');
    dot.style.background = hasScore ? scoreColor(r.match) : COLORS.accent;
    pill.setAttribute('aria-expanded', String(state.open));
    pill.hidden = state.open || inStats;

    // the three header stats. Before any result exists, the Match stat is the call to action:
    // "Match · Click to compare". Once a score exists it shows "63% · Match" instead.
    if (inStats && statRefs) {
      const waiting = !r && state.busy;
      statRefs.match.textContent = hasScore ? r.match + '%' : (r ? '—' : 'Match');
      statRefs.defs.match.textContent = r ? 'Match' : (waiting ? 'Reading films…' : 'Click to compare');
      statRefs.rated.textContent = r ? count(r.ratedShared) : (waiting ? '…' : '—');
      statRefs.watched.textContent = r ? count(r.sharedWatched) : (waiting ? '…' : '—');
      statNodes[0].classList.toggle('tm-cta', !r);
      for (const a of statRefs.anchors) a.setAttribute('aria-expanded', String(state.open));
      statRefs.matchAnchor.title = hasScore && r.range
        ? 'Taste Match ' + r.match + '% (likely ' + r.range.low + '–' + r.range.high + '%) — click for the breakdown'
        : waiting ? 'Reading film lists…'
        : 'Compare your taste with @' + state.profile + ' — click to calculate';
    }

    drawer.hidden = !state.open;
    if (!state.open) { drawer.replaceChildren(); return; }

    // Remember which button inside the sidebar had focus, and which sections are open, so a redraw
    // (new progress line, avatar arriving, result landing) does not lose them.
    const active = root.activeElement;
    const hadFocus = !!(active && (active === drawer || drawer.contains(active)));
    const focusKey = hadFocus && active !== drawer ? active.getAttribute('data-focus') : null;
    for (const d of drawer.querySelectorAll('details.sec[data-key]')) state.secOpen[d.getAttribute('data-key')] = d.open;
    drawer.replaceChildren(buildDrawer());
    if (hadFocus) {
      const again = focusKey ? drawer.querySelector('[data-focus="' + focusKey + '"]') : null;
      (again || drawer).focus();
    }
  }

  function busyView() {
    const frag = document.createDocumentFragment();
    const p = el('p', 'caption');
    p.setAttribute('role', 'status');
    const prog = state.progress;
    let text = 'Reading film lists…';
    if (prog) text = 'Reading @' + prog.user + '\'s films' + (prog.maxPage > 1 ? ' — page ' + prog.page + ' of ' + prog.maxPage : '') + '…';
    p.append(el('span', 'spinner'), document.createTextNode(text));
    frag.append(p, el('p', 'note', 'First time takes a few seconds per person; after that the lists are cached for a day.'));
    return frag;
  }

  function errorView() {
    const frag = document.createDocumentFragment();
    frag.append(el('p', 'error', state.error));
    const actions = el('div', 'actions');
    const retry = button('Try again', 'btn', () => run(true));
    retry.setAttribute('data-focus', 'retry');
    actions.append(retry);
    if (state.diag) {
      const copy = button('Copy details', 'btn', async () => {
        let ok = false;
        try { await navigator.clipboard.writeText(diagnosticsText(state.diag)); ok = true; } catch { ok = false; }
        copy.textContent = ok ? 'Copied ✓' : 'Select the text below';
      });
      actions.append(copy);
    }
    frag.append(actions);
    if (state.diag) {
      const details = el('details', 'diag');
      details.append(el('summary', null, 'Details (for debugging)'));
      details.append(el('pre', null, diagnosticsText(state.diag)));
      frag.append(details);
    }
    return frag;
  }

  /** The rating part of a film row: "Both 4★" for same ratings, otherwise "You 4★ · Them 1★". */
  function ratingLine(kind, f) {
    const line = el('span', 'rt');
    if (kind === 'same') {
      line.append(document.createTextNode('Both '), el('b', null, T.stars(f.your)));
      return line;
    }
    const yours = T.stars(f.your), theirs = T.stars(f.their);
    if (yours && theirs) {
      line.append(document.createTextNode('You '), el('b', null, yours), document.createTextNode(' · Them '), el('b', null, theirs));
    } else if (yours || theirs) {
      // liked films are not always rated
      line.append(document.createTextNode('Only ' + (yours ? 'you' : 'they') + ' rated it '), el('b', null, yours || theirs));
    } else {
      line.textContent = 'Neither rated it';
    }
    return line;
  }

  /**
   * One collapsible film list. kind decides the right-hand labels:
   *   same      "Both 4★"
   *   clash     "+2★ apart" badge + you/them ratings
   *   loved     you/them ratings (both were 4★ or more)
   *   liked     you/them ratings (both pressed the heart)
   *   onesided  "Only you liked it" / "Only they liked it" badge + you/them ratings
   * Long lists start collapsed; short ones open. A manual open/close is remembered across redraws.
   */
  function filmSection(key, title, items, kind, emptyText) {
    const sec = el('details', 'sec');
    sec.setAttribute('data-key', key);
    sec.open = key in state.secOpen ? state.secOpen[key] : items.length <= 10;
    sec.addEventListener('toggle', () => { state.secOpen[key] = sec.open; });
    const sum = el('summary');
    sum.append(el('span', 'sech', title), el('span', 'secc', plural(items.length, 'film', 'films')));
    sec.append(sum);
    if (!items.length) { sec.append(el('p', 'empty', emptyText)); return sec; }

    const list = el('ul', 'films');
    for (const f of items) {
      const li = el('li', 'film');
      const url = T.filmUrl(f.slug);
      let name;
      if (url) {
        name = el('a', 'ft', f.title || 'a film');
        name.href = url;
        name.target = '_blank';
        name.rel = 'noopener noreferrer';
      } else {
        name = el('span', 'ft', f.title || 'a film');
      }

      const rr = el('span', 'rr');
      if (kind === 'clash') rr.append(el('span', 'gapb', '+' + T.stars(f.gap) + ' apart'));
      else if (kind === 'onesided') rr.append(el('span', 'gapb', f.likedBy === 'you' ? 'Only you liked it' : 'Only they liked it'));
      rr.append(ratingLine(kind, f));
      li.append(name, rr);
      list.append(li);
    }
    sec.append(list);
    return sec;
  }

  /** The three score components with their weights, values and a meter (tick at 50% = no relationship). */
  function breakdown(r) {
    const wrap = el('section', 'parts');
    wrap.setAttribute('aria-label', 'How the match is built');
    wrap.append(el('h3', null, 'How the ' + r.match + '% is built'));
    const round2 = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
    const items = [
      { key: 'closeness', name: 'Rating closeness',
        detail: r.avgGap != null
          ? 'How near your stars are: average gap ' + T.stars(Math.round(r.avgGap * 10) / 10) + ' out of a possible 4.5★.'
          : 'No shared ratings, so there is no gap to measure.' },
      { key: 'pattern', name: 'Rating pattern',
        detail: r.r != null
          ? 'Whether your ratings rise and fall together (Pearson r = ' + round2(r.r) + ').'
          : 'One of you gave every shared film the same rating, so there is no pattern to measure.' },
      { key: 'likes', name: 'Like agreement',
        detail: r.likePhi != null
          ? 'Whether you heart the same films more often than chance (φ = ' + round2(r.likePhi) + ').'
          : 'One of you liked almost everything or almost nothing, so likes say nothing either way.' }
    ];
    const total = items.reduce((s, it) => s + (r[it.key] != null ? r.weights[it.key] : 0), 0) || 1;
    for (const it of items) {
      const v = r[it.key];
      const part = el('div', 'part');
      const line = el('div', 'pl');
      const name = el('span', 'pn', it.name);
      if (v != null) name.append(el('span', 'pw', Math.round((r.weights[it.key] / total) * 100) + '% weight'));
      const pv = el('span', 'pv', v == null ? 'not counted' : Math.round(Math.min(1, Math.max(0, v)) * 100) + '%');
      if (v == null) pv.classList.add('missing');
      line.append(name, pv);
      part.append(line);
      if (v != null) {
        const meter = el('div', 'meter');
        meter.setAttribute('aria-hidden', 'true');
        const fill = el('i');
        fill.style.width = Math.round(Math.min(1, Math.max(0, v)) * 100) + '%';
        fill.style.background = scoreColor(Math.round(v * 100));
        meter.append(fill);
        part.append(meter);
      }
      part.append(el('p', 'pd', it.detail));
      wrap.append(part);
    }
    return wrap;
  }

  function resultView(r, ts) {
    const frag = document.createDocumentFragment();

    if (r.enough) {
      const hero = el('div', 'hero');
      const b = el('b', null, String(r.match));
      b.style.color = scoreColor(r.match);
      hero.append(b, el('span', null, '% match'));
      frag.append(hero);
      if (r.range) {
        const rng = el('div', 'range');
        rng.append(document.createTextNode('Likely '), el('b', null, r.range.low + '–' + r.range.high + '%'));
        frag.append(rng);
      }
      const cov = r.coverage != null && r.coverage < 1 ? ' (' + Math.round(r.coverage * 100) + '%)' : '';
      frag.append(el('p', 'caption', 'Based on ' + plural(r.ratedShared, 'film', 'films') + ' you both rated out of ' + plural(r.sharedWatched, 'film', 'films') + ' you\'ve both watched' + cov + '.'));

      const bar = el('div', 'bar');
      if (r.range && r.range.high > r.range.low) {
        const band = el('span', 'band');
        band.style.left = r.range.low + '%';
        band.style.width = (r.range.high - r.range.low) + '%';
        bar.append(band);
      }
      const fill = el('i');
      fill.style.width = r.match + '%';
      fill.style.background = scoreColor(r.match);
      bar.append(fill);
      const scale = el('div', 'scale');
      scale.append(el('span', null, '0% opposite'), el('span', null, '50% = no relation'), el('span', null, '100% identical'));
      frag.append(bar, scale);
      frag.append(breakdown(r));
    } else if (r.ratedShared === 0) {
      frag.append(el('p', 'title-mid', 'No shared ratings yet'));
      frag.append(el('p', 'caption', r.sharedWatched
        ? 'You\'ve both watched ' + plural(r.sharedWatched, 'film', 'films') + ', but none you\'ve both rated.'
        : 'You haven\'t logged any of the same films yet.'));
      frag.append(el('p', 'note', 'Ratings are what make a score possible — watched-but-unrated films only count toward overlap and the liked lists below.'));
    } else {
      frag.append(el('p', 'title-mid', 'Not enough shared ratings yet'));
      frag.append(el('p', 'caption', 'You\'ve both rated ' + r.ratedShared + ' of the same ' + (r.ratedShared === 1 ? 'film' : 'films') + '. ' + r.minShared + ' are needed before a score means anything.'));
    }

    const rows = el('dl', 'rows');
    const addRow = (label, value) => {
      const row = el('div', 'row');
      row.append(el('dt', null, label), el('dd', null, value));
      rows.append(row);
    };
    addRow('Both rated', plural(r.ratedShared, 'film', 'films'));
    addRow('Both watched', plural(r.sharedWatched, 'film', 'films'));
    addRow('Overlap', Math.round(r.overlap * 100) + '% of either library');
    if (r.avgGap != null) addRow('Average rating gap', T.stars(Math.round(r.avgGap * 10) / 10));
    if (r.within1 != null) addRow('Within 1★ of each other', Math.round(r.within1 * 100) + '%');
    if (r.likedByEither > 0) {
      addRow('Both liked', plural(r.bothLiked.length, 'film', 'films'));
      addRow('Like agreement', Math.round(r.likeOverlap * 100) + '% of films either liked');
    }
    frag.append(rows);

    if (r.ratedShared > 0) {
      frag.append(
        filmSection('same', 'Same rating', r.same, 'same', 'No film got the exact same rating from both of you.'),
        filmSection('disagreements', 'Biggest disagreements', r.disagreements, 'clash',
          'No film 1.5★ or more apart — you rated every shared film within 1★ of each other.'),
        filmSection('loved', 'Both loved · 4★ or more', r.loved, 'loved', 'No film was rated 4★ or higher by both of you.')
      );
    }
    if (r.sharedWatched > 0) {
      frag.append(
        filmSection('bothLiked', 'Both liked', r.bothLiked, 'liked', 'None of the films you have both watched has been liked by both of you.'),
        filmSection('oneLiked', 'Only one liked', r.oneLiked, 'onesided', 'No one-sided likes — you liked the same shared films.')
      );
    }

    if (r.lowConfidence) {
      frag.append(el('p', 'note', 'Small sample (' + plural(r.ratedShared, 'shared rating', 'shared ratings') + ') — the range is wide, so treat the number loosely. Rating more of the films you\'ve both seen is what narrows it.'));
    }
    if (r.yourCount === 0) {
      frag.append(el('p', 'note', 'Your own film list came back empty. If you just signed in, reload the page and try again.'));
    }

    const foot = el('div', 'foot');
    foot.append(el('span', null, 'Film lists read ' + T.ago(ts)));
    const refresh = button('Refresh', 'link', () => run(true));
    refresh.setAttribute('data-focus', 'refresh');
    foot.append(refresh);
    frag.append(foot);
    frag.append(el('p', 'note', 'Each part is scored from 0 to 100%, with 50% marking no relationship (the tick on each meter) and 100% meaning you match completely. The weighted blend is the match. If a part can\'t be measured, the remaining weights share out between the rest. The grey band on the bar is an approximate 95% range: how far the number could move from sampling alone. Likes are compared over every film you\'ve both watched; closeness and pattern only over the films you\'ve both rated.'));
    return frag;
  }

  /** A small round avatar + @username. Falls back to the member's initial until/unless an avatar is known. */
  function avatarChip(who, username, label) {
    const chip = el('span', 'who');
    const face = el('span', 'face');
    const initial = (username || '?').charAt(0).toUpperCase();
    const fallback = () => { face.replaceChildren(); face.textContent = initial; };
    const url = state.avatars[who];
    if (url) {
      const img = el('img');
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', fallback); // broken/blocked image -> initial
      img.src = url;
      face.append(img);
    } else {
      fallback();
    }
    chip.append(face, el('span', 'uname', label));
    return chip;
  }

  function buildDrawer() {
    const frag = document.createDocumentFragment();
    const { viewer, profile, result } = state;

    const head = el('div', 'dhead');
    const title = el('div', 'dtitle');
    title.append(el('span', 'eyebrow', 'Taste Match'));
    if (viewer && viewer !== profile) {
      const people = el('h2', 'people');
      people.append(avatarChip('viewer', viewer, '@' + viewer), el('span', 'vs', '×'), avatarChip('profile', profile, '@' + profile));
      title.append(people);
    } else {
      title.append(el('h2', null, 'Compare taste with @' + profile));
    }
    const closeBtn = button('×', 'close', () => setOpen(false));
    closeBtn.setAttribute('aria-label', 'Close Taste Match');
    closeBtn.setAttribute('data-focus', 'close');
    head.append(title, closeBtn);
    frag.append(head);

    const body = el('div', 'dbody');
    frag.append(body);

    if (state.busy) body.append(busyView());
    else if (!viewer) body.append(el('p', 'caption', 'Taste Match couldn\'t tell which Letterboxd account is signed in. Make sure you\'re signed in to Letterboxd, reload the page, then try again.'));
    else if (viewer === profile) body.append(el('p', 'caption', 'This is your own profile. Open another member\'s page to see how your taste compares.'));
    else if (state.error) body.append(errorView());
    else if (!result) body.append(el('p', 'caption', 'No comparison yet.'));
    else body.append(resultView(result, state.resultTs));

    return frag;
  }

  /* ---------- behaviour ---------- */

  function setOpen(open) {
    state.open = open;
    draw();
    if (open) {
      const closeBtn = drawer.querySelector('.close');
      if (closeBtn) closeBtn.focus();
      if (!state.result && !state.busy && !state.error) run(false);
    } else {
      const trigger = statRefs && statRefs.matchAnchor && statRefs.matchAnchor.isConnected ? statRefs.matchAnchor : pill;
      trigger.focus();
    }
  }

  async function run(force) {
    const { viewer, profile } = state;
    if (!viewer || !profile || viewer === profile) return;
    const myEpoch = epoch;
    const token = ++runSeq;
    if (force) loadAvatars(myEpoch, true); // Refresh re-reads avatars as well, without waiting for them
    state.busy = true; state.error = null; state.diag = null; state.progress = null;
    draw();
    const onProgress = p => {
      if (myEpoch !== epoch || token !== runSeq) return;
      state.progress = p;
      draw();
    };
    try {
      const mine = await A.fetchFilms(viewer, { force, onProgress });
      if (myEpoch !== epoch || token !== runSeq) return;
      const theirs = await A.fetchFilms(profile, { force, onProgress });
      if (myEpoch !== epoch || token !== runSeq) return;
      state.result = T.compare(mine.films, theirs.films);
      state.resultTs = Math.min(mine.ts, theirs.ts);
    } catch (err) {
      if (myEpoch !== epoch || token !== runSeq) return;
      state.result = null;
      state.error = (err && err.message) || 'Something went wrong.';
      state.diag = (err && err.diag) || null;
    } finally {
      if (myEpoch === epoch && token === runSeq) {
        state.busy = false; state.progress = null;
        draw();
      }
    }
  }

  /**
   * Find both avatars: the member's is already on the profile page we sit on (no request needed);
   * the signed-in viewer's comes from their own profile page, cached for a day. Failures are silent —
   * the header just keeps showing initials.
   */
  async function loadAvatars(myEpoch, force) {
    const { viewer, profile } = state;
    if (!viewer || !profile || viewer === profile) return;
    const set = (who, url) => {
      if (myEpoch !== epoch || !url || state.avatars[who] === url) return;
      state.avatars[who] = url;
      draw();
    };
    let pageUrl = '';
    try { pageUrl = T.avatarFromDocument(document) || ''; } catch { pageUrl = ''; }
    if (pageUrl) set('profile', pageUrl);
    const jobs = [];
    if (!pageUrl) jobs.push(A.fetchAvatar(profile, { force }).then(url => set('profile', url)).catch(() => {}));
    jobs.push(A.fetchAvatar(viewer, { force }).then(url => set('viewer', url)).catch(() => {}));
    await Promise.all(jobs);
  }

  /** Show a score immediately when both film lists are already cached. */
  async function hydrate(myEpoch) {
    try {
      const [mine, theirs] = await Promise.all([A.readCache(state.viewer), A.readCache(state.profile)]);
      if (myEpoch !== epoch || state.result || state.busy || state.error) return;
      if (mine && theirs) {
        state.result = T.compare(mine.films, theirs.films);
        state.resultTs = Math.min(mine.ts, theirs.ts);
        draw();
      }
    } catch { /* cache is best-effort */ }
  }

  function sync() {
    const viewer = T.detectViewer(document);
    const profile = T.profileFromUrl(location.href);
    const sig = (viewer || '') + '|' + (profile || '');
    if (sig === signature) {
      // Same page: the header may have been re-rendered and dropped our stats — put them back if so.
      ensureMounted();
      const had = statsInPlace();
      mountStats();
      if (had !== statsInPlace()) draw();
      syncLayout();
      return;
    }

    signature = sig;
    epoch++; runSeq++;
    undoLayout(); // if the page swapped its DOM (or this is a soft navigation), put the old one back first
    state.profile = profile; state.viewer = viewer;
    state.open = false; state.busy = false; state.progress = null;
    state.result = null; state.resultTs = 0; state.error = null; state.diag = null;
    state.avatars = { viewer: '', profile: '' };
    state.secOpen = {};

    if (!profile) { endBoot(); if (host) host.remove(); unmountStats(); return; }
    ensureMounted();
    mountStats();
    draw();
    syncLayout();
    if (viewer && viewer !== profile) {
      loadAvatars(epoch, false);
      // Show a score straight away only when both film lists are already cached. Otherwise the
      // Match stat reads "Match · Click to compare" and the comparison starts when it is clicked,
      // so nothing is fetched in the background and no stat ever sits on dots.
      hydrate(epoch);
    }
  }

  readLayoutSetting();
  sync();

  // the popup's layout checkbox: follow changes live
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[LAYOUT_KEY]) return;
      layoutKnown = true;
      layoutEnabled = changes[LAYOUT_KEY].newValue !== false;
      syncLayout();
    });
  } catch { /* storage events unavailable */ }

  // widening or narrowing the window across the breakpoint switches between the overhaul and the site's own layout
  try {
    const mq = window.matchMedia('(min-width: ' + LAYOUT_MIN + 'px)');
    if (mq.addEventListener) mq.addEventListener('change', syncLayout);
    else if (mq.addListener) mq.addListener(syncLayout);
  } catch { /* no matchMedia: leave the site's own layout alone */ }

  let timer;
  let washTimer;
  new MutationObserver(records => {
    // a poster image swapping its source (lazy loading): follow it in the wash, nothing else to do
    if (records.every(r => r.type === 'attributes')) {
      clearTimeout(washTimer);
      washTimer = setTimeout(syncWash, 120);
      return;
    }
    if (host && records.every(r => r.target === host || host.contains(r.target))) return;
    if (host && records.every(r => r.target && r.target.nodeType === 1 && r.target.id === 'taste-match')) return;
    clearTimeout(timer);
    timer = setTimeout(sync, 300);
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset'] });

  window.addEventListener('popstate', () => sync());
})();
