/* Run with:  bun tests/core.test.js   (or:  node tests/core.test.js)
   Covers the pure logic in extension/src/core.js — URL detection and scoring. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

// DOMParser for parseFilmsPage tests: linkedom is a dev-only dependency.
globalThis.DOMParser = require('linkedom').DOMParser;

const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'src', 'core.js'), 'utf8');
(0, eval)(source); // sets globalThis.TasteMatch, like the content script does
const T = globalThis.TasteMatch;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (err) { console.error('FAIL  ' + name + '\n      ' + err.message); process.exitCode = 1; }
}
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, a + ' != ' + b);
const film = (id, rating, extra = {}) => ({ id: String(id), rating, slug: 'film-' + id, title: 'Film ' + id, ...extra });
const films = (ratings, prefix = '') => ratings.map((r, i) => film(prefix + i, r));

/* ---------- profileFromUrl ---------- */

test('profile root URL gives the username', () => {
  assert.equal(T.profileFromUrl('https://letterboxd.com/dave/'), 'dave');
  assert.equal(T.profileFromUrl('https://letterboxd.com/Dave'), 'dave');
  assert.equal(T.profileFromUrl('https://www.letterboxd.com/dave_2/'), 'dave_2');
});
test('member sub-pages are not profiles', () => {
  assert.equal(T.profileFromUrl('https://letterboxd.com/dave/films/'), null);
  assert.equal(T.profileFromUrl('https://letterboxd.com/dave/films/page/2/'), null);
  assert.equal(T.profileFromUrl('https://letterboxd.com/dave/watchlist/'), null);
});
test('Letterboxd own pages are never treated as members', () => {
  for (const name of ['films', 'film', 'lists', 'members', 'sign-in', 'watchlist', 'search', 'activity', 'about']) {
    assert.equal(T.profileFromUrl('https://letterboxd.com/' + name + '/'), null, name);
  }
});
test('other sites and junk are rejected', () => {
  assert.equal(T.profileFromUrl('https://letterboxd.com.evil.example/dave/'), null);
  assert.equal(T.profileFromUrl('https://evil.example/letterboxd.com/dave/'), null);
  assert.equal(T.profileFromUrl('https://letterboxd.com/'), null);
  assert.equal(T.profileFromUrl('not a url'), null);
});

/* ---------- pearson ---------- */

test('pearson: identical series -> 1', () => {
  close(T.pearson([[1, 1], [2, 2], [3, 3], [4, 4]]), 1);
});
test('pearson: reversed series -> -1', () => {
  close(T.pearson([[1, 4], [2, 3], [3, 2], [4, 1]]), -1);
});
test('pearson: orthogonal series -> 0', () => {
  const pairs = [[1, 4], [2, 3], [3, 2], [4, 3], [5, 4]]; // cov = 0 by construction
  close(T.pearson(pairs), 0, 1e-12);
});
test('pearson: constant ratings -> null', () => {
  assert.equal(T.pearson([[3, 1], [3, 2], [3, 5]]), null);
});

/* ---------- compare ---------- */

test('identical ratings on 12 films -> 100%', () => {
  const r = T.compare(films([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 2, 3]), films([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 2, 3]));
  assert.equal(r.enough, true);
  assert.equal(r.match, 100);
  assert.equal(r.ratedShared, 12);
  assert.equal(r.avgGap, 0);
  assert.equal(r.within1, 1);
  assert.equal(r.clash, null);
  assert.equal(r.overlap, 1);
});

test('opposite ratings score low: pattern 0, closeness 44%, match 31%', () => {
  const a = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
  const r = T.compare(films(a), films([...a].reverse()));
  assert.equal(r.enough, true);
  assert.ok(r.r < -0.99);
  assert.equal(r.pattern, 0);                       // reversed ordering -> the pattern component bottoms out
  assert.equal(r.avgGap, 2.5);                     // mean |a - reversed(a)| = 2.5
  close(r.closeness, 1 - 2.5 / 4.5);               // ~0.444
  assert.equal(r.likes, null);                     // nobody liked anything -> no like signal
  // (0.60·0.444 + 0.25·0) / 0.85 = 0.314
  assert.equal(r.match, 31);
  assert.ok(r.range.low <= r.match && r.match <= r.range.high);
});

