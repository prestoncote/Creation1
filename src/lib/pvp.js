// Real-time head-to-head matches on Firestore.
//
// Both players generate identical questions from the match id (seeded RNG). Timing is derived from a
// shared start time plus the answer times both players write, so no server code is needed: every client
// computes the same timeline from the same match document.
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, runTransaction, collection, query, where, orderBy, limit, getDocs, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { account } from './account.js';
import { COUNTRIES, flagUrl } from '../data/countries.js';
import { TRIVIA } from '../data/trivia.js';
import { seeded, esc } from './util.js';
import { loadWorld } from './map.js';
import { silhouetteSVG } from './shapes.js';

export const QUESTIONS = 10;
export const ANSWER_MS = 10000;
export const REVEAL_MS = 2500;
export const COUNTDOWN_MS = 4000;

export const MODES = {
  flags: { emoji: '🏁', title: 'Flag Duel', desc: 'Name the country from its flag.' },
  capitals: { emoji: '🏛️', title: 'Capital Clash', desc: 'Pick the capital city.' },
  silhouette: { emoji: '🔲', title: 'Shape Showdown', desc: 'Recognise countries by outline.' },
  trivia: { emoji: '🧠', title: 'Trivia Battle', desc: 'General geography knowledge.' },
};

// ---- clock: estimate offset between this device and Firestore's server clock ----
let offset = 0;
export const now = () => Date.now() + offset;
export async function syncClock() {
  const ref = doc(db, 'users', account.uid());
  const t0 = Date.now();
  await setDoc(ref, { seen: serverTimestamp() }, { merge: true });
  const t1 = Date.now();
  const snap = await getDoc(ref);
  const server = snap.data()?.seen?.toMillis?.();
  if (server) offset = server - (t0 + t1) / 2;
}

// ---- deterministic questions ----
const shuffleR = (arr, r) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export async function buildQuestions(mode, seed) {
  const r = seeded('pvp:' + seed);
  const sov = COUNTRIES.filter((c) => c.independent);
  const mc = (answer, pool, label) => {
    const opts = shuffleR([answer, ...shuffleR(pool.filter((x) => x.id !== answer.id), r).slice(0, 3)], r);
    return { options: opts.map(label), answer: opts.indexOf(answer) };
  };
  if (mode === 'trivia') {
    return shuffleR(TRIVIA, r)
      .slice(0, QUESTIONS)
      .map((t) => {
        const opts = shuffleR([t.a, ...t.w], r);
        return { prompt: `<div class="chip">${esc(t.cat)}</div><h2>${esc(t.q)}</h2>`, options: opts.map(esc), answer: opts.indexOf(t.a), explain: esc(t.fact) };
      });
  }
  if (mode === 'silhouette') {
    const { features } = await loadWorld();
    const feat = {};
    for (const f of features) if (f.country) feat[f.country.id] = f;
    const pool = sov.filter((c) => feat[c.id] && c.area > 20000);
    return shuffleR(pool, r)
      .slice(0, QUESTIONS)
      .map((c) => {
        const same = pool.filter((x) => x.continent === c.continent);
        return { prompt: `<div class="sil-frame">${silhouetteSVG(feat[c.id], 220)}</div>`, ...mc(c, same.length >= 4 ? same : pool, (o) => esc(o.name)), explain: `${c.flag} ${esc(c.name)}` };
      });
  }
  const pool = mode === 'capitals' ? sov.filter((c) => c.capital.length) : sov;
  return shuffleR(pool, r)
    .slice(0, QUESTIONS)
    .map((c) =>
      mode === 'flags'
        ? {
            prompt: `<div class="flag-frame"><img class="flag-img" src="${flagUrl(c, 640)}" alt="Flag" onerror="this.outerHTML='<span class=&quot;flag-emoji xxl&quot;>${c.flag}</span>'"></div>`,
            ...mc(c, pool, (o) => esc(o.name)),
            explain: `${c.flag} ${esc(c.name)}`,
          }
        : {
            prompt: `<div class="flag-emoji xl">${c.flag}</div><h2>${esc(c.name)}</h2><p class="muted">What is the capital?</p>`,
            ...mc(c, pool, (o) => esc(o.capital[0])),
            explain: `${esc(c.capital[0])} is the capital of ${esc(c.name)}`,
          }
    );
}

// ---- timeline: the same pure function runs on both clients ----
export function timeline(m, t = now()) {
  const [a, b] = m.order;
  const ans = m.answers || {};
  let qStart = m.startAt;
  if (t < qStart) return { phase: 'countdown', i: 0, qStart, msLeft: qStart - t };
  for (let i = 0; i < QUESTIONS; i++) {
    const ma = ans[a]?.[i]?.ms, mb = ans[b]?.[i]?.ms;
    const both = ma != null && mb != null;
    const end = qStart + (both ? Math.min(ANSWER_MS, Math.max(ma, mb)) : ANSWER_MS);
    if (t < end) return { phase: 'question', i, qStart, end };
    if (t < end + REVEAL_MS) return { phase: 'reveal', i, qStart, end };
    qStart = end + REVEAL_MS;
  }
  return { phase: 'done', i: QUESTIONS };
}

