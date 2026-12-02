import { setup, hud, results } from '../lib/game.js';
import { PEOPLE, PROFESSIONS, ERAS, eraOf, fmtY } from '../data/people.js';
import { countryInput } from '../lib/countryInput.js';
import { h, esc, pick, dayKey, seeded } from '../lib/util.js';
import { store } from '../lib/store.js';

const MAX = 8;
const items = PEOPLE.map((p, i) => ({ ...p, id: i, name: p.n, alt: [p.n, ...(p.a || [])], flag: '' }));
const status = (p) => (p.d == null ? 'Living' : 'Deceased');
const gender = (p) => (p.g === 'F' ? 'Woman' : 'Man');

export function dailyPerson(key = dayKey()) {
  const r = seeded('mystery:' + key);
  return items[Math.floor(r() * items.length)];
}

export async function play(root, meta) {
  const today = dayKey();
  const dailyDone = store.get().daily['mystery:' + today]?.done;
  const cfg = await setup(
    root,
    meta,
    [
      { key: 'mode', label: 'Mode', options: [{ value: 'daily', label: `Daily person${dailyDone ? ' ✓' : ''}` }, { value: 'practice', label: 'Practice' }], default: dailyDone ? 'practice' : 'daily' },
      { key: 'era', label: 'Time frame (practice)', options: [{ value: 'any', label: 'Any time' }, ...ERAS.map((e) => ({ value: e.id, label: e.label }))], default: 'any' },
      { key: 'prof', label: 'Profession (practice)', options: [{ value: 'any', label: 'Any' }, ...PROFESSIONS.map((p) => ({ value: p, label: p }))], default: 'any' },
      { key: 'gender', label: 'Gender (practice)', options: [{ value: 'any', label: 'Anyone' }, { value: 'F', label: 'Women' }, { value: 'M', label: 'Men' }], default: 'any' },
      { key: 'status', label: 'Living or deceased (practice)', options: [{ value: 'any', label: 'Either' }, { value: 'alive', label: 'Living' }, { value: 'dead', label: 'Deceased' }], default: 'any' },
    ],
    { region: false }
  );
  const daily = cfg.mode === 'daily';
  const pool = daily
    ? items
    : items.filter(
        (p) =>
          (cfg.era === 'any' || eraOf(p.b).id === cfg.era) &&
          (cfg.prof === 'any' || p.p === cfg.prof) &&
          (cfg.gender === 'any' || p.g === cfg.gender) &&
          (cfg.status === 'any' || (cfg.status === 'alive') === (p.d == null))
      );
  if (pool.length < 2) {
    root.innerHTML = `<section class="card center-card"><div class="game-emoji big">🕵️</div><h2>Not enough people match</h2><p class="muted">Only ${pool.length} famous ${pool.length === 1 ? 'person matches' : 'people match'} those filters. Loosen one of them and try again.</p><button class="btn primary back-setup">Change filters</button></section>`;
    root.querySelector('.back-setup').onclick = () => play(root, meta);
    return;
  }
  const target = daily ? dailyPerson(today) : pick(pool);
  const unranked = !daily && Object.entries(cfg).some(([k, v]) => k !== 'mode' && v !== 'any');
  const saved = daily ? (store.get().daily['mystery:' + today] ||= { guesses: [], done: false }) : { guesses: [], done: false };

  root.innerHTML = '';
  const update = hud(root, { ...meta, title: daily ? `${meta.title} · Daily ${today}` : meta.title });
  const el = h(`<div class="mp">
    <div class="mp-top">
      <div class="card mp-clues"><h3>Clues</h3><ol class="mp-clue-list"></ol><p class="muted small mp-pool">${daily ? 'Today’s person could be anyone from any era.' : `${pool.length} people match your filters.`}</p></div>
      <div class="mp-input"></div>
    </div>
    <div class="mp-table-wrap"><table class="mp-table">
      <thead><tr><th>Guess</th><th>Born</th><th>Era</th><th>Continent</th><th>Country</th><th>Profession</th><th>Gender</th><th>Status</th></tr></thead>
      <tbody></tbody></table></div>
    <div class="mp-legend muted small"><span><i class="mp-sw hit"></i>Match</span><span><i class="mp-sw near"></i>Close (born within 100 years)</span><span><i class="mp-sw miss"></i>No match</span><span>↑ born later · ↓ born earlier</span></div>
    <div class="mp-end"></div>
  </div>`);
  root.appendChild(el);
  const guesses = [];
  const input = countryInput({ placeholder: 'Type a famous person…', label: 'Famous person', list: pool, onPick: (p) => guess(p), exclude: (p) => guesses.includes(p) });
  el.querySelector('.mp-input').appendChild(input.el);

  const clues = () => {
    const n = guesses.length;
    // A clue unlocks after guesses 2, 4 and 6.
    const shown = Math.min(3, Math.floor(n / 2));
    el.querySelector('.mp-clue-list').innerHTML =
      target.cl.map((c, i) => (i < shown ? `<li>${esc(c)}</li>` : `<li class="locked">🔒 Unlocks after guess ${(i + 1) * 2}</li>`)).join('');
  };

  function row(p) {
    const cell = (ok, text, near = false) => `<td class="${ok ? 'hit' : near ? 'near' : 'miss'}">${text}</td>`;
    const dy = target.b - p.b;
    const born = cell(dy === 0, `${fmtY(p.b)} ${dy > 0 ? '↑' : dy < 0 ? '↓' : ''}`, Math.abs(dy) <= 100);
    const tr = h(`<table><tr class="${p === target ? 'win' : ''}">
      <th>${esc(p.n)}</th>${born}
      ${cell(eraOf(p.b).id === eraOf(target.b).id, esc(eraOf(p.b).label.split(' (')[0]))}
      ${cell(p.ct === target.ct, esc(p.ct))}
      ${cell(p.c === target.c, esc(p.c))}
      ${cell(p.p === target.p, esc(p.p))}
      ${cell(p.g === target.g, gender(p))}
      ${cell(status(p) === status(target), status(p))}
    </tr></table>`).querySelector('tr');
    el.querySelector('tbody').prepend(tr);
  }

  function guess(p, replay = false) {
    if (saved.done || guesses.length >= MAX) return;
    guesses.push(p);
    if (daily && !replay) saved.guesses.push(p.id);
    row(p);
    clues();
    update({ q: guesses.length, total: MAX });
    if (p === target || guesses.length >= MAX) end(p === target, replay);
    else if (!replay) store.save();
  }

  function end(won, replay) {
    saved.done = true;
    input.disable();
    const life = `${fmtY(target.b)} – ${target.d == null ? 'living' : fmtY(target.d)}`;
    const card = `<div class="card ${won ? 'good-bg' : 'bad-bg'} mp-answer">
      <h3>${won ? `Got it in ${guesses.length}!` : 'Out of guesses'}</h3>
      <p>The mystery person was <b>${esc(target.n)}</b> (${life}), ${esc(target.p.toLowerCase())}, ${esc(target.c)}.</p>
      <p class="muted">${esc(target.k)}.</p>
      <a class="btn" target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(target.n)}">Read more ↗</a>
    </div>`;
    el.querySelector('.mp-end').innerHTML = card;
    el.querySelector('.mp-clue-list').innerHTML = target.cl.map((c) => `<li>${esc(c)}</li>`).join('');
    if (replay) return;
    store.save();
    const score = won ? MAX + 1 - guesses.length : 0;
    // Results screen below the answer, so the player still sees the board of guesses.
    const resWrap = h('<div class="mp-results"></div>');
    el.appendChild(resWrap);
    results(resWrap, {
      meta,
      score,
      max: MAX,
      xpPer: 10,
      board: daily ? `mystery-${today}` : unranked ? null : 'mystery',
      summary: `${won ? `Solved in ${guesses.length} of ${MAX} guesses.` : 'No points this time.'} ${unranked ? 'Filtered games are for practice and don’t go on the leaderboard.' : ''}`,
      onReplay: () => play(root, meta),
    });
    resWrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  clues();
  update({ q: 0, total: MAX });
  for (const id of saved.guesses) guess(items[id], true);
  if (!saved.done) input.focus();
}
