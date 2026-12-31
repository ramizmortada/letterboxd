/* Taste Match - reads a member's film list from Letterboxd (same origin, your own session)
   and keeps a small local cache so each person's list is fetched once a day at most.
   Ported unchanged from v0.5.0 (extension/src/api.js). */
// @ts-nocheck
  import T from "./core";
  const PREFIX = 'tm:films:';
  const AVATAR_PREFIX = 'tm:avatar:';
  const VERSION = 2;                  // bumps whenever the cached film shape changes (v2 added likes)
  const TTL_MS = 24 * 60 * 60 * 1000; // film lists are re-read at most once a day
  const MAX_PROFILES = 40;            // oldest entries are dropped beyond this
  const MAX_PAGES = 80;               // hard stop: 80 pages is far more than any real library
  const DELAY_MS = 450;               // pause between page requests so we stay polite

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  function storageGet(keys) {
    return new Promise(resolve => chrome.storage.local.get(keys, result => resolve(result || {})));
  }
  function storageSet(items) {
    return new Promise((resolve, reject) => chrome.storage.local.set(items, () => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
      else resolve();
    }));
  }
  function storageRemove(keys) {
    return new Promise(resolve => chrome.storage.local.remove(keys, () => resolve()));
  }

  function pack(film) { return [film.id, film.rating, film.slug, film.title, film.liked ? 1 : 0]; }
  function unpack(row) { return { id: row[0], rating: row[1], slug: row[2] || '', title: row[3] || '', liked: row[4] === 1 }; }

  /** Cached film list for a member, or null. Does not check freshness; older cache versions count as missing. */
  async function readCache(user) {
    const key = PREFIX + user;
    const data = (await storageGet(key))[key];
    if (!data || data.v !== VERSION || !Array.isArray(data.films) || typeof data.ts !== 'number') return null;
    return { films: data.films.map(unpack), ts: data.ts };
  }

  async function prune(prefix, keepUser) {
    const all = await storageGet(null);
    const entries = Object.keys(all).filter(k => k.startsWith(prefix) && k !== prefix + keepUser);
    if (entries.length + 1 <= MAX_PROFILES) return;
    entries.sort((a, b) => (all[a].ts || 0) - (all[b].ts || 0));
    const excess = entries.slice(0, entries.length + 1 - MAX_PROFILES);
    if (excess.length) await storageRemove(excess);
  }

  async function writeCache(user, films) {
    const ts = Date.now();
    const item = {};
    item[PREFIX + user] = { ts, v: VERSION, films: films.map(pack) };
    await storageSet(item);
    await prune(PREFIX, user);
    return ts;
  }

  /** Drop every cached film list and avatar (used by the popup). Returns how many film lists were removed. */
  async function clearCache() {
    const all = await storageGet(null);
    const keys = Object.keys(all);
    const filmKeys = keys.filter(k => k.startsWith(PREFIX));
    const avatarKeys = keys.filter(k => k.startsWith(AVATAR_PREFIX));
    if (filmKeys.length || avatarKeys.length) await storageRemove(filmKeys.concat(avatarKeys));
    return filmKeys.length;
  }

  /** Names of members with cached lists and their timestamps. */
  async function cachedProfiles() {
    const all = await storageGet(null);
    return Object.keys(all).filter(k => k.startsWith(PREFIX))
      .map(k => ({ user: k.slice(PREFIX.length), ts: all[k].ts || 0 }))
      .sort((a, b) => a.user.localeCompare(b.user));
  }

  /**
   * Get a member's full watched-film list, from cache when it is fresh.
   * Returns { films, ts, fromCache }.
   */
  async function fetchFilms(user, options = {}) {
    const { force = false, onProgress } = options;
    const cached = await readCache(user);
    if (cached && !force && Date.now() - cached.ts < TTL_MS) {
      return { films: cached.films, ts: cached.ts, fromCache: true };
    }

    const collected = new Map();
    let maxPage = 1;

    for (let page = 1; page <= Math.min(maxPage, MAX_PAGES); page++) {
      if (onProgress) onProgress({ page, maxPage, user });
      const url = page === 1
        ? T.ORIGIN + '/' + encodeURIComponent(user) + '/films/'
        : T.ORIGIN + '/' + encodeURIComponent(user) + '/films/page/' + page + '/';

      let res;
      try {
        res = await fetch(url, { credentials: 'include', headers: { Accept: 'text/html' } });
      } catch {
        throw new Error('Could not reach Letterboxd. Check your connection and try again.');
      }
      if (res.url && /\/(sign-in|login|create-account)\b/.test(res.url)) {
        throw new Error('Letterboxd asked you to sign in again. Reload the page, sign in, then try again.');
      }
      if (res.status === 404) {
        if (page === 1) throw new Error('@' + user + ' has no film list to read (private or empty profile).');
        break;
      }
      if (!res.ok) throw new Error('Letterboxd returned an error (' + res.status + ') for @' + user + '\'s films. Try again in a minute.');

      const html = await res.text();
      const parsed = T.parseFilmsPage(html);
      if (!parsed.films.length) {
        if (page === 1) {
          const err = new Error('Couldn\'t read @' + user + '\'s film list. The profile may be private, or Letterboxd\'s page didn\'t look like a film list.');
          err.diag = {
            url: res.url || url,
            status: res.status,
            contentType: res.headers.get('content-type') || '',
            ...T.describePage(html)
          };
          throw err;
        }
        break;
      }
      for (const film of parsed.films) collected.set(film.id, film);
      maxPage = Math.max(maxPage, Math.min(parsed.maxPage, MAX_PAGES));
      if (page < maxPage) await sleep(DELAY_MS);
    }

    const films = Array.from(collected.values());
    const ts = await writeCache(user, films);
    return { films, ts, fromCache: false };
  }

  async function readAvatarCache(user) {
    const key = AVATAR_PREFIX + user;
    const data = (await storageGet(key))[key];
    if (!data || typeof data.ts !== 'number' || typeof data.url !== 'string') return null;
    return { url: data.url, ts: data.ts };
  }

  async function writeAvatarCache(user, url) {
    const ts = Date.now();
    const item = {};
    item[AVATAR_PREFIX + user] = { ts, url };
    await storageSet(item);
    await prune(AVATAR_PREFIX, user);
    return ts;
  }

  /**
   * Avatar URL for a member, from cache when fresh. Never throws: avatars are decoration, so any
   * failure simply yields '' (the sidebar then shows the member's initial). An empty result is
   * cached too, so a member without a readable avatar is not re-requested on every profile view.
   */
  async function fetchAvatar(user, options = {}) {
    const { force = false } = options;
    const cached = await readAvatarCache(user);
    if (cached && !force && Date.now() - cached.ts < TTL_MS) return cached.url;

    let url = '';
    let ok = false;
    try {
      const res = await fetch(T.ORIGIN + '/' + encodeURIComponent(user) + '/', { credentials: 'include', headers: { Accept: 'text/html' } });
      if (res.ok && !(res.url && /\/(sign-in|login|create-account)\b/.test(res.url))) {
        url = T.parseProfileAvatar(await res.text());
        ok = true;
      }
    } catch { ok = false; }
    if (ok) {
      try { await writeAvatarCache(user, url); } catch { /* cache is best effort */ }
    } else if (cached) {
      return cached.url; // profile page unreadable this time: keep the avatar we already know
    }
    return url;
  }

const TasteMatchApi = { fetchFilms, readCache, clearCache, cachedProfiles, fetchAvatar, readAvatarCache, TTL_MS, DELAY_MS, PREFIX, AVATAR_PREFIX };
export { TasteMatchApi, fetchFilms, readCache, clearCache, cachedProfiles, fetchAvatar, readAvatarCache, TTL_MS, DELAY_MS, PREFIX, AVATAR_PREFIX };
export default TasteMatchApi;
