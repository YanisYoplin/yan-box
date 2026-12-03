'use strict';
/* ============================================================
   YAN BOX — economy: forests that can be cut down and grow
   back, mineral deposits that run dry, artisans who turn raw
   materials into tools, arms and jewelry, and caravans that
   carry each town's surplus to the towns that lack it.
   ============================================================ */

/* ---------- what lies in the ground ---------- */
const DEP = { NONE: 0, COPPER: 1, IRON: 2, COAL: 3, GOLD: 4, SILVER: 5, GEMS: 6 };
// tech: the discovery that lets a realm use the deposit at all
const DEPOSITS = [null,
  { k: 'copper', n: 'Copper', col: '#d98a52', tech: 'Bronze Working', amt: [150, 450], per: 0.010, value: 1 },
  { k: 'iron', n: 'Iron', col: '#b9bcc8', tech: 'Iron Working', amt: [200, 550], per: 0.010, value: 1.2 },
  { k: 'coal', n: 'Coal', col: '#2c2c34', tech: 'Steam Power', amt: [250, 650], per: 0.008, value: 0.8 },
  { k: 'gold', n: 'Gold', col: '#ffd65a', tech: null, amt: [80, 220], per: 0.006, value: 3 },
  { k: 'silver', n: 'Silver', col: '#e8eef8', tech: 'Bronze Working', amt: [80, 220], per: 0.005, value: 2 },
  { k: 'gems', n: 'Gemstones', col: '#cc72ff', tech: null, amt: [40, 110], per: 0.003, value: 4 },
];
const ORE_KEYS = ['copper', 'iron', 'coal', 'silver', 'gems'];
const GOOD_KEYS = ['tools', 'arms', 'jewelry'];
const GOOD_NAMES = { tools: 'Tools', arms: 'Arms', jewelry: 'Jewelry', wood: 'Timber', stone: 'Stone', copper: 'Copper', iron: 'Iron', coal: 'Coal', silver: 'Silver', gems: 'Gemstones' };
// what a unit of each is worth in trade, in coins
const PRICE = { wood: 0.2, stone: 0.2, copper: 1, iron: 1.2, coal: 0.8, silver: 2, gems: 4, tools: 1.5, arms: 2, jewelry: 5 };
// stockpiles get fixed keys at founding so every settlement keeps one object shape
const newOre = () => ({ copper: 0, iron: 0, coal: 0, silver: 0, gems: 0 });
const newGoods = () => ({ tools: 0, arms: 0, jewelry: 0 });
const isRockyT = t => t === T.HILLS || t === T.MOUNTAIN || t === T.PEAK;
const canMine = (k, type) => { const d = DEPOSITS[type]; return !!d && (!d.tech || hasTech(k, d.tech)); };
const finite = () => law('finite', true);

function ensureResources() {
  if (G.dep && G.dep.length === G.N) return;
  const N = G.N;
  G.timber = new Uint8Array(N); G.cut = new Uint8Array(N); G.cutList = [];
  G.dep = new Uint8Array(N); G.depAmt = new Uint16Array(N); G.vein = new Uint8Array(N);
  G.mined = { copper: 0, iron: 0, coal: 0, gold: 0, silver: 0, gems: 0 }; G.depleted = 0;
  const rich = law('richness', 1);
  for (let i = 0; i < N; i++) {
    const t = G.tile[i];
    if (BIOMES[t].tree) G.timber[i] = randi(170, 255);
    if (!isRockyT(t)) continue;
    for (let d = 1; d < DEPOSITS.length; d++) {
      const D = DEPOSITS[d];
      if (!chance(D.per * rich * (d === DEP.GEMS && t === T.HILLS ? 0.3 : 1))) continue;
      // a seam wanders a few tiles through the rock
      let x = i % G.W, y = (i / G.W) | 0;
      for (let n = randi(2, 6); n > 0; n--) {
        if (inb(x, y)) { const j = idx(x, y); if (isRockyT(G.tile[j]) && !G.dep[j]) { G.dep[j] = d; G.depAmt[j] = Math.round(randi(D.amt[0], D.amt[1]) * clamp(rich, 0.5, 2)); } }
        x += randi(-1, 1); y += randi(-1, 1);
      }
    }
  }
  for (let i = 0; i < N; i++) syncVein(i);
}
// G.vein marks gold for the older code that looks for gold veins: 1-3 by how much is left
function syncVein(i) { G.vein[i] = G.dep[i] === DEP.GOLD ? (G.depAmt[i] > 250 ? 3 : G.depAmt[i] > 100 ? 2 : 1) : 0; }

