import { h, esc } from '../lib/util.js';
import { GAMES, GAME, CATEGORIES } from '../games/index.js';
import { store } from '../lib/store.js';

export function render(root) {
  const st = store.get();
  root.innerHTML = '';
  root.appendChild(
    h(`<div>
      <div class="page-head"><h1>🎮 Games</h1><p class="muted">${GAMES.length} games across geography, history and stats. Every game earns XP and tracks your personal best, and most have a global leaderboard.</p></div>
      ${CATEGORIES.map((cat) => `<h2 class="cat-head">${{ Geography: '🌍 Geography', History: '📜 History', Stats: '📊 Stats', Knowledge: '🧠 Knowledge' }[cat]}</h2>
      <div class="game-grid">
        ${GAMES.filter((g) => g.cat === cat).map(
          (g) => `<a class="card game-card" href="#/play/${g.id}">
            <div class="gc-top"><span class="game-emoji">${g.emoji}</span><span class="chip">${esc(g.tag)}</span></div>
            <h3>${esc(g.title)}</h3>
            <p class="muted">${esc(g.desc)}</p>
            <div class="gc-foot muted small">${st.best[g.id] != null ? `Best: <b>${st.best[g.id]}</b> · ` : ''}Played ${st.played[g.id] || 0}×</div>
          </a>`
        ).join('')}
      </div>`).join('')}
    </div>`)
  );
}

export async function play(root, id, query) {
  const meta = GAME[id];
  if (!meta) {
    root.innerHTML = `<div class="card"><h2>Game not found</h2><a href="#/games">Back to games</a></div>`;
    return;
  }
  root.innerHTML = '<div class="loading">Loading…</div>';
  const mod = await meta.load();
  await mod.play(root, meta, { daily: query.get('daily') === '1' });
}
