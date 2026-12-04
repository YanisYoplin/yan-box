'use strict';
/* ============================================================
   YAN BOX — the United Trade Federation: merchants from beyond
   the edge of the world. They post what they want and what every
   realm is asking for on one trade board that all realms can see,
   send caravans in from the map's edge, buy goods for gold and
   sell goods for gold, and refuse to deal with aggressors.
   ============================================================ */
const FED_NAME = 'the United Trade Federation';
// Starting values, to be judged across seeds by whether realms' gold settles into a range rather than only growing.
//   start: gold in its purse when it arrives; income: gold it brings in from abroad every year; cap: most it holds
//   buy: share of the market price it pays; sell/abroad: markup on goods from its stock / shipped in from abroad
const FED = { start: 400, income: 30, cap: 3000, buy: 0.85, sell: 1.2, abroad: 1.5, maxOut: 4 };
// what distant lands ship in each year, and what they may ask for
const FED_IMPORTS = { wood: 40, stone: 40, copper: 20, iron: 20, coal: 15, tools: 15, arms: 10 };
const FED_WANTS = { jewelry: 3, gems: 2, silver: 2, tools: 2, arms: 1.5, iron: 1.5, copper: 1.5, coal: 1, wood: 1, orichalcum: 1 };
const FED_COL = '#5b6fa8';
const fedOn = () => law('federation', true);
const mktPrice = key => (G.fed && G.fed.price[key]) || PRICE[key];

function newFed() {
  return {
    y: year(), purse: FED.start, stock: {}, price: {}, wants: [], asks: [], imports: {}, out: 0, deals: [],
    tot: { visits: 0, bought: 0, sold: 0 },
  };
}

