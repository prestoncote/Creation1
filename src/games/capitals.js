import { setup, hud, mcq, results } from '../lib/game.js';
import { pool, COUNTRIES } from '../data/countries.js';
import { esc, sample, choices, h, fuzzyMatch } from '../lib/util.js';

export async function play(root, meta) {
  const cfg = await setup(root, meta, [
    { key: 'dir', label: 'Direction', options: [{ value: 'c2cap', label: 'Country → Capital' }, { value: 'cap2c', label: 'Capital → Country' }] },
    { key: 'mode', label: 'Answer style', options: [{ value: 'mc', label: 'Multiple choice' }, { value: 'type', label: 'Typing' }] },
    { key: 'n', label: 'Questions', options: [{ value: '10', label: '10' }, { value: '20', label: '20' }] },
  ]);
  const list = pool(cfg.region).filter((c) => c.capital.length);
  const qs = sample(list, Math.min(+cfg.n, list.length));
  root.innerHTML = '';
  const update = hud(root, meta);
  const stage = document.createElement('div');
  stage.className = 'stage';
  root.appendChild(stage);
  let score = 0;
  const review = [];
  const toCap = cfg.dir === 'c2cap';
  for (let i = 0; i < qs.length; i++) {
    const c = qs[i];
    update({ q: i + 1, total: qs.length, score });
    const prompt = toCap
      ? `<div class="flag-emoji xl">${c.flag}</div><h2>${esc(c.name)}</h2><p>What is the capital?</p>`
      : `<div class="flag-emoji xl">🏛️</div><h2>${esc(c.capital[0])}</h2><p>This is the capital of which country?</p>`;
    const explain = `${c.flag} The capital of <b>${esc(c.name)}</b> is <b>${esc(c.capital.join(' / '))}</b>.`;
    let ok;
    if (cfg.mode === 'mc') {
      const opts = choices(c, list.length >= 4 ? list : COUNTRIES.filter((x) => x.capital.length));
      ok = await mcq(stage, { prompt, options: opts.map((o) => ({ html: esc(toCap ? o.capital[0] : o.name), correct: o.id === c.id })), explain });
    } else {
      ok = await typed(stage, prompt, toCap ? c.capital : c.alt, explain);
    }
    if (ok) score++;
    review.push({ ok, html: `${c.flag} ${esc(c.name)} — ${esc(c.capital[0])}` });
  }
  results(root, { meta, board: cfg.region === 'World' && cfg.n === '20' && cfg.dir === 'c2cap' ? 'capitals' : null, score, max: qs.length, xpPer: cfg.mode === 'type' ? 15 : 10, review, onReplay: () => play(root, meta) });
}

function typed(stage, prompt, answers, explain) {
  stage.innerHTML = '';
  const el = h(`<div class="mcq"><div class="mcq-prompt">${prompt}</div>
    <form class="typed"><input autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer…" aria-label="Answer"><button class="btn primary">Check</button><button type="button" class="btn ghost skip">Skip</button></form>
    <div class="mcq-feedback"></div></div>`);
  stage.appendChild(el);
  const input = el.querySelector('input');
  input.focus();
  return new Promise((resolve) => {
    const finish = (ok) => {
      el.querySelector('form').querySelectorAll('input,button').forEach((x) => (x.disabled = true));
      const fb = el.querySelector('.mcq-feedback');
      fb.innerHTML = `<div class="${ok ? 'good' : 'bad'}">${ok ? '✓ Correct!' : '✗ Not quite.'}</div><p>${explain}</p><button class="btn primary next">Next →</button>`;
      const n = fb.querySelector('.next');
      n.focus();
      n.onclick = () => resolve(ok);
    };
    el.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      if (!input.value.trim()) return;
      finish(fuzzyMatch(input.value, answers));
    };
    el.querySelector('.skip').onclick = () => finish(false);
  });
}