/* ---------- forests ---------- */
// cleared forest shows as open land until the trees come back
function clearedTile(t) { return t === T.FOREST ? T.GRASS : t === T.JUNGLE ? T.SAVANNA : t === T.TAIGA ? T.TUNDRA : t; }
function clearForest(i) {
  G.timber[i] = 0;
  if (!G.cut[i]) { G.cut[i] = 1; G.cutList.push(i); }
  const nt = deriveTile(i);
  if (nt !== G.tile[i]) { G.tile[i] = nt; markDirtyTile(i); }
}
// a woodcutter's trip: returns the timber brought home
function harvestWood(u, s, i, base) {
  const full = s.wood >= 80 + s.pop;
  if (full) return base * 0.15;     // the woodpile is full: they mostly chop kindling
  if (!G.timber || i < 0 || !G.timber[i]) return base * 0.45;   // scrub and fallen branches
  if (!finite()) return base;
  const take = Math.min(G.timber[i], Math.ceil(base * 3));
  G.timber[i] -= take;
  if (G.timber[i] < 12) {
    clearForest(i);
    if (!s.cleared) s.cleared = 0;
    if (++s.cleared === 40) { const k = G.kMap.get(s.kid); if (k) annal(k, 'life', `The woods around ${who(s)} had been cut back so far that children grew up never having seen a deep forest.`); }
  }
  return base * take / Math.max(1, base * 3);
}
// trees regrow slowly where nobody farms or builds, faster beside standing forest
function forestYear() {
  if (!G.timber) return;
  const N = G.N, W = G.W;
  for (let i = 0; i < N; i++) {
    if (!BIOMES[G.tile[i]].tree) continue;
    if (G.scar[i] === S.BURNT) { if (G.timber[i] > 30) G.timber[i] = 30; continue; }
    if (G.timber[i] < 255) G.timber[i] = Math.min(255, G.timber[i] + randi(2, 6));
  }
  const keep = [];
  for (const i of G.cutList) {
    if (!G.cut[i]) continue;
    if (G.farm[i] || G.bType[i] || G.road[i] || G.scar[i]) { keep.push(i); continue; }
    const x = i % W, y = (i / W) | 0;
    let near = 0;
    for (const [dx, dy] of DIRS4) { const xx = x + dx, yy = y + dy; if (inb(xx, yy) && G.timber[yy * W + xx] > 60) near++; }
    if (chance(near ? 0.03 + near * 0.01 : 0.004)) {
      G.cut[i] = 0; G.timber[i] = 40;
      const nt = deriveTile(i);
      if (nt !== G.tile[i]) { G.tile[i] = nt; markDirtyTile(i); }
    } else keep.push(i);
  }
  G.cutList = keep;
}

/* ---------- mining ---------- */
// called on every mining trip after the stone is counted
function mineDeposit(u, s, k, i, work) {
  if (i < 0 || !G.dep || !G.dep[i] || !canMine(k, G.dep[i])) return;
  const type = G.dep[i], D = DEPOSITS[type];
  const amt = Math.min(G.depAmt[i], Math.max(1, Math.round(work * 6)));
  if (finite()) G.depAmt[i] -= amt;
  G.mined[D.k] = (G.mined[D.k] || 0) + amt;
  if (type === DEP.GOLD) {
    if (law('gold', true)) s.gold += amt * 0.5;
    if (!s.goldFound) { s.goldFound = year(); story(u, '✨', `Dug something soft, yellow and shiny out of the mountain. Nobody knew what it was for yet.`); learn(u, 'world:gold', null); }
    if (k.currency && chance(0.25)) u.coins = (u.coins || 0) + 1;
  } else s.ore[D.k] = Math.min(60 + s.pop, s.ore[D.k] + amt);
  if (!k.struck) k.struck = {};
  if (!k.struck[D.k]) {
    k.struck[D.k] = year();
    story(u, '⛏️', `Struck the first ${D.n.toLowerCase()} anyone in ${kName(k)} had ever seen.`);
    annal(k, 'life', `Miners in ${who(s)} struck ${D.n.toLowerCase()} for the first time.`);
  }
  if (finite() && G.depAmt[i] <= 0) {
    G.dep[i] = 0; G.depAmt[i] = 0; G.depleted++;
    story(u, '🪨', `Swung a pick into the ${D.n.toLowerCase()} seam above ${who(s)} and found only rock. It had run dry.`);
    if (type === DEP.GOLD || type === DEP.GEMS || chance(0.25)) logEvent('life', `The ${D.n.toLowerCase()} mine at ${sName(s)} ran dry.`, i % G.W, (i / G.W) | 0, false);
    markDirtyTile(i);
  }
  syncVein(i);
}
// the best place in reach to dig, given what this realm knows how to use
function mineSpot(s, k) {
  if (!G.dep) return -1;
  let best = -1, bv = 0;
  const lim = Math.min(s.tiles.length, 160);
  for (let n = 0; n < lim; n++) {
    const j = s.tiles[n];
    const d = G.dep[j]; if (!d || !canMine(k, d)) continue;
    const want = need(s, k, DEPOSITS[d].k);
    const v = (d === DEP.GOLD ? 1.2 : 0.6) + want + rand(0, 0.4);
    if (v > bv) { bv = v; best = j; }
  }
  return best;
}

