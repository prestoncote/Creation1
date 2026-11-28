import { setup, hud, results } from '../lib/game.js';
import { createMap } from '../lib/map.js';
import { pool } from '../data/countries.js';
import { h, esc, sample } from '../lib/util.js';

export async function play(root, meta) {
  const cfg = await setup(root, meta, [
    { key: 'n', label: 'Rounds', options: [{ value: '10', label: '10' }, { value: '20', label: '20' }, { value: 'all', label: 'All' }], default: '10' },
  ]);
  root.innerHTML = '';
  const update = hud(root, meta);
  const prompt = h(`<div class="map-prompt"><span class="muted">Find</span> <b class="target">…</b> <span class="tries"></span></div>`);
  root.appendChild(prompt);
  const mapEl = h(`<div class="map-box tall"></div>`);
  root.appendChild(mapEl);

  const map = await createMap(mapEl, { tooltip: false, onClick: (c) => handle(c) });
  const candidates = pool(cfg.region).filter((c) => map.has(c.id));
  const qs = cfg.n === 'all' ? sample(candidates, candidates.length) : sample(candidates, +cfg.n);
  if (cfg.region !== 'World') map.zoomTo(regionAnchor(cfg.region), 3);

  let i = 0, score = 0, tries = 0, locked = false;
  const review = [];
  const show = () => {
    const c = qs[i];
    tries = 0;
    locked = false;
    prompt.querySelector('.target').textContent = c.name;
    prompt.querySelector('.tries').textContent = '●●●';
    update({ q: i + 1, total: qs.length, score });
  };
  function handle(c) {
    if (locked || !c) return;
    const target = qs[i];
    if (c.id === target.id) {
      const pts = [3, 2, 1][tries];
      score += pts;
      map.setClass(c.id, ['found-1', 'found-2', 'found-3'][tries]);
      review.push({ ok: true, html: `${target.flag} ${esc(target.name)} (+${pts})` });
      advance(500);
    } else {
      tries++;
      map.setClass(c.id, 'flash-wrong');
      setTimeout(() => map.setClass(c.id, 'flash-wrong', false), 700);
      prompt.querySelector('.tries').textContent = '●'.repeat(3 - tries) + '○'.repeat(tries) + ` — that was ${c.name}`;
      if (tries >= 3) {
        map.setClass(target.id, 'missed');
        map.zoomTo(target.id, 6);
        review.push({ ok: false, html: `${target.flag} ${esc(target.name)}` });
        advance(1800, true);
      }
    }
  }
  function advance(ms, resetZoom) {
    locked = true;
    setTimeout(() => {
      i++;
      if (resetZoom) cfg.region === 'World' ? map.reset() : map.zoomTo(regionAnchor(cfg.region), 3);
      if (i >= qs.length) return finish();
      show();
    }, ms);
  }
  const finish = () =>
    results(root, { meta, board: cfg.region === 'World' && cfg.n === '20' ? 'pinpoint' : null, score, max: qs.length * 3, xpPer: 4, summary: '3 points for a first-try find, 2 for second, 1 for third.', review, onReplay: () => play(root, meta) });
  show();
}

// A representative country to centre the map on for each region.
function regionAnchor(r) {
  return { Africa: 'CAF', Asia: 'CHN', Europe: 'POL', 'North America': 'USA', 'South America': 'BOL', Oceania: 'AUS' }[r];
}