test('no correlation lands mid-range, not at the bottom', () => {
  // 10 shared films whose ratings are uncorrelated (r = 0) but fairly close on average
  const your = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 3];
  const their = [4, 3, 2, 3, 4, 4, 2.5, 3, 3.5, 3.5];
  const r = T.compare(films(your), films(their));
  close(r.r, 0, 1e-9);
  assert.equal(r.pattern, 0.5);                     // r = 0 is the neutral midpoint of the pattern component
  close(r.avgGap, 1.15);
  close(r.closeness, 1 - 1.15 / 4.5);
  // (0.60·0.744 + 0.25·0.5) / 0.85 = 0.673
  assert.equal(r.match, 67);
  assert.equal(r.lowConfidence, true);
  assert.ok(r.range.low <= r.match && r.match <= r.range.high);
  assert.ok(r.range.high - r.range.low >= 20, 'a 10-film sample should give a wide range, got ' + JSON.stringify(r.range));
});

test('positive correlation lands between 1 and 99', () => {
  const your = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 2, 4];
  const their = [1, 1, 2, 2, 2.5, 3, 4, 3.5, 4.5, 5, 1, 5];
  const r = T.compare(films(your), films(their));
  assert.ok(r.r > 0.8 && r.r < 1, 'r = ' + r.r);
  assert.ok(r.match > 80 && r.match < 100, 'match = ' + r.match);
  assert.ok(r.within1 > 0.5);
  assert.ok(r.avgGap > 0);
});

test('fewer than 10 shared rated films -> no score', () => {
  const nine = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5];
  let r = T.compare(films(nine), films(nine));
  assert.equal(r.ratedShared, 9);
  assert.equal(r.enough, false);
  assert.equal(r.match, null);
  assert.equal(r.r !== null, true); // correlation exists, it is just not shown yet

  const ten = [...nine, 5];
  r = T.compare(films(ten), films(ten));
  assert.equal(r.enough, true);
  assert.equal(r.match, 100);
});

test('watched-but-unrated films count for overlap only', () => {
  const mine = [...films([3, 4, 5, 2, 1, 3.5, 2.5, 4.5, 1.5, 0.5]), film('x1', null), film('x2', null), film('x3', null)];
  const theirs = [...films([3.5, 4, 4.5, 2, 1.5, 3, 2.5, 4, 1, 1]), film('x1', 4), film('x2', null), film('y1', 3)];
  const r = T.compare(mine, theirs);
  assert.equal(r.ratedShared, 10);
  assert.equal(r.sharedWatched, 12);            // 10 rated + x1 (rated by them only) + x2 (unrated by both)
  assert.equal(r.yourCount, 13);
  assert.equal(r.theirCount, 13);
  assert.equal(r.union, 14);                    // 13 + 13 - 12
  close(r.overlap, 12 / 14);
  assert.ok(r.enough);
});

test('zero shared ratings -> no score, but overlap is still reported', () => {
  const r = T.compare([film('a', 4), film('b', null)], [film('a', null), film('c', 5)]);
  assert.equal(r.ratedShared, 0);
  assert.equal(r.sharedWatched, 1);
  assert.equal(r.enough, false);
  assert.equal(r.match, null);
  assert.equal(r.avgGap, null);
  close(r.overlap, 1 / 3);
});

test('flat ratings: pattern is skipped, closeness carries the score', () => {
  const flat = Array.from({ length: 12 }, (_, i) => film(i, 3));
  const other = films([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 2, 4]);
  const r = T.compare(flat, other);
  assert.equal(r.ratedShared, 12);
  assert.equal(r.r, null);            // one side never varies -> correlation undefined
  assert.equal(r.pattern, null);      // ...so the pattern component is left out
  assert.equal(r.likes, null);
  assert.equal(r.enough, true);       // closeness alone is enough to say something
  assert.ok(r.closeness > 0.7 && r.closeness < 0.76, 'closeness ' + r.closeness);
  assert.equal(r.match, Math.round(r.closeness * 100)); // weights renormalise to closeness alone

  // both flat with the same rating: identical on every film -> 100%
  const twin = T.compare(flat, Array.from({ length: 12 }, (_, i) => film(i, 3)));
  assert.equal(twin.r, null);
  assert.equal(twin.match, 100);
  assert.deepEqual(twin.range, { low: 100, high: 100 });
});

test('phi: 2x2 like table helper', () => {
  close(T.phi(5, 0, 0, 5), 1);          // identical likes
  close(T.phi(5, 5, 5, 5), 0);          // independent
  close(T.phi(0, 5, 5, 5), -0.5);       // (0·5 − 5·5) / √(5·10·5·10): likes never coincide -> negative
  close(T.phi(2, 3, 1, 6), 9 / Math.sqrt(945));
  assert.equal(T.phi(0, 0, 0, 10), null); // neither liked anything -> no variance
  assert.equal(T.phi(10, 0, 0, 0), null); // both liked everything -> no variance
  assert.equal(T.phi(0, 0, 0, 0), null);
});

