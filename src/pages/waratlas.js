import { h, esc } from '../lib/util.js';
import { createMap } from '../lib/map.js';
import { BATTLES, TIERS, tierOf, fmtYear } from '../data/battles.js';

const MIN_Y = -1000, MAX_Y = 2025;
// The timeline is piecewise so the crowded modern era gets more room on the slider.
const SEGMENTS = [
  [-1000, 1000, 0, 340],
  [1000, 1800, 340, 640],
  [1800, 2025, 640, 1000],
];
const toPos = (y) => {
  for (const [a, b, p, q] of SEGMENTS) if (y <= b) return p + ((y - a) / (b - a)) * (q - p);
  return 1000;
};
const toYear = (pos) => {
  for (const [a, b, p, q] of SEGMENTS) if (pos <= q) return Math.round(a + ((pos - p) / (q - p)) * (b - a));
  return MAX_Y;
};
const WINDOWS = [
  { v: '50', label: '50 years' },
  { v: '200', label: '200 years' },
  { v: 'upto', label: 'Everything up to year' },
  { v: 'all', label: 'All battles' },
];
const RADIUS = [3.2, 4, 5, 6.2, 7.6];
const endYear = (b) => b.ye ?? b.y;

export async function render(root) {
  let year = 1500, win = '200', selected = null, playing = null;
  const hidden = new Set(); // tiers switched off
  const sorted = [...BATTLES].sort((a, b) => a.y - b.y);

  root.innerHTML = '';
  const el = h(`<div class="war">
    <div class="page-head row-between">
      <div><h1>⚔️ War Atlas</h1><p class="muted">${BATTLES.length} major battles from the last 3,000 years. Drag the timeline to travel through history, and click a battle for details.</p></div>
      <div class="sev-legend" role="group" aria-label="Filter by severity">
        ${TIERS.map((t, i) => `<button class="sev-chip on" data-tier="${i}" aria-pressed="true"><i class="sev-dot sev-${i}"></i>${t.label}<small>${t.range}</small></button>`).join('')}
      </div>
    </div>
    <div class="war-body">
      <div class="map-box war-map"></div>
      <aside class="card war-panel" aria-live="polite"></aside>
    <div class="card timeline">
        <div class="tl-top">
          <button class="btn primary tl-play" aria-label="Play timeline">▶ Play</button>
          <div class="tl-year"><b></b><span class="muted small"></span></div>
          <div class="seg tl-window">${WINDOWS.map((w) => `<label><input type="radio" name="win" value="${w.v}" ${w.v === win ? 'checked' : ''}><span>${w.label}</span></label>`).join('')}</div>
        </div>
        <div class="tl-hist" aria-hidden="true"></div>
        <input class="tl-range" id="tl-range" type="range" min="0" max="1000" step="1" aria-label="Year">
        <div class="tl-ticks">${[-1000, -500, 1, 500, 1000, 1200, 1400, 1600, 1800, 1900, 1950, 2000]
          .map((y) => `<span style="left:${toPos(y) / 10}%">${y === 1 ? 'AD 1' : y < 0 ? -y + ' BC' : y}</span>`)
          .join('')}</div>
      </div>
    </div>
    <p class="muted small">Borders on the map are today’s, shown for reference. Casualty figures are estimates that combine killed and wounded on all sides. For ancient battles they are often uncertain by a wide margin.</p>
  </div>`);
  root.appendChild(el);

  const panel = el.querySelector('.war-panel');
  const range = el.querySelector('.tl-range');
  const map = await createMap(el.querySelector('.war-map'), {
    tooltip: true,
    tooltipText: () => null, // country names would distract; battle points have their own labels
    onPoint: (id) => select(+id),
    dots: () => false, // micro-state dots would look like battles
  });

  // Histogram of battles over the (piecewise) timeline, coloured by the worst battle in each bin.
  const BINS = 80;
  const bins = Array.from({ length: BINS }, () => ({ n: 0, worst: -1 }));
  for (const b of BATTLES) {
    const i = Math.min(BINS - 1, Math.floor((toPos(b.y) / 1000) * BINS));
    bins[i].n++;
    bins[i].worst = Math.max(bins[i].worst, tierOf(b.c));
  }
  const maxN = Math.max(...bins.map((b) => b.n));
  el.querySelector('.tl-hist').innerHTML = bins
    .map((b, i) => `<i data-bin="${i}" class="${b.n ? 'sev-bg-' + b.worst : ''}" style="height:${b.n ? 12 + (b.n / maxN) * 88 : 0}%"></i>`)
    .join('');
  el.querySelector('.tl-hist').addEventListener('click', (e) => {
    const i = e.target.dataset?.bin;
    if (i != null) setYear(toYear(((+i + 0.5) / BINS) * 1000));
  });

  const visible = () =>
    sorted.filter((b) => {
      if (hidden.has(tierOf(b.c))) return false;
      if (win === 'all') return true;
      if (win === 'upto') return b.y <= year;
      return b.y <= year && endYear(b) >= year - +win;
    });

  function draw() {
    map.clearOverlay();
    const vis = visible();
    // Draw small/old first so big recent battles sit on top.
    const order = [...vis].sort((a, b) => tierOf(a.c) - tierOf(b.c) || a.y - b.y);
    // On narrow screens the whole map is scaled down, so enlarge the dots to keep them tappable.
    const boost = Math.min(2.4, Math.max(1, 820 / (el.querySelector('.war-map').clientWidth || 820)));
    for (const b of order) {
      const t = tierOf(b.c);
      const age = win === 'all' || win === 'upto' ? 0 : Math.max(0, year - endYear(b)) / +win;
      const pt = map.point(b.la, b.lo, { r: RADIUS[t] * boost, cls: `battle sev-${t}${selected === b.id ? ' sel' : ''}`, key: b.id, tip: `${b.n} (${fmtYear(b.y)})` });
      if (pt) pt.style.opacity = (1 - age * 0.6).toFixed(2);
    }
    el.querySelector('.tl-year b').textContent = win === 'all' ? 'All eras' : fmtYear(year);
    el.querySelector('.tl-year span').textContent = win === 'all' ? `${vis.length} battles` : `${vis.length} battle${vis.length === 1 ? '' : 's'} shown${win === 'upto' ? ' up to here' : ` from the ${win} years before`}`;
    range.value = toPos(year);
    if (selected == null) listPanel(vis);
  }

  function listPanel(vis) {
    panel.innerHTML = `<h3>${win === 'all' ? 'All battles' : `Battles to ${fmtYear(year)}`}</h3>
      ${
        vis.length
          ? `<ol class="battle-list">${[...vis]
              .reverse()
              .map((b) => `<li><button data-b="${b.id}"><i class="sev-dot sev-${tierOf(b.c)}"></i><span><b>${esc(b.n)}</b><small>${fmtYear(b.y)} · ${esc(b.p)}</small></span></button></li>`)
              .join('')}</ol>`
          : `<p class="muted">No battles in this window. Drag the timeline, widen the window, or switch a severity level back on.</p>`
      }`;
    panel.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => select(+b.dataset.b)));
  }

  function select(id) {
    const b = BATTLES[id];
    if (!b) return;
    selected = id;
    if (win !== 'all' && (b.y > year || endYear(b) < year - (win === 'upto' ? Infinity : +win))) year = endYear(b);
    draw();
    map.fitPoints([[b.la, b.lo]], 4);
    const t = tierOf(b.c);
    const idx = sorted.indexOf(b);
    const prev = sorted[idx - 1], next = sorted[idx + 1];
    panel.innerHTML = `<div class="battle-detail">
      <button class="close" aria-label="Close details">×</button>
      <div class="sev-badge sev-bg-${t}">${TIERS[t].label}</div>
      <h2>${esc(b.n)}</h2>
      <div class="muted">${fmtYear(b.y)}${b.ye ? `–${fmtYear(b.ye)}` : ''} · ${esc(b.p)}</div>
      <div class="chip war-tag">${esc(b.w)}</div>
      <div class="sides">
        <div><small>Side A</small><b>${esc(b.s[0])}</b>${b.l?.[0] ? `<span class="muted small">${esc(b.l[0])}</span>` : ''}</div>
        <div class="vs">vs</div>
        <div><small>Side B</small><b>${esc(b.s[1])}</b>${b.l?.[1] ? `<span class="muted small">${esc(b.l[1])}</span>` : ''}</div>
      </div>
      <dl class="facts">
        <dt>🏁 Result</dt><dd>${esc(b.r)}</dd>
        <dt>💀 Casualties</dt><dd>${esc(b.ct)}</dd>
        <dt>⚔️ Weapons</dt><dd>${esc(b.wp)}</dd>
        <dt>🗺️ Type</dt><dd>${esc(b.t)}</dd>
      </dl>
      <h4>Key facts</h4>
      <ul class="battle-facts">${b.f.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <div class="row">
        <a class="btn" target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(b.n)}">Read more ↗</a>
      </div>
      <div class="row nav-battles">
        ${prev ? `<button class="btn ghost" data-go="${prev.id}">← ${esc(prev.n)}</button>` : ''}
        ${next ? `<button class="btn ghost" data-go="${next.id}">${esc(next.n)} →</button>` : ''}
      </div>
    </div>`;
    panel.scrollTop = 0;
    panel.querySelector('.close').onclick = () => {
      selected = null;
      draw();
    };
    panel.querySelectorAll('[data-go]').forEach((x) => (x.onclick = () => select(+x.dataset.go)));
  }

  function setYear(y) {
    year = Math.max(MIN_Y, Math.min(MAX_Y, y));
    if (selected != null) {
      const b = BATTLES[selected];
      const shown = win === 'all' || (b.y <= year && (win === 'upto' || endYear(b) >= year - +win));
      if (!shown) selected = null;
    }
    draw();
  }

  range.addEventListener('input', () => setYear(toYear(+range.value)));
  el.querySelectorAll('.tl-window input').forEach(
    (i) =>
      (i.onchange = () => {
        win = i.value;
        setYear(year);
      })
  );
  el.querySelectorAll('.sev-chip').forEach(
    (c) =>
      (c.onclick = () => {
        const t = +c.dataset.tier;
        hidden.has(t) ? hidden.delete(t) : hidden.add(t);
        c.classList.toggle('on', !hidden.has(t));
        c.setAttribute('aria-pressed', String(!hidden.has(t)));
        if (selected != null && hidden.has(tierOf(BATTLES[selected].c))) selected = null;
        draw();
      })
  );
  const playBtn = el.querySelector('.tl-play');
  const stop = () => {
    clearInterval(playing);
    playing = null;
    playBtn.textContent = '▶ Play';
  };
  playBtn.onclick = () => {
    if (playing) return stop();
    if (win === 'all') {
      win = '200';
      el.querySelector('.tl-window input[value="200"]').checked = true;
    }
    if (year >= MAX_Y) year = MIN_Y;
    selected = null;
    playBtn.textContent = '❚❚ Pause';
    // Move along the slider at a steady visual speed (the piecewise scale slows down the modern era).
    playing = setInterval(() => {
      const pos = toPos(year) + 2.5;
      if (pos >= 1000) {
        setYear(MAX_Y);
        return stop();
      }
      setYear(toYear(pos));
    }, 80);
  };

  draw();
  return () => clearInterval(playing);
}
