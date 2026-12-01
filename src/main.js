import './styles.css';
import { store } from './lib/store.js';
import { toast } from './lib/util.js';
import * as home from './pages/home.js';
import * as games from './pages/games.js';
import * as atlas from './pages/atlas.js';
import * as study from './pages/study.js';
import * as learn from './pages/learn.js';
import * as news from './pages/news.js';
import * as progress from './pages/progress.js';
import * as online from './pages/online.js';
import * as leaderboards from './pages/leaderboards.js';
import * as signin from './pages/signin.js';
import * as wars from './pages/waratlas.js';
import { account } from './lib/account.js';
import { esc } from './lib/util.js';

const app = document.getElementById('app');
let cleanup = null;
let current = null;

function parse() {
  const [path, qs] = location.hash.replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  return { parts, query: new URLSearchParams(qs || '') };
}

async function route() {
  const { parts, query } = parse();
  const page = parts[0] || 'home';
  // Atlas handles its own sub-navigation without rebuilding the map.
  if (page === 'atlas' && current === 'atlas') return;
  cleanup?.();
  cleanup = null;
  current = page;
  const navKey = page === 'play' ? (parts[1] === 'geofinder' ? 'geofinder' : 'games') : page;
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === navKey));
  document.querySelector('[data-nav-group]')?.classList.toggle('active', ['study', 'learn', 'news', 'progress'].includes(navKey));
  document.querySelector('.nav-more')?.removeAttribute('open');
  document.body.classList.remove('menu-open');
  document.querySelector('.menu-btn')?.setAttribute('aria-expanded', 'false');
  window.scrollTo(0, 0);
  app.className = 'page-' + page;
  try {
    let r;
    switch (page) {
      case 'home': r = home.render(app); break;
      case 'games': r = games.render(app); break;
      case 'play': r = await games.play(app, parts[1], query); break;
      case 'atlas': r = await atlas.render(app, { id: parts[1] }); break;
      case 'study': r = study.render(app); break;
      case 'learn': r = learn.render(app, { id: parts[1] }); break;
      case 'news': r = news.render(app, {}, query); break;
      case 'progress': r = progress.render(app); break;
      case 'online': r = online.render(app, {}, query); break;
      case 'leaderboards': r = leaderboards.render(app, {}, query); break;
      case 'signin': r = signin.render(app, {}, query); break;
      case 'wars': r = await wars.render(app); break;
      default: app.innerHTML = `<div class="card"><h2>Page not found</h2><a href="#/">Go home</a></div>`;
    }
    if (typeof r === 'function') cleanup = r;
  } catch (err) {
    console.error(err);
    app.innerHTML = `<div class="card"><h2>Something went wrong</h2><p class="muted">${String(err.message || err)}</p><a href="#/">Go home</a></div>`;
  }
}

function updatePill() {
  const lv = store.level();
  document.querySelector('.xp-pill .lvl').textContent = `Lv ${lv.level}`;
  document.querySelector('.xp-pill .xpv').textContent = `${store.get().xp.toLocaleString()} XP`;
}

window.addEventListener('xp', (e) => {
  updatePill();
  if (e.detail.levelUp) toast(`🎉 Level up! You're now level ${store.level().level} — ${store.level().title}`, 'gold');
  else if (e.detail.gained > 0) toast(`+${Math.round(e.detail.gained)} XP`);
});

// Theme
const applyTheme = (t) => {
  if (t) document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
};
applyTheme(store.get().theme);
document.querySelector('.theme-btn').onclick = () => {
  const dark = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === 'dark'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  store.get().theme = dark ? 'light' : 'dark';
  store.save();
  applyTheme(store.get().theme);
};

// Mobile menu + closing the Learn dropdown on outside clicks
document.querySelector('.menu-btn').onclick = () => {
  const open = document.body.classList.toggle('menu-open');
  document.querySelector('.menu-btn').setAttribute('aria-expanded', String(open));
  document.querySelector('.nav-more').open = open; // show the Learn links inline in the phone menu
};
document.addEventListener('click', (e) => {
  const more = document.querySelector('.nav-more');
  if (more?.open && !more.contains(e.target) && !document.body.classList.contains('menu-open')) more.removeAttribute('open');
  const acctMenu = document.querySelector('.acct-menu');
  if (acctMenu?.open && !acctMenu.contains(e.target)) acctMenu.removeAttribute('open');
});

// Account chip in the header
const acct = document.querySelector('.acct');
let lastUid;
account.onChange((u) => {
  if (!account.online) return;
  if (!u) {
    acct.innerHTML = `<a class="btn signin-btn" href="#/signin">Sign in</a>`;
  } else {
    const photo = account.photo();
    const pic = photo && /^https:\/\//.test(photo) ? `<img class="avatar" src="${esc(photo)}" alt="" referrerpolicy="no-referrer">` : `<span class="avatar">${esc(account.name().slice(0, 1).toUpperCase())}</span>`;
    acct.innerHTML = `<details class="acct-menu"><summary aria-label="Account">${pic}</summary><div class="acct-pop card">
      <b>${esc(account.name())}</b><div class="muted small">${account.isGuest() ? 'Guest account' : esc(u.email || '')}</div>
      <a href="#/progress">Profile & progress</a><a href="#/online">Online duels</a><a href="#/leaderboards">Leaderboards</a>
      <button class="linkish signout">Sign out</button></div></details>`;
    acct.querySelector('.signout').onclick = async () => {
      await account.signOut();
      location.hash = '#/';
    };
    acct.querySelectorAll('.acct-pop a').forEach((a) => a.addEventListener('click', () => acct.querySelector('details').removeAttribute('open')));
  }
  // Pages that depend on who is signed in re-render when that changes.
  const uid = u?.uid || null;
  if (lastUid !== undefined && uid !== lastUid && ['online', 'signin', 'progress', 'leaderboards'].includes(current)) {
    current = null;
    route();
  }
  lastUid = uid;
});

window.addEventListener('hashchange', route);
updatePill();
account.ready.then(route);
