import { setup, hud, results } from '../lib/game.js';
import { createMap } from '../lib/map.js';
import { pool } from '../data/countries.js';
import { h, esc, norm, toast } from '../lib/util.js';

export async function play(root, meta) {
  const cfg = await setup(
    root,
    meta,
    [
      { key: 'region', label: 'Region', options: ['Europe', 'Africa', 'Asia', 'North America', 'South America', 'Oceania', 'World'].map((v) => ({ value: v, label: v })), default: 'Europe' },
      { key: 'time', label: 'Time limit', options: [{ value: '180', label: '3 min' }, { value: '300', label: '5 min' }, { value: '600', label: '10 min' }, { value: '1200', label: '20 min' }], default: '300' },
    ],
    { region: false }
  );
  const list = pool(cfg.region).filter((c) => c.independent);
  // Map every accepted spelling → country
  const lookup = new Map();
  for (const c of list) for (const n of c.alt) if (norm(n).length >= 3) lookup.set(norm(n), c);

  root.innerHTML = '';
  const update = hud(root, meta);
  const wrap = h(`<div class="nameall">
    <div class="na-bar">
      <input class="na-input" placeholder="Type a country name…" autocomplete="off" spellcheck="false" aria-label="Country name">
      <div class="na-count"><b>0</b>/${list.length}</div>
      <div class="na-timer">--:--</div>
      <button class="btn ghost giveup">Give up</button>
    </div>
    <div class="map-box tall"></div>
    <div class="na-found"></div>
  </div>`);
  root.appendChild(wrap);
  const map = await createMap(wrap.querySelector('.map-box'), { tooltip: false, dots: (c) => list.includes(c) });
  if (cfg.region !== 'World') map.zoomTo({ Africa: 'CAF', Asia: 'CHN', Europe: 'POL', 'North America': 'USA', 'South America': 'BOL', Oceania: 'AUS' }[cfg.region], 3);
  const input = wrap.querySelector('.na-input');
  input.focus();
  const found = new Set();
  let left = +cfg.time, over = false;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const timerEl = wrap.querySelector('.na-timer');
  timerEl.textContent = fmt(left);
  update({ score: 0, extra: '' });
  const timer = setInterval(() => {
    left--;
    timerEl.textContent = fmt(left);
    timerEl.classList.toggle('urgent', left <= 30);
    if (left <= 0) finish();
  }, 1000);
  const onHash = () => clearInterval(timer);
  window.addEventListener('hashchange', onHash, { once: true });

  input.addEventListener('input', () => {
    const c = lookup.get(norm(input.value));
    if (!c) return;
    if (found.has(c.id)) {
      toast(`Already got ${c.name}`);
      input.value = '';
      return;
    }
    found.add(c.id);
    map.setClass(c.id, 'found-1');
    input.value = '';
    wrap.querySelector('.na-count b').textContent = found.size;
    wrap.querySelector('.na-found').prepend(h(`<span class="chip">${c.flag} ${esc(c.name)}</span>`));
    update({ score: found.size });
    if (found.size === list.length) finish();
  });
  wrap.querySelector('.giveup').onclick = finish;

  function finish() {
    if (over) return;
    over = true;
    clearInterval(timer);
    window.removeEventListener('hashchange', onHash);
    input.disabled = true;
    const missed = list.filter((c) => !found.has(c.id));
    missed.forEach((c) => map.setClass(c.id, 'missed'));
    const bar = wrap.querySelector('.na-bar');
    bar.innerHTML = `<div><b>${found.size}/${list.length}</b> named. Missed ones are shown in red.</div><button class="btn primary done">See results</button>`;
    bar.querySelector('.done').onclick = () =>
      results(root, {
        meta,
        board: 'nameall-' + cfg.region.replace(/ /g, '_'),
        score: found.size,
        max: list.length,
        xpPer: 5,
        summary: missed.length ? `Missed: ${missed.map((c) => esc(c.name)).join(', ')}` : 'You got every single one!',
        onReplay: () => play(root, meta),
      });
  }
}
