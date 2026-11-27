import { h, esc, seeded, dayKey, pick } from '../lib/util.js';
import { store } from '../lib/store.js';
import { COUNTRIES, fmtPop, fmtArea, flagUrl } from '../data/countries.js';
import { GAMES } from '../games/index.js';
import { TRIVIA } from '../data/trivia.js';
import { wikiFeatured, safeWikiHTML } from '../lib/news.js';

export function render(root) {
  const st = store.get();
  const lv = store.level();
  const key = dayKey();
  const r = seeded('cotd:' + key);
  const ind = COUNTRIES.filter((c) => c.independent);
  const cotd = ind[Math.floor(r() * ind.length)];
  const daily = st.daily[key];
  const dailyStatus = daily?.done ? (daily.won ? `Solved in ${daily.guesses.length} ✅` : 'Missed today ❌') : daily?.guesses?.length ? `In progress (${daily.guesses.length}/6)` : 'Not played yet';
  const fact = pick(TRIVIA);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  root.innerHTML = '';
  root.appendChild(
    h(`<div class="home">
    <section class="hero">
      <div>
        <p class="eyebrow">${greet}, ${esc(lv.title)}</p>
        <h1>Explore the world,<br><span class="grad">one country at a time.</span></h1>
        <p class="lead">Play map games, master flags and capitals, study with flashcards and lessons, and keep up with what’s happening around the globe.</p>
        <div class="row">
          <a class="btn primary lg" href="#/play/compass?daily=1">🧭 Today’s puzzle</a>
          <a class="btn lg" href="#/games">Browse games</a>
        </div>
      </div>
      <div class="hero-stats card">
        <div class="stat"><span class="big">${lv.level}</span><span>Level</span></div>
        <div class="stat"><span class="big">${st.xp.toLocaleString()}</span><span>XP</span></div>
        <div class="stat"><span class="big">🔥 ${st.streak.count}</span><span>Day streak</span></div>
        <div class="xpbar" title="${lv.into}/${lv.need} XP to next level"><i style="width:${(lv.into / lv.need) * 100}%"></i></div>
        <div class="muted small">${lv.need - lv.into} XP to level ${lv.level + 1}</div>
      </div>
    </section>

    <section class="grid-3">
      <a class="card tile daily" href="#/play/compass?daily=1">
        <div class="tile-kicker">Daily challenge · ${key}</div>
        <h3>🧭 Compass Hunt</h3>
        <p>Find today’s mystery country using distance and direction clues.</p>
        <div class="badge">${dailyStatus}</div>
      </a>
      <a class="card tile cotd" href="#/atlas/${cotd.id}">
        <div class="tile-kicker">Country of the day</div>
        <div class="cotd-row">
          <img src="${flagUrl(cotd, 160)}" alt="" onerror="this.outerHTML='<span class=&quot;flag-emoji xl&quot;>${cotd.flag}</span>'">
          <div><h3>${esc(cotd.name)}</h3><div class="muted">${esc(cotd.subregion || cotd.continent)}</div></div>
        </div>
        <ul class="facts-mini">
          <li>🏛️ ${esc(cotd.capital[0] || '—')}</li>
          <li>👥 ${fmtPop(cotd.population)}</li>
          <li>📐 ${fmtArea(cotd.area)}</li>
          <li>🗣️ ${esc(cotd.languages.slice(0, 2).join(', '))}</li>
        </ul>
      </a>
      <div class="card tile fact">
        <div class="tile-kicker">Did you know? · ${esc(fact.cat)}</div>
        <h3>${esc(fact.q)}</h3>
        <details><summary>Reveal answer</summary><p><b>${esc(fact.a)}</b> — ${esc(fact.fact)}</p></details>
      </div>
    </section>

    <section>
      <div class="section-head"><h2>Play</h2><a href="#/games">All games →</a></div>
      <div class="game-grid compact">
        ${GAMES.slice(0, 6)
          .map((g) => `<a class="card game-card" href="#/play/${g.id}"><span class="game-emoji">${g.emoji}</span><b>${esc(g.title)}</b><span class="muted small">${esc(g.desc)}</span></a>`)
          .join('')}
      </div>
    </section>

    <section class="grid-2">
      <div class="card">
        <div class="section-head"><h2>🗞️ World headlines</h2><a href="#/news">World Desk →</a></div>
        <ul class="news-teaser"><li class="muted">Loading today’s stories…</li></ul>
      </div>
      <div class="card">
        <div class="section-head"><h2>📚 Keep learning</h2><a href="#/learn">All lessons →</a></div>
        <div class="study-links">
          <a href="#/study" class="study-link"><span>🃏</span><div><b>Flashcards</b><small>Spaced repetition for flags, capitals & shapes</small></div></a>
          <a href="#/atlas" class="study-link"><span>🗺️</span><div><b>Interactive Atlas</b><small>Click any country to explore its facts</small></div></a>
          <a href="#/learn" class="study-link"><span>🎓</span><div><b>Lessons</b><small>Plate tectonics, climate zones, map projections…</small></div></a>
        </div>
      </div>
    </section>
  </div>`)
  );

  wikiFeatured().then((f) => {
    const ul = root.querySelector('.news-teaser');
    if (!ul) return;
    if (!f?.news?.length) {
      ul.innerHTML = `<li class="muted">Live headlines are unavailable right now. <a href="#/news">Open the World Desk</a> for global stats and explainers.</li>`;
      return;
    }
    ul.innerHTML = f.news
      .slice(0, 4)
      .map((n) => `<li>${safeWikiHTML(n.story)}</li>`)
      .join('');
  });
}
