// Accounts: Google, email/password and guest sign-in, plus the user's profile document.
import {
  onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signInAnonymously, signOut as fbSignOut, updateProfile, sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { auth, db, online } from './firebase.js';
import { store } from './store.js';

let user = null; // Firebase user
let profile = null; // users/{uid} document data
const listeners = new Set();
let markReady;
const ready = new Promise((r) => (markReady = r));
const emit = () => listeners.forEach((fn) => fn(user, profile));

export const account = {
  online,
  /** Resolves once the first sign-in state is known (immediately when offline). */
  ready: online ? Promise.race([ready, new Promise((r) => setTimeout(r, 4000))]) : Promise.resolve(),
  user: () => user,
  profile: () => profile,
  uid: () => user?.uid || null,
  signedIn: () => !!user,
  name: () => profile?.name || user?.displayName || 'Player',
  photo: () => profile?.photo || user?.photoURL || '',
  isGuest: () => !!user?.isAnonymous,
  onChange(fn) {
    listeners.add(fn);
    fn(user, profile);
    return () => listeners.delete(fn);
  },
  async google() {
    return signInWithPopup(auth, new GoogleAuthProvider());
  },
  async email(email, password, { create = false, name = '' } = {}) {
    if (create) {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name) {
        await updateProfile(cred.user, { displayName: name });
        await ensureProfile(cred.user, name);
        await account.rename(name); // the auth listener may have created the profile before the name was set
      }
      return cred;
    }
    return signInWithEmailAndPassword(auth, email, password);
  },
  async resetPassword(email) {
    return sendPasswordResetEmail(auth, email);
  },
  async guest(name) {
    const cred = await signInAnonymously(auth);
    await ensureProfile(cred.user, name || `Guest ${cred.user.uid.slice(0, 4)}`);
    if (name) await account.rename(name);
    return cred;
  },
  async signOut() {
    return fbSignOut(auth);
  },
  async rename(name) {
    name = cleanName(name);
    if (!user || !name) return;
    await setDoc(doc(db, 'users', user.uid), { name }, { merge: true });
  },
};

export const cleanName = (s) => String(s || '').replace(/[<>]/g, '').trim().slice(0, 24);

async function ensureProfile(u, preferredName) {
  const ref = doc(db, 'users', u.uid);
  const snap = await getDoc(ref);
  const local = store.get();
  if (!snap.exists()) {
    await setDoc(ref, {
      name: cleanName(preferredName || u.displayName || (u.email ? u.email.split('@')[0] : 'Player')) || 'Player',
      photo: u.photoURL || '',
      xp: local.xp,
      pvp: { rating: 1000, wins: 0, losses: 0, draws: 0, played: 0 },
      createdAt: serverTimestamp(),
    });
  } else {
    // Merge progress both ways: keep whichever XP is higher.
    const remote = snap.data();
    if ((remote.xp || 0) > local.xp) {
      local.xp = remote.xp;
      store.save();
      window.dispatchEvent(new CustomEvent('xp', { detail: { gained: 0, levelUp: false } }));
    } else if (local.xp > (remote.xp || 0)) {
      await setDoc(ref, { xp: local.xp }, { merge: true });
    }
  }
}

// Keep the profile's XP in step with local XP (debounced).
let xpTimer;
window.addEventListener('xp', () => {
  if (!user || !profile) return;
  clearTimeout(xpTimer);
  xpTimer = setTimeout(() => {
    const xp = store.get().xp;
    if (xp > (profile.xp || 0)) setDoc(doc(db, 'users', user.uid), { xp }, { merge: true }).catch(() => {});
  }, 1500);
});

if (online) {
  let unsubProfile = null;
  onAuthStateChanged(auth, async (u) => {
    user = u;
    profile = null;
    unsubProfile?.();
    unsubProfile = null;
    if (u) {
      try {
        await ensureProfile(u);
      } catch (e) {
        console.warn('profile setup failed', e);
      }
      unsubProfile = onSnapshot(
        doc(db, 'users', u.uid),
        (s) => {
          profile = s.data() || null;
          emit();
          markReady();
        },
        () => markReady()
      );
    } else markReady();
    emit();
  });
}