test('weights are exported and sum to 1', () => {
  assert.deepEqual(T.WEIGHTS, { closeness: 0.6, pattern: 0.25, likes: 0.15 });
  const sum = Object.values(T.WEIGHTS).reduce((s, w) => s + w, 0);
  close(sum, 1);
  assert.equal(T.MAX_GAP, 4.5);
});

test('identical ratings still lose points when your likes never coincide', () => {
  const twelve = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 2, 3];
  const a = twelve.map((v, i) => film(i, v));
  const b = twelve.map((v, i) => film(i, v));
  // 6 films only you liked, 6 only they liked, 4 neither liked: 0 both / 6 / 6 / 16 -> phi = -0.2727
  for (let i = 0; i < 6; i++) { a.push(film('x' + i, null, { liked: true })); b.push(film('x' + i, null)); }
  for (let i = 0; i < 6; i++) { a.push(film('y' + i, null)); b.push(film('y' + i, null, { liked: true })); }
  for (let i = 0; i < 4; i++) { a.push(film('z' + i, null)); b.push(film('z' + i, null)); }
  const r = T.compare(a, b);
  assert.equal(r.closeness, 1);
  assert.equal(r.pattern, 1);
  close(r.likePhi, -36 / 132);
  close(r.likes, (r.likePhi + 1) / 2);
  // 0.60·1 + 0.25·1 + 0.15·0.364 = 0.9045 -> 90: likes move the perfect rating score, but only by their 15%
  assert.equal(r.match, 90);
  assert.ok(r.range.low <= r.match && r.match <= r.range.high);
  assert.ok(r.range.high < 100);
});

test('the range narrows as the sample grows', () => {
  // the uncorrelated 10-film pair from above (r = 0, mean gap 1.15★), tiled 6x to 60 films
  const your = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 3];
  const their = [4, 3, 2, 3, 4, 4, 2.5, 3, 3.5, 3.5];
  const tile = (arr, k) => Array.from({ length: k }, () => arr).flat();
  const small = T.compare(films(your), films(their));
  const big = T.compare(films(tile(your, 6)), films(tile(their, 6)));
  assert.equal(small.ratedShared, 10);
  assert.equal(big.ratedShared, 60);
  assert.equal(big.match, small.match);              // same r and same average gap -> same headline
  assert.equal(small.lowConfidence, true);
  assert.equal(big.lowConfidence, false);
  const wSmall = small.range.high - small.range.low;
  const wBig = big.range.high - big.range.low;
  assert.ok(wBig < wSmall, '60-film range (' + wBig + ') should be narrower than 10-film range (' + wSmall + ')');
  for (const x of [small, big]) assert.ok(x.range.low <= x.match && x.match <= x.range.high);
});

test('reported-style pair: close ratings on average, weak pattern, likes below chance -> mid-60s not ~0%', () => {
  // 24 rated films: r ≈ 0.03, average gap ≈ 1.1★, 58% within 1★ (like the 12% case that felt too harsh)
  const cy = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 3], ct = [4, 3, 2, 3, 4, 4, 2.5, 3, 3.5, 3.5];
  const your = [...cy, ...cy, 2, 4, 3, 2.5], their = [...ct, ...ct, 3, 3, 4, 2];
  // hearts: 10 both, 6 you only, 5 them only, 3 neither among the rated; plus unrated shared films
  // so the full 2x2 table is 98 both / 64 you only / 64 them only / 7 neither (phi ≈ -0.30)
  const ratedLikes = [...Array(10).fill([true, true]), ...Array(6).fill([true, false]), ...Array(5).fill([false, true]), ...Array(3).fill([false, false])];
  const a = [], b = [];
  your.forEach((v, i) => { a.push(film('r' + i, v, { liked: ratedLikes[i][0] })); b.push(film('r' + i, their[i], { liked: ratedLikes[i][1] })); });
  const add = (prefix, n, la, lb) => { for (let i = 0; i < n; i++) { a.push(film(prefix + i, null, { liked: la })); b.push(film(prefix + i, null, { liked: lb })); } };
  add('lb', 88, true, true); add('ly', 58, true, false); add('lt', 59, false, true); add('ln', 4, false, false);
  const r = T.compare(a, b);

  assert.equal(r.ratedShared, 24);
  assert.equal(r.sharedWatched, 233);
  assert.ok(r.r > 0 && r.r < 0.1, 'r = ' + r.r);
  close(r.avgGap, 1.104, 0.005);
  // the old formula (clamp(Pearson r) * 100) would have shown 3%
  assert.equal(Math.round(Math.max(0, r.r) * 100), 3);

  close(r.closeness, 1 - r.avgGap / 4.5, 1e-9);
  close(r.pattern, (r.r + 1) / 2, 1e-9);
  close(r.likePhi, (98 * 7 - 64 * 64) / (162 * 71), 1e-9);
  assert.ok(r.likePhi < -0.2, 'likes are below chance here');
  close(r.likes, (r.likePhi + 1) / 2, 1e-9);

  assert.equal(r.match, 63);                       // not 12%, not 3%
  assert.ok(r.range.low < r.match && r.match < r.range.high);
  assert.ok(r.range.low >= 50 && r.range.high <= 75, 'range ' + JSON.stringify(r.range));
  assert.equal(r.lowConfidence, true);
  close(r.coverage, 24 / 233);
});