/* ---------- the yearly round: prices, the board, embargoes and caravans ---------- */
function fedYear() {
  if (!fedOn()) return;
  if (!G.fed) {
    if (!G.kingdoms.some(k => k.currency)) return;
    G.fed = newFed();
    logEvent('trade', `Merchants of ${FED_NAME} arrived from beyond the edge of the world, ready to buy and sell for gold.`, -1, -1, true);
  }
  const F = G.fed;
  // market prices: what the whole world is short of costs more, what it has plenty of costs less
  const D = {}, S = {};
  for (const key of TRADE_KEYS) { D[key] = 0; S[key] = 0; }
  for (const s of G.settlements) {
    const k = G.kMap.get(s.kid); if (!k || !s.ore) continue;
    for (const key of TRADE_KEYS) {
      const t = target(s, k, key), st = stockOf(s, key);
      if (t > st) D[key] += t - st; else if (st > t * 1.2) S[key] += st - t * 1.2;
    }
  }
  for (const key of TRADE_KEYS) F.price[key] = PRICE[key] * clamp(Math.sqrt((D[key] + 10) / (S[key] + 10)), 0.5, 3);
  // what distant lands want: a few goods at a premium, for a few years
  F.wants = F.wants.filter(w => w.left >= 1 && year() <= w.until);
  if (F.wants.length < 3 && chance(0.5)) {
    const keys = Object.keys(FED_WANTS).filter(key => !F.wants.some(w => w.key === key) && S[key] + D[key] > 0);
    if (keys.length) {
      const key = wpick(keys, keys.map(x => FED_WANTS[x]));
      const n = randi(4, 12) * 5, price = F.price[key] * rand(1.4, 2);
      F.wants.push({ key, n, left: n, price, until: year() + randi(3, 6), y: year() });
      if (chance(0.5)) logEvent('trade', `The Federation's board asks for ${n} ${GOOD_NAMES[key].toLowerCase()} from any realm, at ${price.toFixed(1)} gold apiece.`, -1, -1, false);
    }
  }
  // what each realm is asking for: its two worst shortages, posted where every realm can see them
  F.asks = [];
  for (const k of G.kingdoms) {
    if (!k.alive || !k.currency || !k.ledger || k.embargo) continue;
    const top = TRADE_KEYS.filter(key => k.ledger.need[key] >= 0.35).sort((a, b) => k.ledger.need[b] - k.ledger.need[a]).slice(0, 2);
    for (const key of top) {
      let n = 0;
      for (const id of k.sids) { const s = G.sMap.get(id); if (s && s.ore) n += Math.max(0, target(s, k, key) - stockOf(s, key)); }
      if (n >= 2) F.asks.push({ kid: k.id, key, n: Math.min(60, Math.round(n)), need: k.ledger.need[key] });
    }
  }
  // goods from abroad for the year; gold from abroad; what it can't sell goes home with it
  for (const key in FED_IMPORTS) F.imports[key] = FED_IMPORTS[key];
  F.purse = Math.min(FED.cap, F.purse + FED.income);
  for (const key in F.stock) {
    const keep = F.asks.reduce((n, a) => n + (a.key === key ? a.n : 0), 0);
    if (F.stock[key] > keep) { const x = (F.stock[key] - keep) * 0.3; F.stock[key] -= x; F.purse = Math.min(FED.cap, F.purse + x * F.price[key] * 0.5); }
  }
  // the Federation won't deal with a realm the whole world fears
  for (const k of G.kingdoms) {
    if (!k.alive) continue;
    if (!k.embargo && repOn() && k.infamy >= 55) {
      k.embargo = true;
      annal(k, 'war', `${cap(FED_NAME)} refused to trade with it any longer, for its aggression.`);
      logEvent('trade', `${cap(FED_NAME)} will no longer trade with ${kSpan(k)}, for its aggression.`, k.cx, k.cy, k.pop > 100);
    } else if (k.embargo && (!repOn() || k.infamy < 25)) {
      k.embargo = false;
      logEvent('trade', `${cap(FED_NAME)} lifted its embargo on ${kSpan(k)}.`, k.cx, k.cy, false);
    }
  }
  // caravans come and go: a realm that uses money gets a visit every few years, a merchant realm more often
  const maxOut = FED.maxOut + Math.floor(G.kingdoms.length / 3);
  for (const k of shuffle(G.kingdoms.slice())) {
    if (F.out >= maxOut) break;
    if (!k.alive || !k.currency || k.embargo || !chance(0.35 * (GOVS[k.gov].trade || 1))) continue;
    let s = null;
    for (const id of k.sids) { const t = G.sMap.get(id); if (t && t.cnt[BT.MARKET] && (!s || t.pop > s.pop)) s = t; }
    if (!s) s = G.sMap.get(k.capital);
    if (s) spawnFedCaravan(s, k);
  }
  if (F.deals.length > 40) F.deals.length = 40;
}

