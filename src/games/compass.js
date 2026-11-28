import { setup, hud } from '../lib/game.js';
import { createMap } from '../lib/map.js';
import { COUNTRIES, pool, fmtPop, BY_ID } from '../data/countries.js';
import { countryInput } from '../lib/countryInput.js';
import { h, esc, haversine, bearing, compassArrow, compassName, dayKey, seeded, pick } from '../lib/util.js';
import { store } from '../lib/store.js';
import { submitScore, dailyBoard } from '../lib/leaderboard.js';
import { account } from '../lib/account.js';

const MAX = 6;
const eligible = COUNTRIES.filter((c) => c.independent && (c.population ?? 0) >= 0.5);

export function dailyTarget(key = dayKey()) {
  const r = seeded('compass:' + key);
  return eligible[Math.floor(r() * eligible.length)];
}

export async function play(root, meta, params = {}) {
  const cfg = params.daily
    ? { mode: 'daily', region: 'World' }
    : params.mode
    ? { mode: params.mode, region: params.region || 'World' }
    : await setup(root, meta, [{ key: 'mode', label: 'Mode', options: [{ value: 'daily', label: 'Daily puzzle' }, { value: 'free', label: 'Unlimited' }] }]);
  const daily = cfg.mode === 'daily';
  const key = dayKey();
  const st = store.get();
  const target = daily ? dailyTarget(key) : pick(pool(cfg.region, eligible));
  const saved = daily ? (st.daily[key] ||= { guesses: [], done: false, won: false }) : { guesses: [], done: false, won: false };

  const started = performance.now();
  root.innerHTML = '';
  const update = hud(root, { ...meta, title: daily ? `${meta.title} · Daily ${key}` : meta.title });
  const layout = h(`<div class="compass-layout">
    <div class="compass-side">
      <div class="clues card"></div>
      <div class="guess-input"></div>
      <ol class="guesses"></ol>
      <div class="compass-end"></div>
    </div>
    <div class="map-box"></div>
  </div>`);
  root.appendChild(layout);
  const map = await createMap(layout.querySelector('.map-box'), { tooltip: true });

  const guesses = [];
  const ci = countryInput({ placeholder: 'Guess a country…', onPick: (c) => guess(c), exclude: (c) => guesses.some((g) => g.id === c.id) });
  layout.querySelector('.guess-input').appendChild(ci.el);
  const cluesEl = layout.querySelector('.clues');

  const clues = () => {
    const n = guesses.length;
    const list = [
      `🌐 Continent: <b>${n >= 2 ? esc(target.continent) : '???'}</b>`,
      `👥 Population: <b>${n >= 3 ? fmtPop(target.population) : '???'}</b>`,
      `🗣️ Language: <b>${n >= 4 ? esc(target.languages.slice(0, 2).join(', ')) : '???'}</b>`,
      `🏳️ Flag: <b>${n >= 5 ? target.flag : '???'}</b>`,
    ];
    cluesEl.innerHTML = `<div class="muted small">Extra clues unlock as you guess</div>${list.map((l) => `<div>${l}</div>`).join('')}`;
  };

  function render(g) {
    const d = haversine(g.latlng, target.latlng);
    const ok = g.id === target.id;
    const neighbour = target.borders.includes(g.id);
    const prox = ok ? 100 : Math.max(0, Math.round((1 - d / 20000) * 100));
    const li = h(`<li class="${ok ? 'win' : ''}">
      <span class="g-name">${g.flag} ${esc(g.name)}</span>
      <span class="g-dist">${ok ? '🎯' : Math.round(d).toLocaleString() + ' km'}</span>
      <span class="g-dir" title="${ok ? '' : compassName(bearing(g.latlng, target.latlng))}">${ok ? '✅' : compassArrow(bearing(g.latlng, target.latlng))}</span>
      <span class="g-prox"><i style="width:${prox}%"></i><b>${prox}%</b></span>
      ${neighbour ? '<span class="g-tag">shares a border!</span>' : ''}
    </li>`);
    layout.querySelector('.guesses').appendChild(li);
    map.setClass(g.id, ok ? 'found-1' : prox > 90 ? 'hot' : prox > 75 ? 'warm' : prox > 50 ? 'cool' : 'cold');
  }

  function guess(c, replay = false) {
    if (guesses.length >= MAX || saved.done) return;
    guesses.push(c);
    if (!replay && daily) saved.guesses.push(c.id);
    render(c);
    clues();
    update({ q: guesses.length, total: MAX });
    const won = c.id === target.id;
    if (won || guesses.length >= MAX) end(won, replay);
    if (!replay) store.save();
  }

  function end(won, replay) {
    saved.done = true;
    saved.won = won;
    ci.disable();
    map.setClass(target.id, won ? 'found-1' : 'missed');
    map.zoomTo(target.id, 5);
    const share = guesses
      .map((g) => (g.id === target.id ? '🎯' : compassArrow(bearing(g.latlng, target.latlng))))
      .join('');
    const endEl = layout.querySelector('.compass-end');
    endEl.innerHTML = `<div class="card ${won ? 'good-bg' : 'bad-bg'}">
      <h3>${won ? `Found it in ${guesses.length}!` : 'Out of guesses'}</h3>
      <p>The answer was <b>${target.flag} ${esc(target.name)}</b> — capital ${esc(target.capital[0] || '—')}.</p>
      <p class="share">${share}</p>
      <div class="row">
        <a class="btn" href="#/atlas/${target.id}">Learn about ${esc(target.name)}</a>
        ${daily ? `<button class="btn ghost copy">Copy result</button>` : `<button class="btn primary again">Play again</button>`}
      </div></div>`;
    endEl.querySelector('.again')?.addEventListener('click', () => play(root, meta, { mode: 'free', region: cfg.region }));
    endEl.querySelector('.copy')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(`Terra Compass Hunt ${key} ${won ? guesses.length : 'X'}/${MAX}\n${share}`);
      endEl.querySelector('.copy').textContent = 'Copied!';
    });
    if (!replay) {
      const score = won ? MAX + 1 - guesses.length : 0;
      store.record(meta.id, score);
      store.addXP(won ? 20 + score * 10 : 5);
      if (daily && won) {
        submitScore(dailyBoard(key), score, performance.now() - started).then((r) => {
          if (r) endEl.querySelector('.card').insertAdjacentHTML('beforeend', `<p class="small">🏆 You're <b>#${r.rank}</b> on <a href="#/leaderboards?board=${dailyBoard(key)}">today's leaderboard</a>.</p>`);
        });
      }
    }
    if (daily && account.online && !account.signedIn()) endEl.querySelector('.card').insertAdjacentHTML('beforeend', `<p class="small muted"><a href="#/signin">Sign in</a> to compete on the daily leaderboard.</p>`);
  }

  clues();
  update({ q: 0, total: MAX });
  for (const id of saved.guesses) guess(BY_ID[id], true);
  if (!saved.done) ci.focus();
}
