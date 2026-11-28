import { h, esc, toast } from '../lib/util.js';
import { store, TITLES } from '../lib/store.js';
import { GAMES } from '../games/index.js';
import { LESSONS } from '../data/lessons.js';
import { account } from '../lib/account.js';

export function render(root) {
  const st = store.get();
  const lv = store.level();
  const cards = Object.values(st.cards);
  const mastered = cards.filter((c) => c.box >= 4).length;
  const dailies = Object.values(st.daily).filter((d) => d.done);
  const wins = dailies.filter((d) => d.won).length;
  root.innerHTML = '';
  root.appendChild(
    h(`<div>
    <div class="page-head"><h1>🏆 Your Progress</h1></div>
    ${
      account.online
        ? account.signedIn()
          ? `<section class="card acct-card"><div><h3>Account</h3><p class="muted small">${account.isGuest() ? 'Guest account. Your progress lives on this device only.' : `Signed in as ${esc(account.user().email || account.name())}. Your XP syncs across devices.`}</p></div>
             <form class="row rename"><label class="field grow"><span>Leaderboard name</span><input id="display-name" type="text" maxlength="24" value="${esc(account.name())}"></label><button class="btn">Save name</button></form>
             <p class="muted small">Duel rating <b>${Math.round(account.profile()?.pvp?.rating ?? 1000)}</b> · ${account.profile()?.pvp?.wins ?? 0} wins · ${account.profile()?.pvp?.losses ?? 0} losses</p></section>`
          : `<section class="card acct-card"><h3>Save your progress online</h3><p class="muted">Sign in to sync XP across devices, get on the leaderboards and play online duels.</p><a class="btn primary" href="#/signin?next=%23%2Fprogress">Sign in</a></section>`
        : ''
    }
    <section class="card level-card">
      <div class="level-ring"><span>${lv.level}</span></div>
      <div class="grow">
        <h2>${esc(lv.title)}</h2>
        <div class="xpbar"><i style="width:${(lv.into / lv.need) * 100}%"></i></div>
        <div class="muted small">${st.xp.toLocaleString()} XP total · ${lv.need - lv.into} XP to level ${lv.level + 1}</div>
        <div class="titles">${TITLES.map((t, i) => `<span class="chip ${i <= Math.floor((lv.level - 1) / 3) ? 'on' : ''}">${t}</span>`).join('')}</div>
      </div>
    </section>
    <div class="kpis">
      <div class="card kpi"><span class="big">🔥 ${st.streak.count}</span><span>Day streak</span></div>
      <div class="card kpi"><span class="big">${Object.values(st.played).reduce((a, b) => a + b, 0)}</span><span>Games played</span></div>
      <div class="card kpi"><span class="big">${mastered}</span><span>Cards mastered</span></div>
      <div class="card kpi"><span class="big">${Object.keys(st.lessons).length}/${LESSONS.length}</span><span>Lessons done</span></div>
      <div class="card kpi"><span class="big">${wins}/${dailies.length}</span><span>Daily puzzles solved</span></div>
    </div>
    <section class="card">
      <h3>Personal bests</h3>
      <table class="compare"><tr><th>Game</th><th>Best</th><th>Played</th></tr>
      ${GAMES.map((g) => `<tr><td><a href="#/play/${g.id}">${g.emoji} ${esc(g.title)}</a></td><td>${st.best[g.id] ?? '—'}</td><td>${st.played[g.id] || 0}</td></tr>`).join('')}
      </table>
    </section>
    <section class="card danger-zone">
      <h3>Reset</h3><p class="muted small">Progress is stored only in this browser.</p>
      <button class="btn reset">Reset all progress</button>
    </section>
  </div>`)
  );
  root.querySelector('.rename')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await account.rename(root.querySelector('#display-name').value);
    toast('Name saved');
  });
  // In-page confirmation (browser confirm() dialogs are blocked in some embedded viewers).
  const btn = root.querySelector('.reset');
  btn.onclick = () => {
    if (btn.dataset.armed) {
      store.reset();
      render(root);
      return;
    }
    btn.dataset.armed = '1';
    btn.textContent = 'Click again to erase everything';
    btn.classList.add('bad-btn');
    setTimeout(() => {
      delete btn.dataset.armed;
      btn.textContent = 'Reset all progress';
      btn.classList.remove('bad-btn');
    }, 4000);
  };
}
