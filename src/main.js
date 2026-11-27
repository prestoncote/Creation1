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
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === (page === 'play' ? 'games' : page)));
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

window.addEventListener('hashchange', route);
updatePill();
route();
