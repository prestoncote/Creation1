import { setup, hud, results } from '../lib/game.js';
import { pool, fmtPop, fmtArea } from '../data/countries.js';
import { h, esc, sample, pick } from '../lib/util.js';

const ROUNDS = 10;
const STATS = {
  population: { q: 'How many people live in', unit: 'people', min: 1e4, max: 2e9, get: (c) => c.population * 1e6, fmt: (v) => fmtPop(v / 1e6) },
  area: { q: 'How big is', unit: 'km²', min: 1, max: 2e7, get: (c) => c.area, fmt: fmtArea },
};
/** 1,000 points for an exact answer, falling to 0 when you are off by a factor of 10. */
export const points = (guess, actual) => Math.round(1000 * Math.max(0, 1 - Math.abs(Math.log10(guess / actual))));
const short = (v) => (v >= 1e9 ? (v / 1e9).toFixed(2) + ' billion' : v >= 1e6 ? (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + ' million' : v >= 1e3 ? Math.round(v / 1e3).toLocaleString() + ' thousand' : Math.round(v).toLocaleString());

export async function play(root, meta) {
  const cfg = await setup(root, meta, [
    { key: 'stat', label: 'Estimate', options: [{ value: 'mixed', label: 'Mixed' }, { value: 'population', label: 'Population' }, { value: 'area', label: 'Area' }], default: 'mixed' },
  ]);
  const list = pool(cfg.region).filter((c) => c.independent && c.population != null && c.area > 0);
  const qs = sample(list, Math.min(ROUNDS, list.length));
  root.innerHTML = '';
  const update = hud(root, meta);
  const stage = h('<div class="stage"></div>');
  root.appendChild(stage);
  let score = 0;
  const review = [];
  for (let i = 0; i < qs.length; i++) {
    update({ q: i + 1, total: qs.length, score });
    const S = STATS[cfg.stat === 'mixed' ? pick(Object.keys(STATS)) : cfg.stat];
    const r = await round(stage, qs[i], S);
    score += r.pts;
    review.push({ ok: r.pts >= 600, html: `${esc(qs[i].name)}: you said ${short(r.guess)}, actual ${S.fmt(S.get(qs[i]))} (+${r.pts})` });
  }
  results(root, {
    meta,
    score,
    max: qs.length * 1000,
    xpPer: 0.05,
    board: cfg.region === 'World' && cfg.stat === 'mixed' ? 'ballpark' : null,
    summary: 'Up to 1,000 points each. Within a factor of 2 still earns about 700.',
    review,
    onReplay: () => play(root, meta),
  });
}

function round(stage, c, S) {
  const lo = Math.log10(S.min), hi = Math.log10(S.max);
  let guess = 10 ** ((lo + hi) / 2);
  stage.innerHTML = '';
  const el = h(`<div class="mcq bp">
    <div class="mcq-prompt"><div class="flag-emoji xl">${c.flag}</div><h2>${S.q} ${esc(c.name)}?</h2><p class="muted">${esc(c.subregion || c.continent)}${S.unit === 'people' ? '' : ' · area in square kilometres'}</p></div>
    <output class="bp-out" aria-live="polite"></output>
    <input class="bp-range" id="bp-range" type="range" min="0" max="1000" step="1" aria-label="Your estimate">
    <div class="tm-ticks muted small"><span>${short(S.min)}</span><span>${short(10 ** ((lo + hi) / 2))}</span><span>${short(S.max)}</span></div>
    <div class="row center"><button class="btn primary bp-go">Lock in estimate</button></div>
    <div class="mcq-feedback"></div></div>`);
  stage.appendChild(el);
  const out = el.querySelector('.bp-out'), range = el.querySelector('.bp-range');
  const set = () => {
    guess = 10 ** (lo + (+range.value / 1000) * (hi - lo));
    out.textContent = `${short(guess)} ${S.unit}`;
  };
  range.value = 500;
  set();
  range.oninput = set;
  return new Promise((resolve) => {
    el.querySelector('.bp-go').onclick = () => {
      range.disabled = true;
      el.querySelector('.bp-go').disabled = true;
      const actual = S.get(c);
      const pts = points(guess, actual);
      const ratio = guess > actual ? guess / actual : actual / guess;
      el.querySelector('.mcq-feedback').innerHTML = `<div class="${pts >= 700 ? 'good' : pts >= 300 ? '' : 'bad'} tm-pts">+${pts}</div>
        <p>Actual: <b>${S.fmt(actual)}</b>${S.unit === 'km²' ? '' : ''}. You were ${ratio < 1.05 ? 'almost exactly right' : `${guess > actual ? 'over' : 'under'} by ${ratio.toFixed(1)}×`}.</p>
        <button class="btn primary next">Next →</button>`;
      const n = el.querySelector('.next');
      n.focus();
      n.onclick = () => resolve({ pts, guess });
    };
  });
}
