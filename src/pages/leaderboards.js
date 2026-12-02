import { h, esc, dayKey } from '../lib/util.js';
import { account } from '../lib/account.js';
import { BOARDS, BOARD, topScores, topPlayers, dailyBoard, fmtMs } from '../lib/leaderboard.js';

const avatar = (name, photo) =>
  photo && /^https:\/\//.test(photo)
    ? `<img class="avatar" src="${esc(photo)}" alt="" referrerpolicy="no-referrer">`
    : `<span class="avatar">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;

export function render(root, params, query) {
  if (!account.online) {
    root.innerHTML = `<div class="page-head"><h1>🏆 Leaderboards</h1></div><section class="card"><h3>Leaderboards need an online connection</h3><p class="muted">This copy of Terra runs offline, so there’s no global leaderboard yet. Your personal bests are on <a href="#/progress">your progress page</a>. To go online, follow SETUP.md in the project.</p></section>`;
    return;
  }
  const today = dayKey();
  const special = [
    { id: 'xp', title: '⭐ Top explorers (XP)' },
    { id: 'pvp', title: '⚔️ Online duel rating' },
    { id: dailyBoard(today), title: `🧭 Today’s Compass Hunt (${today})` },
    { id: `geofinder-${today}`, title: `📷 Today’s Geo Finder (${today})`, unit: 'pts' },
    { id: `mystery-${today}`, title: `🕵️ Today’s Mystery Person (${today})`, unit: 'pts' },
  ];
  let current = query.get('board') || 'xp';
  root.innerHTML = '';
  const el = h(`<div>
    <div class="page-head"><h1>🏆 Leaderboards</h1><p class="muted">The best players worldwide. Play a game’s ranked setup while signed in to get on its board.</p></div>
    <div class="lb-layout">
      <nav class="lb-nav card">${[...special, ...BOARDS].map((b) => `<button data-b="${esc(b.id)}">${esc(b.title)}</button>`).join('')}</nav>
      <section class="card lb-main"></section>
    </div></div>`);
  root.appendChild(el);
  const main = el.querySelector('.lb-main');

  const show = async (id) => {
    current = id;
    el.querySelectorAll('.lb-nav button').forEach((b) => b.classList.toggle('on', b.dataset.b === id));
    const meta = special.find((s) => s.id === id) || BOARD[id] || (id.startsWith('compass-') ? { title: `🧭 Compass Hunt ${id.slice(8)}` } : id.startsWith('geofinder-') ? { title: `📷 Geo Finder ${id.slice(10)}`, unit: 'pts' } : id.startsWith('mystery-') ? { title: `🕵️ Mystery Person ${id.slice(8)}`, unit: 'pts' } : { title: id });
    main.innerHTML = `<h2>${esc(meta.title)}</h2>${meta.rule ? `<p class="muted small">Ranked setup: ${esc(meta.rule)}</p>` : ''}<div class="loading">Loading…</div>`;
    let rows;
    try {
      if (id === 'xp') rows = (await topPlayers('xp')).map((u) => ({ uid: u.uid, name: u.name, photo: u.photo, value: `${(u.xp || 0).toLocaleString()} XP` }));
      else if (id === 'pvp')
        rows = (await topPlayers('pvp.rating'))
          .filter((u) => u.pvp?.played)
          .map((u) => ({ uid: u.uid, name: u.name, photo: u.photo, value: `${Math.round(u.pvp.rating)}`, sub: `${u.pvp.wins}W · ${u.pvp.losses}L · ${u.pvp.draws}D` }));
      else
        rows = (await topScores(id)).map((r) => ({
          uid: r.uid, name: r.name, photo: r.photo,
          value: id.startsWith('compass-') ? `${7 - r.score}/6 guesses` : `${r.score.toLocaleString()}${(meta.unit || '').startsWith('/') ? '' : ' '}${meta.unit || ''}`,
          sub: fmtMs(r.ms),
        }));
    } catch (e) {
      console.warn(e);
      main.querySelector('.loading').outerHTML = `<p class="muted">The leaderboard couldn’t load. Check your connection and try again.</p>`;
      return;
    }
    if (current !== id) return;
    const me = account.uid();
    main.querySelector('.loading').outerHTML = rows.length
      ? `<ol class="lb-list">${rows
          .map(
            (r, i) => `<li class="${r.uid === me ? 'me' : ''}">
              <span class="lb-rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
              ${avatar(r.name, r.photo)}
              <span class="lb-name">${esc(r.name || 'Player')}${r.uid === me ? ' <span class="chip">you</span>' : ''}</span>
              <span class="lb-val"><b>${esc(r.value)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span>
            </li>`
          )
          .join('')}</ol>`
      : `<p class="muted">Nobody is on this board yet. Play its ranked setup to claim first place.</p>`;
  };
  el.querySelectorAll('.lb-nav button').forEach((b) => (b.onclick = () => show(b.dataset.b)));
  show(current);
}
