// Generates a slim country dataset from the `world-countries` package (drops translations etc.).
// Run: npm run data
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const raw = JSON.parse(readFileSync(require.resolve('world-countries/countries.json'), 'utf8'));
const slim = raw.map((c) => ({
  name: { common: c.name.common, official: c.name.official },
  cca2: c.cca2, ccn3: c.ccn3, cca3: c.cca3, independent: c.independent,
  currencies: c.currencies, idd: c.idd, capital: c.capital, altSpellings: c.altSpellings,
  region: c.region, subregion: c.subregion, languages: c.languages, latlng: c.latlng,
  landlocked: c.landlocked, borders: c.borders, area: c.area, flag: c.flag, tld: c.tld,
  demonyms: c.demonyms?.eng ? { eng: c.demonyms.eng } : undefined, unMember: c.unMember,
}));
writeFileSync(new URL('../src/data/countries.json', import.meta.url), JSON.stringify(slim));
console.log(`Wrote ${slim.length} countries`);
