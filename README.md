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
  - `diplomacy.js` – relations between realms: creeds, reputation, pacts, alliances, tribute and coalitions
  - `federation.js` – the United Trade Federation, its trade board and its caravans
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
- C Chronicle, N news, Y ancestry, L lineages, H almanac, K world rules, O atlas, B trade board
- U shows the rock below; press it again to go a level deeper, and once more from the abyss to come back up
- M cycles the map mode (terrain, resources and others)
- T tracks the selected villager, F follows it
- Ctrl-click (Cmd on Mac) to select several villagers at once

## Changes on the dorito-feat-1 branch

This branch adds three commits on top of `main`:
1. **`e756cfd`:** history, justice, economy, the underground and linked worlds
2. **`2a6d48e`:** smoother play
3. **`f69455b`:** the cost of war and the deep rock

### History before you arrive
- On the title screen, choose how much history the world has before you start: none, 250, 500, 1,000 or 2,000 years.
- The years play out as a fast time-lapse, with the highlights listed in a history panel.
- You can stop it early and start playing from that point.

### An atlas of linked worlds
- The Atlas (O) holds several worlds at once. You can discover new ones from it and visit any of them.
- Every world keeps running while you watch another, at the same speed, so they all stay in the same year.
- **Gates join two worlds.** You can open one with the World Gate power, and a realm that builds the Star Gate wonder opens one itself.
- **What crosses a gate:**
  - homeless wanderers and exiles
  - colonists from a nearby town
  - knowledge: realms near a gate learn faster, especially when the other world is more advanced

### Crime and justice
- **How much crime a town has** depends on how unhappy, hungry, unequal and large it is, and how many warriors it has to keep order.
- **Crimes:** theft, fraud, artifact theft, arson and murder.
- **Wrong convictions happen.**
  - Some culprits are never caught, and an innocent neighbour can be blamed and convicted instead.
  - Cold cases can come back to light years later, clearing the wrongly convicted.
- **Each kind of government judges differently:**
  - **tribal councils of elders:** blood prices, ordeals and exile
  - **kings and emperors:** royal justice, swayed by the ruler's temper and friendships
  - **theocracies:** a holy court, with penance in the temple
  - **republics and federations:** trial by jury, which the rich can sometimes buy
  - **technocracies and machine states:** correction
- **Prisons:** towns of village size or larger can lock convicts up.
- **Outlaws:** exiles and escaped prisoners band together and can found hideouts in the wilds, which become Outlaw Band realms.
- **World rules:** crime, crime rate, prisons, outlaws and how harsh justice is.

### Economy and resources
- **Forests and ore run out.**
  - Forests can be cut down and grow back slowly.
  - Deposits of copper, iron, coal, gold, silver and gems lie in the hills. Each needs the right discovery to use, and each runs dry.
- **What towns keep and make:**
  - Each town keeps stores of timber, stone, ore and goods.
  - A new job, the **artisan**, turns them into tools (which make every job more productive), arms and jewelry (which keeps people happy).
- **Trade:** caravans and ships carry real cargo between trading partners, the buyer pays in gold, and a realm's own caravans haul goods between its towns.
- **Seeing it:** the Resources map mode (M) shows deposits and thinned forests.
- **World rules:** finite resources, mineral wealth and crafts.

### The underground
- **Miners tunnel down from their town's mine,** following ore seams that are richer than those at the surface.
- **Dangers:** tunnels can break into caverns, where titans and wyrms sometimes sleep, or into magma and underground water, and they can cave in.
- **Rooms below:** towns carve halls (homes), forges, granaries and shrines beneath themselves.
- **Born diggers:** the durrock, the digging people, dig faster and start sooner.
- Press U to see the rock below. The Delving world rule turns all of this off.

### Pace and performance
- **Later eras take progressively longer,** so a world reaches the Space Age after well over a thousand years instead of about 750.
- **Faster villagers:** they all share one object shape, which makes the simulation about 3× faster.
- **The Chronicle** keeps wars, new ages and collapses when it trims old minor events.
- **`tools/sim-check.js`** runs the simulation in Node for balance checks.
- **Smoother play:**
  - Every town used to have its yearly upkeep on the same tick. With about 3,000 villagers that tick took 80–100 ms, so the page stalled every six seconds at normal speed, and worse with several worlds open.
  - Each town now has its year on its own tick. The year tick fell from about 77 ms to 3.5 ms, and the worst tick is now about 25 ms (one very large capital).
  - World stats over 24 seeds stayed within normal variation.

### A new look
- The interface is themed as "the chronicle" of the world:
  - Alegreya for titles, lives and sagas, and Alegreya Sans for controls and numbers
  - sentence-case labels
  - ochre for selection, and madder and verdigris kept for war and peace
