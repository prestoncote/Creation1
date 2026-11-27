// Short, self-contained geography lessons with a check-your-understanding quiz.
export const LESSONS = [
  {
    id: 'grid', emoji: '🧭', title: 'Latitude, Longitude & the Global Grid', mins: 5, level: 'Beginner',
    sections: [
      { h: 'Why we need a grid', body: `<p>To describe any spot on a sphere precisely, geographers use two angles. <b>Latitude</b> measures how far north or south of the Equator you are (0° to 90°). <b>Longitude</b> measures how far east or west of the Prime Meridian you are (0° to 180°).</p>` },
      { h: 'Key lines', body: `<ul><li><b>Equator</b> (0°) — splits the Northern and Southern Hemispheres.</li><li><b>Tropic of Cancer</b> (~23.4° N) and <b>Tropic of Capricorn</b> (~23.4° S) — the Sun can be directly overhead between them.</li><li><b>Arctic</b> and <b>Antarctic Circles</b> (~66.6°) — beyond these, there is at least one day of 24-hour daylight and one of 24-hour night each year.</li><li><b>Prime Meridian</b> (0° longitude) runs through Greenwich, London.</li><li><b>International Date Line</b> roughly follows 180° — cross it and the calendar date changes.</li></ul>` },
      { h: 'Reading coordinates', body: `<p>Paris is at roughly <code>48.9° N, 2.4° E</code>; Rio de Janeiro at <code>22.9° S, 43.2° W</code>. One degree of latitude is always about <b>111 km</b>. A degree of longitude is 111 km at the Equator but shrinks to zero at the poles, because meridians converge.</p>` },
      { h: 'Time zones', body: `<p>Earth rotates 360° in 24 hours — 15° per hour. That’s why time zones are <i>roughly</i> 15° wide, though borders and politics bend them. China, despite spanning ~60° of longitude, uses a single time zone.</p>` },
    ],
    quiz: [
      { q: 'Latitude measures distance…', a: 'North or south of the Equator', w: ['East or west of Greenwich', 'Above sea level', 'From the North Pole only'] },
      { q: 'About how many km is one degree of latitude?', a: '111 km', w: ['11 km', '1,110 km', '50 km'] },
      { q: 'How many degrees does Earth rotate per hour?', a: '15°', w: ['10°', '24°', '30°'] },
    ],
  },
  {
    id: 'continents', emoji: '🌍', title: 'Continents & Oceans', mins: 6, level: 'Beginner',
    sections: [
      { h: 'Seven continents (by one common model)', body: `<p>The most widely taught model lists seven: <b>Asia, Africa, North America, South America, Antarctica, Europe</b> and <b>Australia/Oceania</b> — in descending order of area. Other models merge the Americas, or Europe and Asia (“Eurasia”). Continents are partly a cultural idea, not just a physical one.</p>` },
      { h: 'Quick facts', body: `<ul><li><b>Asia</b> — largest by area and population (~60% of humans).</li><li><b>Africa</b> — most countries (54), and the youngest population.</li><li><b>Antarctica</b> — no permanent residents; holds ~70% of Earth’s fresh water as ice.</li><li><b>Australia</b> — the smallest continent, and also a single country.</li></ul>` },
      { h: 'Five oceans', body: `<p>From largest to smallest: <b>Pacific, Atlantic, Indian, Southern, Arctic</b>. They’re all connected — oceanographers sometimes speak of a single “World Ocean”. The Southern Ocean around Antarctica was formally recognised by many geographic bodies only in recent decades.</p>` },
      { h: 'Seas vs oceans', body: `<p>A <b>sea</b> is usually a smaller part of an ocean, partly enclosed by land — like the Mediterranean, Caribbean or South China Sea. Some “seas” such as the Caspian and Dead Sea are actually lakes.</p>` },
    ],
    quiz: [
      { q: 'Which continent has the most countries?', a: 'Africa', w: ['Asia', 'Europe', 'South America'] },
      { q: 'Which is the second-largest ocean?', a: 'Atlantic', w: ['Indian', 'Southern', 'Arctic'] },
      { q: 'The Caspian Sea is technically a…', a: 'Lake', w: ['Ocean', 'Bay', 'River delta'] },
    ],
  },
  {
    id: 'plates', emoji: '🌋', title: 'Plate Tectonics: The Moving Earth', mins: 7, level: 'Intermediate',
    sections: [
      { h: 'A cracked shell', body: `<p>Earth’s outer layer, the <b>lithosphere</b>, is broken into about 15 major plates that float on the softer <b>asthenosphere</b> beneath. They move a few centimetres per year — about as fast as your fingernails grow.</p>` },
      { h: 'Three kinds of boundaries', body: `<ul><li><b>Divergent</b> — plates pull apart, magma rises and new crust forms (Mid-Atlantic Ridge, East African Rift).</li><li><b>Convergent</b> — plates collide. Ocean crust may sink (<b>subduct</b>), forming trenches and volcanoes (Andes, Japan). Two continents colliding push up huge ranges (Himalayas).</li><li><b>Transform</b> — plates slide past each other, causing earthquakes (San Andreas Fault).</li></ul>` },
      { h: 'The Ring of Fire', body: `<p>About 75% of the world’s volcanoes and 90% of earthquakes occur around the Pacific Ocean, where several plates subduct. Countries like Indonesia, Japan, Chile and New Zealand all lie on it.</p>` },
      { h: 'Hotspots', body: `<p>Some volcanoes form far from boundaries, above plumes of hot mantle. As a plate drifts over a hotspot, a chain of islands forms — Hawaii is the classic example, with the youngest islands in the southeast.</p>` },
    ],
    quiz: [
      { q: 'The Himalayas formed at which type of boundary?', a: 'Convergent (continent–continent)', w: ['Divergent', 'Transform', 'Hotspot'] },
      { q: 'Roughly how fast do plates move?', a: 'A few centimetres per year', w: ['A few metres per year', 'A few km per year', 'They don’t move'] },
      { q: 'Hawaii was formed by…', a: 'A hotspot', w: ['A transform fault', 'Glaciers', 'A divergent ridge'] },
    ],
  },
  {
    id: 'climate', emoji: '🌦️', title: 'Climate Zones of the World', mins: 6, level: 'Intermediate',
    sections: [
      { h: 'Weather vs climate', body: `<p><b>Weather</b> is what happens today. <b>Climate</b> is the average pattern over 30+ years. Latitude, altitude, ocean currents and distance from the sea all shape climate.</p>` },
      { h: 'The Köppen system', body: `<p>The most widely used classification groups climates into five main types:</p><ul><li><b>A — Tropical</b>: hot all year (rainforest, monsoon, savanna).</li><li><b>B — Dry</b>: evaporation exceeds rainfall (deserts, steppes).</li><li><b>C — Temperate</b>: mild winters (Mediterranean, oceanic, humid subtropical).</li><li><b>D — Continental</b>: cold winters, warm summers (much of Russia, Canada).</li><li><b>E — Polar</b>: tundra and ice caps.</li></ul>` },
      { h: 'Why deserts sit near 30°', body: `<p>Warm air rises at the Equator, drops its rain, flows poleward and sinks around 30° N and S. Sinking air is dry, so many great deserts — Sahara, Arabian, Kalahari, Australian — cluster along these latitudes.</p>` },
      { h: 'Ocean currents matter', body: `<p>The Gulf Stream carries warm water to northwestern Europe, which is why London is far milder than Calgary at a similar latitude. Cold currents do the opposite — the Humboldt Current helps make the Atacama so dry.</p>` },
    ],
    quiz: [
      { q: 'Climate is the average weather over about…', a: '30 years or more', w: ['One week', 'One season', 'One year'] },
      { q: 'Why are many deserts found near 30° latitude?', a: 'Dry air sinks there', w: ['They are closest to the Sun', 'There are no oceans', 'Mountains block all wind'] },
      { q: 'In the Köppen system, “E” climates are…', a: 'Polar', w: ['Equatorial', 'Elevated', 'Evergreen'] },
    ],
  },
  {
    id: 'projections', emoji: '🗺️', title: 'Map Projections: Flattening a Sphere', mins: 5, level: 'Intermediate',
    sections: [
      { h: 'You can’t flatten an orange peel', body: `<p>Every flat map of the globe distorts something: <b>area</b>, <b>shape</b>, <b>distance</b> or <b>direction</b>. A projection is a mathematical choice about which to preserve.</p>` },
      { h: 'Famous projections', body: `<ul><li><b>Mercator</b> (1569) — preserves angles, great for navigation, but hugely inflates high latitudes. Greenland looks Africa-sized; Africa is ~14× bigger.</li><li><b>Gall–Peters</b> — equal-area, so sizes are fair, but shapes look stretched.</li><li><b>Robinson</b> and <b>Winkel Tripel</b> — compromises that look “right”; National Geographic has used both.</li><li><b>Natural Earth</b> — the compromise projection used on the maps in this app.</li></ul>` },
      { h: 'Why it matters', body: `<p>Maps shape how we see the world. Mercator’s distortion makes Europe and North America look bigger than they are relative to Africa and South America. Choose the projection to suit the purpose.</p>` },
    ],
    quiz: [
      { q: 'What does the Mercator projection preserve?', a: 'Angles / local shapes', w: ['Area', 'All distances', 'Nothing at all'] },
      { q: 'Roughly how many times larger is Africa than Greenland?', a: '14×', w: ['About the same', '2×', '100×'] },
      { q: 'An equal-area projection preserves…', a: 'Relative sizes', w: ['Compass directions', 'Shapes', 'Straight-line routes'] },
    ],
  },
  {
    id: 'population', emoji: '👥', title: 'Population & Cities', mins: 5, level: 'Beginner',
    sections: [
      { h: 'Eight billion and counting', body: `<p>The world passed <b>8 billion</b> people in late 2022. Growth is slowing: many countries now have fertility rates below the replacement level of about 2.1 children per woman.</p>` },
      { h: 'Where people live', body: `<p>Roughly 60% of humanity lives in Asia. India and China together hold over a third of the world’s population. Africa is the fastest-growing region and is projected to hold about a quarter of humanity by 2050.</p>` },
      { h: 'Urbanisation', body: `<p>Over half of people now live in cities. <b>Megacities</b> have 10 million+ residents — Tokyo, Delhi, Shanghai, São Paulo, Mexico City, Cairo, Dhaka, Mumbai, Beijing and Osaka are among the largest urban areas.</p>` },
      { h: 'Density', body: `<p><b>Population density</b> = people ÷ area. Monaco, Singapore and Bangladesh are extremely dense; Mongolia, Namibia and Australia are among the least dense countries.</p>` },
    ],
    quiz: [
      { q: 'Replacement-level fertility is about…', a: '2.1 children per woman', w: ['1.0', '3.5', '5.0'] },
      { q: 'Which region is the fastest-growing by population?', a: 'Africa', w: ['Europe', 'North America', 'East Asia'] },
      { q: 'Population density is calculated as…', a: 'People ÷ area', w: ['Area ÷ people', 'Births − deaths', 'Cities ÷ countries'] },
    ],
  },
  {
    id: 'water', emoji: '💧', title: 'Rivers, Lakes & the Water Cycle', mins: 5, level: 'Beginner',
    sections: [
      { h: 'The water cycle', body: `<p>Water <b>evaporates</b> from oceans, <b>condenses</b> into clouds, falls as <b>precipitation</b>, and returns via rivers and groundwater. About 97% of Earth’s water is salty; most fresh water is locked in ice.</p>` },
      { h: 'Anatomy of a river', body: `<p>A river starts at its <b>source</b>, gathers <b>tributaries</b>, and drains a <b>basin</b> (or watershed). It ends at a <b>mouth</b> — often a <b>delta</b> (Nile, Mekong) or an <b>estuary</b> (Thames, Río de la Plata).</p>` },
      { h: 'Record holders', body: `<ul><li><b>Nile</b> and <b>Amazon</b> — contend for the longest (~6,600–7,000 km depending on measurement).</li><li><b>Amazon</b> — by far the greatest discharge and largest basin.</li><li><b>Lake Baikal</b> — deepest and oldest lake.</li><li><b>Caspian Sea</b> — largest lake by area.</li></ul>` },
    ],
    quiz: [
      { q: 'Roughly what share of Earth’s water is salt water?', a: '97%', w: ['50%', '75%', '10%'] },
      { q: 'The area drained by a river is its…', a: 'Basin', w: ['Delta', 'Estuary', 'Source'] },
      { q: 'Which river has the greatest discharge?', a: 'Amazon', w: ['Nile', 'Yangtze', 'Mississippi'] },
    ],
  },
  {
    id: 'borders', emoji: '🛂', title: 'Countries, Borders & Odd Geography', mins: 6, level: 'Advanced',
    sections: [
      { h: 'What makes a country?', body: `<p>A sovereign state usually has a defined territory, a permanent population, a government and recognition by others. There are 193 UN member states plus observers (Vatican City, Palestine), and places with partial recognition such as Taiwan and Kosovo.</p>` },
      { h: 'Enclaves & exclaves', body: `<p>An <b>enclave</b> is entirely surrounded by another state: Lesotho (by South Africa), and both San Marino and Vatican City (by Italy). An <b>exclave</b> is separated from its main territory: Kaliningrad (Russia) and Nakhchivan (Azerbaijan).</p>` },
      { h: 'Landlocked countries', body: `<p>About 44 countries have no coastline. Kazakhstan is the largest; Liechtenstein and Uzbekistan are <b>doubly landlocked</b>. Bolivia lost its coast to Chile in the 1880s but still keeps a navy on Lake Titicaca.</p>` },
      { h: 'Natural vs artificial borders', body: `<p>Some borders follow rivers or mountain crests (the Pyrenees between France and Spain). Others are straight lines drawn on maps — like much of the US–Canada border along 49° N, or many borders in Africa and the Middle East set by colonial powers.</p>` },
    ],
    quiz: [
      { q: 'Lesotho is an enclave surrounded by…', a: 'South Africa', w: ['Botswana', 'Namibia', 'Eswatini'] },
      { q: 'Kaliningrad is an exclave of…', a: 'Russia', w: ['Poland', 'Lithuania', 'Germany'] },
      { q: 'Which is the largest landlocked country?', a: 'Kazakhstan', w: ['Mongolia', 'Chad', 'Bolivia'] },
    ],
  },
];