/* ---------- what a town wants on hand ---------- */
function warriorsOf(s) { let n = 0; for (const p of s.people) if (p.job === 'warrior') n++; return n; }
function target(s, k, key) {
  const p = s.pop;
  switch (key) {
    case 'wood': return 30 + p * 0.5;
    case 'stone': return 20 + p * 0.3;
    case 'copper': return k.era >= 2 ? p * 0.15 : 0;
    case 'iron': return k.era >= 3 ? p * 0.2 : 0;
    case 'coal': return k.era >= 7 ? p * 0.2 : 0;
    case 'silver': case 'gems': return k.era >= 2 ? p * 0.05 : 0;
    case 'tools': return p * 0.3;
    case 'arms': return warriorsOf(s) * 1.5;
    case 'jewelry': return k.era >= 2 ? p * 0.1 : 0;
  }
  return 0;
}
const stockOf = (s, key) => key === 'wood' ? s.wood : key === 'stone' ? s.stone : s.ore[key] !== undefined ? s.ore[key] : s.goods[key];
function addStock(s, key, v) {
  if (key === 'wood') s.wood = Math.max(0, s.wood + v);
  else if (key === 'stone') s.stone = Math.max(0, s.stone + v);
  else if (s.ore[key] !== undefined) s.ore[key] = Math.max(0, s.ore[key] + v);
  else s.goods[key] = Math.max(0, s.goods[key] + v);
}
// 0 when the town has all it wants, up to 1 when it has none
function need(s, k, key) { const t = target(s, k, key); return t > 0 ? clamp(1 - stockOf(s, key) / t, 0, 1) : 0; }
function surplus(s, k, key) { return stockOf(s, key) - target(s, k, key) * 1.2; }

