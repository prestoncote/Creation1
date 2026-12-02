// Global leaderboards stored in Firestore: one document per (board, player) holding their best run.
import { doc, getDoc, setDoc, collection, query, where, orderBy, limit, getDocs, getCountFromServer, serverTimestamp } from 'firebase/firestore';
import { db, online } from './firebase.js';
import { account } from './account.js';

/** Boards a player can rank on. `fmt` turns a stored score into display text. */
export const BOARDS = [
  { id: 'geofinder', title: '📷 Geo Finder', rule: 'Everything · 5 photos', unit: 'pts' },
  { id: 'mystery', title: '🕵️ Mystery Person', rule: 'Practice, no filters (score = 9 − guesses)', unit: 'pts' },
  { id: 'timemachine', title: '⏳ Time Machine', rule: 'All of history · 10 events', unit: 'pts' },
  { id: 'whichfirst', title: '🔀 Which Came First?', rule: 'Everything', unit: 'streak' },
  { id: 'rankit', title: '📊 Rank It', rule: 'World · Mixed · 8 rounds', unit: 'pts' },
  { id: 'ballpark', title: '🎯 Ballpark', rule: 'World · Mixed · 10 questions', unit: 'pts' },
  { id: 'pinpoint', title: '📍 Pinpoint', rule: 'World · 20 rounds', unit: 'pts' },
  { id: 'flags', title: '🏁 Flag Frenzy', rule: 'World · 20 questions · Flag → Country', unit: '/20' },
  { id: 'capitals', title: '🏛️ Capital Cities', rule: 'World · 20 questions · Country → Capital', unit: '/20' },
  { id: 'silhouette', title: '🔲 Silhouette', rule: 'World · 20 questions · Everything', unit: '/20' },
  { id: 'higherlower-population', title: '⚖️ Bigger or Smaller (population)', rule: 'World · population', unit: 'streak' },
  { id: 'higherlower-area', title: '⚖️ Bigger or Smaller (area)', rule: 'World · area', unit: 'streak' },
  { id: 'borders', title: '🛂 Border Patrol', rule: 'World · 20 questions', unit: '/20' },
  { id: 'trivia', title: '🧠 Geo Trivia', rule: 'All topics · 20 questions', unit: '/20' },
  ...['Europe', 'Africa', 'Asia', 'North America', 'South America', 'Oceania', 'World'].map((r) => ({
    id: 'nameall-' + r.replace(/ /g, '_'),
    title: `⌨️ Name Them All: ${r}`,
    rule: `${r} · any time limit (ties go to the faster player)`,
    unit: 'named',
  })),
];
export const BOARD = Object.fromEntries(BOARDS.map((b) => [b.id, b]));
export const dailyBoard = (key) => `compass-${key}`;
/** Human-readable name for any board id, including the per-day ones. */
export const boardTitle = (id) =>
  BOARD[id]?.title ||
  (id.startsWith('compass-') ? `🧭 Compass Hunt daily (${id.slice(8)})` : id.startsWith('geofinder-') ? `📷 Geo Finder daily (${id.slice(10)})` : id.startsWith('mystery-') ? `🕵️ Mystery Person daily (${id.slice(8)})` : 'leaderboard');

const better = (a, b) => !b || a.score > b.score || (a.score === b.score && a.ms < b.ms);

/** Submit a run. Returns {posted, best, rank} or null when offline / signed out. */
export async function submitScore(board, score, ms) {
  if (!online || !account.signedIn() || !board) return null;
  const uid = account.uid();
  const ref = doc(db, 'scores', `${board}__${uid}`);
  const run = { score: Math.round(score), ms: Math.max(0, Math.round(ms)) };
  try {
    const prev = (await getDoc(ref)).data();
    let posted = false;
    if (better(run, prev)) {
      await setDoc(ref, { board, uid, name: account.name(), photo: account.photo(), ...run, at: serverTimestamp() });
      posted = true;
    }
    const best = posted ? run : prev;
    return { posted, best, rank: await rankOf(board, best) };
  } catch (e) {
    console.warn('leaderboard submit failed', e);
    return null;
  }
}

export async function rankOf(board, run) {
  const col = collection(db, 'scores');
  const [above, tied] = await Promise.all([
    getCountFromServer(query(col, where('board', '==', board), where('score', '>', run.score))),
    getCountFromServer(query(col, where('board', '==', board), where('score', '==', run.score), where('ms', '<', run.ms))),
  ]);
  return above.data().count + tied.data().count + 1;
}

export async function topScores(board, n = 50) {
  const snap = await getDocs(query(collection(db, 'scores'), where('board', '==', board), orderBy('score', 'desc'), orderBy('ms', 'asc'), limit(n)));
  return snap.docs.map((d) => d.data());
}

export async function topPlayers(field, n = 50) {
  const snap = await getDocs(query(collection(db, 'users'), orderBy(field, 'desc'), limit(n)));
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
}

export const fmtMs = (ms) => {
  const s = Math.round(ms / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
};
