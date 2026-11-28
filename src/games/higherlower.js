import { setup, hud, results } from '../lib/game.js';
import { pool, fmtPop, fmtArea, flagUrl } from '../data/countries.js';
import { h, esc, pick } from '../lib/util.js';

const METRICS = {
  population: { label: 'population', fmt: fmtPop, get: (c) => c.population },
  area: { label: 'area', fmt: fmtArea, get: (c) => c.area },
};

export async function play(root, meta) {
  const cfg = await setup(root, meta, [
    { key: 'metric', label: 'Compare by', options: [{ value: 'population', label: 'Population' }, { value: 'area', label: 'Area' }] },
  ]);
  const M = METRICS[cfg.metric];
  const list = pool(cfg.region).filter((c) => M.get(c) != null && M.get(c) > 0);
  root.innerHTML = '';
  const update = hud(root, meta);
  const stage = h(`<div class="hl"></div>`);
  root.appendChild(stage);

  let a = pick(list), b, streak = 0;
  const review = [];
  const nextB = () => {
    let x;
    do x = pick(list);
    while (x.id === a.id || M.get(x) === M.get(a));
    return x;
  };
  const card = (c, reveal, side) => `
    <div class="hl-card ${side}">
      <img src="${flagUrl(c, 640)}" alt="" class="hl-flag" onerror="this.remove()">
      <div class="hl-body">
        <div class="flag-emoji">${c.flag}</div>
        <h2>${esc(c.name)}</h2>
        <div class="muted">${esc(c.continent)}</div>
        <div class="hl-val">${reveal ? `<b>${M.fmt(M.get(c))}</b>` : '<b>?</b>'}</div>
      </div>
    </div>`;
  const round = () => {
    b = nextB();
    update({ q: streak + 1, score: streak });
    stage.innerHTML = `${card(a, true, 'left')}
      <div class="hl-mid">
        <p>Does <b>${esc(b.name)}</b> have a <b>bigger</b> or <b>smaller</b> ${M.label} than ${esc(a.name)}?</p>
        <div class="hl-btns"><button class="btn primary up">▲ Bigger</button><button class="btn down">▼ Smaller</button></div>
        <div class="vs">VS</div>
      </div>
      ${card(b, false, 'right')}`;
    const answer = (bigger) => {
      const ok = bigger === M.get(b) > M.get(a);
      stage.querySelector('.right .hl-val').innerHTML = `<b class="${ok ? 'pop-good' : 'pop-bad'}">${M.fmt(M.get(b))}</b>`;
      stage.querySelectorAll('.hl-btns button').forEach((x) => (x.disabled = true));
      review.push({ ok, html: `${b.flag} ${esc(b.name)} (${M.fmt(M.get(b))}) vs ${a.flag} ${esc(a.name)} (${M.fmt(M.get(a))})` });
      setTimeout(() => {
        if (ok) {
          streak++;
          a = b;
          round();
        } else {
          results(root, { meta, board: cfg.region === 'World' ? 'higherlower-' + cfg.metric : null, score: streak, max: 0, xpPer: 8, summary: `Your streak: <b>${streak}</b> correct in a row comparing ${M.label}.`, review, onReplay: () => play(root, meta) });
        }
      }, 1300);
    };
    stage.querySelector('.up').onclick = () => answer(true);
    stage.querySelector('.down').onclick = () => answer(false);
  };
  round();
}
