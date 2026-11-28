import { setup, hud, mcq, results } from '../lib/game.js';
import { createMap } from '../lib/map.js';
import { pool, BY_ID, COUNTRIES } from '../data/countries.js';
import { h, esc, sample, shuffle } from '../lib/util.js';

export async function play(root, meta) {
  const cfg = await setup(root, meta, [{ key: 'n', label: 'Questions', options: [{ value: '10', label: '10' }, { value: '20', label: '20' }] }]);
  const list = pool(cfg.region).filter((c) => c.borders.some((b) => BY_ID[b]));
  const qs = sample(list, Math.min(+cfg.n, list.length));
  root.innerHTML = '';
  const update = hud(root, meta);
  const wrap = h(`<div class="split"><div class="stage"></div><div class="map-box"></div></div>`);
  root.appendChild(wrap);
  const stage = wrap.querySelector('.stage');
  const map = await createMap(wrap.querySelector('.map-box'), { tooltip: true });
  let score = 0;
  const review = [];
  for (let i = 0; i < qs.length; i++) {
    const c = qs[i];
    update({ q: i + 1, total: qs.length, score });
    map.clear('target');
    map.clear('neighbor');
    map.clear('found-1');
    map.setClass(c.id, 'target');
    map.zoomTo(c.id, 4);
    const neighbours = c.borders.map((b) => BY_ID[b]).filter(Boolean);
    const answer = sample(neighbours, 1)[0];
    // Wrong options: nearby-ish countries (same continent) that don't border it.
    const nonB = COUNTRIES.filter((x) => x.id !== c.id && !c.borders.includes(x.id));
    const near = nonB.filter((x) => x.continent === c.continent);
    const wrong = sample(near.length >= 3 ? near : nonB, 3);
    const opts = shuffle([answer, ...wrong]);
    const ok = await mcq(stage, {
      prompt: `<div class="flag-emoji xl">${c.flag}</div><h2>${esc(c.name)}</h2><p>Which of these countries shares a land border with it?</p>`,
      options: opts.map((o) => ({ html: `${o.flag} ${esc(o.name)}`, correct: o.id === answer.id })),
      onAnswer: () => {
        neighbours.forEach((n) => map.setClass(n.id, 'neighbor'));
        map.setClass(answer.id, 'found-1');
      },
      explain: `${esc(c.name)} borders ${neighbours.length} ${neighbours.length === 1 ? 'country' : 'countries'}: ${neighbours.map((n) => esc(n.name)).join(', ')}.`,
    });
    if (ok) score++;
    review.push({ ok, html: `${c.flag} ${esc(c.name)} ↔ ${answer.flag} ${esc(answer.name)}` });
  }
  results(root, { meta, board: cfg.region === 'World' && cfg.n === '20' ? 'borders' : null, score, max: qs.length, xpPer: 12, review, onReplay: () => play(root, meta) });
}
