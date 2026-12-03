# Yan Box

A sandbox world simulator that runs in the browser. Shape a world, drop in a few peoples (or just two villagers), and watch thousands of years of lives, families, realms, wars, elections, plots, books, inventions and disasters unfold.

## Run it

No build step. Serve the folder with any static web server and open `index.html`, for example:

```
python -m http.server 8000
```

then visit http://localhost:8000.

To run the simulation without the browser, for checking balance or catching errors:

```
node tools/sim-check.js [years] [seed] [small|medium|large] [peoples|couple]
LAWS="finite=false,crafts=false" node tools/sim-check.js 400 1234   # change world rules for a comparison
```

It prints a line of world stats every 50 years and stops with a stack trace on the first exception. A given seed always plays out the same way.

## What's inside

- `index.html` – layout and styles
- `js/` – plain browser scripts, loaded in order:
  - `util.js`, `data.js`, `names.js`, `lore.js` – helpers, game data, names and text pools
  - `world.js` – map generation, terrain, weather and nature
  - `civ.js` – settlements, realms, governments, diplomacy and war
  - `agents.js` – villagers, creatures, monsters and combat
  - `lives.js`, `minds.js`, `society.js`, `stories.js` – personalities, relationships, learning, life events, news, elections, monarchs, gold, books and inventions
  - `justice.js` – crime, courts, prisons and outlaws
  - `economy.js` – forests, ore, crafts, armories, trade and the cost of war
  - `under.js` – the levels of rock below the map: tunnels, seams, caverns and delvings
  - `worlds.js` – several worlds running at once, linked by gates
  - `fx.js`, `powers.js` – effects and god powers
  - `sim.js` – the simulation step and pre-play history
  - `render.js`, `ui.js`, `ui2.js`, `main.js` – drawing, interface and the main loop
- `tools/sim-check.js` – runs the simulation in Node, without the renderer

## Controls

- Click to use the selected power, or inspect anything with the Inspect tool
- Right-drag or Space+drag to pan, wheel or pinch to zoom
- 1–5 change speed, Space pauses
- C Chronicle, N news, Y ancestry, L lineages, H almanac, K world rules, O atlas
- U shows the rock below; press it again to go a level deeper, and once more from the abyss to come back up
- M cycles the map mode (terrain, resources and others)
- T tracks the selected villager, F follows it
- Ctrl-click (Cmd on Mac) to select several villagers at once

## Changes on the dorito-feat-1 branch

### Smoother play
Every town used to have its yearly upkeep on the same tick. With about 3,000 villagers, that tick took 80–100 ms, so the page stalled once every six seconds at normal speed, worse with several worlds open. Each town now has its year on its own tick, so the work is spread across the year. The year tick fell from about 77 ms to 3.5 ms, and the worst tick is now about 25 ms, caused by one very large capital. Over 24 seeds, world stats stayed within normal seed-to-seed variation.

### Armies cost resources
- Warriors are armed from their town's armory instead of getting gear for free. Artisans make the arms from the town's stocks.
- The material sets the best age of arms an armory can make. Flint and wood stay in the Stone Age, copper reaches Bronze, iron reaches the Renaissance, and modern arms need steel (iron plus coal). Orichalcum gives better quality.
- A realm without metal fights with weapons up to four ages behind its own.
- Every year of war costs food for the soldiers, and pay once a realm has money. A realm that can't pay grows war-weary: its people are unhappy, its wars end sooner, and it waits longer before starting another.
- Bombers cost arms and iron.

### Nukes cost resources
- An atomic warhead has to be built at a factory town, from uranium, iron and coal. A realm can hold at most three, and each launch uses one up.
- An enemy with warheads of its own usually deters a launch, and realms hesitate to start wars with atomic powers. Nukes still happen, but rarely.

### Realms trade for what they need
- Each year, every realm works out what its towns are short of and what they have to spare.
- Realms open trade when each has what the other lacks, even if they don't much like each other, and are less likely to go to war with a trading partner.
- Over 8 seeds × 1,200 years, total trade came out about 2.5 times what it was before, with population and the number of realms unchanged.

### Industry needs metal
- Factories and towers are built with iron and coal.
- From the Industrial Age on, a realm researches faster the more of its people live in towns with factories, so a realm without iron and coal has to trade for them.

### Better pickaxes and deeper rock
- Tools now record their material too: wood, flint, copper, iron, steel. Better picks cut rock faster.
- Below the map are three levels of rock:

  | Level | To reach it | What's there |
  |---|---|---|
  | Underground | a mine shaft (Neolithic Age, or any age for born diggers) | the familiar ores, twice as rich as on the surface |
  | Deep rock | iron picks and Engineering | richer seams, uranium and orichalcum |
  | Abyss | steel picks and Metallurgy | the richest seams, and the most magma, cave-ins and things asleep in caverns |

- Towns sink a shaft to the next level once they have enough tunnels on the one above.
- Towns with no hills now sink their mine shaft through the plain, so plains towns can mine too.

### Seeing it in the game
- A town's Stores show what its tools and arms are made of.
- A realm shows its warheads, whether it is war-weary, and what it is short of.
- The Chronicle reports a realm's first warhead and the first town to break into a deeper level.
