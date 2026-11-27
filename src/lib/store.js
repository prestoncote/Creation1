// Progress persistence in localStorage (wrapped so private mode doesn't break the app).
const KEY = 'terra.v1';
const blank = () => ({ xp: 0, best: {}, played: {}, cards: {}, lessons: {}, streak: { count: 0, last: null }, daily: {}, theme: null });

let state;
try {
  state = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
} catch {
  state = blank();
}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
};

export const store = {
  get: () => state,
  save,
  level: () => levelFor(state.xp),
  addXP(n) {
    const before = levelFor(state.xp).level;
    state.xp += Math.max(0, Math.round(n));
    touchStreak();
    save();
    window.dispatchEvent(new CustomEvent('xp', { detail: { gained: n, levelUp: levelFor(state.xp).level > before } }));
  },
  record(game, score) {
    state.played[game] = (state.played[game] || 0) + 1;
    const isBest = score > (state.best[game] ?? -Infinity);
    if (isBest) state.best[game] = score;
    save();
    return isBest;
  },
  reset() {
    state = blank();
    save();
  },
};

function touchStreak() {
  const today = new Date().toISOString().slice(0, 10);
  const s = state.streak;
  if (s.last === today) return;
  const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  s.count = s.last === y ? s.count + 1 : 1;
  s.last = today;
}

export const TITLES = ['Tourist', 'Backpacker', 'Navigator', 'Explorer', 'Cartographer', 'Geographer', 'Globetrotter', 'Atlas Master', 'World Sage'];
export function levelFor(xp) {
  let level = 1, need = 100, acc = 0;
  while (xp >= acc + need) {
    acc += need;
    level++;
    need = Math.round(need * 1.25);
  }
  return { level, into: xp - acc, need, title: TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 3))] };
}
