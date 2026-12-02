import { setup, hud, results } from '../lib/game.js';
import { EVENTS } from '../data/events.js';
import { h, esc, sample } from '../lib/util.js';

const ROUNDS = 10;
const MIN_Y = -800, MAX_Y = 2026;
// Slider is piecewise so recent centuries (where most events are) get more room.
const SEG = [[-800, 1000, 0, 300], [1000, 1800, 300, 600], [1800, 2026, 600, 1000]];
const toPos = (y) => { for (const [a, b, p, q] of SEG) if (y <= b) return p + ((y - a) / (b - a)) * (q - p); return 1000; };
const toYear = (v) => { for (const [a, b, p, q] of SEG) if (v <= q) return Math.round(a + ((v - p) / (q - p)) * (b - a)); return MAX_Y; };
const fmt = (y) => (y < 0 ? `${-y} BC` : y === 0 ? '1 BC' : `${y}`);

/** Points shrink with the size of the miss, judged relative to how long ago the event was. */
export function points(guess, actual) {
  const diff = Math.abs(guess - actual);
  const scale = Math.max(6, (2026 - actual) / 10);
  return Math.round(1000 * Math.exp(-diff / scale));
}

export async function play(root, meta) {
  const cfg = await setup(
    root,
    meta,
    [{ key: 'era', label: 'Events from', options: [{ value: 'all', label: 'All of history' }, { value: 'old', label: 'Before 1500' }, { value: 'mid', label: '1500–1899' }, { value: 'new', label: '1900 onwards' }], default: 'all' }],
    { region: false }
  );
  const pool = EVENTS.filter((e) => cfg.era === 'all' || (cfg.era === 'old' ? e.y < 1500 : cfg.era === 'mid' ? e.y >= 1500 && e.y < 1900 : e.y >= 1900));
  const qs = sample(pool, Math.min(ROUNDS, pool.length));
  root.innerHTML = '';
  const update = hud(root, meta);
  const stage = h('<div class="stage"></div>');
  root.appendChild(stage);
  let score = 0;
  const review = [];
  for (let i = 0; i < qs.length; i++) {
    update({ q: i + 1, total: qs.length, score });
    const pts = await round(stage, qs[i]);
    score += pts;
    review.push({ ok: pts >= 500, html: `${esc(qs[i].e)} — <b>${fmt(qs[i].y)}</b> (+${pts})` });
  }
  results(root, {
    meta,
    score,
    max: qs.length * 1000,
    xpPer: 0.05,
    board: cfg.era === 'all' ? 'timemachine' : null,
    summary: 'Up to 1,000 points per event. For ancient events you can be further off and still score well.',
    review,
    onReplay: () => play(root, meta),
  });
}

function round(stage, ev) {
  let year = 1500;
  stage.innerHTML = '';
  const el = h(`<div class="mcq tm">
    <div class="mcq-prompt"><div class="chip">📍 ${esc(ev.w)}</div><h2>${esc(ev.e)}</h2><p>In what year did this happen?</p></div>
    <div class="tm-year"><button class="btn ghost tm-step" data-d="-10" aria-label="10 years earlier">−10</button><button class="btn ghost tm-step" data-d="-1" aria-label="1 year earlier">−1</button>
      <output class="tm-out" aria-live="polite"></output>
      <button class="btn ghost tm-step" data-d="1" aria-label="1 year later">+1</button><button class="btn ghost tm-step" data-d="10" aria-label="10 years later">+10</button></div>
    <input class="tm-range" id="tm-range" type="range" min="0" max="1000" step="1" aria-label="Year">
    <div class="tm-ticks muted small"><span>800 BC</span><span>AD 1000</span><span>1800</span><span>Today</span></div>
    <div class="row center"><input class="tm-type" id="tm-type" type="number" min="${MIN_Y}" max="${MAX_Y}" aria-label="Type a year (negative for BC)" placeholder="or type a year"><button class="btn primary tm-go">Lock in year</button></div>
    <div class="mcq-feedback"></div>
  </div>`);
  stage.appendChild(el);
  const out = el.querySelector('.tm-out'), range = el.querySelector('.tm-range'), typed = el.querySelector('.tm-type');
  const set = (y, fromRange = false) => {
    year = Math.max(MIN_Y, Math.min(MAX_Y, Math.round(y)));
    out.textContent = fmt(year);
    if (!fromRange) range.value = toPos(year);
  };
  set(year);
  range.oninput = () => set(toYear(+range.value), true);
  typed.oninput = () => typed.value !== '' && set(+typed.value);
  el.querySelectorAll('.tm-step').forEach((b) => (b.onclick = () => set(year + +b.dataset.d)));
  return new Promise((resolve) => {
    el.querySelector('.tm-go').onclick = () => {
      el.querySelectorAll('button, input').forEach((x) => (x.disabled = true));
      const pts = points(year, ev.y);
      const diff = Math.abs(year - ev.y);
      el.querySelector('.mcq-feedback').innerHTML = `<div class="${pts >= 700 ? 'good' : pts >= 300 ? '' : 'bad'} tm-pts">+${pts}</div>
        <p>It happened in <b>${fmt(ev.y)}</b>. ${diff === 0 ? 'Exactly right!' : `You were ${diff} year${diff === 1 ? '' : 's'} off.`}</p>
        <p class="muted">${esc(ev.d)}</p><button class="btn primary next">Next →</button>`;
      const n = el.querySelector('.next');
      n.disabled = false;
      n.focus();
      n.onclick = () => resolve(pts);
    };
  });
}