/* ---------- caravans from beyond the edge of the world ---------- */
// It comes in from the nearest edge of the map: by road over the last stretch of land, or by sea to a port.
function edgeDirs(s) {
  return [[-1, 0, s.x], [1, 0, G.W - 1 - s.x], [0, -1, s.y], [0, 1, G.H - 1 - s.y]].sort((a, b) => a[2] - b[2]);
}
function spawnFedCaravan(s, k) {
  if (G.units.length > 7000) return;
  const home = idx(s.x, s.y), land = G.landId[home];
  for (const [dx, dy] of edgeDirs(s)) {
    let wp = -1;
    for (let d = 1; d <= 28; d++) {
      const x = s.x + dx * d, y = s.y + dy * d; if (!inb(x, y)) break;
      const j = idx(x, y);
      if (walkCost(j) < 0 || G.landId[j] !== land) break;
      wp = j;
    }
    if (wp < 0 || dist(wp % G.W, (wp / G.W) | 0, s.x, s.y) < 6) continue;
    const path = astar(wp, home, walkCost, 6000); if (!path) continue;
    const [x, y] = tilePos(wp);
    addUnit({ kind: 'caravan', fed: true, kid: -1, era: k.era, x, y, path, pi: 0, to: k.id, from: -1, dest: s.id, cargo: null, cargoN: 0, leg: 0 });
    G.fed.out++;
    return;
  }
  if (!s.coastal) return;
  const port = coastWater(s.x, s.y, 4); if (port < 0) return;
  const sea = G.seaId[port], px = port % G.W, py = (port / G.W) | 0;
  for (const [dx, dy] of edgeDirs(s)) {
    let wp = -1;
    for (let d = 1; d <= 40; d++) {
      const x = px + dx * d, y = py + dy * d; if (!inb(x, y)) break;
      const j = idx(x, y);
      if (sailCost(j) < 0 || G.seaId[j] !== sea) break;
      wp = j;
    }
    if (wp < 0) continue;
    const path = astar(wp, port, sailCost, 20000); if (!path) continue;
    const [x, y] = tilePos(wp);
    addUnit({ kind: 'ship', purpose: 'trade', fed: true, kid: -1, era: k.era, x, y, path, pi: 0, to: k.id, from: -1, dest: s.id, cargo: null, cargoN: 0, leg: 0 });
    G.fed.out++;
    return;
  }
}
// at the end of its road: trade at the town and head back out, or leave the world once it is back at the edge
function fedArrive(u) {
  if (u.leg) return false;
  const s = G.sMap.get(u.dest), k = s && G.kMap.get(s.kid);
  if (s && k && G.fed && !k.embargo) fedTrade(s, k);
  u.path = u.path.slice().reverse(); u.pi = 0; u.leg = 1;
  return true;
}
function fedPay(s, k, cost) {
  const g = Math.min(Math.max(0, s.gold), cost); s.gold -= g; cost -= g;
  if (cost > 0) k.treasury = (k.treasury || 0) - cost;
}
// one visit: it buys what the town has spare and someone wants, and sells what the town is short of
function fedTrade(s, k) {
  const F = G.fed;
  const sold = [], bought = [];
  let earned = 0, spent = 0;
  for (const key of TRADE_KEYS) {
    // what it has beyond its own needs (not counting what it put by to sell)
    const sp = Math.floor(stockOf(s, key) - baseTarget(s, k, key) * 1.2); if (sp < 2) continue;
    const w = F.wants.find(x => x.key === key && x.left >= 1);
    const asked = F.asks.reduce((n, a) => n + (a.key === key && a.kid !== k.id ? a.n : 0), 0) - (F.stock[key] || 0);
    const price = w ? w.price : F.price[key] * FED.buy;
    const q = Math.min(sp, 60, (w ? Math.floor(w.left) : 0) + Math.max(0, Math.floor(asked)), Math.floor(F.purse / price));
    if (q < 1) continue;
    const pay = q * price;
    addStock(s, key, -q); s.gold += pay; F.purse -= pay; earned += pay;
    let toStock = q;
    if (w) { const used = Math.min(w.left, q); w.left -= used; toStock -= used; }
    if (toStock > 0) F.stock[key] = (F.stock[key] || 0) + toStock;
    sold.push([key, q]);
  }
  for (const key of TRADE_KEYS) {
    if (need(s, k, key) < 0.25 || F.wants.some(w => w.key === key && w.left >= 1)) continue;
    const want = Math.min(40, Math.ceil(target(s, k, key) - stockOf(s, key)));
    const p1 = F.price[key] * FED.sell, p2 = F.price[key] * FED.abroad;
    let money = Math.max(0, s.gold) + Math.max(0, k.treasury || 0) * 0.3;
    const q1 = Math.min(want, Math.floor(F.stock[key] || 0), Math.floor(money / p1));
    money -= q1 * p1;
    const q2 = Math.min(want - q1, Math.floor(F.imports[key] || 0), Math.floor(money / p2));
    if (q1 + q2 < 1) continue;
    const cost = q1 * p1 + q2 * p2;
    fedPay(s, k, cost); F.purse = Math.min(FED.cap, F.purse + cost); spent += cost;
    if (q1) F.stock[key] -= q1;
    if (q2) F.imports[key] -= q2;
    addStock(s, key, q1 + q2);
    bought.push([key, q1 + q2]);
  }
  F.tot.visits++;
  if (!sold.length && !bought.length) return;
  k.fedSold += earned; k.fedBought += spent;
  F.tot.bought += earned; F.tot.sold += spent;
  F.deals.unshift({ y: year(), kid: k.id, sid: s.id, sold, bought, earned: Math.round(earned), spent: Math.round(spent) });
  if (earned >= 60 && chance(0.3)) logEvent('trade', `A Federation caravan paid ${Math.round(earned)} gold at ${sName(s)} for its ${sold.map(([key]) => GOOD_NAMES[key].toLowerCase()).join(' and ')}.`, s.x, s.y, false);
}

