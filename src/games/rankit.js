import { setup, hud, results } from '../lib/game.js';
import { pool, fmtPop, fmtArea } from '../data/countries.js';
import { h, esc, sample, pick } from '../lib/util.js';

const ROUNDS = 8;
const STATS = {
  population: { label: 'population', get: (c) => c.population, fmt: fmtPop },
  area: { label: 'area', get: (c) => c.area, fmt: fmtArea },
  density: { label: 'population density', get: (c) => (c.population * 1e6) / c.area, fmt: (v) => `${Math.round(v).toLocaleString()} people/km²` },
};

export async function play(root, meta) {
  const cfg = await setup(root, meta, [
    { key: 'stat', label: 'Rank by', options: [{ value: 'mixed', label: 'Mixed' }, { value: 'population', label: 'Population' }, { value: 'area', label: 'Area' }, { value: 'density', label: 'Density' }], default: 'mixed' },
  ]);
  const list = pool(cfg.region).filter((c) => c.independent && c.population != null && c.area > 0);
  root.innerHTML = '';
  const update = hud(root, meta);
  const stage = h('<div class="stage"></div>');
  root.appendChild(stage);
  let score = 0;
  const review = [];
  for (let i = 0; i < ROUNDS; i++) {
    update({ q: i + 1, total: ROUNDS, score });
    const key = cfg.stat === 'mixed' ? pick(Object.keys(STATS)) : cfg.stat;
    const four = sample(list, 4);
    const pts = await round(stage, four, STATS[key]);
    score += pts;
    review.push({ ok: pts === 125, html: `${STATS[key].label}: ${[...four].sort((a, b) => STATS[key].get(b) - STATS[key].get(a)).map((c) => esc(c.name)).join(' › ')}` });
  }
  results(root, {
    meta,
    score,
    max: ROUNDS * 125,
    xpPer: 0.1,
    board: cfg.region === 'World' && cfg.stat === 'mixed' ? 'rankit' : null,
    summary: '25 points for each country in the right place, plus a 25-point bonus for a perfect order.',
    review,
    onReplay: () => play(root, meta),
  });
}

function round(stage, four, S) {
  const order = [];
  stage.innerHTML = '';
  const el = h(`<div class="mcq rankit">
    <div class="mcq-prompt"><h2>Rank by ${esc(S.label)}</h2><p>Tap the countries from <b>largest</b> to <b>smallest</b>.</p></div>
    <div class="rank-opts">${four.map((c, i) => `<button class="opt rank-opt" data-i="${i}"><span class="rank-n"></span><span class="flag-emoji">${c.flag}</span><span>${esc(c.name)}</span><span class="rank-val muted small"></span></button>`).join('')}</div>
    <div class="row center"><button class="btn ghost rank-reset">Start over</button><button class="btn primary rank-go" disabled>Check order</button></div>
    <div class="mcq-feedback"></div></div>`);
  stage.appendChild(el);
  const btns = [...el.querySelectorAll('.rank-opt')];
  const paint = () => {
    btns.forEach((b, i) => {
      const pos = order.indexOf(i);
      b.querySelector('.rank-n').textContent = pos >= 0 ? pos + 1 : '';
      b.classList.toggle('picked', pos >= 0);
    });
    el.querySelector('.rank-go').disabled = order.length < 4;
  };
  btns.forEach((b, i) => (b.onclick = () => { if (!order.includes(i)) { order.push(i); if (order.length === 3) order.push([0, 1, 2, 3].find((x) => !order.includes(x))); paint(); } }));
  el.querySelector('.rank-reset').onclick = () => { order.length = 0; paint(); };
  return new Promise((resolve) => {
    el.querySelector('.rank-go').onclick = () => {
      const correct = [0, 1, 2, 3].sort((a, b) => S.get(four[b]) - S.get(four[a]));
      let right = 0;
      btns.forEach((b, i) => {
        b.disabled = true;
        const ok = order.indexOf(i) === correct.indexOf(i);
        if (ok) right++;
        b.classList.remove('picked');
        b.classList.add(ok ? 'right' : 'wrong');
        b.querySelector('.rank-val').textContent = `#${correct.indexOf(i) + 1} · ${S.fmt(S.get(four[i]))}`;
      });
      el.querySelectorAll('.rank-reset, .rank-go').forEach((x) => (x.disabled = true));
      const pts = right * 25 + (right === 4 ? 25 : 0);
      el.querySelector('.mcq-feedback').innerHTML = `<div class="${right === 4 ? 'good' : right >= 2 ? '' : 'bad'}">${right === 4 ? 'Perfect order! ' : ''}${right}/4 in the right place · +${pts}</div><button class="btn primary next">Next →</button>`;
      const n = el.querySelector('.next');
      n.focus();
      n.onclick = () => resolve(pts);
    };
  });
}
