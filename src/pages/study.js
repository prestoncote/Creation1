import { h, esc, shuffle } from '../lib/util.js';
import { store } from '../lib/store.js';
import { COUNTRIES, CONTINENTS, pool, flagUrl, fmtPop } from '../data/countries.js';
import { loadWorld } from '../lib/map.js';
import { silhouetteSVG } from '../lib/shapes.js';

// Leitner boxes: review interval (days) for each box.
const INTERVALS = [0, 1, 3, 7, 16, 35];
const DECKS = {
  flags: { emoji: '🏁', title: 'Flags', desc: 'See a flag, recall the country.' },
  capitals: { emoji: '🏛️', title: 'Capitals', desc: 'See a country, recall its capital.' },
  shapes: { emoji: '🔲', title: 'Shapes', desc: 'See an outline, recall the country.' },
  facts: { emoji: '📊', title: 'Country Facts', desc: 'Continent, population & languages.' },
};
const today = () => Math.floor(Date.now() / 864e5);

function cardState(deck, id) {
  return store.get().cards[`${deck}:${id}`] || { box: 0, due: 0, seen: false };
}
function grade(deck, id, ok) {
  const s = cardState(deck, id);
  const box = ok ? Math.min(INTERVALS.length - 1, s.box + 1) : 0;
  store.get().cards[`${deck}:${id}`] = { box, due: today() + INTERVALS[box], seen: true };
  store.save();
}
function deckStats(deck, list) {
  let mastered = 0, learning = 0, due = 0;
  for (const c of list) {
    const s = cardState(deck, c.id);
    if (s.box >= 4) mastered++;
    else if (s.seen) learning++;
    if (s.seen && s.due <= today()) due++;
  }
  return { mastered, learning, fresh: list.length - mastered - learning, due, total: list.length };
}

export function render(root) {
  let region = 'World';
  const draw = () => {
    const list = pool(region).filter((c) => c.independent || c.capital.length);
    root.innerHTML = '';
    root.appendChild(
      h(`<div>
      <div class="page-head"><h1>🃏 Flashcards</h1><p class="muted">Spaced repetition: cards you know come back less often, tricky ones more often. A little every day beats cramming.</p></div>
      <div class="seg region-seg">${['World', ...CONTINENTS].map((r) => `<label><input type="radio" name="r" value="${r}" ${r === region ? 'checked' : ''}><span>${r}</span></label>`).join('')}</div>
      <div class="deck-grid">
        ${Object.entries(DECKS)
          .map(([k, d]) => {
            const s = deckStats(k, list);
            const pct = (x) => (x / s.total) * 100;
            return `<div class="card deck">
              <div class="deck-head"><span class="game-emoji">${d.emoji}</span><div><h3>${d.title}</h3><p class="muted small">${d.desc}</p></div></div>
              <div class="stack-bar" title="Mastered / Learning / New"><i class="m" style="width:${pct(s.mastered)}%"></i><i class="l" style="width:${pct(s.learning)}%"></i></div>
              <div class="deck-nums small"><span><i class="dot-m"></i>${s.mastered} mastered</span><span><i class="dot-l"></i>${s.learning} learning</span><span>${s.fresh} new</span></div>
              <button class="btn primary" data-deck="${k}">${s.due ? `Review ${s.due} due` : 'Study'} →</button>
            </div>`;
          })
          .join('')}
      </div></div>`)
    );
    root.querySelectorAll('.region-seg input').forEach((i) => (i.onchange = () => ((region = i.value), draw())));
    root.querySelectorAll('[data-deck]').forEach((b) => (b.onclick = () => session(root, b.dataset.deck, list, draw)));
  };
  draw();
}

