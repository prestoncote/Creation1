# 🌍 Terra — Geography Games & World Learning

A web app for playing geography games, studying the world, and keeping up with global news.

## Features

**🎮 Games** (each earns XP and tracks your personal best)
- **Geo Finder**: see a real photo from somewhere on Earth and pin where it was taken. You score up to 5,000 points per photo, depending on how close you are. There's a daily challenge, and the photos load from Wikipedia.
- **Pinpoint**: find countries on a blank, zoomable world map
- **Flag Frenzy**: flag → country, or country → flag
- **Capital Cities**: multiple choice or typing (small typos are accepted)
- **Compass Hunt**: a daily mystery country you find from distance and direction clues, plus an unlimited mode
- **Silhouette**: name the country from its outline
- **Bigger or Smaller**: population and area streaks
- **Border Patrol**: which country shares a border?
- **Name Them All**: type every country in a region before the timer runs out
- **Geo Trivia**: rivers, mountains, oceans, climate, plate tectonics and more

Most games can be filtered by continent.

**📜 History & 📊 Stats games**
- **Mystery Person**: deduce a famous figure (134 people from 551 BC to today). Each guess compares birth year, era, continent, country, profession, gender, and living or deceased. Filter by time frame, profession, gender or status. There's a daily mode.
- **Time Machine**: guess the year of 88 historic events.
- **Which Came First?**: a chronology streak across events, battles and births.
- **Rank It**: order countries by population, area or density.
- **Ballpark**: estimate a country's population or area.

**⚔️ War Atlas**: 142 major battles from about 850 BC to today, on a world map with a timeline slider and play button. Each battle is coloured by severity (estimated casualties) and has details on its sides, commanders, casualties, weapons, result and key facts. To add battles, edit `src/data/battles.js`.

**📚 Study**
- **Interactive Atlas**: click any country for its capital, population, area, density, languages, currency, neighbours, outline and a Wikipedia summary. You can colour the map by continent, population, area or density, and compare two countries side by side.
- **Flashcards**: spaced repetition (Leitner boxes) for flags, capitals, shapes and country facts
- **Lessons**: 8 short explainers (the global grid, continents, plate tectonics, climate zones, map projections, population, water, borders), each with a quiz

**🌐 Online** (needs a Firebase project, see [SETUP.md](SETUP.md))
- **Accounts:** Google, email/password, or guest play. XP syncs across devices.
- **Duels:** real-time 1v1 matches in four modes (Flag Duel, Capital Clash, Shape Showdown, Trivia Battle). Use quick match against strangers, or a private room code to play a friend. Includes Elo ratings and rematches.
- **Leaderboards:** a global board for each game's ranked setup, a daily Compass Hunt board, top XP, and duel ratings.

**🗞️ World Desk**
- Wikipedia's *In the news*, *On this day*, picture of the day and featured article
- Recent headlines for any country (GDELT)
- A "global snapshot" of rankings and stats built from the country dataset

Without Firebase, the app runs fully offline and saves progress in the browser's `localStorage`.

## Development

```bash
npm install
npm run dev      # start the dev server
npm run build    # production build in dist/
npm run preview  # serve the built app
npm run data     # regenerate src/data/countries.json from the world-countries package
npm run emulators && npm run dev:emulator   # test online features locally (two terminals)
npm run deploy   # build and deploy to Firebase Hosting
```

The production build uses relative paths, so `dist/` can be served from any static host (GitHub Pages, Netlify, etc.).

## Tech
Vanilla JS with a hash router, built with Vite. Maps are drawn with `d3-geo`/`d3-zoom` from Natural Earth 1:50m TopoJSON (`world-atlas`). Country data comes from `world-countries` (mledoze/countries), and flag images from flagcdn.com, with emoji as a fallback. Population figures are rounded mid-2020s estimates, meant for learning.
