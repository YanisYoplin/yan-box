# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running and checking

Yan Box is a browser sandbox world simulator written in plain JavaScript. There is no build step, package manager or linter. To run it, serve the repo root with a static server and open `index.html`:

```
python -m http.server 8000   # then visit http://localhost:8000
```

`tools/sim-check.js` runs the simulation in Node, without the renderer or interface. It prints a line of stats every 50 years and exits non-zero with a stack trace on the first exception. Use it after any simulation change:

```
node tools/sim-check.js [years] [seed] [small|medium|large] [peoples|couple]
LAWS="finite=false,crime=false" node tools/sim-check.js 400 1234   # override world rules to compare
node --check js/<file>.js                                          # syntax check
```

- A given seed is reproducible in the checker, so an unchanged seed gives identical output before and after a pure refactor.
- Early growth varies a lot between seeds, so compare balance changes across several seeds, not one.
- `require('./tools/sim-check.js').load()` loads the simulation into another Node script.

For interface and rendering changes, load the page and watch the devtools console. `G`, `R`, `UI` and every top-level function are globals.

## Architecture

### Script loading and global scope
- `js/*.js` are classic `<script>` tags, not ES modules. They load in the order listed at the bottom of `index.html`:
  - util → data → names → lore → world → civ → agents → lives → minds → society → stories → justice → economy → diplomacy → federation → under → worlds → fx → powers → sim: the simulation
  - render → ui → ui2 → main: drawing and interface
- All top-level declarations share one global scope. Top-level code can only use names from earlier files, but function bodies can call anything.
- **A new file must be added to `index.html`. If it is simulation code, also add it to `SIM_FILES` in `tools/sim-check.js`.**
- Simulation files must not touch the DOM. The few interface hooks they call (`uiToast`, `uiNote`, `markBldDirty`, `R.sel` and so on) are stubbed in `sim-check.js`. When the simulation needs a new hook, guard it or add a stub.
- `index.html` holds all CSS and the DOM skeleton. The theme block ("the chronicle") at the end of the CSS overrides the base rules above it.

### Runtime wrapping of global functions
`installCauses()` in `society.js` runs at boot. It replaces some global functions through `window[name]`:
- Disaster functions are wrapped so `G.dCause` is set while they run.
- `workSpot` and `produce` are extended with expeditions, mine and seam choice, and invention bonuses.

Keep those functions as top-level `function` declarations, and update `installCauses` if you rename one.

### State objects
- **`G`** holds one world (`createState` in `world.js`).
  - Per-tile data lives in flat typed arrays indexed by `idx(x, y) = y * G.W + x`. That includes the economy layers (`timber`, `cut`, `dep`, `depAmt`, `vein`) and the underground layers. Each level of rock is an entry of `G.ugLv` with its own `ug`, `dep`, `amt`, `own`, `seen` and `lair` arrays; `G.ug`, `G.ugDep`, `G.ugAmt`, `G.ugOwn` and `G.ugSeen` are the first level's arrays under their older names. Rooms (`G.ugB`) exist only on the first level.
  - Entities live in arrays plus id maps: `settlements`/`sMap`, `kingdoms`/`kMap`, `units`/`uMap`, `groups`, and so on. Entities can be removed partway through a tick, so guard with `G.sMap.has(id)` and iterate over `.slice()` copies.
- **Several worlds** can exist at once in `ATLAS` (`worlds.js`).
  - The global `G` is whichever world is being watched. Every world simulates: `frame()` gives each background world one `simTick` per watched tick, through `inBackground(w, fn)`.
  - `inBackground` swaps in that world's `G`, spatial grid (`GRID`/`GW`/`GH`) and `FX.effects`, sends its particles to a scratch list, and sets `BG`. While `BG` is set, `uiToast` and `uiExtinction` stay quiet. A new interface hook called from simulation code must check `BG` too.
  - `withWorld(w, fn)` only swaps `G`. Use it for short lookups or writes, never for ticking.
  - `atlasVisit` (`ui2.js`) swaps `G`, carries the speed over, and calls `rendererNewWorld()`. Travelers waiting at a world's gates step out in its next `gatesYear`.
  - Module-level state outside `G` must be per world (stored on the atlas entry and swapped by `inBackground`), or safe to share (`colorSeq`).
- **`R`** (`render.js`) is renderer and camera state. `R.layer` is `'surface'` or `'under'`.
- **`UI`** (`ui.js`) is interface state. **`FX`** (`fx.js`) is particles and effects.