/* ---------- crafts ---------- */
// tools make every trade a little more productive
function toolBonus(s) {
  if (!s.goods || !law('crafts', true)) return 1;
  return 1 + 0.25 * clamp(s.goods.tools / (s.pop * 0.3 + 1), 0, 1);
}
const bestMetal = s => s.ore.iron >= 1 ? 'iron' : s.ore.copper >= 1 ? 'copper' : null;
// an artisan's shift at the workshop: make whatever the town is shortest of
function craft(u, s, k, work) {
  if (!law('crafts', true)) { s.wood += work * 0.5; return; }
  // a villager finishes about one long shift a year, so each shift turns out a batch
  let units = work * 10 * (s.ugB && s.ugB[UGB.FORGE] ? 1.33 : 1);
  const steel = k.era >= 7;
  const opts = [];
  const metal = bestMetal(s);
  // without metal, tools and spears are flint and wood (half as good), or wood alone (a third as good)
  const src = metal || (s.stone >= 1 ? 'stone' : s.wood >= 3 ? 'wood' : null);
  const grade = metal ? 1 : src === 'stone' ? 0.5 : 0.35;
  if (src && s.wood >= 1) opts.push(['tools', need(s, k, 'tools')]);
  if (src) opts.push(['arms', need(s, k, 'arms') * 1.1]);
  const shiny = s.ore.gems >= 1 ? 'gems' : s.ore.silver >= 1 ? 'silver' : s.gold > 40 ? 'gold' : null;
  if (shiny) opts.push(['jewelry', need(s, k, 'jewelry') * 0.9 + 0.05]);
  if (!opts.length) { s.wood += work * 0.4; return; }
  opts.sort((a, b) => b[1] - a[1]);
  const what = opts[0][0];
  let made = 0;
  if (what === 'tools' || what === 'arms') {
    // a tool takes half a unit of its material plus half a unit of wood for the handle; arms take a whole unit
    const per = what === 'arms' ? 1 : src === 'wood' ? 1 : 0.5;
    const handle = what === 'tools' && src !== 'wood' ? 0.5 : 0;
    const n = Math.floor(Math.min(units, stockOf(s, src) / per, handle ? s.wood / handle : 1e9));
    // industrial steel needs coal; without it work goes at half pace
    const m = metal && steel && s.ore.coal < n * 0.3 ? 0.5 : 1;
    const used = Math.max(0, Math.floor(n * m));
    addStock(s, src, -used * per); s.wood -= used * handle;
    if (metal && steel && m === 1) s.ore.coal -= used * 0.3;
    made = used * grade;
  } else {
    const n = Math.floor(Math.min(units * 0.5, shiny === 'gold' ? (s.gold - 30) / 3 : stockOf(s, shiny)));
    made = Math.max(0, n);
    if (shiny === 'gold') s.gold -= made * 3; else addStock(s, shiny, -made);
  }
  if (made > 0) {
    s.goods[what] += made;
    if (!u.crafted) u.crafted = 0;
    u.crafted += made;
    if (u.crafted >= 200 && !did(u, 'craft200') && once(u, 'craft200')) story(u, '🛠️', `Had made more than two hundred ${what === 'jewelry' ? 'pieces of jewelry' : what} in the workshops of ${who(s)}.`);
  }
}
// arms in the armory go to the warriors who need them most
function armWarriors(s, k) {
  if (!s.goods.arms) return;
  for (const p of s.people) {
    if (s.goods.arms < 1) break;
    if (p.job !== 'warrior' || p.dead) continue;
    if (!p.wpn || p.wpn.era < k.era) { p.wpn = makeGear(k.era, false); s.goods.arms -= 1; recalcStats(p); continue; }
    if (p.wpn.q < 3 && s.goods.arms >= 2 && chance(0.3)) { p.wpn.q++; s.goods.arms -= 2; recalcStats(p); }
  }
}

/* ---------- trade in goods ---------- */
const TRADE_KEYS = ['wood', 'stone', 'copper', 'iron', 'coal', 'silver', 'gems', 'tools', 'arms', 'jewelry'];
// pick what the caravan carries: something we have too much of and they lack
function loadCargo(u, A, B) {
  if (!u || !A || !B || !A.ore || !B.ore) return;
  const ka = G.kMap.get(A.kid), kb = G.kMap.get(B.kid); if (!ka || !kb) return;
  let best = null, bv = 0;
  for (const key of TRADE_KEYS) {
    const sp = surplus(A, ka, key); if (sp < 2) continue;
    const v = need(B, kb, key) * PRICE[key] * Math.min(sp, 30);
    if (v > bv) { bv = v; best = key; }
  }
  if (!best) return;
  const n = Math.floor(Math.min(surplus(A, ka, best), (u.kind === 'ship' ? 40 : 20) * (ka.era >= 7 ? 2 : 1)));
  if (n < 1) return;
  addStock(A, best, -n);
  u.cargo = best; u.cargoN = n;
}
function unloadCargo(u) {
  if (!u.cargo) return;
  const A = G.sMap.get(u.from), B = G.sMap.get(u.dest);
  if (!B || !B.ore) return;
  addStock(B, u.cargo, u.cargoN);
  const pay = Math.min(Math.max(0, B.gold), u.cargoN * PRICE[u.cargo]);
  B.gold -= pay; if (A) A.gold += pay;
  const ka = G.kMap.get(u.kid), kb = G.kMap.get(B.kid);
  if (ka) { if (!ka.exports) ka.exports = {}; ka.exports[u.cargo] = (ka.exports[u.cargo] || 0) + u.cargoN; }
  if (kb) { if (!kb.imports) kb.imports = {}; kb.imports[u.cargo] = (kb.imports[u.cargo] || 0) + u.cargoN; }
  G.stats.traded = (G.stats.traded || 0) + u.cargoN * PRICE[u.cargo];
}
// within a realm, towns along the roads send their spare stock where it is needed
function shareWithinRealm(k) {
  if (k.sids.length < 2 || k.era < 1) return;
  const towns = k.sids.map(id => G.sMap.get(id)).filter(s => s && s.ore);
  for (const key of TRADE_KEYS) {
    let pool = 0;
    for (const s of towns) { const sp = surplus(s, k, key); if (sp > 0) { const give = sp * 0.3; addStock(s, key, -give); pool += give; } }
    if (pool < 0.5) continue;
    const needy = towns.filter(s => need(s, k, key) > 0);
    if (!needy.length) { addStock(towns[0], key, pool); continue; }
    let w = 0; for (const s of needy) w += need(s, k, key);
    for (const s of needy) addStock(s, key, pool * need(s, k, key) / w);
  }
}

