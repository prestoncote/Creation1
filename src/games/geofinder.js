import { setup, hud, results } from '../lib/game.js';
import { createMap } from '../lib/map.js';
import { PLACES } from '../data/places.js';
import { wikiSummary } from '../lib/news.js';
import { h, esc, shuffle, haversine, dayKey, seeded, toast } from '../lib/util.js';
import { store } from '../lib/store.js';
import { dailyBoard } from '../lib/leaderboard.js';

const ROUNDS = 5;
const MAX_PTS = 5000;
/** Full marks within 25 km, then points fall off smoothly with distance. */
export const scoreFor = (km) => (km <= 25 ? MAX_PTS : Math.round(MAX_PTS * Math.exp(-(km - 25) / 1500)));

// Pick a usable photo URL from a Wikipedia page summary (skips maps, logos and other SVGs).
function photoOf(s) {
  const o = s?.originalimage, t = s?.thumbnail;
  if (!o && !t) return null;
  if (/\.svg/i.test(o?.source || t?.source || '')) return null;
  if (o && o.width <= 1600) return o.source;
  if (t) return t.source.replace(/\/\d+px-/, '/1280px-');
  return o.source;
}
const preload = (src) =>
  new Promise((res) => {
    const img = new Image();
    img.onload = () => res(true);
    img.onerror = () => res(false);
    img.src = src;
  });

