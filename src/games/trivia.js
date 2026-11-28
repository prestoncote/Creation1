import { setup, hud, mcq, results } from '../lib/game.js';
import { TRIVIA } from '../data/trivia.js';
import { esc, sample, shuffle } from '../lib/util.js';

export async function play(root, meta) {
  const cats = [...new Set(TRIVIA.map((t) => t.cat))];
  const cfg = await setup(
    root,
    meta,
    [
      { key: 'cat', label: 'Topic', options: [{ value: 'All', label: 'All topics' }, ...cats.map((c) => ({ value: c, label: c }))], default: 'All' },
      { key: 'n', label: 'Questions', options: [{ value: '10', label: '10' }, { value: '20', label: '20' }] },
    ],
    { region: false }
  );
  const list = cfg.cat === 'All' ? TRIVIA : TRIVIA.filter((t) => t.cat === cfg.cat);
  const qs = sample(list, Math.min(+cfg.n, list.length));
  root.innerHTML = '';
  const update = hud(root, meta);
  const stage = document.createElement('div');
  stage.className = 'stage';
  root.appendChild(stage);
  let score = 0;
  const review = [];
  for (let i = 0; i < qs.length; i++) {
    const t = qs[i];
    update({ q: i + 1, total: qs.length, score });
    const ok = await mcq(stage, {
      prompt: `<div class="chip">${esc(t.cat)}</div><h2>${esc(t.q)}</h2>`,
      options: shuffle([{ html: esc(t.a), correct: true }, ...t.w.map((w) => ({ html: esc(w) }))]),
      explain: `💡 ${esc(t.fact)}`,
    });
    if (ok) score++;
    review.push({ ok, html: `${esc(t.q)} — <b>${esc(t.a)}</b>` });
  }
  results(root, { meta, board: cfg.cat === 'All' && cfg.n === '20' ? 'trivia' : null, score, max: qs.length, xpPer: 10, review, onReplay: () => play(root, meta) });
}
