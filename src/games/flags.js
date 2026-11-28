import { setup, hud, mcq, results } from '../lib/game.js';
import { pool, flagUrl, COUNTRIES } from '../data/countries.js';
import { esc, sample, choices } from '../lib/util.js';

export async function play(root, meta) {
  const cfg = await setup(root, meta, [
    { key: 'mode', label: 'Mode', options: [{ value: 'f2c', label: 'Flag → Country' }, { value: 'c2f', label: 'Country → Flag' }] },
    { key: 'n', label: 'Questions', options: [{ value: '10', label: '10' }, { value: '20', label: '20' }, { value: '40', label: '40' }] },
  ]);
  const list = pool(cfg.region);
  const qs = sample(list, Math.min(+cfg.n, list.length));
  root.innerHTML = '';
  const update = hud(root, meta);
  const stage = document.createElement('div');
  stage.className = 'stage';
  root.appendChild(stage);
  let score = 0;
  const review = [];
  const img = (c, cls = 'flag-img') => `<img class="${cls}" src="${flagUrl(c, 640)}" alt="Flag" loading="eager" onerror="this.outerHTML='<span class=&quot;flag-emoji&quot;>${c.flag}</span>'">`;
  for (let i = 0; i < qs.length; i++) {
    const c = qs[i];
    update({ q: i + 1, total: qs.length, score });
    const opts = choices(c, list.length >= 4 ? list : COUNTRIES);
    const ok = await mcq(stage, {
      prompt: cfg.mode === 'f2c' ? `<div class="flag-frame">${img(c)}</div><p>Which country flies this flag?</p>` : `<h2>${esc(c.name)}</h2><p>Which is its flag?</p>`,
      options: opts.map((o) => ({ html: cfg.mode === 'f2c' ? esc(o.name) : img(o, 'flag-opt'), correct: o.id === c.id })),
      explain: `${c.flag} <b>${esc(c.name)}</b> — capital ${esc(c.capital[0] || '—')}, ${esc(c.subregion || c.region)}.`,
    });
    if (ok) score++;
    review.push({ ok, html: `${c.flag} ${esc(c.name)}` });
  }
  results(root, { meta, board: cfg.region === 'World' && cfg.n === '20' && cfg.mode === 'f2c' ? 'flags' : null, score, max: qs.length, xpPer: 10, review, onReplay: () => play(root, meta) });
}