// a realm's own caravans haul heavy loads between its towns, where you can watch them on the roads
function spawnHaul(k) {
  if (k.sids.length < 2 || k.era < 1 || (k.haulsOut || 0) >= 2 || G.units.length > 7000) return;
  let best = null, bv = 0;
  for (let t = 0; t < 6; t++) {
    const A = G.sMap.get(pick(k.sids)), B = G.sMap.get(pick(k.sids));
    if (!A || !B || A === B || !A.ore || !B.ore) continue;
    if (G.landId[idx(A.x, A.y)] !== G.landId[idx(B.x, B.y)] || dist(A.x, A.y, B.x, B.y) > 60) continue;
    for (const key of TRADE_KEYS) {
      const sp = surplus(A, k, key); if (sp < 4) continue;
      const v = need(B, k, key) * PRICE[key] * Math.min(sp, 25);
      if (v > bv) { bv = v; best = [A, B]; }
    }
  }
  if (!best || bv < 2) return;
  const [A, B] = best;
  const path = astar(idx(A.x, A.y), idx(B.x, B.y), walkCost, 9000); if (!path) return;
  const u = addUnit({ kind: 'caravan', home: true, kid: k.id, era: k.era, x: A.x + 0.5, y: A.y + 0.5, path, pi: 0, to: k.id, from: A.id, dest: B.id, cargo: null, cargoN: 0 });
  loadCargo(u, A, B);
  if (!u.cargo) { killUnit(u); return; }
  k.haulsOut = (k.haulsOut || 0) + 1;
}

/* ---------- the yearly round ---------- */
function economyYear(s, k) {
  if (!s.ore) return;
  // goods wear out and get lost
  s.goods.tools *= 0.88; s.goods.arms *= 0.95; s.goods.jewelry *= 0.97;
  for (const key of ORE_KEYS) s.ore[key] = Math.min(s.ore[key], 60 + s.pop);
  armWarriors(s, k);
  // fine things make people feel well off
  if (s.goods.jewelry > 0) s.happy = clamp(s.happy + 0.03 * clamp(s.goods.jewelry / (s.pop * 0.1 + 1), 0, 1), 0, 1);
}
function economyWorldYear() {
  forestYear();
  for (const k of G.kingdoms) shareWithinRealm(k);
}

// one line of economy numbers for tools/sim-check.js
function simCheckEconomy() {
  if (!G.dep) return '';
  let forest = 0, deps = 0;
  for (let i = 0; i < G.N; i++) { if (G.timber[i] > 20) forest++; if (G.dep[i]) deps++; }
  let ore = 0, goods = { tools: 0, arms: 0, jewelry: 0 };
  for (const s of G.settlements) { for (const k of ORE_KEYS) ore += s.ore[k]; for (const k of GOOD_KEYS) goods[k] += s.goods[k]; }
  let art = 0, made = 0; for (const u of G.units) if (u.kind === 'person' && !u.dead && u.job === 'artisan') { art++; made += u.crafted || 0; }
  return `  artisans ${art} made ${Math.round(made)}  forest ${forest} cleared ${G.cutList.length} deposits ${deps} dry ${G.depleted} ore ${Math.round(ore)} tools ${Math.round(goods.tools)} arms ${Math.round(goods.arms)} jewelry ${Math.round(goods.jewelry)} traded ${Math.round(G.stats.traded || 0)}`;
}
