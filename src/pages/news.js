import { h, esc } from '../lib/util.js';
import { wikiFeatured, safeWikiHTML, gdeltHeadlines } from '../lib/news.js';
import { COUNTRIES, ALL, fmtPop, fmtArea, CONTINENTS } from '../data/countries.js';
import { countryInput } from '../lib/countryInput.js';

export function render(root, params, query) {
  root.innerHTML = '';
  const page = h(`<div class="news">
    <div class="page-head"><h1>🗞️ World Desk</h1><p class="muted">What’s happening around the globe, plus the numbers that describe our planet.</p></div>
    <div class="tabs" role="tablist">
      <button class="tab on" data-tab="today">Today</button>
      <button class="tab" data-tab="country">By country</button>
      <button class="tab" data-tab="snapshot">Global snapshot</button>
    </div>
    <div class="tab-body" data-body="today"></div>
    <div class="tab-body hidden" data-body="country"></div>
    <div class="tab-body hidden" data-body="snapshot"></div>
  </div>`);
  root.appendChild(page);
  const tabs = page.querySelectorAll('.tab');
  const open = (name) => {
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
    page.querySelectorAll('.tab-body').forEach((b) => b.classList.toggle('hidden', b.dataset.body !== name));
  };
  tabs.forEach((t) => (t.onclick = () => open(t.dataset.tab)));

  today(page.querySelector('[data-body=today]'));
  byCountry(page.querySelector('[data-body=country]'), query.get('q'));
  snapshot(page.querySelector('[data-body=snapshot]'));
  if (query.get('q')) open('country');
}

async function today(el) {
  el.innerHTML = `<div class="loading">Fetching today’s stories…</div>`;
  const f = await wikiFeatured();
  if (!f) {
    el.innerHTML = `<div class="card"><h3>Live news is unavailable</h3><p class="muted">We couldn’t reach Wikipedia’s news feed (you may be offline). Try the <b>Global snapshot</b> tab, or read <a href="https://en.wikipedia.org/wiki/Portal:Current_events" target="_blank" rel="noopener">Current events on Wikipedia ↗</a>.</p></div>`;
    return;
  }
  const date = f.date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const otd = (f.onthisday || []).slice(0, 8);
  el.innerHTML = `
    <div class="news-grid">
      <section class="card">
        <h2>In the news <span class="muted small">· ${date}</span></h2>
        <ul class="news-list">
          ${(f.news || [])
            .map((n) => {
              const p = n.links?.find((x) => x.thumbnail) || n.links?.[0];
              return `<li>${p?.thumbnail ? `<img src="${esc(p.thumbnail.source)}" alt="" loading="lazy">` : '<span class="news-dot">🌐</span>'}<div>${safeWikiHTML(n.story)}${p?.extract ? `<details><summary class="small">Background</summary><p class="small muted">${esc(p.extract)}</p></details>` : ''}</div></li>`;
            })
            .join('')}
        </ul>
        <p class="muted small">Source: Wikipedia “In the news”, curated by Wikipedia editors.</p>
      </section>
      <div class="news-side">
        ${
          f.image
            ? `<section class="card"><h3>📷 Picture of the day</h3><a href="${esc(f.image.file_page)}" target="_blank" rel="noopener"><img class="potd" src="${esc(f.image.thumbnail?.source || '')}" alt="${esc(f.image.description?.text?.slice(0, 120) || 'Picture of the day')}" loading="lazy"></a><p class="small muted">${esc((f.image.description?.text || '').slice(0, 220))}</p></section>`
            : ''
        }
        ${
          otd.length
            ? `<section class="card"><h3>📅 On this day</h3><ul class="otd">${otd.map((o) => `<li><b>${o.year}</b> ${esc(o.text)}</li>`).join('')}</ul></section>`
            : ''
        }
        ${
          f.tfa
            ? `<section class="card"><h3>⭐ Featured article</h3><a href="${esc(f.tfa.content_urls?.desktop?.page || '#')}" target="_blank" rel="noopener"><b>${esc(f.tfa.normalizedtitle || f.tfa.title)}</b></a><p class="small muted">${esc((f.tfa.extract || '').slice(0, 280))}…</p></section>`
            : ''
        }
      </div>
    </div>`;
}