- The Almanac charts gained a crosshair that follows the mouse.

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

## Changes on the dorito-feat-2 branch

This branch builds on dorito-feat-1. It gives realms a reason to make peace and gives money a real job.

### Relations between realms
- **Every realm knows what it thinks of the others.** The realm panel lists each realm it knows, with:
  - its opinion, from −100 to +100
  - the treaties between them
  - the main reasons, such as "Same faith +15", "Border tension −9" or "Both fear the Ashen Empire +18"
- **Treaties:**
  - **Pacts of peace** last twenty to thirty years and can be renewed. Breaking one shocks the world.
  - **Alliances:** allies defend each other.
  - **Sworn alliances:** close allies also join each other's wars.
  - **Tribute:** a strong realm may demand tribute instead of attacking. The tributary pays part of its gold (or food, before money) every year and is defended by its liege. It stops paying once it grows strong or its liege is busy elsewhere.
- **A shared threat brings realms together.** Realms that fear the same big, aggressive neighbour like each other more and ally far more readily.

### Every realm has its own idea of peace
Each realm has a creed, which comes from its government and its ruler:

| Creed | Typical realms | What it means |
|---|---|---|
| Live and let live | tribes, republics, federations, peaceful rulers | Slow to war, quick to make peace, and it defends friends who are being bullied |
| Peace through order | chiefdoms, kingdoms, empires | It keeps others in line, and prefers taking tribute to taking lives |
| Peace among the faithful | theocracies | At peace with its own faith, and ready for holy war with the rest |
| Might makes right | hordes, juntas, warlike or mad monarchs | Takes what it can |

### Reputation
- A realm becomes distrusted, then feared, then reviled when it:
  - attacks realms much weaker than itself
  - wipes realms out
  - breaks pacts or betrays allies
  - uses atomic weapons
- Clearing out outlaw hideouts doesn't count.
- Reputation fades over the years.
- **What a bad reputation costs:**
  - Every realm likes the aggressor less. Peaceable realms hold it against them most, and might-makes-right realms barely care.
  - Realms that fear it band together, and join wars against it to defend its victims.
  - The Trade Federation refuses to trade with it.
- **War needs a cause:** a border, a deep grudge, lost lands, a holy war, or resources it lacks. Without one, a realm rarely starts a war.
- **Grudges depend on who lost:** the side that lost towns remembers far longer than the side that won.
- **Outlaw bands raid the towns** of the realm that cast them out. They only declare open war once they are strong enough.

### The United Trade Federation
- **When it arrives:** once a realm uses gold as money, merchants arrive from beyond the edge of the world.
- **Its caravans and ships come and go:** they come in from the nearest map edge, trade at a market town or capital, and leave again. They fly the Federation's blue-grey pennant.
- **The trade board (B), which every realm can read, shows:**
  - what distant lands want, at a premium, for a few years
  - what each realm is short of
  - market prices, which rise for goods the whole world is short of
  - which realms are embargoed
  - its best customers and the latest deals
- **Towns with a market make goods to sell when the board asks for them.**
- **It pays and charges gold:** it buys what a town has spare for gold, and sells what the town lacks for gold, either from its stores or shipped in from abroad at a higher price.
- **Its purse is limited:** it brings in a little gold every year and holds at most 3,000, so it can't flood the world with money.

### Money has a real job
- **Imports cost gold:** between realms, a buyer that uses money pays the market price and receives only what it can afford. Before money, realms barter: the buyer sends back something it has spare.
- **Great works cost gold:** towers, factories and spaceports cost gold as well as materials.
- **Sellswords:** a realm at war that is weaker than its enemy can hire sellswords with its treasury. They settle in the realm.
- **Tribute is paid in gold.**

### World rules
- **Reputation and creeds:** creeds, reputation, pacts, coalitions and embargoes
- **Tribute**
- **Trade Federation**

### Balance check
Over 8 seeds × 600 years, compared with dorito-feat-1:

| | dorito-feat-1 | dorito-feat-2 |
|---|---|---|
| Wars declared | 74 | 27 |
| Wars by realms against realms under half their size (outlaws excluded) | 20.6 | 7.1 |
| Wars declared by outlaw bands | 35 | 3 |
| Alliances at a time | 0.2 | 4.9 |
| Pacts of peace at a time | 0 | 7.7 |
| Trading pairs at a time | 1.9 | 9.8 |
| Realms at a time | 6.3 | 9.8 |
| Realms fallen | 41 | 28 |
| Richest realm's share of all gold | 60% | 52% |