async function session(root, deck, list, back) {
  const featById = {};
  if (deck === 'shapes') {
    root.innerHTML = '<div class="loading">Loading shapes…</div>';
    const { features } = await loadWorld();
    for (const f of features) if (f.country) featById[f.country.id] = f;
    list = list.filter((c) => featById[c.id] && c.area > 5000); // micro-states are unrecognisable as outlines
  }
  if (deck === 'capitals') list = list.filter((c) => c.capital.length);
  const t = today();
  const due = shuffle(list.filter((c) => { const s = cardState(deck, c.id); return s.seen && s.due <= t; }));
  const fresh = shuffle(list.filter((c) => !cardState(deck, c.id).seen));
  let queue = [...due, ...fresh].slice(0, 20);
  if (!queue.length) queue = shuffle(list).slice(0, 10); // all caught up → bonus practice
  let i = 0, right = 0;
  const again = [];

  const front = (c) =>
    ({
      flags: `<img class="fc-flag" src="${flagUrl(c, 640)}" alt="flag" onerror="this.outerHTML='<div class=&quot;flag-emoji xxl&quot;>${c.flag}</div>'"><p>Which country?</p>`,
      capitals: `<div class="flag-emoji xxl">${c.flag}</div><h2>${esc(c.name)}</h2><p>Capital city?</p>`,
      shapes: `${featById[c.id] ? silhouetteSVG(featById[c.id], 220) : ''}<p>Which country?</p>`,
      facts: `<div class="flag-emoji xxl">${c.flag}</div><h2>${esc(c.name)}</h2><p>Continent, rough population, main language?</p>`,
    })[deck];
  const backSide = (c) =>
    ({
      flags: `<h2>${c.flag} ${esc(c.name)}</h2><p class="muted">${esc(c.subregion)}</p>`,
      capitals: `<h2>${esc(c.capital.join(' / '))}</h2><p class="muted">${c.flag} ${esc(c.name)}</p>`,
      shapes: `<h2>${c.flag} ${esc(c.name)}</h2><p class="muted">${esc(c.subregion)}</p>`,
      facts: `<h2>${c.flag} ${esc(c.name)}</h2><ul class="facts-mini"><li>🌍 ${esc(c.continent)}</li><li>👥 ${fmtPop(c.population)}</li><li>🗣️ ${esc(c.languages.slice(0, 2).join(', '))}</li><li>🏛️ ${esc(c.capital[0] || '—')}</li></ul>`,
    })[deck];

  const show = () => {
    if (i >= queue.length) {
      if (again.length) {
        queue = again.splice(0);
        i = 0;
      } else return done();
    }
    const c = queue[i];
    root.innerHTML = '';
    root.appendChild(
      h(`<div class="fc-wrap">
      <div class="hud"><button class="back" aria-label="Back">←</button><div class="hud-title">${DECKS[deck].emoji} ${DECKS[deck].title}</div><div class="hud-stats">${i + 1}/${queue.length}</div><div class="progress"><i style="width:${(i / queue.length) * 100}%"></i></div></div>
      <div class="flashcard" tabindex="0" role="button" aria-label="Flip card">
        <div class="fc-inner"><div class="fc-face fc-front">${front(c)}</div><div class="fc-face fc-back">${backSide(c)}</div></div>
      </div>
      <p class="muted center small fc-hint">Tap the card or press Space to flip</p>
      <div class="fc-grade hidden">
        <button class="btn bad-btn" data-g="0">✗ Again <kbd>1</kbd></button>
        <button class="btn good-btn" data-g="1">✓ Got it <kbd>2</kbd></button>
      </div></div>`)
    );
    const card = root.querySelector('.flashcard');
    const flip = () => {
      card.classList.add('flipped');
      root.querySelector('.fc-grade').classList.remove('hidden');
      root.querySelector('.fc-hint').classList.add('hidden');
    };
    const gradeIt = (ok) => {
      window.removeEventListener('keydown', onKey);
      grade(deck, c.id, ok);
      if (ok) right++;
      else again.push(c);
      i++;
      show();
    };
    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        flip();
      } else if (card.classList.contains('flipped') && (e.key === '1' || e.key === '2')) gradeIt(e.key === '2');
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', () => window.removeEventListener('keydown', onKey), { once: true });
    card.onclick = flip;
    root.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => gradeIt(b.dataset.g === '1')));
    root.querySelector('.back').onclick = () => {
      window.removeEventListener('keydown', onKey);
      back();
    };
  };
  const done = () => {
    store.addXP(right * 3);
    root.innerHTML = '';
    root.appendChild(
      h(`<section class="card results"><div class="game-emoji big">🎉</div><h1>Session complete</h1>
      <p>You reviewed <b>${queue.length}</b> cards. +${right * 3} XP</p>
      <div class="row center"><button class="btn primary more">Back to decks</button><a class="btn" href="#/games">Test yourself in a game</a></div></section>`)
    );
    root.querySelector('.more').onclick = back;
  };
  show();
}