function byCountry(el, initial) {
  el.innerHTML = `<div class="card">
    <h2>Headlines by country</h2>
    <p class="muted">Pick a country to see recent English-language coverage from around the world.</p>
    <div class="bc-input"></div>
    <div class="bc-quick chips">${['Brazil', 'India', 'Nigeria', 'Japan', 'Germany', 'Mexico', 'Indonesia', 'Egypt', 'Australia', 'Canada'].map((n) => `<button class="chip" data-n="${n}">${n}</button>`).join('')}</div>
    <div class="bc-out"></div></div>`;
  const out = el.querySelector('.bc-out');
  const load = async (name) => {
    const c = COUNTRIES.find((x) => x.name === name);
    out.innerHTML = `<div class="loading">Searching headlines about ${esc(name)}…</div>`;
    const arts = await gdeltHeadlines(name);
    const gnews = `https://news.google.com/search?q=${encodeURIComponent(name)}`;
    if (!arts?.length) {
      out.innerHTML = `<p class="muted">No live headlines could be loaded right now. <a href="${gnews}" target="_blank" rel="noopener">Search news about ${esc(name)} ↗</a>${c ? ` · <a href="#/atlas/${c.id}">Explore ${esc(name)} in the Atlas</a>` : ''}</p>`;
      return;
    }
    out.innerHTML = `<h3>${c ? c.flag + ' ' : ''}${esc(name)}</h3><ul class="headlines">${arts
      .map((a) => {
        const d = a.seendate ? `${a.seendate.slice(0, 4)}-${a.seendate.slice(4, 6)}-${a.seendate.slice(6, 8)}` : '';
        return `<li><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.title)}</a><div class="muted small">${esc(a.domain || '')}${a.sourcecountry ? ' · ' + esc(a.sourcecountry) : ''}${d ? ' · ' + d : ''}</div></li>`;
      })
      .join('')}</ul><p class="muted small">Source: GDELT Project. Headlines link to the original publishers.</p>`;
  };
  const ci = countryInput({ placeholder: 'Search a country…', onPick: (c) => load(c.name) });
  el.querySelector('.bc-input').appendChild(ci.el);
  el.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => load(b.dataset.n)));
  if (initial) load(initial);
}

function snapshot(el) {
  const sov = COUNTRIES.filter((c) => c.independent);
  const withPop = sov.filter((c) => c.population != null);
  const worldPop = withPop.reduce((s, c) => s + c.population, 0);
  const top = (arr, key, n = 8) => [...arr].sort((a, b) => key(b) - key(a)).slice(0, n);
  const bottom = (arr, key, n = 8) => [...arr].sort((a, b) => key(a) - key(b)).slice(0, n);
  const list = (arr, val) => `<ol class="rank-list">${arr.map((c) => `<li><a href="#/atlas/${c.id}">${c.flag} ${esc(c.name)}</a><span>${val(c)}</span></li>`).join('')}</ol>`;
  const bars = (arr, key, fmt) => {
    const mx = key(arr[0]);
    return `<div class="hbars">${arr.map((c) => `<div class="hbar"><span class="hb-l">${c.flag} ${esc(c.name)}</span><span class="hb-b"><i style="width:${(key(c) / mx) * 100}%"></i></span><span class="hb-v">${fmt(key(c))}</span></div>`).join('')}</div>`;
  };
  const byCont = CONTINENTS.map((ct) => ({ ct, n: sov.filter((c) => c.continent === ct).length, pop: withPop.filter((c) => c.continent === ct).reduce((s, c) => s + c.population, 0) }));
  const density = (c) => (c.population * 1e6) / c.area;
  const landlocked = sov.filter((c) => c.landlocked);
  const langs = {};
  sov.forEach((c) => c.languages.forEach((l) => (langs[l] = (langs[l] || 0) + 1)));
  const topLangs = Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 8);

  el.innerHTML = `
  <div class="kpis">
    <div class="card kpi"><span class="big">${(worldPop / 1000).toFixed(2)}B</span><span>People (approx.)</span></div>
    <div class="card kpi"><span class="big">${sov.length}</span><span>Sovereign states in this app</span></div>
    <div class="card kpi"><span class="big">${landlocked.length}</span><span>Landlocked countries</span></div>
    <div class="card kpi"><span class="big">${Math.round(sov.reduce((s, c) => s + c.area, 0) / 1e6)}M</span><span>km² of land claimed</span></div>
  </div>
  <div class="grid-2">
    <section class="card"><h3>👥 Most populous</h3>${bars(top(withPop, (c) => c.population), (c) => c.population, fmtPop)}</section>
    <section class="card"><h3>📐 Largest by area</h3>${bars(top(sov, (c) => c.area), (c) => c.area, fmtArea)}</section>
    <section class="card"><h3>🏙️ Most densely populated</h3>${list(top(withPop, density), (c) => Math.round(density(c)).toLocaleString() + '/km²')}</section>
    <section class="card"><h3>🏜️ Least densely populated</h3>${list(bottom(withPop.filter((c) => c.area > 1000), density), (c) => density(c).toFixed(1) + '/km²')}</section>
    <section class="card"><h3>🤝 Most neighbours</h3>${list(top(sov, (c) => c.borders.length), (c) => c.borders.length + ' borders')}</section>
    <section class="card"><h3>🔬 Smallest countries</h3>${list(bottom(sov, (c) => c.area), (c) => fmtArea(c.area))}</section>
    <section class="card"><h3>🌍 Countries & people by continent</h3>
      <table class="compare"><tr><th>Continent</th><th>Countries</th><th>Population</th></tr>${byCont.map((r) => `<tr><td>${r.ct}</td><td>${r.n}</td><td>${fmtPop(r.pop)}</td></tr>`).join('')}</table></section>
    <section class="card"><h3>🗣️ Most widespread official languages</h3>${`<ol class="rank-list">${topLangs.map(([l, n]) => `<li><span>${esc(l)}</span><span>${n} countries</span></li>`).join('')}</ol>`}</section>
  </div>
  <p class="muted small">Populations are rounded mid-2020s estimates; areas from the world-countries dataset. Figures are for learning, not official statistics.</p>`;
}