### Object shapes (performance)
Villagers are created with every possible field already present. `PERSON_FIELDS` in `agents.js` is filled in by a generated function of plain `p.field = undefined` statements.
- Without this, villagers end up with hundreds of different object shapes, and the hot loops run about 3× slower.
- **When you add a person field, add it to `PERSON_FIELDS`.**
- Settlement fields belong in the object literal in `foundSettlement` (`civ.js`), not added later.
- Never add many fields with `obj[key] = …`. That pushes V8 into slow dictionary mode.

### Time
- `TPS = 6` ticks per second at 1× speed, `TPY = 36` ticks per year. Ages and timers are in ticks; convert with `year()` and `ageY(p)`.
- `simTick()` in `sim.js` is the per-tick order: units, then settlements, then buildings, territory and roads. `worldYear()` runs once a year.
- `frame()` in `main.js` runs as many ticks as fit in about 22 ms, then redraws. Each tick of the watched world is matched by one tick in every background world, so all worlds stay on the same year and slow down together when the budget runs out.
- Speed and pause are read from the watched world's `G.speed`/`G.paused` and apply to every world.
- The frame loop also does upkeep that isn't in `simTick` (effects, `computeLandmasses`, climate rederive). For background worlds that upkeep is `backgroundUpkeep` in `main.js`; keep the two in step.
- While `G.prehist` is set (pre-play history), `frame()` calls `prehistoryStep(120)` instead, so history plays as a time-lapse. Toasts and speed changes are muted until it ends, and background worlds wait until it ends.

### Dirty flags
After changing terrain or ownership, set flags rather than recomputing directly:
- `markDirty` or `markDirtyTile` queue terrain chunk redraws.
- `G.dirtyTerritory`, `dirtyPol`, `dirtyRoads` and `dirtyLand` trigger throttled recomputes in `main.js`.
- After height or climate changes, call `rederiveRect` or `rederiveAll`. `deriveTile` respects cleared forest (`G.cut`).
- Underground changes set `G.ugDirty`.

### Where systems live
- `data.js`: content tables (`T`, `SPECIES`, `ERAS`/`TECHS`, `GOVS`, `PTRAITS`, `BT`, `MONSTERS`, `EVENT_CATS`). `lore.js` and `names.js`: text pools.
- `civ.js`: settlements and realms, plus `logEvent`. Tech pace is set by `ERA_COST × ERA_PACE` in `techCost`.
- `agents.js`: units, people, groups, combat and `produce` (what each job yields per work trip).
- `lives.js`, `minds.js`, `society.js`, `stories.js`: psychology, relationships, life events, gold and money.
- `justice.js`:
  - town crime rate (`crimeYear`)
  - detection (`catchChance`) and unsolved cases that can lead to wrongful convictions (`unsolvedCrime`, `coldCases`)
  - courts by government (`judge`, `COURT_OF`)
  - prisons (`imprison`, `prisonYear`) and outlaw hideouts (`outlawYear`)
- `economy.js`:
  - finite forests and regrowth (`harvestWood`, `forestYear`) and mineral deposits (`DEPOSITS`, `mineDeposit`)
  - town stockpiles (`s.ore`, `s.goods`), what a town wants on hand (`target`, `need`, `surplus`)
  - artisans' crafts (`craft`). Tools and arms carry a material grade (`GRADES`; a town's `toolQ` and `armsQ`). The tool grade decides which levels of rock miners can cut, and the arms grade decides the highest age of weapons the armory can make (`GRADE_ERA`)
  - warriors are armed from the armory (`armFromStock`, `armWarriors`), not for free; god powers and the inspector's arm button still give gear directly
  - the cost of war: soldiers' food and pay, and war weariness (`warUpkeep`, `k.weary`). Atomic warheads are built from uranium, iron and coal at factory towns (`buildArsenal`, `k.warheads`), and each launch uses one
  - cargo on caravans (`loadCargo`, `unloadCargo`) and in-realm hauls (`spawnHaul`). Between realms, a buyer with money pays the market price (`mktPrice`) and gets only what it can pay for; before money, realms barter
  - what realms lack and have to spare (`realmLedger`, `tradeGain`), which `diplomacy` uses to open trade and to hold back from war
  - `target` is `baseTarget` plus what a market town keeps to sell when the Federation's board asks for it (`fedWantExtra`)