export const points = (a, q) => (a && a.c === q.answer ? 100 + Math.round(50 * Math.max(0, 1 - a.ms / ANSWER_MS)) : 0);

export function scores(m, qs, upTo = QUESTIONS) {
  const out = {};
  for (const uid of m.order) {
    out[uid] = 0;
    for (let i = 0; i < Math.min(upTo, qs.length); i++) out[uid] += points(m.answers?.[uid]?.[i], qs[i]);
  }
  return out;
}

// ---- lobby operations ----
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
const me = () => ({ name: account.name(), photo: account.photo(), rating: Math.round(account.profile()?.pvp?.rating ?? 1000) });

export async function createMatch(mode, isPublic) {
  for (let tries = 0; tries < 5; tries++) {
    const code = newCode();
    const ref = doc(db, 'matches', code);
    try {
      await runTransaction(db, async (tx) => {
        if ((await tx.get(ref)).exists()) throw new Error('taken');
        tx.set(ref, {
          code, mode, public: isPublic, status: 'waiting', host: account.uid(),
          order: [account.uid()], players: { [account.uid()]: me() }, answers: {}, hb: { [account.uid()]: now() },
          createdAt: serverTimestamp(),
        });
      });
      return code;
    } catch (e) {
      if (e.message !== 'taken') throw e;
    }
  }
  throw new Error('Could not create a room. Try again.');
}

export async function joinMatch(code) {
  code = code.toUpperCase().trim();
  const ref = doc(db, 'matches', code);
  await runTransaction(db, async (tx) => {
    const s = await tx.get(ref);
    if (!s.exists()) throw new Error('No room uses that code. Check it and try again.');
    const m = s.data();
    if (m.order.includes(account.uid())) return; // already in it
    if (m.status !== 'waiting' || m.order.length >= 2) throw new Error('That room already has two players.');
    tx.update(ref, {
      order: [...m.order, account.uid()],
      [`players.${account.uid()}`]: me(),
      [`hb.${account.uid()}`]: now(),
      status: 'active',
      startAt: now() + COUNTDOWN_MS,
    });
  });
  return code;
}

/** Join the freshest open public match for this mode, or open one and wait. Returns the match code. */
export async function quickMatch(mode) {
  const snap = await getDocs(
    query(collection(db, 'matches'), where('status', '==', 'waiting'), where('public', '==', true), where('mode', '==', mode), orderBy('createdAt', 'desc'), limit(10))
  );
  for (const d of snap.docs) {
    const m = d.data();
    if (m.host === account.uid()) continue;
    if ((m.hb?.[m.host] || 0) < now() - 30000) continue; // host went away
    try {
      return await joinMatch(d.id);
    } catch {}
  }
  return createMatch(mode, true);
}

export const watchMatch = (code, fn) => onSnapshot(doc(db, 'matches', code), (s) => fn(s.exists() ? s.data() : null));
export const sendAnswer = (code, i, c, ms) => updateDoc(doc(db, 'matches', code), { [`answers.${account.uid()}.${i}`]: { c, ms: Math.round(ms) } });
export const heartbeat = (code) => updateDoc(doc(db, 'matches', code), { [`hb.${account.uid()}`]: now() }).catch(() => {});
export const cancelMatch = (code) => deleteDoc(doc(db, 'matches', code)).catch(() => {});
export const finishMatch = (code) => updateDoc(doc(db, 'matches', code), { status: 'done' }).catch(() => {});
export const offerRematch = (code, next) => updateDoc(doc(db, 'matches', code), { rematch: next, rematchBy: account.uid() });

/** Update this player's own rating and record once per match (Elo, K = 32). Returns the rating change. */
export async function recordResult(code, result, oppRating) {
  const ref = doc(db, 'users', account.uid());
  return runTransaction(db, async (tx) => {
    const u = (await tx.get(ref)).data() || {};
    const p = { rating: 1000, wins: 0, losses: 0, draws: 0, played: 0, ...(u.pvp || {}) };
    if (p.lastMatch === code) return 0;
    const S = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;
    const E = 1 / (1 + 10 ** ((oppRating - p.rating) / 400));
    const delta = Math.round(32 * (S - E));
    tx.set(ref, {
      pvp: {
        rating: p.rating + delta, played: p.played + 1, lastMatch: code,
        wins: p.wins + (S === 1 ? 1 : 0), losses: p.losses + (S === 0 ? 1 : 0), draws: p.draws + (S === 0.5 ? 1 : 0),
      },
    }, { merge: true });
    return delta;
  });
}