test('biggest disagreement and closest match are found', () => {
  const your = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
  const their = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
  their[3] = 5;   // film 3: you 2, them 5
  their[7] = 4.5; // film 7: you 4, them 4.5
  const r = T.compare(films(your), films(their));
  assert.equal(r.clash.title, 'Film 3');
  assert.equal(r.clash.your, 2);
  assert.equal(r.clash.their, 5);
  assert.equal(r.clash.slug, 'film-3');
  assert.equal(r.clash.gap, 3);
  assert.equal(r.twin.gap, 0);
});

test('film lists: same ratings, biggest disagreements and both loved', () => {
  const your =  [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5, 4, 5];
  const their = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5, 1, 3]; // film 10: gap 3 · film 11: gap 2
  const r = T.compare(films(your), films(their));

  assert.equal(r.ratedShared, 12);
  // same rating: 10 films, best rating first
  assert.deepEqual(r.same.map(f => f.title), ['Film 0', 'Film 1', 'Film 2', 'Film 3', 'Film 4', 'Film 5', 'Film 6', 'Film 7', 'Film 8', 'Film 9']);
  assert.ok(r.same.every(f => f.gap === 0));
  // disagreements: largest gap first, only films where the ratings differ
  assert.deepEqual(r.disagreements.map(f => f.title), ['Film 10', 'Film 11']);
  assert.deepEqual(r.disagreements.map(f => f.gap), [3, 2]);
  assert.equal(r.clash.title, 'Film 10');
  // both loved: both rated 4 stars or more, strongest combined rating first
  assert.deepEqual(r.loved.map(f => f.title), ['Film 0', 'Film 1', 'Film 2']);
  assert.ok(r.loved.every(f => f.your >= 4 && f.their >= 4));
});

test('film lists: ties sort by your rating, then title; unrated films stay out', () => {
  const your =  [3, 2, 4, 1, 5, 2.5, 3.5, 4, null, 5];
  const their = [1, 4, 2, 2, 3, 2.5, 3.5, 4.5, 5, 4.5];
  const a = films(your), b = films(their);
  a[1].title = 'Zebra'; // Film 1 vs Film 0: same gap (2) and same... no — your 2 vs 3, so Film 0 first anyway
  a[0].title = 'Alpha';
  const r = T.compare(a, b);

  assert.equal(r.ratedShared, 9);
  // gaps of 1★ (Film 3) and 0.5★ (Film 9, Film 7) are below the disagreement threshold and left out
  assert.deepEqual(r.disagreements.map(f => f.title), ['Film 4', 'Film 2', 'Alpha', 'Zebra']);
  assert.deepEqual(r.disagreements.map(f => f.gap), [2, 2, 2, 2]);
  assert.deepEqual(r.same.map(f => f.title), ['Film 6', 'Film 5']);
  assert.deepEqual(r.loved.map(f => f.title), ['Film 9', 'Film 7']);
  assert.ok(r.same.every(f => f.your === f.their && f.gap === 0));
  assert.ok(r.disagreements.every(f => f.your != null && f.their != null && f.gap > 0));
  assert.ok(!r.disagreements.some(f => f.title === 'Film 8')); // unrated film stayed out
});

test('film lists for two people with nothing alike: empty same / loved, all disagreement', () => {
  const your = [3, 3, 3, 3, 3, 3, 3, 3, 3, 3];
  const their = [1, 5, 1, 5, 1, 5, 1, 5, 1, 5];
  const r = T.compare(films(your), films(their));
  assert.equal(r.same.length, 0);
  assert.equal(r.loved.length, 0);
  assert.equal(r.disagreements.length, 10);
  assert.ok(r.disagreements.every(f => f.gap === 2));
});

