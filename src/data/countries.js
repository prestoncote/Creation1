import raw from './countries.json';
import { POPULATION } from './population.js';

// Territories we still want to include as "places" even though not independent.
const EXTRA = new Set(['TWN', 'PSE', 'UNK', 'ESH', 'GRL', 'PRI', 'HKG']);

const CONTINENT = (c) => {
  if (c.region === 'Americas') return c.subregion === 'South America' ? 'South America' : 'North America';
  if (c.region === 'Antarctic') return 'Antarctica';
  return c.region; // Africa, Asia, Europe, Oceania
};

export const ALL = raw.map((c) => ({
  id: c.cca3,
  cca2: c.cca2,
  num: c.ccn3,
  name: c.name.common,
  official: c.name.official,
  alt: [c.name.common, c.name.official, ...c.altSpellings.filter((a) => a.length > 3)],
  capital: c.capital || [],
  region: c.region,
  subregion: c.subregion,
  continent: CONTINENT(c),
  languages: Object.values(c.languages || {}),
  currencies: Object.values(c.currencies || {}).map((x) => `${x.name}${x.symbol ? ` (${x.symbol})` : ''}`),
  latlng: c.latlng,
  landlocked: c.landlocked,
  borders: c.borders || [],
  area: c.area,
  flag: c.flag,
  population: POPULATION[c.cca3] ?? null,
  independent: !!c.independent,
  unMember: !!c.unMember,
  tld: c.tld?.[0] || '',
  demonym: c.demonyms?.eng?.m || '',
  callingCode: c.idd?.root ? c.idd.root + (c.idd.suffixes?.length === 1 ? c.idd.suffixes[0] : '') : '',
}));

// The main study set: sovereign states plus a few widely-recognised places.
export const COUNTRIES = ALL.filter((c) => c.independent || EXTRA.has(c.id)).sort((a, b) =>
  a.name.localeCompare(b.name)
);

export const BY_ID = Object.fromEntries(ALL.map((c) => [c.id, c]));
export const BY_NUM = Object.fromEntries(ALL.filter((c) => c.num).map((c) => [c.num, c]));

export const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];

export function pool(continent = 'World', list = COUNTRIES) {
  return continent === 'World' ? list : list.filter((c) => c.continent === continent);
}

export function flagUrl(c, w = 320) {
  return `https://flagcdn.com/w${w}/${c.cca2.toLowerCase()}.png`;
}

export const fmtPop = (m) => {
  if (m == null) return '—';
  if (m >= 1000) return (m / 1000).toFixed(2) + ' billion';
  if (m >= 1) return m.toFixed(1) + ' million';
  return Math.round(m * 1e6).toLocaleString();
};
export const fmtArea = (a) => (a == null ? '—' : Math.round(a).toLocaleString() + ' km²');
