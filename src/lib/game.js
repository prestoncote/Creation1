import { h, esc } from './util.js';
import { store } from './store.js';
import { CONTINENTS } from '../data/countries.js';
import { submitScore, BOARD } from './leaderboard.js';
import { account } from './account.js';

let t0 = performance.now(); // start of the current game, set when its HUD appears

/** Setup screen. fields: [{key, label, options:[{value,label}], default}] */
export function setup(root, meta, fields = [], { region = true } = {}) {
  const all = [
    ...(region
      ? [{ key: 'region', label: 'Region', options: ['World', ...CONTINENTS].map((v) => ({ value: v, label: v })), default: 'World' }]
      : []),
    ...fields,
  ];
  const best = store.get().best[meta.id];
  root.innerHTML = '';
  const el = h(`
    <section class="card setup">
      <div class="setup-head">
        <div class="game-emoji big">${meta.emoji}</div>
        <div>
          <h1>${esc(meta.title)}</h1>
          <p class="muted">${esc(meta.desc)}</p>
        </div>
      </div>
      <div class="how"><b>How to play:</b> ${meta.how}</div>
      ${meta.ranked ? `<div class="ranked-note">🏆 <b>Ranked setup:</b> ${esc(meta.ranked)}. ${account.online ? (account.signedIn() ? 'Your best run goes on the global leaderboard.' : '<a href="#/signin">Sign in</a> to post scores to the global leaderboard.') : ''}</div>` : ''}
      <form class="setup-form">
        ${all
          .map(
            (f) => `
          <fieldset>
            <legend>${esc(f.label)}</legend>
            <div class="seg">
              ${f.options
                .map(
                  (o) => `<label><input type="radio" name="${f.key}" value="${esc(o.value)}" ${
                    o.value === (f.default ?? f.options[0].value) ? 'checked' : ''
                  }><span>${esc(o.label)}</span></label>`
                )
                .join('')}
            </div>
          </fieldset>`
          )
          .join('')}
        <div class="setup-actions">
          <button class="btn primary lg" type="submit">Start ▶</button>
          ${best != null ? `<span class="muted">Personal best: <b>${best}</b></span>` : ''}
        </div>
      </form>
    </section>`);
  root.appendChild(el);
  return new Promise((resolve) => {
    el.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      resolve(Object.fromEntries(fd.entries()));
    });
  });
}

/** Header for an in-progress game. Returns updater. */
export function hud(root, meta) {
  t0 = performance.now();
  const el = h(`
    <div class="hud">
      <a class="back" href="#/games" aria-label="Back to games">←</a>
      <div class="hud-title">${meta.emoji} ${esc(meta.title)}</div>
      <div class="hud-stats"><span class="hud-q"></span><span class="hud-score"></span><span class="hud-extra"></span></div>
      <div class="progress"><i></i></div>
    </div>`);
  root.appendChild(el);
  return ({ q, total, score, extra }) => {
    if (q != null) el.querySelector('.hud-q').textContent = total ? `Q ${q}/${total}` : `#${q}`;
    if (score != null) el.querySelector('.hud-score').textContent = `★ ${score}`;
    if (extra != null) el.querySelector('.hud-extra').innerHTML = extra;
    if (total) el.querySelector('.progress i').style.width = `${((q - 1) / total) * 100}%`;
  };
}

/** Multiple-choice question. options: [{html, correct}] ; resolves to boolean */
export function mcq(container, { prompt, options, explain, onAnswer }) {
  const el = h(`
    <div class="mcq">
      <div class="mcq-prompt">${prompt}</div>
      <div class="mcq-options">
        ${options.map((o, i) => `<button class="opt" data-i="${i}"><kbd>${i + 1}</kbd><span>${o.html}</span></button>`).join('')}
      </div>
      <div class="mcq-feedback"></div>
    </div>`);
  container.innerHTML = '';
  container.appendChild(el);
  return new Promise((resolve) => {
    let done = false;
    const choose = (i) => {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', onKey);
      const ok = !!options[i].correct;
      onAnswer?.(ok, i);
      el.querySelectorAll('.opt').forEach((b, j) => {
        b.disabled = true;
        if (options[j].correct) b.classList.add('right');
        else if (j === i) b.classList.add('wrong');
      });
      const fb = el.querySelector('.mcq-feedback');
      fb.innerHTML = `<div class="${ok ? 'good' : 'bad'}">${ok ? '✓ Correct!' : '✗ Not quite.'}</div>${explain ? `<p>${explain}</p>` : ''}
        <button class="btn primary next">Next →</button>`;
      const next = fb.querySelector('.next');
      next.focus();
      const go = () => {
        window.removeEventListener('keydown', onNext);
        resolve(ok);
      };
      const onNext = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          go();
        }
      };
      next.onclick = go;
      setTimeout(() => window.addEventListener('keydown', onNext), 50);
    };
    const onKey = (e) => {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= options.length) choose(n - 1);
    };
    window.addEventListener('keydown', onKey);
    el.querySelectorAll('.opt').forEach((b) => (b.onclick = () => choose(+b.dataset.i)));
  });
}

/** Results card; awards XP. */
export function results(root, { meta, score, max, xpPer = 10, summary = '', review = [], onReplay, board = null }) {
  const ms = performance.now() - t0;
  const xp = Math.round(score * xpPer);
  const isBest = store.record(meta.id, score);
  store.addXP(xp);
  const pct = max ? Math.round((score / max) * 100) : null;
  const verdict =
    pct == null ? '' : pct === 100 ? 'Flawless! 🏆' : pct >= 80 ? 'Excellent! 🌟' : pct >= 60 ? 'Nice work! 👍' : pct >= 40 ? 'Getting there 🧭' : 'Keep exploring 🌱';
  root.innerHTML = '';
  root.appendChild(
    h(`
    <section class="card results">
      <div class="game-emoji big">${meta.emoji}</div>
      <h1>${verdict || 'Game over'}</h1>
      <div class="score-big">${score}${max ? `<small>/${max}</small>` : ''}</div>
      ${isBest ? '<div class="badge gold">New personal best!</div>' : ''}
      <p class="muted">+${xp} XP earned</p>
      ${board ? `<div class="lb-result muted small">${account.online ? (account.signedIn() ? 'Posting to the leaderboard…' : '<a href="#/signin">Sign in</a> to put this score on the global leaderboard.') : ''}</div>` : ''}
      ${summary ? `<p>${summary}</p>` : ''}
      ${
        review.length
          ? `<details class="review"><summary>Review answers (${review.length})</summary><ul>${review
              .map((r) => `<li class="${r.ok ? 'ok' : 'miss'}">${r.ok ? '✓' : '✗'} ${r.html}</li>`)
              .join('')}</ul></details>`
          : ''
      }
      <div class="row center">
        <button class="btn primary replay">Play again</button>
        <a class="btn" href="#/games">All games</a>
        <a class="btn ghost" href="#/study">Study these</a>
      </div>
    </section>`)
  );
  root.querySelector('.replay').onclick = onReplay;
  if (board) {
    submitScore(board, score, ms).then((r) => {
      const el = root.querySelector('.lb-result');
      if (!el || !r) return;
      el.innerHTML = `${r.posted ? '🏆 New leaderboard best! ' : ''}You're <b>#${r.rank}</b> on the <a href="#/leaderboards?board=${encodeURIComponent(board)}">${esc(BOARD[board]?.title || 'leaderboard')}</a> board.`;
    });
  }
}