export async function play(root, meta) {
  const today = dayKey();
  const dailyDone = store.get().daily['geo:' + today];
  const cfg = await setup(
    root,
    meta,
    [
      {
        key: 'mode',
        label: 'Photos',
        options: [
          { value: 'daily', label: `Daily challenge${dailyDone ? ' ✓' : ''}` },
          { value: 'mixed', label: 'Everything' },
          { value: 'landmark', label: 'Landmarks' },
          { value: 'nature', label: 'Nature' },
          { value: 'city', label: 'Towns & cities' },
        ],
        default: dailyDone ? 'mixed' : 'daily',
      },
    ],
    { region: false }
  );

  root.innerHTML = '<div class="loading">Finding photos from around the world…</div>';
  let candidates;
  if (cfg.mode === 'daily') {
    const r = seeded('geo:' + today);
    const a = [...PLACES];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    candidates = a;
  } else candidates = shuffle(cfg.mode === 'mixed' ? PLACES : PLACES.filter((p) => p.cat === cfg.mode));

  // Load extra candidates so a missing photo doesn't leave us short.
  const rounds = [];
  for (let i = 0; i < candidates.length && rounds.length < ROUNDS; i += ROUNDS + 3) {
    const batch = candidates.slice(i, i + ROUNDS + 3);
    const loaded = await Promise.all(
      batch.map(async (p) => {
        const s = await wikiSummary(p.t);
        const src = photoOf(s);
        return src && (await preload(src)) ? { ...p, src, name: s.title || p.t, extract: s.extract || '', url: s.content_urls?.desktop?.page } : null;
      })
    );
    for (const x of loaded) if (x && rounds.length < ROUNDS) rounds.push(x);
    if (i === 0 && !loaded.some(Boolean)) break; // Wikipedia unreachable: stop trying
  }
  if (rounds.length < ROUNDS) {
    root.innerHTML = `<section class="card center-card"><div class="game-emoji big">📷</div><h2>Photos couldn’t load</h2>
      <p class="muted">Geo Finder gets its photos from Wikipedia, which didn’t respond. Check your internet connection and try again.</p>
      <div class="row center"><button class="btn primary retry">Try again</button><a class="btn" href="#/games">Other games</a></div></section>`;
    root.querySelector('.retry').onclick = () => play(root, meta);
    return;
  }

  root.innerHTML = '';
  const update = hud(root, { ...meta, title: cfg.mode === 'daily' ? `${meta.title} · Daily ${today}` : meta.title });
  const el = h(`<div class="gf">
    <figure class="gf-photo card"><img alt="Mystery location"><figcaption class="muted small">Where in the world was this photo taken? Click the map to place your guess.</figcaption></figure>
    <div class="gf-side">
      <div class="map-box gf-map"></div>
      <div class="gf-bar"><span class="gf-hint muted">Click the map to drop a pin</span><button class="btn primary gf-guess" disabled>Lock in guess</button></div>
      <div class="gf-result"></div>
    </div>
  </div>`);
  root.appendChild(el);
  const img = el.querySelector('.gf-photo img');
  const guessBtn = el.querySelector('.gf-guess');
  const resultEl = el.querySelector('.gf-result');
  let guess = null, locked = false, round = 0, total = 0;
  const review = [];

  const map = await createMap(el.querySelector('.gf-map'), {
    tooltip: false,
    dots: () => false,
    onMapClick: (ll) => {
      if (locked) return;
      guess = ll;
      map.clearOverlay();
      map.point(ll[0], ll[1], { r: 6, cls: 'guess-pin' });
      guessBtn.disabled = false;
      el.querySelector('.gf-hint').textContent = 'Happy with that? Lock it in, or click again to move your pin.';
    },
  });

  function show() {
    const p = rounds[round];
    locked = false;
    guess = null;
    map.clearOverlay();
    map.reset();
    img.src = p.src;
    img.alt = 'Mystery location';
    resultEl.innerHTML = '';
    guessBtn.disabled = true;
    guessBtn.hidden = false;
    el.querySelector('.gf-hint').textContent = 'Click the map to drop a pin';
    update({ q: round + 1, total: ROUNDS, score: total });
  }

  guessBtn.onclick = () => {
    if (!guess || locked) return;
    locked = true;
    const p = rounds[round];
    const km = haversine(guess, [p.la, p.lo]);
    const pts = scoreFor(km);
    total += pts;
    map.line(guess, [p.la, p.lo], 'gf-line');
    map.point(p.la, p.lo, { r: 7, cls: 'answer-pin', tip: p.name });
    map.fitPoints([guess, [p.la, p.lo]], 5);
    review.push({ ok: pts >= 2500, html: `${esc(p.name)}: ${Math.round(km).toLocaleString()} km off, ${pts.toLocaleString()} pts` });
    update({ score: total });
    guessBtn.hidden = true;
    el.querySelector('.gf-hint').textContent = '';
    const blurb = p.extract.split(/(?<=\.)\s/)[0] || '';
    resultEl.innerHTML = `<div class="card gf-reveal">
      <div class="gf-pts ${pts >= 4000 ? 'good' : pts >= 1500 ? '' : 'bad'}">+${pts.toLocaleString()}</div>
      <div><b>${esc(p.name)}</b><div class="muted small">${km < 1 ? 'Spot on!' : `${Math.round(km).toLocaleString()} km away`}</div>
      ${blurb ? `<p class="small">${esc(blurb)}</p>` : ''}
      <p class="muted small">Photo: ${p.url && /^https:\/\//.test(p.url) ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">Wikipedia</a>` : 'Wikipedia'} (Wikimedia Commons)</p></div>
      <button class="btn primary gf-next">${round + 1 < ROUNDS ? 'Next photo →' : 'See results'}</button>
    </div>`;
    resultEl.querySelector('.gf-next').onclick = next;
    resultEl.querySelector('.gf-next').focus();
  };

  function next() {
    round++;
    if (round < ROUNDS) return show();
    const isDaily = cfg.mode === 'daily';
    const firstDaily = isDaily && !store.get().daily['geo:' + today];
    if (isDaily) {
      store.get().daily['geo:' + today] = { done: true, score: total };
      store.save();
    }
    results(root, {
      meta,
      score: total,
      max: ROUNDS * MAX_PTS,
      xpPer: 0.01,
      // Ranked: "Everything" mode, and the first attempt at each day's challenge.
      board: cfg.mode === 'mixed' ? 'geofinder' : firstDaily ? dailyBoard(today).replace('compass', 'geofinder') : null,
      summary: isDaily && !firstDaily ? 'You already played today’s challenge, so this replay doesn’t count for the daily leaderboard.' : 'Up to 5,000 points per photo. Closer guesses score more.',
      review,
      onReplay: () => play(root, meta),
    });
  }

  show();
  if (cfg.mode === 'daily' && dailyDone) toast('Replay of today’s challenge (not ranked)');
}