test('half-star and one-star gaps are not disagreements; 1.5★ is the threshold', () => {
  const your =  [3, 3.5, 4, 2, 5, 1, 3, 4, 2.5, 3, 4];
  const their = [2.5, 2.5, 3, 2, 4, 1, 2, 4, 2.5, 3, 5]; // gaps: 0.5, 1, 1, 0, 1, 0, 1, 0, 0, 0, 1
  const r = T.compare(films(your), films(their));
  assert.equal(r.disagreementGap, 1.5);
  assert.equal(r.disagreements.length, 0);
  assert.equal(r.clash, null);
  assert.equal(r.same.length, 5); // films 3, 5, 7, 8, 9

  const one = T.compare(films([4, 3, 3, 3, 3, 3, 3, 3, 3, 3]), films([2.5, 3, 3, 3, 3, 3, 3, 3, 3, 3]));
  assert.equal(one.disagreements.length, 1);
  assert.equal(one.disagreements[0].gap, 1.5);
  assert.equal(one.clash.title, 'Film 0');
});

test('likes: both liked, one-sided likes and like overlap — and hearts feed the like component', () => {
  const mk = (id, rating, liked) => ({ id: String(id), rating, liked, slug: 'film-' + id, title: 'Film ' + id });
  const your =  [mk(0, 5, true), mk(1, 4, true), mk(2, 3, true), mk(3, 4, false), mk(4, 2, false), mk(5, null, true), mk(6, 3, false), mk(7, 5, true), mk(8, 2, false), mk(9, 3, false), mk(10, 4, false), mk(11, 5, false)];
  const their = [mk(0, 4.5, true), mk(1, 4, false), mk(2, 3, false), mk(3, 1, true), mk(4, 2, false), mk(5, 4, true), mk(6, 3, false), mk(7, 5, false), mk(8, 2, false), mk(9, 3, false), mk(10, 4, false), mk(11, 5, false)];
  const noLikes = list => list.map(f => ({ ...f, liked: false }));
  const r = T.compare(your, their);
  const plain = T.compare(noLikes(your), noLikes(their));

  // both liked: film 0 (rated by both) and film 5 (you left it unrated)
  assert.deepEqual(r.bothLiked.map(f => f.title), ['Film 0', 'Film 5']);
  assert.equal(r.bothLiked[0].your, 5);
  assert.equal(r.bothLiked[0].their, 4.5);
  assert.equal(r.bothLiked[1].your, null);
  assert.equal(r.bothLiked[1].their, 4);

  // one-sided: strongest combined rating first; likedBy says who pressed the heart
  assert.deepEqual(r.oneLiked.map(f => [f.title, f.likedBy]), [['Film 7', 'you'], ['Film 1', 'you'], ['Film 2', 'you'], ['Film 3', 'them']]);

  // 2 of the 6 films either of you liked were liked by both
  assert.equal(r.likedByEither, 6);
  close(r.likeOverlap, 2 / 6);

  // the 2x2 like table over the 12 shared watched films: 2 both, 3 you only, 1 them only, 6 neither
  close(r.likePhi, (2 * 6 - 3 * 1) / Math.sqrt(5 * 7 * 3 * 9));   // ~0.2928
  close(r.likes, (r.likePhi + 1) / 2);                               // ~0.6464
  assert.ok(r.range.low <= r.match && r.match <= r.range.high);

  // the rating components are the same with or without hearts...
  assert.equal(r.closeness, plain.closeness);
  assert.equal(r.pattern, plain.pattern);
  assert.equal(r.r, plain.r);
  assert.equal(plain.likes, null);        // nobody liked anything -> no like component
  assert.equal(plain.likePhi, null);
  // ...but the score is not: with no hearts the weights renormalise over closeness + pattern (91%);
  // adding a like component of 65% (only slightly better than chance) eases the blend to 87%
  assert.equal(plain.match, 91);
  assert.equal(r.match, 87);
  assert.ok(Math.abs(r.match - plain.match) <= 5, 'hearts move the score by about their weight, not more');
  assert.deepEqual(r.same.map(f => f.title), plain.same.map(f => f.title));
  assert.deepEqual(r.disagreements.map(f => f.title), plain.disagreements.map(f => f.title));
  assert.deepEqual(r.loved.map(f => f.title), plain.loved.map(f => f.title));
  assert.deepEqual(r.disagreements.map(f => f.title), ['Film 3']);
  // and with nobody liking anything there is no like overlap to report
  assert.equal(plain.likedByEither, 0);
  assert.equal(plain.likeOverlap, null);
});

