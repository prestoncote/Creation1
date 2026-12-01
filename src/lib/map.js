import { geoNaturalEarth1, geoPath, geoGraticule10, geoCentroid } from 'd3-geo';
import { zoom, zoomIdentity } from 'd3-zoom';
import { select } from 'd3-selection';
import { feature, mesh } from 'topojson-client';
import { ALL, BY_NUM } from '../data/countries.js';

const NS = 'http://www.w3.org/2000/svg';
let worldPromise;

// Load the 1:50m world topology once (lazy chunk).
export function loadWorld() {
  if (!worldPromise) {
    worldPromise = import('world-atlas/countries-50m.json').then((m) => {
      const topo = m.default;
      const fc = feature(topo, topo.objects.countries);
      for (const f of fc.features) {
        let c = BY_NUM[f.id];
        if (!c && f.properties.name === 'Kosovo') c = ALL.find((x) => x.id === 'UNK');
        f.country = c || null;
      }
      const borders = mesh(topo, topo.objects.countries, (a, b) => a !== b);
      return { features: fc.features, borders };
    });
  }
  return worldPromise;
}

const W = 960, H = 500;

/**
 * Render an interactive world map into `container`.
 * opts.onClick(country, evt), opts.onHover(country|null), opts.filter(country) -> bool (which are clickable)
 */
