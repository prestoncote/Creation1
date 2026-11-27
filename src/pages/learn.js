import { h, esc, shuffle } from '../lib/util.js';
import { store } from '../lib/store.js';
import { LESSONS } from '../data/lessons.js';
import { mcq } from '../lib/game.js';

export function render(root, params) {
  if (params.id) return lesson(root, LESSONS.find((l) => l.id === params.id));
  const done = store.get().lessons;
  root.innerHTML = '';
  root.appendChild(
    h(`<div>
    <div class="page-head"><h1>🎓 Lessons</h1><p class="muted">Bite-sized explainers on how the world works. Finish the quick quiz at the end to complete a lesson.</p>
    <div class="muted small">${Object.keys(done).length}/${LESSONS.length} completed</div></div>
    <div class="lesson-grid">
      ${LESSONS.map(
        (l) => `<a class="card lesson-card ${done[l.id] ? 'done' : ''}" href="#/learn/${l.id}">
          <span class="lesson-emoji">${l.emoji}</span>
          <div><h3>${esc(l.title)}</h3><div class="muted small">${l.level} · ${l.mins} min read${done[l.id] ? ` · ✅ ${done[l.id]}/${l.quiz.length}` : ''}</div></div>
        </a>`
      ).join('')}
    </div></div>`)
  );
}

function lesson(root, l) {
  if (!l) {
    root.innerHTML = '<div class="card">Lesson not found. <a href="#/learn">All lessons</a></div>';
    return;
  }
  const idx = LESSONS.indexOf(l);
  const next = LESSONS[idx + 1];
  root.innerHTML = '';
  root.appendChild(
    h(`<article class="lesson">
    <a href="#/learn" class="muted">← All lessons</a>
    <header><span class="lesson-emoji big">${l.emoji}</span><h1>${esc(l.title)}</h1><div class="muted">${l.level} · ${l.mins} min read</div></header>
    ${l.sections.map((s) => `<section class="card"><h2>${esc(s.h)}</h2>${s.body}</section>`).join('')}
    <section class="card quiz-box"><h2>✏️ Check your understanding</h2><div class="lesson-quiz"><button class="btn primary start">Start quiz (${l.quiz.length} questions)</button></div></section>
    ${next ? `<a class="card next-lesson" href="#/learn/${next.id}"><span class="muted small">Next lesson</span><b>${next.emoji} ${esc(next.title)} →</b></a>` : ''}
  </article>`)
  );
  root.querySelector('.start').onclick = async () => {
    const box = root.querySelector('.lesson-quiz');
    let score = 0;
    for (let i = 0; i < l.quiz.length; i++) {
      const q = l.quiz[i];
      const ok = await mcq(box, {
        prompt: `<div class="muted small">Question ${i + 1} of ${l.quiz.length}</div><h3>${esc(q.q)}</h3>`,
        options: shuffle([{ html: esc(q.a), correct: true }, ...q.w.map((w) => ({ html: esc(w) }))]),
      });
      if (ok) score++;
    }
    const st = store.get();
    const first = st.lessons[l.id] == null;
    st.lessons[l.id] = Math.max(score, st.lessons[l.id] || 0);
    store.addXP(first ? 30 + score * 10 : score * 3);
    box.innerHTML = `<div class="good-bg card"><h3>${score === l.quiz.length ? 'Perfect! 🎉' : `You scored ${score}/${l.quiz.length}`}</h3><p>Lesson complete. ${first ? `+${30 + score * 10} XP` : `+${score * 3} XP`}</p><button class="btn retry">Retry quiz</button></div>`;
    box.querySelector('.retry').onclick = () => lesson(root, l);
  };
}
