import { h, esc, haversine } from '../lib/util.js';
import { createMap, loadWorld } from '../lib/map.js';
import { COUNTRIES, BY_ID, CONTINENTS, fmtPop, fmtArea, flagUrl } from '../data/countries.js';
import { countryInput } from '../lib/countryInput.js';
import { wikiSummary } from '../lib/news.js';
import { silhouetteSVG } from '../lib/shapes.js';

const COLOR_BY = {
  none: { label: 'Plain', fn: () => null },
  continent: { label: 'Continent', fn: (c) => 'c-' + CONTINENTS.indexOf(c.continent) },
  population: { label: 'Population', fn: (c) => (c.population == null ? null : 'q-' + bucket(c.population, [1, 5, 20, 60, 150])) },
  area: { label: 'Area', fn: (c) => 'q-' + bucket(c.area, [10e3, 100e3, 400e3, 1.2e6, 3e6]) },
  density: { label: 'Density', fn: (c) => (c.population == null ? null : 'q-' + bucket((c.population * 1e6) / c.area, [15, 50, 120, 300, 800])) },
};
const bucket = (v, cuts) => cuts.filter((x) => v >= x).length;

export async function render(root, params) {
  root.innerHTML = '';
  const page = h(`<div class="atlas">
    <div class="page-head row-between">
      <div><h1>🗺️ Interactive Atlas</h1><p class="muted">Click any country, or search. Colour the map by stats to spot patterns.</p></div>
      <div class="atlas-tools">
        <div class="atlas-search"></div>
        <label class="select">Colour by <select class="colorby">${Object.entries(COLOR_BY).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
      </div>
    </div>
    <div class="atlas-body">
      <div class="map-box atlas-map"></div>
      <aside class="atlas-panel card"><div class="panel-empty">
        <div class="globe-emoji">🌐</div>
        <h3>Pick a country</h3>
        <p class="muted">Tap the map or use search to see its capital, population, languages, neighbours and more.</p>
        <div class="legend"></div>
        <h4>Browse by continent</h4>
        <div class="cont-list">${CONTINENTS.map((c) => `<details><summary>${c} <span class="muted">(${COUNTRIES.filter((x) => x.continent === c).length})</span></summary><div class="chips">${COUNTRIES.filter((x) => x.continent === c).map((x) => `<a class="chip" href="#/atlas/${x.id}">${x.flag} ${esc(x.name)}</a>`).join('')}</div></details>`).join('')}</div>
      </div></aside>
    </div>
  </div>`);
  root.appendChild(page);
  const panel = page.querySelector('.atlas-panel');
  const emptyHTML = panel.innerHTML;

  const map = await createMap(page.querySelector('.atlas-map'), {
    onClick: (c) => (location.hash = `#/atlas/${c.id}`),
    dots: (c) => c.independent || COUNTRIES.includes(c),
  });
  const search = countryInput({ placeholder: '🔍 Search countries…', onPick: (c) => (location.hash = `#/atlas/${c.id}`) });
  page.querySelector('.atlas-search').appendChild(search.el);

  const sel = page.querySelector('.colorby');
  const paint = () => {
    const fn = COLOR_BY[sel.value].fn;
    for (const [id, els] of Object.entries(map.byId)) {
      const c = BY_ID[id];
      els.forEach((el) => {
        el.className.baseVal = el.className.baseVal.replace(/\b[cq]-\d\b/g, '').trim();
        const cls = c && fn(c);
        if (cls) el.classList.add(cls);
      });
    }
    const legend = page.querySelector('.legend');
    if (legend) legend.innerHTML = legendHTML(sel.value);
  };
  sel.onchange = paint;
  paint();

  const show = async (id) => {
    const c = BY_ID[id];
    map.clear('selected');
    map.clear('neighbor');
    if (!c) {
      panel.innerHTML = emptyHTML;
      paint();
      map.reset();
      return;
    }
    map.setClass(c.id, 'selected');
    c.borders.forEach((b) => map.setClass(b, 'neighbor'));
    map.zoomTo(c.id, 6);
    const { features } = await loadWorld();
    const feat = features.find((f) => f.country?.id === c.id);
    const density = c.population != null ? Math.round((c.population * 1e6) / c.area) : null;
    const rankPop = c.population != null ? COUNTRIES.filter((x) => (x.population ?? 0) > c.population).length + 1 : null;
    const rankArea = COUNTRIES.filter((x) => x.area > c.area).length + 1;
    panel.innerHTML = `
      <div class="detail">
        <button class="close" aria-label="Close">×</button>
        <div class="detail-head">
          <img class="detail-flag" src="${flagUrl(c, 320)}" alt="Flag of ${esc(c.name)}" onerror="this.outerHTML='<span class=&quot;flag-emoji xl&quot;>${c.flag}</span>'">
          <div><h2>${esc(c.name)}</h2><div class="muted small">${esc(c.official)}</div></div>
        </div>
        <p class="wiki-extract muted">Loading summary…</p>
        <dl class="facts">
          <dt>🏛️ Capital</dt><dd>${esc(c.capital.join(', ') || '—')}</dd>
          <dt>🌍 Region</dt><dd>${esc(c.subregion || c.region)}</dd>
          <dt>👥 Population</dt><dd>${fmtPop(c.population)}${rankPop ? ` <span class="rank">#${rankPop}</span>` : ''}</dd>
          <dt>📐 Area</dt><dd>${fmtArea(c.area)} <span class="rank">#${rankArea}</span></dd>
          <dt>🏙️ Density</dt><dd>${density != null ? density.toLocaleString() + ' /km²' : '—'}</dd>
          <dt>🗣️ Languages</dt><dd>${esc(c.languages.join(', ') || '—')}</dd>
          <dt>💰 Currency</dt><dd>${esc(c.currencies.join(', ') || '—')}</dd>
          <dt>🧑 Demonym</dt><dd>${esc(c.demonym || '—')}</dd>
          <dt>📍 Coordinates</dt><dd>${c.latlng.map((v, i) => Math.abs(v).toFixed(1) + '°' + (i ? (v >= 0 ? 'E' : 'W') : v >= 0 ? 'N' : 'S')).join(', ')}</dd>
          <dt>🌊 Coastline</dt><dd>${c.landlocked ? 'Landlocked' : 'Has coastline'}</dd>
          <dt>📞 Calling code</dt><dd>${esc(c.callingCode || '—')}</dd>
          <dt>🌐 Domain</dt><dd>${esc(c.tld || '—')}</dd>
        </dl>
        ${feat ? `<div class="detail-sil">${silhouetteSVG(feat, 160)}</div>` : ''}
        <h4>Neighbours (${c.borders.length})</h4>
        <div class="chips">${c.borders.length ? c.borders.map((b) => BY_ID[b]).filter(Boolean).map((n) => `<a class="chip" href="#/atlas/${n.id}">${n.flag} ${esc(n.name)}</a>`).join('') : '<span class="muted">None — island nation or fully maritime borders.</span>'}</div>
        <h4>Compare with…</h4>
        <div class="compare-in"></div>
        <div class="compare-out"></div>
        <div class="row">
          <a class="btn" target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/${encodeURIComponent(c.name)}">Wikipedia ↗</a>
          <a class="btn ghost" href="#/news?q=${encodeURIComponent(c.name)}">News about ${esc(c.name)}</a>
        </div>
      </div>`;
    panel.querySelector('.close').onclick = () => (location.hash = '#/atlas');
    const cmp = countryInput({ placeholder: 'Another country…', onPick: (o) => compare(c, o), exclude: (o) => o.id === c.id });
    panel.querySelector('.compare-in').appendChild(cmp.el);
    panel.scrollTop = 0;
    wikiSummary(c.name).then((s) => {
      const el = panel.querySelector('.wiki-extract');
      if (!el) return;
      if (s?.extract) el.textContent = s.extract;
      else el.remove();
    });
  };

  function compare(a, b) {
    const rows = [
      ['Population', a.population, b.population, fmtPop],
      ['Area', a.area, b.area, fmtArea],
      ['Neighbours', a.borders.length, b.borders.length, (x) => x],
      ['Languages', a.languages.length, b.languages.length, (x) => x],
    ];
    const dist = Math.round(haversine(a.latlng, b.latlng));
    panel.querySelector('.compare-out').innerHTML = `<table class="compare">
      <tr><th></th><th>${a.flag} ${esc(a.name)}</th><th>${b.flag} ${esc(b.name)}</th></tr>
      ${rows
        .map(([label, x, y, f]) => {
          const mx = Math.max(x ?? 0, y ?? 0) || 1;
          return `<tr><td>${label}</td><td><div class="cbar"><i style="width:${((x ?? 0) / mx) * 100}%"></i></div>${f(x)}</td><td><div class="cbar b"><i style="width:${((y ?? 0) / mx) * 100}%"></i></div>${f(y)}</td></tr>`;
        })
        .join('')}
      </table>
      <p class="muted small">Distance between their centres: <b>${dist.toLocaleString()} km</b>. ${a.area && b.area ? `${esc(a.area > b.area ? a.name : b.name)} is ${(Math.max(a.area, b.area) / Math.min(a.area, b.area)).toFixed(1)}× larger by area.` : ''}</p>`;
  }

  show(params.id);
  // Re-render detail on hash change within atlas without rebuilding the map.
  const onHash = () => {
    const m = location.hash.match(/^#\/atlas(?:\/(\w+))?/);
    if (m) show(m[1]);
  };
  window.addEventListener('hashchange', onHash);
  return () => window.removeEventListener('hashchange', onHash);
}

function legendHTML(mode) {
  if (mode === 'none') return '';
  if (mode === 'continent') return `<div class="legend-items">${CONTINENTS.map((c, i) => `<span><i class="sw c-${i}"></i>${c}</span>`).join('')}</div>`;
  const labels = {
    population: ['<1M', '1–5M', '5–20M', '20–60M', '60–150M', '150M+'],
    area: ['<10k km²', '10–100k', '100–400k', '0.4–1.2M', '1.2–3M', '3M+'],
    density: ['<15/km²', '15–50', '50–120', '120–300', '300–800', '800+'],
  }[mode];
  return `<div class="legend-items">${labels.map((l, i) => `<span><i class="sw q-${i}"></i>${l}</span>`).join('')}</div>`;
}