/* ---------- the board in a town's own plans ---------- */
// what a town with a market keeps on hand to sell: everyone can read the board, so towns make what it asks for
function fedWantExtra(s, key) {
  const F = G.fed; if (!F || !s.cnt[BT.MARKET]) return 0;
  for (const w of F.wants) if (w.key === key && w.left >= 1) return Math.min(20, w.left / 4);
  return 0;
}

/* ---------- gold buys an army ---------- */
// A realm at war with gold in its treasury hires sellswords through the Federation's agents.
// They settle where they are posted, so gold turns into people as well as soldiers.
const MERC_COST = 15;
function hireSellswords(k) {
  if (!G.fed || !fedOn() || k.embargo || !k.currency) return;
  const s = G.sMap.get(k.capital); if (!s) return;
  // paid from the treasury, and from the capital's own gold if the treasury runs short
  const purse = Math.max(0, k.treasury || 0) + Math.max(0, s.gold) * 0.5;
  if (purse < MERC_COST * 2) return;
  let war = 0; for (const [eid] of k.wars) { const e = G.kMap.get(eid); if (e) war = Math.max(war, e.pw || 0); }
  if (!war || k.pw > war * 1.2 || !chance(0.5)) return;
  const n = Math.min(6, Math.floor(purse * 0.7 / MERC_COST));
  const spot = nearestTile(s.x, s.y, 4, j => walkable(j) && G.landId[j] === G.landId[idx(s.x, s.y)]);
  if (spot < 0) return;
  const [x, y] = tilePos(spot);
  for (let i = 0; i < n; i++) {
    const m = spawnPerson({ lin: s.lin, kid: k.id, x: x + rand(-0.5, 0.5), y: y + rand(-0.5, 0.5), age: randi(20, 35), fem: chance(0.3) });
    m.story = [{ y: m.born, i: '🌫️', t: 'Born somewhere beyond the edge of the world.' }];
    setHome(m, s.id);
    setJob(m, 'warrior');
    story(m, '🪙', `Was hired as a sellsword by ${kName(k)} through ${FED_NAME}.`);
  }
  let cost = n * MERC_COST;
  const t = Math.min(Math.max(0, k.treasury || 0), cost); k.treasury -= t; cost -= t; s.gold -= cost;
  annal(k, 'war', `Hired ${n} sellswords for ${n * MERC_COST} gold.`);
  if (chance(0.3)) logEvent('war', `${kSpan(k)} hired ${n} sellswords for ${n * MERC_COST} gold.`, s.x, s.y, false);
}

// one line of federation numbers for tools/sim-check.js and probes
function FED_STATS() {
  const F = G.fed; if (!F) return null;
  let emb = 0; for (const k of G.kingdoms) if (k.embargo) emb++;
  return { y: F.y, purse: Math.round(F.purse), visits: F.tot.visits, bought: Math.round(F.tot.bought), sold: Math.round(F.tot.sold), wants: F.wants.length, asks: F.asks.length, embargoed: emb };
}
