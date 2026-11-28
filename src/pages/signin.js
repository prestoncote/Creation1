import { h, esc } from '../lib/util.js';
import { account } from '../lib/account.js';

const ERR = {
  'auth/invalid-credential': 'That email and password don’t match an account.',
  'auth/wrong-password': 'That password is incorrect.',
  'auth/user-not-found': 'No account uses that email. Switch to “Create account”.',
  'auth/email-already-in-use': 'An account already uses that email. Switch to “Sign in”.',
  'auth/weak-password': 'Choose a password with at least 6 characters.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/popup-closed-by-user': 'The Google window was closed before signing in finished.',
  'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.',
  'auth/operation-not-allowed': 'This sign-in method isn’t turned on for this site yet.',
  'auth/admin-restricted-operation': 'Guest play isn’t turned on for this site yet.',
};
const msg = (e) => ERR[e?.code] || e?.message || 'Something went wrong. Try again.';

export function render(root, params, query) {
  const next = query.get('next') || '#/online';
  if (!account.online) {
    root.innerHTML = `<section class="card auth-card"><h1>Accounts aren’t set up yet</h1><p class="muted">This copy of Terra is running offline. Your progress is saved in this browser. To turn on accounts, leaderboards and online play, follow <b>SETUP.md</b> in the project.</p><a class="btn" href="#/">Back home</a></section>`;
    return;
  }
  if (account.signedIn()) {
    location.hash = next;
    return;
  }
  let mode = 'signin';
  root.innerHTML = '';
  const el = h(`<section class="card auth-card">
    <div class="auth-logo">🌍</div>
    <h1>Join Terra</h1>
    <p class="muted">Sign in to post your scores to the global leaderboards, play head-to-head matches, and keep your progress on every device.</p>
    <button class="btn google lg"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> Continue with Google</button>
    <div class="or"><span>or use email</span></div>
    <form class="auth-form">
      <div class="seg auth-mode"><label><input type="radio" name="m" value="signin" checked><span>Sign in</span></label><label><input type="radio" name="m" value="create"><span>Create account</span></label></div>
      <label class="field name-field hidden"><span>Display name</span><input id="auth-name" type="text" maxlength="24" autocomplete="nickname" placeholder="Shown on leaderboards"></label>
      <label class="field"><span>Email</span><input id="auth-email" type="email" required autocomplete="email"></label>
      <label class="field"><span>Password</span><input id="auth-pass" type="password" required minlength="6" autocomplete="current-password"></label>
      <div class="auth-error" role="alert"></div>
      <button class="btn primary submit" type="submit">Sign in</button>
      <button class="linkish forgot" type="button">Forgot password?</button>
    </form>
    <div class="or"><span>or just play</span></div>
    <form class="guest-form row">
      <input id="guest-name" type="text" maxlength="24" placeholder="Pick a nickname" aria-label="Nickname">
      <button class="btn" type="submit">Play as guest</button>
    </form>
    <p class="muted small">Guest progress stays on this device. You can’t recover a guest account after signing out.</p>
  </section>`);
  root.appendChild(el);
  const err = el.querySelector('.auth-error');
  const busy = async (fn) => {
    err.textContent = '';
    el.querySelectorAll('button').forEach((b) => (b.disabled = true));
    try {
      await fn();
      location.hash = next;
    } catch (e) {
      err.textContent = msg(e);
    } finally {
      el.querySelectorAll('button').forEach((b) => (b.disabled = false));
    }
  };
  el.querySelector('.google').onclick = () => busy(() => account.google());
  el.querySelectorAll('.auth-mode input').forEach(
    (i) =>
      (i.onchange = () => {
        mode = i.value;
        el.querySelector('.name-field').classList.toggle('hidden', mode !== 'create');
        el.querySelector('.submit').textContent = mode === 'create' ? 'Create account' : 'Sign in';
        el.querySelector('#auth-pass').autocomplete = mode === 'create' ? 'new-password' : 'current-password';
      })
  );
  el.querySelector('.auth-form').onsubmit = (e) => {
    e.preventDefault();
    const email = el.querySelector('#auth-email').value.trim();
    const pass = el.querySelector('#auth-pass').value;
    const name = el.querySelector('#auth-name').value.trim();
    busy(() => account.email(email, pass, { create: mode === 'create', name }));
  };
  el.querySelector('.forgot').onclick = async () => {
    const email = el.querySelector('#auth-email').value.trim();
    if (!email) return (err.textContent = 'Enter your email above, then press “Forgot password?” again.');
    try {
      await account.resetPassword(email);
      err.textContent = `We sent a reset link to ${email}.`;
    } catch (e) {
      err.textContent = msg(e);
    }
  };
  el.querySelector('.guest-form').onsubmit = (e) => {
    e.preventDefault();
    busy(() => account.guest(el.querySelector('#guest-name').value.trim()));
  };
}
