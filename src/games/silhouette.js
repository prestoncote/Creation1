import { setup, hud, mcq, results } from '../lib/game.js';
import { loadWorld } from '../lib/map.js';
import { pool } from '../data/countries.js';
import { esc, sample, choices } from '../lib/util.js';
import { silhouetteSVG } from '../lib/shapes.js';

export async function play(root, meta) {
  const cfg = await setup(root, meta, [
    { key: 'n', label: 'Questions', options: [{ value: '10', label: '10' }, { value: '20', label: '20' }] },
    { key: 'diff', label: 'Difficulty', options: [{ value: 'easy', label: 'Larger countries' }, { value: 'all', label: 'Everything' }] },
  ]);
  root.innerHTML = '<div class="loading">Loading shapes…</div>';
  const { features } = await loadWorld();
  const featById = {};
  for (const f of features) if (f.country) featById[f.country.id] = f;
  let list = pool(cfg.region).filter((c) => featById[c.id] && c.area > 5000);
  if (cfg.diff === 'easy') list = list.filter((c) => c.area > 60000);
  const qs = sample(list, Math.min(+cfg.n, list.length));
  root.innerHTML = '';
  const update = hud(root, meta);
  const stage = document.createElement('div');
  stage.className = 'stage';
  root.appendChild(stage);
  let score = 0;
  const review = [];
  for (let i = 0; i < qs.length; i++) {
    const c = qs[i];
    update({ q: i + 1, total: qs.length, score });
    // Distractors from the same continent where possible make it a real test.
    const sameCont = list.filter((x) => x.continent === c.continent);
    const ok = await mcq(stage, {
      prompt: `<div class="sil-frame">${silhouetteSVG(featById[c.id])}</div><p>Whose outline is this?</p>`,
      options: choices(c, sameCont.length >= 4 ? sameCont : list).map((o) => ({ html: esc(o.name), correct: o.id === c.id })),
      explain: `${c.flag} <b>${esc(c.name)}</b> — ${esc(c.subregion || c.continent)}${c.landlocked ? ', landlocked' : ''}.`,
    });
    if (ok) score++;
    review.push({ ok, html: `${c.flag} ${esc(c.name)}` });
  }
  results(root, { meta, board: cfg.region === 'World' && cfg.n === '20' && cfg.diff === 'all' ? 'silhouette' : null, score, max: qs.length, xpPer: 12, review, onReplay: () => play(root, meta) });
}
