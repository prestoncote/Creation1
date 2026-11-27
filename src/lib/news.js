// Live content from public, CORS-enabled APIs. Every call fails soft (returns null) so the UI can fall back.
const cache = new Map();

async function getJSON(url, { timeout = 9000 } = {}) {
  if (cache.has(url)) return cache.get(url);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  const p = fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .finally(() => clearTimeout(t));
  cache.set(url, p);
  const v = await p;
  if (v == null) cache.delete(url);
  return v;
}

const pad = (n) => String(n).padStart(2, '0');

/** Wikipedia "In the news", "On this day" and featured image for a date (falls back one day). */
export async function wikiFeatured(date = new Date()) {
  for (let back = 0; back < 3; back++) {
    const d = new Date(date.getTime() - back * 864e5);
    const url = `https://api.wikimedia.org/feed/v1/wikipedia/en/featured/${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}`;
    const j = await getJSON(url);
    if (j && (j.news?.length || j.onthisday?.length)) return { ...j, date: d };
  }
  return null;
}

/** Recent English-language articles mentioning a place (GDELT DOC API). */
export async function gdeltHeadlines(query, max = 15) {
  const q = encodeURIComponent(`"${query}" sourcelang:english`);
  const j = await getJSON(`https://api.gdeltproject.org/api/v2/doc/doc?query=${q}&mode=artlist&maxrecords=${max}&format=json&sort=datedesc`, { timeout: 12000 });
  return j?.articles || null;
}

/** Wikipedia lead summary for a page title. */
export async function wikiSummary(title) {
  return getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
}

/** Turn Wikipedia story HTML into safe HTML: text + absolute links only. */
export function safeWikiHTML(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const out = document.createElement('div');
  const walk = (node, into) => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) into.appendChild(document.createTextNode(n.textContent));
      else if (n.nodeType === 1) {
        if (['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT'].includes(n.tagName)) continue;
        if (n.tagName === 'A') {
          const a = document.createElement('a');
          const href = n.getAttribute('href') || '';
          const title = href.replace(/^\.\//, '').replace(/^\/wiki\//, '');
          a.href = /^https?:/.test(href) ? href : `https://en.wikipedia.org/wiki/${title}`;
          a.target = '_blank';
          a.rel = 'noopener';
          walk(n, a);
          into.appendChild(a);
        } else if (['B', 'I', 'EM', 'STRONG'].includes(n.tagName)) {
          const e = document.createElement(n.tagName.toLowerCase());
          walk(n, e);
          into.appendChild(e);
        } else walk(n, into);
      }
    }
  };
  walk(doc.body.firstChild, out);
  return out.innerHTML;
}