test('likes: an unliked film is not counted, and likes on films only one of you watched are ignored', () => {
  const a = [{ id: '1', rating: 4, liked: true, slug: 'a', title: 'A' }, { id: '2', rating: 4, liked: true, slug: 'b', title: 'B' }];
  const b = [{ id: '1', rating: 4, liked: false, slug: 'a', title: 'A' }, { id: '3', rating: 5, liked: true, slug: 'c', title: 'C' }];
  const r = T.compare(a, b);
  assert.equal(r.bothLiked.length, 0);
  assert.deepEqual(r.oneLiked.map(f => [f.title, f.likedBy]), [['A', 'you']]);
  close(r.likeOverlap, 0);
});

test('low confidence flag for small samples', () => {
  const twelve = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 2, 3];
  assert.equal(T.compare(films(twelve), films(twelve)).lowConfidence, true);
  const thirty = Array.from({ length: 30 }, (_, i) => (i % 10) / 2 + 0.5);
  assert.equal(T.compare(films(thirty), films(thirty)).lowConfidence, false);
});

/* ---------- formatting ---------- */

test('stars formatting', () => {
  assert.equal(T.stars(5), '5★');
  assert.equal(T.stars(4.5), '4.5★');
  assert.equal(T.stars(4.0), '4★');
  assert.equal(T.stars(0.5), '0.5★');
});

test('ago formatting', () => {
  const now = 1_000_000_000_000;
  assert.equal(T.ago(now - 10_000, now), 'just now');
  assert.equal(T.ago(now - 5 * 60_000, now), '5 min ago');
  assert.equal(T.ago(now - 3 * 3600_000, now), '3 hours ago');
  assert.equal(T.ago(now - 3600_000, now), '1 hour ago');
  assert.equal(T.ago(now - 50 * 3600_000, now), '2 days ago');
});

/* ---------- parseFilmsPage (real Letterboxd markup) ---------- */

test('parses the real 2025 films grid (archived dave/films page)', () => {
  const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'dave-films-2025-10.html'), 'utf8');
  const { films, maxPage } = T.parseFilmsPage(html);
  assert.equal(films.length, 4, JSON.stringify(films, null, 1));
  const byId = Object.fromEntries(films.map(f => [f.id, f]));
  assert.deepEqual(Object.keys(byId).sort(), ['1119632', '1149140', '666286', '951277']);
  assert.equal(byId['951277'].rating, 4.5);
  assert.equal(byId['951277'].slug, 'one-battle-after-another');
  assert.equal(byId['951277'].title, 'One Battle After Another');
  assert.equal(byId['1149140'].rating, 3);
  assert.equal(byId['666286'].rating, 3);
  assert.equal(byId['1119632'].rating, null); // watched, not rated
  assert.equal(byId['1119632'].title, 'Piece By Piece');
  assert.equal(maxPage, 35); // paginate-pages: 2, 3, … 35
});

test('parses the older poster-container grid too', () => {
  const html = '<div class="poster-grid"><ul class="grid">' +
    '<li class="poster-container"><div class="poster film-poster" data-film-id="123" data-film-slug="old-film">' +
    '<img alt="Old Film"/></div><p class="poster-viewingdata"><span class="rating rated-10">x</span></p></li>' +
    '<li class="poster-container"><div class="poster film-poster" data-film-id="456" data-film-slug="other-film">' +
    '<img alt="Other Film"/></div><p class="poster-viewingdata"></p></li>' +
    '</ul></div>';
  const { films, maxPage } = T.parseFilmsPage(html);
  assert.equal(films.length, 2);
  assert.equal(films[0].rating, 5);
  assert.equal(films[0].title, 'Old Film');
  assert.equal(films[1].rating, null);
  assert.equal(maxPage, 1);
});

test('duplicate film ids collapse and keep the rated entry', () => {
  const html = '<ul>' +
    '<li class="griditem"><div data-film-id="9" data-item-slug="nine"><p class="poster-viewingdata"></p></div></li>' +
    '<li class="griditem"><div data-film-id="9" data-item-slug="nine"><p class="poster-viewingdata"><span class="rating rated-7"></span></p></div></li>' +
    '</ul>';
  const { films } = T.parseFilmsPage(html);
  assert.equal(films.length, 1);
  assert.equal(films[0].rating, 3.5);
});

test('a page with no film grid yields an empty list (the error path)', () => {
  const { films, maxPage } = T.parseFilmsPage('<html><body><form id="signin"></form></body></html>');
  assert.equal(films.length, 0);
  assert.equal(maxPage, 1);
});

