import { h, esc, toast } from '../lib/util.js';
import { account } from '../lib/account.js';
import { store } from '../lib/store.js';
import * as pvp from '../lib/pvp.js';

const avatar = (p) =>
  p?.photo && /^https:\/\//.test(p.photo)
    ? `<img class="avatar" src="${esc(p.photo)}" alt="" referrerpolicy="no-referrer">`
    : `<span class="avatar">${esc((p?.name || '?').slice(0, 1).toUpperCase())}</span>`;

export function render(root, params, query) {
  let cleanup = () => {};
  const setCleanup = (fn) => {
    cleanup();
    cleanup = fn || (() => {});
  };

  if (!account.online) {
    root.innerHTML = `<div class="page-head"><h1>⚔️ Online Duels</h1></div><section class="card"><h3>Online play isn’t set up yet</h3><p class="muted">This copy of Terra runs offline. Head-to-head matches need a Firebase project behind them; follow <b>SETUP.md</b> in the project to switch them on.</p><a class="btn" href="#/games">Play solo games</a></section>`;
    return;
  }
  if (!account.signedIn()) {
    const room = query.get('room');
    root.innerHTML = `<div class="page-head"><h1>⚔️ Online Duels</h1></div><section class="card center-card"><div class="game-emoji big">⚔️</div><h2>${room ? `You’re invited to room ${esc(room)}` : 'Challenge players around the world'}</h2><p class="muted">Sign in, or play as a guest, to join live head-to-head matches.</p><a class="btn primary lg" href="#/signin?next=${encodeURIComponent(location.hash)}">Sign in to play</a></section>`;
    return;
  }

  lobby();
  const room = query.get('room');
  if (room) enter(() => pvp.joinMatch(room));
  return () => cleanup();

  function lobby() {
    setCleanup();
    const p = account.profile()?.pvp || { rating: 1000, wins: 0, losses: 0, draws: 0 };
    let mode = 'flags';
    root.innerHTML = '';
    const el = h(`<div>
      <div class="page-head row-between"><div><h1>⚔️ Online Duels</h1><p class="muted">Ten questions, ten seconds each. Faster correct answers score more.</p></div>
        <div class="card me-card">${avatar({ name: account.name(), photo: account.photo() })}<div><b>${esc(account.name())}</b><div class="muted small">Rating <b>${Math.round(p.rating)}</b> · ${p.wins}W ${p.losses}L ${p.draws}D</div></div></div>
      </div>
      <h3>1. Pick a mode</h3>
      <div class="mode-grid">${Object.entries(pvp.MODES)
        .map(([k, m]) => `<button class="card mode-card ${k === mode ? 'on' : ''}" data-mode="${k}"><span class="game-emoji">${m.emoji}</span><b>${m.title}</b><span class="muted small">${m.desc}</span></button>`)
        .join('')}</div>
      <h3>2. Find an opponent</h3>
      <div class="grid-3 lobby-actions">
        <div class="card"><h3>🌐 Quick match</h3><p class="muted small">Get paired with the next player looking for the same mode.</p><button class="btn primary quick">Find opponent</button></div>
        <div class="card"><h3>🔒 Private room</h3><p class="muted small">Create a room and send the code or link to a friend.</p><button class="btn create">Create room</button></div>
        <div class="card"><h3>🔑 Join a room</h3><p class="muted small">Have a code from a friend? Enter it here.</p><form class="row join"><input id="room-code" type="text" maxlength="5" placeholder="ABCDE" autocapitalize="characters" aria-label="Room code"><button class="btn">Join</button></form></div>
      </div>
      <p class="muted small">Your duel rating is on the <a href="#/leaderboards?board=pvp">leaderboard</a>.</p>
    </div>`);
    root.appendChild(el);
    el.querySelectorAll('[data-mode]').forEach(
      (b) =>
        (b.onclick = () => {
          mode = b.dataset.mode;
          el.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('on', x === b));
        })
    );
    el.querySelector('.quick').onclick = () => enter(() => pvp.quickMatch(mode), { searching: true });
    el.querySelector('.create').onclick = () => enter(() => pvp.createMatch(mode, false));
    el.querySelector('.join').onsubmit = (e) => {
      e.preventDefault();
      const code = el.querySelector('#room-code').value.trim();
      if (code.length === 5) enter(() => pvp.joinMatch(code));
      else toast('Room codes have 5 characters');
    };
  }

  async function enter(getCode, { searching = false } = {}) {
    root.innerHTML = `<div class="loading">${searching ? 'Looking for an opponent…' : 'Connecting…'}</div>`;
    let code;
    try {
      await pvp.syncClock();
      code = await getCode();
    } catch (e) {
      console.warn(e);
      toast(e.message || 'Could not connect');
      return lobby();
    }
    match(code, searching);
  }

  function match(code, searching) {
    let m = null, qs = null, view = '', lastKey = '', ended = false, forfeited = false, myResult = null, cleanupKey = null;
    const unsub = pvp.watchMatch(code, async (data) => {
      if (!data) {
        if (!ended) {
          toast('The room was closed');
          lobby();
        }
        return;
      }
      const first = !m;
      m = data;
      if (m.status === 'active' && !qs) qs = await pvp.buildQuestions(m.mode, code);
      if (first || m.status !== 'waiting') tick(true);
    });
    const hb = setInterval(() => m && pvp.heartbeat(code), 5000);
    const timer = setInterval(() => tick(false), 100);
    setCleanup(() => {
      unsub();
      cleanupKey?.();
      clearInterval(hb);
      clearInterval(timer);
      if (m?.status === 'waiting' && m.host === account.uid()) pvp.cancelMatch(code);
    });

    function tick(dataChanged) {
      if (!m) return;
      if (m.status === 'waiting') return waiting();
      if (!qs) return;
      if (ended) return finish(forfeited); // once decided, stay on the results screen
      const opp = m.order.find((u) => u !== account.uid());
      const oppGone = opp && (m.hb?.[opp] || 0) < pvp.now() - 20000;
      const t = pvp.timeline(m);
      if (t.phase === 'done' || oppGone) {
        forfeited = oppGone && t.phase !== 'done';
        return finish(forfeited);
      }
      const key = `${t.phase}:${t.i}`;
      if (key !== lastKey || dataChanged) {
        lastKey = key;
        play(t);
      }
      const bar = root.querySelector('.duel-timer i');
      if (bar) {
        const pct = t.phase === 'question' ? Math.max(0, 1 - (pvp.now() - t.qStart) / pvp.ANSWER_MS) : t.phase === 'countdown' ? 1 : 0;
        bar.style.width = pct * 100 + '%';
      }
      const cd = root.querySelector('.countdown b');
      if (cd && t.phase === 'countdown') cd.textContent = Math.ceil(t.msLeft / 1000);
    }

    function waiting() {
      if (view === 'waiting') return;
      view = 'waiting';
      const link = `${location.origin}${location.pathname}#/online?room=${code}`;
      root.innerHTML = '';
      const el = h(`<section class="card center-card waiting">
        <div class="game-emoji big pulse">${pvp.MODES[m.mode].emoji}</div>
        <h2>${pvp.MODES[m.mode].title}</h2>
        ${
          m.public
            ? `<p>Searching for an opponent…</p><p class="muted small">Room code <b>${code}</b>. A friend can join with it too.</p>`
            : `<p>Share this code with a friend:</p><div class="room-code">${code}</div><div class="row center"><button class="btn copy">Copy invite link</button></div>`
        }
        <button class="btn ghost cancel">Cancel</button>
      </section>`);
      root.appendChild(el);
      el.querySelector('.copy')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(link);
          toast('Invite link copied');
        } catch {
          prompt('Copy this link', link);
        }
      });
      el.querySelector('.cancel').onclick = () => lobby();
    }

    function header(sc, t) {
      return `<div class="duel-head">${m.order
        .map((uid) => {
          const p = m.players[uid];
          return `<div class="duel-player ${uid === account.uid() ? 'mine' : ''}">${avatar(p)}<div><b>${esc(p.name)}</b>${uid === account.uid() ? ' <span class="chip">you</span>' : ''}<div class="duel-score">${sc[uid]}</div></div></div>`;
        })
        .join('<div class="duel-vs">VS</div>')}</div>
        <div class="duel-meta muted small">${pvp.MODES[m.mode].emoji} ${pvp.MODES[m.mode].title} · ${t.phase === 'countdown' ? 'Get ready' : `Question ${t.i + 1} of ${pvp.QUESTIONS}`}</div>
        <div class="duel-timer"><i></i></div>`;
    }

    function play(t) {
      view = 'play';
      const sc = pvp.scores(m, qs, t.phase === 'reveal' ? t.i + 1 : t.i);
      if (t.phase === 'countdown') {
        root.innerHTML = `<div class="duel">${header(sc, t)}<div class="card center-card countdown"><p>Match found!</p><b>${Math.ceil(t.msLeft / 1000)}</b></div></div>`;
        return;
      }
      const q = qs[t.i];
      const mine = m.answers?.[account.uid()]?.[t.i];
      const opp = m.order.find((u) => u !== account.uid());
      const theirs = m.answers?.[opp]?.[t.i];
      const reveal = t.phase === 'reveal';
      root.innerHTML = `<div class="duel">${header(sc, t)}
        <div class="mcq"><div class="mcq-prompt">${q.prompt}</div>
        <div class="mcq-options">${q.options
          .map((o, j) => {
            let cls = '';
            if (reveal && j === q.answer) cls = 'right';
            else if (reveal && mine?.c === j) cls = 'wrong';
            else if (!reveal && mine?.c === j) cls = 'picked';
            const marks = reveal && theirs?.c === j ? `<span class="opp-mark" title="${esc(m.players[opp].name)}">${esc(m.players[opp].name.slice(0, 1).toUpperCase())}</span>` : '';
            return `<button class="opt ${cls}" data-j="${j}" ${mine || reveal ? 'disabled' : ''}><kbd>${j + 1}</kbd><span>${o}</span>${marks}</button>`;
          })
          .join('')}</div>
        <div class="mcq-feedback">${
          reveal
            ? `<div class="${mine?.c === q.answer ? 'good' : 'bad'}">${mine ? (mine.c === q.answer ? `✓ +${pvp.points(mine, q)}` : '✗ Wrong') : '⏱ Too slow'}</div><p>${q.explain}</p>`
            : mine
              ? `<p class="muted">Locked in. Waiting for ${esc(m.players[opp].name)}…</p>`
              : theirs
                ? `<p class="muted">${esc(m.players[opp].name)} has answered!</p>`
                : ''
        }</div></div></div>`;
      if (!mine && !reveal) {
        const answer = (j) => {
          const ms = pvp.now() - t.qStart;
          if (ms > pvp.ANSWER_MS) return;
          root.querySelectorAll('.opt').forEach((b) => (b.disabled = true));
          root.querySelector(`.opt[data-j="${j}"]`)?.classList.add('picked');
          pvp.sendAnswer(code, t.i, j, ms).catch(() => toast('Answer not sent. Check your connection.'));
        };
        root.querySelectorAll('.opt').forEach((b) => (b.onclick = () => answer(+b.dataset.j)));
        const onKey = (e) => {
          const n = parseInt(e.key, 10);
          if (n >= 1 && n <= 4 && root.querySelector('.opt:not(:disabled)')) answer(n - 1);
        };
        window.addEventListener('keydown', onKey);
        const prev = cleanupKey;
        prev?.();
        cleanupKey = () => window.removeEventListener('keydown', onKey);
      }
    }
    async function finish(forfeit) {
      cleanupKey?.();
      const opp = m.order.find((u) => u !== account.uid());
      const sc = pvp.scores(m, qs);
      if (!ended) {
        ended = true;
        pvp.finishMatch(code);
        myResult = forfeit ? 'win' : sc[account.uid()] > sc[opp] ? 'win' : sc[account.uid()] < sc[opp] ? 'loss' : 'draw';
        store.addXP(myResult === 'win' ? 60 : myResult === 'draw' ? 35 : 20);
        pvp
          .recordResult(code, myResult, m.players[opp].rating)
          .then((d) => {
            const el = root.querySelector('.rating-delta');
            if (el) el.textContent = `Rating ${d >= 0 ? '+' : ''}${d}`;
          })
          .catch((e) => console.warn(e));
      }
      // Re-render the results screen when the match doc changes (e.g. a rematch offer arrives).
      const key = `done:${m.rematch || ''}`;
      if (view === key) return;
      view = key;
      const delta = root.querySelector('.rating-delta')?.textContent || '';
      const mineRematch = m.rematch && m.rematchBy === account.uid();
      root.innerHTML = '';
      const el = h(`<section class="card results duel-results">
        <div class="game-emoji big">${myResult === 'win' ? '🏆' : myResult === 'draw' ? '🤝' : '🌱'}</div>
        <h1>${myResult === 'win' ? (forfeit ? 'Your opponent left. You win!' : 'Victory!') : myResult === 'draw' ? 'It’s a draw' : 'Defeat'}</h1>
        <div class="duel-final">${m.order
          .map((uid) => `<div class="${uid === account.uid() ? 'mine' : ''}">${avatar(m.players[uid])}<b>${esc(m.players[uid].name)}</b><span class="score-big">${sc[uid]}</span></div>`)
          .join('<span class="duel-vs">–</span>')}</div>
        <p class="rating-delta muted">${esc(delta || 'Updating rating…')}</p>
        <div class="row center">
          ${
            forfeit
              ? ''
              : m.rematch
                ? mineRematch
                  ? `<span class="muted">Rematch offered. Waiting for ${esc(m.players[opp].name)}…</span>`
                  : `<button class="btn primary accept">Accept rematch</button>`
                : `<button class="btn primary rematch">Rematch</button>`
          }
          <button class="btn lobby-btn">Back to lobby</button>
          <a class="btn ghost" href="#/leaderboards?board=pvp">Leaderboard</a>
        </div></section>`);
      root.appendChild(el);
      el.querySelector('.lobby-btn').onclick = () => lobby();
      el.querySelector('.rematch')?.addEventListener('click', async (e) => {
        e.target.disabled = true;
        try {
          const next = await pvp.createMatch(m.mode, false);
          await pvp.offerRematch(code, next);
          setCleanup();
          match(next);
        } catch (err) {
          toast(err.message);
        }
      });
      el.querySelector('.accept')?.addEventListener('click', () => enter(() => pvp.joinMatch(m.rematch)));
    }
  }
}
