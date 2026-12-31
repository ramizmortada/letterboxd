/* Taste Match — pure helpers: username/URL detection, film-page parsing, scoring.
   No browser-extension APIs in here, so the same file runs in the content script and in tests. */
(function (root) {
  'use strict';

  const ORIGIN = 'https://letterboxd.com';

  // First path segments that are Letterboxd's own pages, not member profiles.
  const RESERVED = new Set([
    'about', 'account', 'activity', 'actor', 'actors', 'ajax', 'api', 'api-beta', 'apps', 'cast',
    'challenge', 'cinema', 'cinematography', 'cinematographers', 'composer', 'composers', 'contact',
    'contributions', 'country', 'countries', 'create-account', 'crew', 'crews', 'director', 'directors',
    'donate', 'editor', 'editors', 'feed', 'film', 'films', 'followers', 'following', 'gear', 'genre',
    'genres', 'gifts', 'help', 'invite', 'journal', 'jobs', 'language', 'languages', 'legal', 'likes',
    'list', 'lists', 'login', 'logout', 'members', 'messages', 'mobile', 'news', 'notifications',
    'password', 'people', 'podcasts', 'popular', 'press', 'privacy', 'pro', 'producer', 'producers',
    'releases', 'review', 'reviews', 'rss', 'search', 'settings', 'showtimes', 'sign-in', 'sign-out',
    'signup', 'sitemap', 'stats', 'store', 'studio', 'studios', 'supporters', 'terms', 'trailers',
    'upcoming', 'venues', 'video', 'videos', 'welcome', 'watchlist', 'wrapped', 'writer', 'writers',
    'year', 'years'
  ]);

  const USERNAME_RE = /^[a-z0-9_]{2,30}$/i;
  const MIN_SHARED = 10; // fewer shared rated films than this -> no score
  const DISAGREEMENT_GAP = 1.5; // stars apart before a film counts as a disagreement (0.5★ / 1★ are normal noise)

  // Match score = weighted blend of three components, each on 0..1 where 0.5 means "no relationship":
  //   closeness (60%) – how near the two ratings are in absolute stars
  //   pattern   (25%) – whether the ratings rise and fall together (Pearson r, -1..1 mapped to 0..1)
  //   likes     (15%) – whether you like the same films more often than chance (phi, -1..1 mapped to 0..1)
  // Weights are renormalised over the components that have data. The weights are a judgement call;
  // the sidebar shows each component so the number is never a black box.
  const WEIGHTS = { closeness: 0.6, pattern: 0.25, likes: 0.15 };
  const MAX_GAP = 4.5; // furthest two star ratings can be apart (0.5★ vs 5★)
  const Z95 = 1.96;    // 95% two-sided normal quantile, used for the range

  function validUsername(value) {
    return typeof value === 'string' && USERNAME_RE.test(value) && !RESERVED.has(value.toLowerCase());
  }

  /** "https://letterboxd.com/dave/" -> "dave"; anything that is not a profile root -> null */
  function profileFromUrl(href) {
    let url;
    try { url = new URL(href); } catch { return null; }
    if (url.hostname.replace(/^www\./, '') !== 'letterboxd.com') return null;
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length !== 1) return null;
    return validUsername(parts[0]) ? parts[0].toLowerCase() : null;
  }

  /** Who is signed in, according to the page we are on. Returns a username or null. */
  function detectViewer(doc) {
    if (!doc) return null;
    const candidates = [];
    const add = (value, fromHref) => {
      if (typeof value !== 'string') return;
      let v = value.trim();
      if (fromHref) v = v.split('/').filter(Boolean)[0] || '';
      if (v) candidates.push(v);
    };

    try {
      // Most reliable first: the header link that points at the signed-in account.
      const links = doc.querySelectorAll(
        '.nav-account a[href^="/"], li.nav-account a[href^="/"], #nav-account a[href^="/"], nav a.profile-summary[href^="/"], a.nav-account[href^="/"]'
      );
      for (const el of links) add(el.getAttribute('href'), true);
      add(doc.body && doc.body.getAttribute && doc.body.getAttribute('data-person'));
      add(doc.querySelector('.nav-account .username, #nav-account .username, li.nav-account .username')?.textContent);
    } catch { /* malformed page: fall through */ }

    for (const c of candidates) if (validUsername(c)) return c.toLowerCase();
    return null;
  }

  function cleanTitle(value) {
    return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  }

  function filmTitle(scope, slug) {
    const img = scope.querySelector('img[alt]');
    const alt = img && img.getAttribute('alt');
    if (alt && alt.trim()) return cleanTitle(alt);
    for (const el of [scope, ...scope.querySelectorAll('[data-item-full-display-name], [data-item-name], [data-film-name]')]) {
      const named = el.getAttribute && (el.getAttribute('data-item-full-display-name') || el.getAttribute('data-item-name') || el.getAttribute('data-film-name'));
      if (named && named.trim()) return cleanTitle(named.replace(/\s*\(\d{4}\)\s*$/, ''));
    }
    return cleanTitle(String(slug || '').replace(/-/g, ' '));
  }

  function slugFromLink(href) {
    const m = /\/film\/([a-z0-9_-]+)\//i.exec(href || '');
    return m ? m[1] : '';
  }

  function slugOf(el) {
    if (!el || !el.getAttribute) return '';
    return el.getAttribute('data-item-slug')
      || el.getAttribute('data-film-slug')
      || slugFromLink(el.getAttribute('data-item-link'))
      || slugFromLink(el.getAttribute('data-film-link'))
      || slugFromLink(el.getAttribute('data-target-link'))
      || '';
  }

  /**
   * Numeric Letterboxd film id from whichever attribute this version of the grid carries:
   * data-film-id (until 2025), data-item-uid="film:123" / data-film-uid, or the uid inside
   * data-postered-identifier JSON. Returns '' when none is present.
   */
  function filmIdFrom(el) {
    if (!el || !el.getAttribute) return '';
    const direct = (el.getAttribute('data-film-id') || '').trim();
    if (/^\d+$/.test(direct)) return direct;
    const uid = (el.getAttribute('data-item-uid') || el.getAttribute('data-film-uid') || '').trim();
    const m = /(?:^|:)(\d+)$/.exec(uid);
    if (m) return m[1];
    const posted = el.getAttribute('data-postered-identifier');
    if (posted) {
      const pm = /"uid"\s*:\s*"(?:film:)?(\d+)"/.exec(posted);
      if (pm) return pm[1];
    }
    return '';
  }

  /**
   * True when the film's tile carries the "liked" heart. Letterboxd marks it with a span such as
   * <span class="like liked-micro has-icon icon-liked icon-16">; not-liked tiles have no such class,
   * and a hypothetical "not-liked" / "unliked" class must not count as liked.
   */
  function isLiked(scope) {
    for (const node of scope.querySelectorAll('[data-liked], [class*="liked"]')) {
      if (node.getAttribute('data-liked') === 'true') return true;
      const tokens = (node.getAttribute('class') || '').split(/\s+/);
      if (tokens.some(t => t === 'liked' || t === 'icon-liked' || /^liked-/.test(t))) return true;
    }
    return false;
  }

  /**
   * Parse one page of a member's /films/ listing.
   * Returns { films: [{id, rating|null, liked, slug, title}], maxPage }.
   * rating is in stars (0.5 ... 5) or null when the film is logged without a rating.
   *
   * The grid has changed shape more than once:
   *   2025 archive: <li class="griditem"> <div class="react-component" data-component-class="LazyPoster"
   *                   data-film-id data-item-slug data-item-link …> … </div>
   *                 <p class="poster-viewingdata" data-item-uid="film:951277"><span class="rating rated-9">…</p></li>
   *   2026 live:    same grid, but the LazyPoster element no longer carries data-film-id
   *                 (the id must come from another attribute, or the slug is used as the key)
   *   older:        <li class="poster-container"><div class="poster film-poster" data-film-id data-film-slug>…
   * So: gather per-film containers from any known marker, then pull the id from whichever
   * attribute exists. If no numeric id is found at all, the film slug becomes the key.
   */
  function parseFilmsPage(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const films = new Map();

    const HOLDER = '[data-component-class="LazyPoster"], [data-film-id], [data-item-uid], [data-film-uid], [data-postered-identifier], li.griditem, li.poster-container, .poster-container';
    const ID_ATTRS = '[data-film-id], [data-item-uid], [data-film-uid], [data-postered-identifier]';
    const scopes = new Set();
    for (const el of doc.querySelectorAll(HOLDER)) {
      let scope = el.closest('li.griditem, li.poster-container, .griditem, .poster-container') || el.closest('li');
      if (!scope) scope = el.localName === 'li' ? el : (el.parentElement || el);
      scopes.add(scope);
    }

    for (const scope of scopes) {
      let id = filmIdFrom(scope);
      let slug = slugOf(scope);
      if (!id || !slug) {
        for (const el of scope.querySelectorAll(ID_ATTRS)) {
          if (!id) id = filmIdFrom(el);
          if (!slug) slug = slugOf(el);
          if (id && slug) break;
        }
      }
      if (!slug) {
        for (const el of scope.querySelectorAll('[data-item-slug], [data-film-slug], [data-item-link], [data-film-link], [data-target-link]')) {
          slug = slugOf(el);
          if (slug) break;
        }
      }
      if (!id && slug) id = 'slug:' + slug.toLowerCase(); // no numeric id anywhere: slug is a stable enough key
      if (!id) continue;

      let rating = null;
      const ratingEl = scope.querySelector('.rating');
      if (ratingEl) {
        const m = /\brated-(\d+)\b/.exec(ratingEl.getAttribute('class') || '');
        if (m) {
          const n = Number(m[1]);
          if (n >= 1 && n <= 10) rating = n / 2; // rated-1 = 0.5 star ... rated-10 = 5 stars
        }
      }

      const liked = isLiked(scope);
      const film = { id, rating, liked, slug, title: filmTitle(scope, slug) };
      const seen = films.get(id);
      if (!seen) films.set(id, film);
      else {
        if (seen.rating == null && rating != null) seen.rating = rating;
        if (liked) seen.liked = true;
      }
    }

    let maxPage = 1;
    for (const a of doc.querySelectorAll('a[href*="/films/page/"]')) {
      const m = /\/films\/page\/(\d+)\/?/.exec(a.getAttribute('href') || '');
      if (m) maxPage = Math.max(maxPage, Number(m[1]));
    }

    return { films: Array.from(films.values()), maxPage };
  }

  /**
   * Summarise a page the parser could not read, so a failure can be diagnosed without DevTools.
   * Everything here is derived from the response text only.
   */
  function openingTag(text, re) {
    const m = re.exec(text);
    if (!m) return '';
    const end = text.indexOf('>', m.index);
    return text.slice(m.index, end > 0 ? Math.min(end + 1, m.index + 700) : m.index + 700).replace(/\s+/g, ' ').trim();
  }

  function describePage(html) {
    const text = String(html || '');
    const squash = value => String(value || '').replace(/\s+/g, ' ').trim();
    const count = re => (text.match(re) || []).length;

    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(text);
    const components = [];
    for (const m of text.matchAll(/data-component-class="([^"]+)"/g)) {
      if (components.length < 8 && !components.includes(m[1])) components.push(m[1]);
    }
    const visible = squash(text
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')).slice(0, 220);

    return {
      bytes: text.length,
      title: titleMatch ? squash(titleMatch[1]).slice(0, 120) : '',
      counts: {
        filmIds: count(/data-film-id/g),
        itemUids: count(/data-item-uid=/g),
        itemSlugs: count(/data-item-slug=/g),
        postedIdentifiers: count(/data-postered-identifier=/g),
        griditem: count(/class="[^"]*\bgriditem\b/g),
        filmPoster: count(/film-poster/g),
        viewingdata: count(/poster-viewingdata/g),
        rating: count(/class="[^"]*\brating\b/g),
        likes: count(/icon-liked/g),
        reactComponent: count(/react-component/g)
      },
      components,
      firstPoster: openingTag(text, /<[a-z0-9-]+[^>]*\bdata-component-class="LazyPoster"/i)
        || openingTag(text, /<[a-z0-9-]+[^>]*\bdata-film-id=/i),
      firstViewing: openingTag(text, /<[a-z0-9-]+[^>]*\bclass="[^"]*\bposter-viewingdata\b/i),
      visibleText: visible
    };
  }

  /** Pearson correlation of two equal-length rating arrays, or null when it is undefined. */
  function pearson(pairs) {
    const n = pairs.length;
    if (n < 2) return null;
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (const [x, y] of pairs) {
      sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
    }
    const vx = n * sxx - sx * sx;
    const vy = n * syy - sy * sy;
    if (vx <= 0 || vy <= 0) return null; // one of you used a single rating for every shared film
    return (n * sxy - sx * sy) / Math.sqrt(vx * vy);
  }

  /** Phi coefficient of a 2×2 table (a = both, b = you only, c = them only, d = neither), or null. */
  function phi(a, b, c, d) {
    const m1 = a + b, m2 = c + d, m3 = a + c, m4 = b + d;
    // If either of you liked everything or nothing (or nothing is shared), the table has no variance.
    if (!m1 || !m2 || !m3 || !m4) return null;
    return (a * d - b * c) / Math.sqrt(m1 * m2 * m3 * m4);
  }

  /** Weighted mean of { value, weight } items, skipping items without data; weights renormalise. */
  function blend(items) {
    let sum = 0, total = 0;
    for (const it of items) if (it.value != null) { sum += it.weight * it.value; total += it.weight; }
    if (!total) return null;
    return Math.min(1, Math.max(0, sum / total));
  }

  /**
   * Compare two film lists.
   *
   * match (0–100) is a weighted blend of three components, each on 0..1 with 0.5 = "no relationship":
   *   closeness (60%) = 1 − avgGap / 4.5           absolute agreement: same stars = 1, 4.5★ apart = 0
   *   pattern   (25%) = (Pearson r + 1) / 2        relative agreement: opposite ordering = 0, unrelated = 0.5, lockstep = 1
   *   likes     (15%) = (phi + 1) / 2              like agreement vs chance on shared watched films
   * Missing components (flat ratings, or nobody liked anything) are skipped and the weights renormalise.
   * This replaced the old "clamp(Pearson r, 0, 1) × 100", which read far too harshly: two people whose
   * ratings are close on average but only weakly ordered together used to score near 0%.
   *
   * range = an approximate 95% range around match (Fisher z for r, mean ± 1.96·SE for the gap,
   * 1.96/√(N−1) for phi). Its job is to show how much a small sample could move the number.
   *
   * A "disagreement" is a shared rated film whose ratings are at least DISAGREEMENT_GAP (1.5★) apart;
   * half-star and one-star differences are ordinary noise and are left out of that list.
   */
  function compare(yourFilms, theirFilms) {
    const you = new Map(yourFilms.map(f => [f.id, f]));
    const them = new Map(theirFilms.map(f => [f.id, f]));

    let sharedWatched = 0;
    const pairs = [];
    const sharedRated = [];
    const bothLiked = [];
    const oneLiked = [];

    for (const [id, a] of you) {
      const b = them.get(id);
      if (!b) continue;
      sharedWatched++;
      const base = {
        slug: a.slug || b.slug || '',
        title: a.title || b.title || a.slug || b.slug || 'a film'
      };
      const aLiked = a.liked === true;
      const bLiked = b.liked === true;
      if (aLiked && bLiked) {
        bothLiked.push({ ...base, your: a.rating ?? null, their: b.rating ?? null });
      } else if (aLiked || bLiked) {
        oneLiked.push({ ...base, your: a.rating ?? null, their: b.rating ?? null, likedBy: aLiked ? 'you' : 'them' });
      }
      if (a.rating != null && b.rating != null) {
        pairs.push([a.rating, b.rating]);
        sharedRated.push({
          your: a.rating,
          their: b.rating,
          likedBy: aLiked && bLiked ? 'both' : aLiked ? 'you' : bLiked ? 'them' : '',
          ...base
        });
      }
    }

    const union = you.size + them.size - sharedWatched;
    const n = pairs.length;
    const r = pearson(pairs);
    const gaps = pairs.map(([x, y]) => Math.abs(x - y));
    const avgGap = n ? gaps.reduce((s, g) => s + g, 0) / n : null;

    /* --- the three score components, each on 0..1 with 0.5 = "no relationship" --- */

    // absolute agreement: same stars -> 1, furthest apart (4.5★) -> 0; avg gap 2.25★ sits at 0.5
    const closeness = n ? 1 - avgGap / MAX_GAP : null;
    // relative agreement: Pearson r (-1..1) mapped to 0..1 — opposite ordering 0, unrelated 0.5, lockstep 1
    const pattern = r == null ? null : (Math.min(1, Math.max(-1, r)) + 1) / 2;
    // like agreement: phi of the 2×2 like table over shared watched films, mapped the same way
    const likeBoth = bothLiked.length;
    const likeYou = oneLiked.filter(f => f.likedBy === 'you').length;
    const likeThem = oneLiked.length - likeYou;
    const likeNeither = Math.max(0, sharedWatched - likeBoth - likeYou - likeThem);
    const likePhi = phi(likeBoth, likeYou, likeThem, likeNeither);
    const likes = likePhi == null ? null : (Math.min(1, Math.max(-1, likePhi)) + 1) / 2;

    const composite = blend([
      { value: closeness, weight: WEIGHTS.closeness },
      { value: pattern, weight: WEIGHTS.pattern },
      { value: likes, weight: WEIGHTS.likes }
    ]);
    const enough = n >= MIN_SHARED && composite != null;
    const match = enough ? Math.round(composite * 100) : null;

    // Approximate 95% range around the score. Each component gets a rough interval, then the same
    // blend is applied to the low ends and to the high ends.
    let range = null;
    if (enough) {
      const toUnit = v => (Math.min(1, Math.max(-1, v)) + 1) / 2;

      let closeLo = closeness, closeHi = closeness;
      if (n > 1) {
        const variance = gaps.reduce((s, g) => s + (g - avgGap) * (g - avgGap), 0) / (n - 1);
        const margin = Z95 * Math.sqrt(variance / n);
        closeLo = 1 - Math.min(MAX_GAP, avgGap + margin) / MAX_GAP;
        closeHi = 1 - Math.max(0, avgGap - margin) / MAX_GAP;
      }

      let patLo = pattern, patHi = pattern;
      if (r != null && n > 3) {
        const z = Math.atanh(Math.min(0.999999, Math.max(-0.999999, r)));
        const step = Z95 / Math.sqrt(n - 3);
        patLo = toUnit(Math.tanh(z - step));
        patHi = toUnit(Math.tanh(z + step));
      }

      let likeLo = likes, likeHi = likes;
      if (likePhi != null && sharedWatched > 2) {
        const half = Z95 / Math.sqrt(sharedWatched - 1);
        likeLo = toUnit(likePhi - half);
        likeHi = toUnit(likePhi + half);
      }

      const lo = blend([
        { value: closeLo, weight: WEIGHTS.closeness },
        { value: patLo, weight: WEIGHTS.pattern },
        { value: likeLo, weight: WEIGHTS.likes }
      ]);
      const hi = blend([
        { value: closeHi, weight: WEIGHTS.closeness },
        { value: patHi, weight: WEIGHTS.pattern },
        { value: likeHi, weight: WEIGHTS.likes }
      ]);
      range = { low: Math.round(Math.min(lo, hi) * 100), high: Math.round(Math.max(lo, hi) * 100) };
    }

    const rated = sharedRated.map(s => ({ ...s, gap: Math.abs(s.your - s.their) }));
    const byTitle = (a, b) => String(a.title).localeCompare(String(b.title));
    const byCombined = (a, b) => ((b.your || 0) + (b.their || 0)) - ((a.your || 0) + (a.their || 0)) || byTitle(a, b);

    // identical ratings, best first
    const same = rated.filter(f => f.gap === 0).sort((a, b) => b.your - a.your || byTitle(a, b));
    // disagreements only: ratings at least 1.5★ apart, largest gap first
    const disagreements = rated.filter(f => f.gap >= DISAGREEMENT_GAP)
      .sort((a, b) => b.gap - a.gap || b.your - a.your || byTitle(a, b));
    // films you both rated 4 stars or more, strongest combined rating first
    const loved = rated.filter(f => Math.min(f.your, f.their) >= 4).sort(byCombined);
    // hearts, independent of stars: both liked, or only one of you did
    bothLiked.sort(byCombined);
    oneLiked.sort(byCombined);

    const likedByEither = bothLiked.length + oneLiked.length;
    const likeOverlap = likedByEither ? bothLiked.length / likedByEither : null;

    const clash = disagreements[0] || null;
    let twin = null;
    for (const f of rated) if (!twin || f.gap < twin.gap) twin = f;

    return {
      yourCount: you.size,
      theirCount: them.size,
      sharedWatched,
      union,
      overlap: union ? sharedWatched / union : 0,
      ratedShared: n,
      r,
      enough,
      match,
      range,
      // the three components (0..1, 0.5 = no relationship) and the raw phi, for the breakdown
      closeness,
      pattern,
      likes,
      likePhi,
      weights: WEIGHTS,
      coverage: sharedWatched ? n / sharedWatched : 0,
      lowConfidence: enough && n < 25,
      avgGap,
      within1: n ? pairs.filter(([x, y]) => Math.abs(x - y) <= 1).length / n : null,
      same,
      disagreements,
      loved,
      bothLiked,
      oneLiked,
      likedByEither,
      likeOverlap,
      clash,
      twin,
      disagreementGap: DISAGREEMENT_GAP,
      minShared: MIN_SHARED
    };
  }

  function filmUrl(slug) {
    return /^[a-z0-9_-]+$/i.test(slug || '') ? ORIGIN + '/film/' + slug + '/' : null;
  }

  /* ---------- avatars ---------- */

  const AVATAR_HOST = /(^|\.)(ltrbxd\.com|gravatar\.com)$/i;

  function decodeAttr(value) {
    return String(value || '')
      .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&apos;/gi, "'")
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x2F;|&#47;/gi, '/');
  }

  /** Only https image URLs on Letterboxd's own CDN (incl. its default avatars) or Gravatar are accepted. */
  function safeAvatarUrl(raw) {
    const text = decodeAttr(raw).trim();
    if (!text || text.length > 600) return '';
    try {
      const u = new URL(text, ORIGIN);
      if (u.protocol !== 'https:') return '';
      if (!AVATAR_HOST.test(u.hostname)) return '';
      return u.href;
    } catch { return ''; }
  }

  /** Avatar URL from a member's profile page HTML: the header avatar first, og:image second. */
  function parseProfileAvatar(html) {
    const text = String(html || '');
    const block = /<div[^>]*\bclass="[^"]*\bprofile-avatar\b[^"]*"[^>]*>([\s\S]{0,2000}?)<\/div>/i.exec(text);
    if (block) {
      const img = /<img[^>]*\bsrc="([^"]+)"/i.exec(block[1]);
      const url = img && safeAvatarUrl(img[1]);
      if (url) return url;
    }
    const metas = text.match(/<meta\b[^>]*>/gi) || [];
    for (const tag of metas) {
      if (!/\bproperty="og:image"/i.test(tag)) continue;
      const content = /\bcontent="([^"]+)"/i.exec(tag);
      const url = content && safeAvatarUrl(content[1]);
      if (url) return url;
    }
    return '';
  }

  /** Avatar URL already present in the page being viewed (the extension only runs on profile pages). */
  function avatarFromDocument(doc) {
    if (!doc || !doc.querySelector) return '';
    const img = doc.querySelector('.profile-avatar img[src], .profile-summary .avatar img[src], .profile-avatar img[data-src]');
    if (img) {
      const url = safeAvatarUrl(img.getAttribute('src') || img.getAttribute('data-src'));
      if (url) return url;
    }
    const og = doc.querySelector('meta[property="og:image"]');
    return og ? safeAvatarUrl(og.getAttribute('content')) : '';
  }

  /** 4.5 -> "4.5★", 4 -> "4★" (never "4.0★") */
  function stars(value) {
    if (value == null || !isFinite(value)) return '';
    return (Math.round(value * 2) / 2).toString().replace(/\.0$/, '') + '★';
  }

  function ago(ts, now) {
    const s = Math.max(0, Math.round(((now || Date.now()) - ts) / 1000));
    if (s < 45) return 'just now';
    const m = Math.round(s / 60);
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    if (h < 36) return h + (h === 1 ? ' hour ago' : ' hours ago');
    const d = Math.round(h / 24);
    return d + (d === 1 ? ' day ago' : ' days ago');
  }

  const api = {
    ORIGIN, RESERVED, MIN_SHARED, DISAGREEMENT_GAP, WEIGHTS, MAX_GAP,
    validUsername, profileFromUrl, detectViewer, parseFilmsPage, describePage, pearson, phi, compare, filmUrl, stars, ago,
    safeAvatarUrl, parseProfileAvatar, avatarFromDocument
  };
  root.TasteMatch = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