test('describePage summarises a challenge / non-list page', () => {
  const d = T.describePage('<html><head><title>Just a moment...</title></head><body><script>var x = 1;</script><p>Checking your browser before accessing letterboxd.com</p></body></html>');
  assert.equal(d.title, 'Just a moment...');
  assert.equal(d.counts.filmIds, 0);
  assert.match(d.visibleText, /Checking your browser/);
  assert.equal(d.firstPoster, '');
  assert.equal(d.firstViewing, '');
});

test('describePage reports grid counts and the first poster markup for the real films page', () => {
  const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'dave-films-2025-10.html'), 'utf8');
  const d = T.describePage(html);
  assert.equal(d.counts.filmIds, 4);
  assert.equal(d.counts.itemUids, 4);
  assert.equal(d.counts.griditem, 4);
  assert.equal(d.counts.rating, 3);
  assert.ok(d.components.includes('LazyPoster'));
  assert.ok(d.firstPoster.includes('LazyPoster'));
  assert.ok(d.firstPoster.includes('data-film-id="951277"'));
  assert.ok(d.firstViewing.includes('poster-viewingdata'));
  assert.ok(d.firstViewing.includes('data-item-uid="film:951277"'));
});

test('parses the grid when data-film-id is gone and the id only exists as data-item-uid', () => {
  const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'dave-films-2025-10.html'), 'utf8')
    .replace(/ data-film-id="\d+"/g, '');
  const { films, maxPage } = T.parseFilmsPage(html);
  assert.equal(films.length, 4);
  const byId = Object.fromEntries(films.map(f => [f.id, f]));
  assert.equal(byId['951277'].rating, 4.5);
  assert.equal(byId['951277'].slug, 'one-battle-after-another');
  assert.equal(byId['951277'].title, 'One Battle After Another');
  assert.equal(byId['1119632'].rating, null);
  assert.equal(maxPage, 35);
});

test('parses the grid when no numeric id is present at all, falling back to the slug', () => {
  const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'dave-films-2025-10.html'), 'utf8')
    .replace(/ data-film-id="\d+"/g, '')
    .replace(/ data-item-uid="[^"]*"/g, '')
    .replace(/ data-postered-identifier='[^']*'/g, '');
  const { films } = T.parseFilmsPage(html);
  assert.equal(films.length, 4);
  const ids = films.map(f => f.id).sort();
  assert.deepEqual(ids, ['slug:after-the-hunt-2025', 'slug:one-battle-after-another', 'slug:piece-by-piece-2024', 'slug:the-thursday-murder-club']);
  assert.equal(films.find(f => f.id === 'slug:one-battle-after-another').rating, 4.5);
});

test('likes are parsed from the grid and "not-liked" classes are not mistaken for liked', () => {
  const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'dave-films-2025-10.html'), 'utf8');
  const byId = Object.fromEntries(T.parseFilmsPage(html).films.map(f => [f.id, f]));
  assert.equal(byId['951277'].liked, true);    // heart icon in the real fixture (rated 4.5)
  assert.equal(byId['1149140'].liked, false);  // rated, no heart
  assert.equal(byId['666286'].liked, false);   // rated, no heart
  assert.equal(byId['1119632'].liked, true);   // liked even though it was left unrated

  const two = '<div class="poster-grid"><ul>'
    + '<li class="griditem"><div class="react-component" data-component-class="LazyPoster" data-film-id="5" data-item-slug="a" data-item-name="A"><img alt="A"></div><p class="poster-viewingdata"><span class="like not-liked"></span></p></li>'
    + '<li class="griditem"><div class="react-component" data-component-class="LazyPoster" data-film-id="6" data-item-slug="b" data-item-name="B"><img alt="B"></div><p class="poster-viewingdata"><span class="like liked"></span></p></li>'
    + '</ul></div>';
  const films2 = T.parseFilmsPage(two).films;
  assert.equal(films2.find(f => f.id === '5').liked, false);
  assert.equal(films2.find(f => f.id === '6').liked, true);
});

test('filmUrl only links sane slugs', () => {
  assert.equal(T.filmUrl('the-godfather'), 'https://letterboxd.com/film/the-godfather/');
  assert.equal(T.filmUrl('a/b?c'), null);
  assert.equal(T.filmUrl(''), null);
});

