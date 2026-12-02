import { setup, hud, results } from '../lib/game.js';
import { EVENTS } from '../data/events.js';
import { BATTLES, fmtYear } from '../data/battles.js';
import { PEOPLE } from '../data/people.js';
import { h, esc, pick } from '../lib/util.js';

// Everything with a reliable year: events, battles, and births of people born after AD 1000.
const ITEMS = [
  ...EVENTS.map((e) => ({ label: e.e, y: e.y, sub: e.w, kind: '📜 Event', d: e.d })),
  ...BATTLES.map((b) => ({ label: b.n, y: b.y, sub: b.p, kind: '⚔️ Battle', d: b.f[0] })),
  ...PEOPLE.filter((p) => p.b >= 1000).map((p) => ({ label: `${p.n} is born`, y: p.b, sub: p.c, kind: '👤 Birth', d: p.k })),
];

export async function play(root, meta) {
  const cfg = await setup(
    root,
    meta,
    [{ key: 'mix', label: 'Cards', options: [{ value: 'all', label: 'Everything' }, { value: '📜 Event', label: 'Events' }, { value: '⚔️ Battle', label: 'Battles' }, { value: '👤 Birth', label: 'Births' }], default: 'all' }],
    { region: false }
  );
  const pool = cfg.mix === 'all' ? ITEMS : ITEMS.filter((x) => x.kind === cfg.mix);
  root.innerHTML = '';
  const update = hud(root, meta);
  const stage = h('<div class="wf"></div>');
  root.appendChild(stage);
  let streak = 0;
  const review = [];
  const used = new Set();

  // Pairs get closer together in time as your streak grows.
  const nextPair = () => {
    const maxGap = Math.max(15, 1500 / (1 + streak / 2));
    for (let t = 0; t < 400; t++) {
      const a = pick(pool), b = pick(pool);
      const gap = Math.abs(a.y - b.y);
      if (a === b || gap === 0 || gap > maxGap || used.has(a.label) || used.has(b.label)) continue;
      return [a, b];
    }
    let a, b;
    do [a, b] = [pick(pool), pick(pool)];
    while (a === b || a.y === b.y);
    return [a, b];
  };

  const round = () => {
    const [a, b] = nextPair();
    update({ q: streak + 1, score: streak });
    stage.innerHTML = `<p class="wf-q">Which came first?</p>
      <div class="wf-cards">${[a, b]
        .map((x, i) => `<button class="card wf-card" data-i="${i}"><span class="chip">${x.kind}</span><b>${esc(x.label)}</b><span class="muted small">${esc(x.sub)}</span><span class="wf-year"></span></button>`)
        .join('<span class="duel-vs">or</span>')}</div><div class="wf-fb"></div>`;
    stage.querySelectorAll('.wf-card').forEach(
      (btn) =>
        (btn.onclick = () => {
          const chosen = +btn.dataset.i === 0 ? a : b;
          const other = chosen === a ? b : a;
          const ok = chosen.y < other.y;
          stage.querySelectorAll('.wf-card').forEach((c, i) => {
            c.disabled = true;
            const x = i === 0 ? a : b;
            c.querySelector('.wf-year').textContent = fmtYear(x.y);
            c.classList.add(x.y < (i === 0 ? b : a).y ? 'right' : 'later');
          });
          btn.classList.add(ok ? 'picked-ok' : 'picked-bad');
          used.add(a.label);
          used.add(b.label);
          review.push({ ok, html: `${esc(a.label)} (${fmtYear(a.y)}) vs ${esc(b.label)} (${fmtYear(b.y)})` });
          const gap = Math.abs(a.y - b.y);
          stage.querySelector('.wf-fb').innerHTML = `<div class="${ok ? 'good' : 'bad'}">${ok ? '✓ Correct' : '✗ Not this time'}: ${gap} year${gap === 1 ? '' : 's'} apart</div>`;
          setTimeout(() => {
            if (ok) {
              streak++;
              round();
            } else
              results(root, {
                meta,
                score: streak,
                max: 0,
                xpPer: 8,
                board: cfg.mix === 'all' ? 'whichfirst' : null,
                summary: `Your streak: <b>${streak}</b>. Pairs get closer together in time the longer you last.`,
                review,
                onReplay: () => play(root, meta),
              });
          }, ok ? 1100 : 1800);
        })
    );
  };
  round();
}