- `diplomacy.js`: `diplomacy()` itself, run once a year.
  - Opinion: `relTarget(a, b, gain, parts)` is the opinion one realm drifts towards; with `parts` it also lists the reasons, for the relations view (`relationsOf`).
  - Creeds: each realm's idea of peace (`CREEDS`, `creedOf`, `k.creed`) sets how readily it goes to war, attacks the weak, condemns aggressors, demands tribute and makes peace.
  - Reputation: `k.infamy` (0-100) comes from attacking much weaker realms (`judgeWar`, called from `declareWar`), breaking pacts, betraying allies, conquest and atomic weapons (`addInfamy`). It fades every year.
  - War needs a cause (`casusBelli`). `k.pw` is the realm's strength this year (`kPower`), and `k.threats` the realms it fears (`findThreats`). Realms that fear the same realm ally more readily (`sharedThreat`).
  - Treaties: pacts of peace (`k.pacts`, id → year it runs out), alliances (`k.allies`) and sworn alliances that join each other's wars (`k.allyFull`). Tribute: `k.liege` is the realm it pays (`demandTribute`, `tributeYear`).
  - `warCascade(a, b)` draws in allies, lieges, sworn allies and coalitions against feared realms. Outlaw bands raid (`outlawRaids`, `k.foe`) rather than declaring war at once.
- `federation.js`: the United Trade Federation (`G.fed`, created once a realm uses money). Each year `fedYear` sets market prices, posts what distant lands want (`wants`) and what realms ask for (`asks`), embargoes feared realms (`k.embargo`) and sends caravans and ships in from the map's edge (`spawnFedCaravan`, units with `u.fed`). They trade on arrival (`fedArrive`, `fedTrade`) and go back out. `hireSellswords` turns a warring realm's treasury into soldiers.
- `under.js`: the levels of rock (`UG_LEVELS`: underground, deep rock, abyss). Each deeper level needs a discovery and better picks (`canCut`), is reached by a shaft from the level above (`sinkShaft`), and holds richer seams; uranium and orichalcum lie only below the first. A town's digging on each level is in `s.ugLv[l]` (`newDig`). Miners' deep shifts are `descend`, `underWork` and `ascend`; people below have `u.z === -1 - level`, so test `u.z < 0` for "below ground". Also caverns and what wakes in them, and delvings (`UGB`). The renderer shows level `R.ugLv`, and the U key steps down through the levels.
- `worlds.js`: the atlas, background running (`inBackground`, `backgroundWorlds`), gates (`openGate`, `gatesYear`), crossing (`crossGate`) and arrivals (`receiveTravelers`, called from `gatesYear`).
- `sim.js`: `simTick` and the pre-play history driver.
- `render.js`: the map, `drawDeposits`, `drawGates`, and the underground view (`drawUnderground`, `renderUnderImage`).
- `ui.js`: inspector (including the realm relations view, `realmRelationsHTML`), Chronicle, Almanac charts, world rules. `ui2.js`: Herald, ancestry, the history panel, the Atlas panel, the trade board (`renderTradeBoard`, key B).

### Conventions
- **World rules:** add a default to `defaultLaws()` (`world.js`) and an entry to `LAW_DEFS` (`ui.js`). Read rules with `law('key', fallback)`.
- **God powers:** add an entry to `POWERS` and a case in `applyPower` (`powers.js`).
- **Jobs:** a new job touches `JOBS`, `JOB_LINE`, `assignJobs` (want, order, `TRAIT_FIT`), `FIRST_JOB`, `TRAIT_GROWTH`, `traitJobMult`, `WORK_BLD`, `JOB_CLOTH`/`JOB_PROP` and `produce`.
- **Events:** `logEvent(cat, html, x, y, toast)`, where `cat` is a key of `EVENT_CATS`. Federation news uses `'trade'`. Escape dynamic text with `esc()`, and use `sName`/`kSpan` for names. Keep frequent events quiet: log only a fraction of them, or they flood the Chronicle.
- **Life stories:** `story(p, icon, text)`. Write names with `who(p)`/`whoF(p)`, which produce `@[id:name]` link tokens. `once(p, id)` marks a once-in-a-life event.
- **Randomness:** use the `util.js` helpers. The browser game uses `Math.random`, so runs there are not reproducible; the checker seeds it.
- **Interface style:**
  - Labels are sentence case, never uppercase or letter-spaced.
  - Read text (lives, sagas, news) is set in Alegreya; controls and numbers in Alegreya Sans.
  - Ochre (`--gold`) marks selection. Madder and verdigris (`--war`/`--peace`) only ever mean war and peace.
  - Realms keep their map colour in charts.