export async function createMap(container, opts = {}) {
  const { features, borders } = await loadWorld();
  const projection = geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: 'Sphere' });
  const path = geoPath(projection);

  container.classList.add('map-wrap');
  container.innerHTML = '';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'world-map');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'World map');
  container.appendChild(svg);

  const g = document.createElementNS(NS, 'g');
  svg.appendChild(g);
  const add = (tag, attrs, parent = g) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    parent.appendChild(el);
    return el;
  };

  add('path', { d: path({ type: 'Sphere' }), class: 'sphere' });
  add('path', { d: path(geoGraticule10()), class: 'graticule' });

  const byId = {};
  const countriesG = add('g', { class: 'countries' });
  for (const f of features) {
    const c = f.country;
    const el = add('path', { d: path(f), class: 'country' + (c ? '' : ' no-data') }, countriesG);
    if (c) {
      el.dataset.id = c.id;
      (byId[c.id] ||= []).push(el);
    }
  }
  add('path', { d: path(borders), class: 'borders' });

  // Dots for micro-states and places too small (or absent) in the 50m data.
  const dotsG = add('g', { class: 'dots' });
  const dotted = ALL.filter((c) => c.latlng && (c.area < 3000 || !byId[c.id]) && (opts.dots ? opts.dots(c) : c.independent));
  for (const c of dotted) {
    const p = projection([c.latlng[1], c.latlng[0]]);
    if (!p) continue;
    const el = add('circle', { cx: p[0], cy: p[1], r: 3.2, class: 'dot' }, dotsG);
    el.dataset.id = c.id;
    (byId[c.id] ||= []).push(el);
  }

  const labelsG = add('g', { class: 'labels' });
  // Free-form layer for points, markers and lines (War Atlas, Geo Finder).
  const overlayG = add('g', { class: 'overlay' });
  const scalePoints = () => {
    for (const el of overlayG.querySelectorAll('circle[data-r]')) el.setAttribute('r', (+el.dataset.r / Math.sqrt(k)).toFixed(2));
  };

  // Zoom + pan
  let k = 1;
  const z = zoom()
    .scaleExtent([1, 40])
    .translateExtent([[0, 0], [W, H]])
    .on('zoom', (e) => {
      k = e.transform.k;
      g.setAttribute('transform', e.transform.toString());
      svg.style.setProperty('--k', k);
      for (const d of dotsG.children) d.setAttribute('r', Math.max(0.6, 3.2 / Math.sqrt(k)));
      scalePoints();
    });
  const sel = select(svg).call(z).on('dblclick.zoom', null);

  // Interaction (delegated)
  let dragMoved = false;
  svg.addEventListener('pointerdown', () => (dragMoved = false));
  svg.addEventListener('pointermove', (e) => {
    if (e.buttons) dragMoved = true;
  });
  svg.addEventListener('click', (e) => {
    if (dragMoved) return;
    const pt = e.target?.dataset?.pt;
    if (pt != null && opts.onPoint) return opts.onPoint(pt, e);
    if (opts.onMapClick) {
      const ll = toLatLng(e);
      if (ll) return opts.onMapClick(ll, e);
    }
    const id = e.target?.dataset?.id;
    if (id && opts.onClick) opts.onClick(ALL.find((c) => c.id === id), e);
  });
  let tip;
  if (opts.tooltip !== false) {
    tip = document.createElement('div');
    tip.className = 'map-tip';
    container.appendChild(tip);
  }
  // Screen position -> [lat, lng], accounting for the current zoom/pan.
  function toLatLng(e) {
    const m = g.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const ll = projection.invert([p.x, p.y]);
    if (!ll || !isFinite(ll[0]) || !isFinite(ll[1]) || Math.abs(ll[1]) > 90 || Math.abs(ll[0]) > 180) return null;
    return [ll[1], ll[0]];
  }
  svg.addEventListener('mousemove', (e) => {
    const ptTip = e.target?.dataset?.tip;
    if (ptTip && tip) {
      const r = container.getBoundingClientRect();
      tip.textContent = ptTip;
      tip.style.transform = `translate(${e.clientX - r.left + 12}px, ${e.clientY - r.top + 12}px)`;
      tip.classList.add('on');
      return;
    }
    const id = e.target?.dataset?.id;
    const c = id && ALL.find((x) => x.id === id);
    opts.onHover?.(c || null);
    if (!tip) return;
    const label = c && (opts.tooltipText ? opts.tooltipText(c) : `${c.flag} ${c.name}`);
    if (label) {
      const r = container.getBoundingClientRect();
      tip.textContent = label;
      tip.style.transform = `translate(${e.clientX - r.left + 12}px, ${e.clientY - r.top + 12}px)`;
      tip.classList.add('on');
    } else tip.classList.remove('on');
  });
  svg.addEventListener('mouseleave', () => tip?.classList.remove('on'));

  const controls = document.createElement('div');
  controls.className = 'map-controls';
  controls.innerHTML = `<button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button aria-label="Reset view">⟲</button>`;
  const [zin, zout, zreset] = controls.children;
  zin.onclick = () => z.scaleBy(sel, 1.6);
  zout.onclick = () => z.scaleBy(sel, 1 / 1.6);
  zreset.onclick = () => z.transform(sel, zoomIdentity);
  container.appendChild(controls);

  const api = {
    svg,
    byId,
    projection,
    setClass(id, cls, on = true) {
      (byId[id] || []).forEach((el) => el.classList.toggle(cls, on));
    },
    clear(cls) {
      svg.querySelectorAll('.' + cls).forEach((el) => el.classList.remove(cls));
    },
    has: (id) => !!byId[id],
    zoomTo(id, maxK = 8) {
      const f = features.find((x) => x.country?.id === id);
      let x0, y0, x1, y1;
      if (f) {
        [[x0, y0], [x1, y1]] = path.bounds(f);
        // Countries spanning the antimeridian (e.g. Russia, Fiji) — fall back to centroid
        if (x1 - x0 > W * 0.6) {
          const [cx, cy] = projection(geoCentroid(f));
          [x0, y0, x1, y1] = [cx - 60, cy - 40, cx + 60, cy + 40];
        }
      } else {
        const c = ALL.find((x) => x.id === id);
        if (!c?.latlng) return;
        const [cx, cy] = projection([c.latlng[1], c.latlng[0]]);
        [x0, y0, x1, y1] = [cx - 25, cy - 15, cx + 25, cy + 15];
      }
      const s = Math.min(maxK, 0.8 / Math.max((x1 - x0) / W, (y1 - y0) / H));
      const t = zoomIdentity.translate(W / 2, H / 2).scale(Math.max(1, s)).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
      z.transform(sel, t);
    },
    reset: () => z.transform(sel, zoomIdentity),
    label(c, text) {
      const p = c.latlng && projection([c.latlng[1], c.latlng[0]]);
      if (!p) return;
      const t = add('text', { x: p[0], y: p[1], class: 'map-label' }, labelsG);
      t.textContent = text ?? c.name;
    },
    clearLabels: () => (labelsG.innerHTML = ''),
    /** Add a circle at [lat, lng]. Radius shrinks as you zoom so points stay readable. */
    point(lat, lng, { r = 4, cls = '', key = null, tip: label = '' } = {}) {
      const p = projection([lng, lat]);
      if (!p) return null;
      const el = add('circle', { cx: p[0].toFixed(2), cy: p[1].toFixed(2), r: (r / Math.sqrt(k)).toFixed(2), class: 'pt ' + cls }, overlayG);
      el.dataset.r = r;
      if (key != null) el.dataset.pt = key;
      if (label) el.dataset.tip = label;
      return el;
    },
    /** Great-circle line between two [lat, lng] points. */
    line(a, b, cls = '') {
      const d = path({ type: 'LineString', coordinates: [[a[1], a[0]], [b[1], b[0]]] });
      return d ? add('path', { d, class: 'ov-line ' + cls }, overlayG) : null;
    },
    clearOverlay: () => (overlayG.innerHTML = ''),
    overlay: overlayG,
    /** Zoom to fit [lat, lng] points. */
    fitPoints(pts, maxK = 6) {
      const xy = pts.map(([la, ln]) => projection([ln, la])).filter(Boolean);
      if (!xy.length) return;
      const xs = xy.map((p) => p[0]), ys = xy.map((p) => p[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs) - 30, Math.max(...xs) + 30, Math.min(...ys) - 30, Math.max(...ys) + 30];
      const s2 = Math.min(maxK, 0.9 / Math.max((x1 - x0) / W, (y1 - y0) / H));
      z.transform(sel, zoomIdentity.translate(W / 2, H / 2).scale(Math.max(1, s2)).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
    },
  };
  return api;
}
