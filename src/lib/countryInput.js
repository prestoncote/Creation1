import { h, esc, norm } from './util.js';
import { COUNTRIES } from '../data/countries.js';

/** Autocomplete input for picking a country. onPick(country). */
export function countryInput({ placeholder = "Type a country…", label = "Country", list = COUNTRIES, onPick, exclude = () => false }) {
  const el = h(`<div class="ac">
    <input type="text" autocomplete="off" spellcheck="false" placeholder="${esc(placeholder)}" aria-label="${esc(label)}" role="combobox" aria-expanded="false">
    <ul class="ac-list" role="listbox"></ul></div>`);
  const input = el.querySelector('input');
  const ul = el.querySelector('ul');
  let items = [], active = 0;
  const render = () => {
    const q = norm(input.value);
    items = !q
      ? []
      : list
          .filter((c) => !exclude(c))
          .map((c) => {
            const names = c.alt.map(norm);
            const score = names.some((n) => n.startsWith(q)) ? 0 : names.some((n) => n.includes(q)) ? 1 : 9;
            return { c, score };
          })
          .filter((x) => x.score < 9)
          .sort((a, b) => a.score - b.score || a.c.name.localeCompare(b.c.name))
          .slice(0, 7)
          .map((x) => x.c);
    active = 0;
    ul.innerHTML = items.map((c, i) => `<li role="option" data-i="${i}" class="${i === active ? 'on' : ''}">${c.flag || ""} ${esc(c.name)}</li>`).join('');
    input.setAttribute('aria-expanded', items.length ? 'true' : 'false');
  };
  const choose = (i) => {
    const c = items[i];
    if (!c) return;
    input.value = '';
    render();
    onPick(c);
  };
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!items.length) return;
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      [...ul.children].forEach((li, i) => li.classList.toggle('on', i === active));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(active);
    } else if (e.key === 'Escape') {
      input.value = '';
      render();
    }
  });
  ul.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li');
    if (li) {
      e.preventDefault();
      choose(+li.dataset.i);
    }
  });
  return { el, input, focus: () => input.focus(), disable: (v = true) => (input.disabled = v) };
}