test('avatar URLs are only accepted from Letterboxd or Gravatar over https', () => {
  assert.equal(T.safeAvatarUrl('https://a.ltrbxd.com/resized/avatar/upload/4/1/5/shard/avtr-0-80-0-80-crop.jpg?v=abc'), 'https://a.ltrbxd.com/resized/avatar/upload/4/1/5/shard/avtr-0-80-0-80-crop.jpg?v=abc');
  assert.equal(T.safeAvatarUrl('https://secure.gravatar.com/avatar/abc?size=220&amp;default=x'), 'https://secure.gravatar.com/avatar/abc?size=220&default=x');
  assert.equal(T.safeAvatarUrl('https://s.ltrbxd.com/static/img/avatar80-CTtJ8HSs.png'), 'https://s.ltrbxd.com/static/img/avatar80-CTtJ8HSs.png');
  assert.equal(T.safeAvatarUrl('http://a.ltrbxd.com/x.jpg'), '');               // not https
  assert.equal(T.safeAvatarUrl('https://evil.example/avatar.jpg'), '');          // other host
  assert.equal(T.safeAvatarUrl('https://evil-ltrbxd.com/avatar.jpg'), '');       // look-alike host
  assert.equal(T.safeAvatarUrl('javascript:alert(1)'), '');
  assert.equal(T.safeAvatarUrl(''), '');
  assert.equal(T.safeAvatarUrl(null), '');
});

test('parseProfileAvatar reads the header avatar from profile HTML, og:image as fallback', () => {
  // shaped like the archived letterboxd.com/dave/ page (Oct 2025)
  const html = '<html><head><meta property="og:image" content="https://secure.gravatar.com/avatar/abc?rating=PG&amp;size=1000&amp;default=x">'
    + '<meta name="twitter:image" content="https://a.ltrbxd.com/resized/alternative-backdrop/1/tmdb/x-1200-1200-675-675-crop-000000.jpg"></head><body>'
    + '<div class="profile-summary js-profile-summary -pending"><div class="profile-avatar"><span class="avatar -a110 -large">'
    + '<img src="https://secure.gravatar.com/avatar/abc?rating=PG&amp;size=220&amp;default=https%3A%2F%2Fs.ltrbxd.com%2Fstatic%2Fimg%2Favatar220.png" alt="Dave Vis" width="110" height="110" />'
    + '<a id="avatar-zoom" href="#avatar-large"></a></span></div></div></body></html>';
  assert.equal(T.parseProfileAvatar(html), 'https://secure.gravatar.com/avatar/abc?rating=PG&size=220&default=https%3A%2F%2Fs.ltrbxd.com%2Fstatic%2Fimg%2Favatar220.png');

  const uploaded = '<div class="profile-summary"><div class="profile-avatar extra"><span class="avatar"><img src="https://a.ltrbxd.com/resized/avatar/upload/4/1/5/shard/avtr-0-110-0-110-crop.jpg?v=1" alt="Someone"></span></div></div>';
  assert.equal(T.parseProfileAvatar(uploaded), 'https://a.ltrbxd.com/resized/avatar/upload/4/1/5/shard/avtr-0-110-0-110-crop.jpg?v=1');

  const ogOnly = '<html><head><meta content="https://s.ltrbxd.com/static/img/avatar220.png" property="og:image"></head><body></body></html>';
  assert.equal(T.parseProfileAvatar(ogOnly), 'https://s.ltrbxd.com/static/img/avatar220.png');

  assert.equal(T.parseProfileAvatar('<html><head><title>Just a moment...</title></head><body>challenge</body></html>'), '');
});

test('avatarFromDocument prefers the profile header avatar already on the page', () => {
  const withAvatar = new DOMParser().parseFromString('<div class="profile-avatar"><span class="avatar"><img src="https://a.ltrbxd.com/resized/avatar/upload/4/1/5/shard/avtr-0-80-0-80-crop.jpg?v=6ac"></span></div>', 'text/html');
  assert.equal(T.avatarFromDocument(withAvatar), 'https://a.ltrbxd.com/resized/avatar/upload/4/1/5/shard/avtr-0-80-0-80-crop.jpg?v=6ac');

  const ogOnly = new DOMParser().parseFromString('<html><head><meta property="og:image" content="https://secure.gravatar.com/avatar/abc?size=1000"></head><body></body></html>', 'text/html');
  assert.equal(T.avatarFromDocument(ogOnly), 'https://secure.gravatar.com/avatar/abc?size=1000');

  assert.equal(T.avatarFromDocument(new DOMParser().parseFromString('<html><body>nothing</body></html>', 'text/html')), '');
  assert.equal(T.avatarFromDocument(null), '');
});

console.log('\n' + passed + ' tests passed' + (process.exitCode ? ' (with failures above)' : ''));
