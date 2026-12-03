'use strict';
/* ============================================================
   YAN BOX — civilizations: settlements of real people, realms,
   tech, rulers, religion, diplomacy, war, evolution, ascension
   ============================================================ */

/* ---------- events ---------- */
function logEvent(cat, html, x, y, toast) {
  const e = { y: year(), cat, html, x: x === undefined ? -1 : x, y2: y === undefined ? -1 : y, major: !!toast };
  G.events.push(e);
  // trim old minor events first, so long histories keep their wars, ages and collapses
  if (G.events.length > 3000) {
    const cut = G.events.length - 1500;
    G.events = G.events.filter((x, i) => i >= cut || x.major);
    if (G.events.length > 3000) G.events.splice(0, G.events.length - 3000);
  }
  if (toast && typeof uiToast === 'function') uiToast(e);
  if (typeof toNews === 'function') toNews(e, toast);
  return e;
}
const kName = k => GOVS[k.gov].fmt.replace('{n}', k.base);
const kSpan = k => k ? `<b class="kn" style="color:${k.css}">${esc(kName(k))}</b>` : '<b>nobody</b>';
const sName = s => `<b>${esc(s.name)}</b>`;
const hasTech = (k, t) => k.tech > TECH_IDX[t];
const hasMut = (s, m) => s.muts.indexOf(m) >= 0;
const pairKey = (a, b) => a < b ? a + '|' + b : b + '|' + a;
function rulerTraits(k) {
  const p = G.uMap.get(k.rulerId);
  if (p) return p.traits.filter(t => TRAITS[t]);
  return k.ruler ? k.ruler.traits : [];
}
function traitMul(k, prop) {
  let m = 1;
  for (const t of rulerTraits(k)) { const v = TRAITS[t][prop]; if (v !== undefined) m *= v; }
  const g = GOVS[k.gov][prop]; if (g !== undefined) m *= g;
  return m;
}
function traitAdd(k, prop) {
  let a = 0;
  for (const t of rulerTraits(k)) { const v = TRAITS[t][prop]; if (v !== undefined) a += v; }
  const g = GOVS[k.gov][prop]; if (g !== undefined) a += g;
  return a;
}
function eraFor(tc) { let e = 0; while (e < MAX_ERA && tc >= ERA_START[e + 1]) e++; return e; }

/* ---------- lineages (species & subspecies) ---------- */
function newLineage(base, parent, genes, muts, name, depth) {
  const sp = SPECIES[base];
  const L = { id: G.lineages.length, base, parent, genes: Object.assign({}, genes), muts: muts.slice(), name, depth: depth || 0, born: year(), root: name };
  L.rgb = parent < 0 ? sp.rgb.slice() : mixC(G.lineages[parent].rgb, hsl(rand(0, 360), 60, 60), 0.3 + rand(0, 0.25));
  L.css = rgbs(L.rgb);
  G.lineages.push(L);
  return L;
}
function baseLineage(spKey) {
  for (const L of G.lineages) if (L.base === spKey && L.parent < 0) return L;
  const sp = SPECIES[spKey];
  return newLineage(spKey, -1, sp.genes, [], sp.name, 0);
}

/* ---------- realms ---------- */
let colorSeq = 0;
function nextKingdomColor() {
  const i = colorSeq++;
  const h = (i * 137.508 + 25) % 360;
  return hsl(h, 64 + (i % 3) * 7, 50 + (i % 2) * 8);
}
function newKingdom(linId, opts) {
  opts = opts || {};
  const L = G.lineages[linId];
  const lang = L.base;
  const rgb = nextKingdomColor();
  const k = {
    id: G.nid++, base: opts.base || genName(lang, 'place'), lang, sp: L.base, lin: linId,
    rgb, css: rgbs(rgb), colorIdx: colorSeq,
    gov: opts.gov !== undefined ? opts.gov : GOV.Tribe, tech: opts.tech || 0, rp: 0, sci: 0, era: 0,
    sids: [], capital: -1, ruler: null, rulerId: 0, dynasty: genName(lang, 'person'), rulerNames: {},
    rel: new Map(), wars: new Map(), allies: new Set(), trade: new Set(), truce: new Map(), grudge: new Map(),
    founded: year(), religion: opts.religion !== undefined ? opts.religion : -1, alive: true,
    hist: [], goldenT: 0, darkT: 0, generalT: 0, ascT: -1, wonders: [],
    stats: { won: 0, lost: 0, captured: 0 }, pop: 0, peakPop: 0, pop10: 0,
    cx: 0, cy: 0, area: 0, retaliate: -1, nextElection: 0, tradeOut: 0,
    annals: [], rulerLog: [], warLog: [], eraLog: [], tally: {}, motto: pick(MOTTOS), origin: Object.assign({ y: year() }, opts.origin || {}),
    peakY: year(), peakCities: 0,
    // the economy of war: atomic warheads in store, the year the first was built, weariness of war (0-1),
    // and the yearly ledger of what the realm lacks and has to spare (realmLedger)
    warheads: 0, builtNuke: 0, weary: 0, ledger: null,
  };
  k.era = eraFor(k.tech);
  G.kingdoms.push(k); G.kMap.set(k.id, k);
  if (G.firsts[0] === undefined) G.firsts[0] = { kid: k.id, name: kName(k), css: k.css, year: year() };
  return k;
}
function crown(k, p, sameDyn) {
  const prev = findPerson(k.rulerId);
  if (prev && prev !== p && !prev.dead && prev.job === 'leader') setJob(prev, 'gatherer');
  if (!sameDyn) k.dynasty = genName(k.lang, 'person');
  const key = k.dynasty + ':' + p.name;
  k.rulerNames[key] = (k.rulerNames[key] || 0) + 1;
  if (!p.traits.some(t => TRAITS[t])) addTrait(p, pick(TRAIT_KEYS));
  if (p.grp) { const g = G.groups.get(p.grp); if (g) g.members = g.members.filter(id => id !== p.id); p.grp = 0; p.st = 'idle'; }
  p.job = 'leader'; p.wpn = p.wpn || makeGear(k.era, false); p.wpn.keep = true; recalcStats(p);
  if (prev && prev !== p && !prev.dead) story(prev, '📜', `Stepped down as ruler of ${kName(k)}.`);
  const last = k.rulerLog[k.rulerLog.length - 1];
  if (last && !last.to) { last.to = year(); last.fate = last.fate || (prev && prev.dead ? (k.rulerFell ? k.rulerFell.cause : 'died') : 'stepped down'); }
  k.rulerId = p.id;
  k.ruler = { name: p.name, fem: p.fem, since: year(), dyn: k.dynasty, num: k.rulerNames[key], traits: p.traits.filter(t => TRAITS[t]) };
  k.rulerFell = null;
  k.nextElection = year() + randi(6, 10);
  story(p, GOVS[k.gov].elect ? '🗳️' : '👑', `${GOVS[k.gov].elect ? 'Was elected' : 'Was crowned'} ${rulerTitle(k)} of ${kName(k)}.`);
  p.notable = true;
  makeReign(k, p);
  k.rulerLog.push({ id: p.id, name: fullName(p), title: rulerTitle(k), from: year(), to: null, fate: null, traits: p.traits.filter(t => TRAITS[t]), style: k.reign ? k.reign.style : null });
  if (k.rulerLog.length > 120) k.rulerLog.splice(0, 1);
  if (k.rulerLog.length > 1) annal(k, 'ruler', `${rulerTitle(k)} ${GOVS[k.gov].elect ? 'was elected' : 'took the throne'}.`);
}
function pickRulerCandidate(k, heirOf) {
  let pool = [];
  const cap = G.sMap.get(k.capital);
  if (cap) pool = cap.people.filter(p => isAdult(p) && !p.grp);
  if (!pool.length) for (const id of k.sids) { const s = G.sMap.get(id); if (s) pool = pool.concat(s.people.filter(p => isAdult(p) && !p.grp)); }
  if (!pool.length) return null;
  if (heirOf) { const heirs = pool.filter(p => p.mom === heirOf || p.dad === heirOf); if (heirs.length) return heirs.sort((a, b) => b.age - a.age)[0]; }
  pool.sort((a, b) => b.age - a.age);
  return pick(pool.slice(0, Math.max(1, Math.ceil(pool.length * 0.35))));
}
function newRuler(k, sameDynasty, heirOf) {
  const p = pickRulerCandidate(k, heirOf);
  if (p) { crown(k, p, sameDynasty); return true; }
  return false;
}
function rulerTitle(k) {
  const r = k.ruler; if (!r) return '—';
  const g = GOVS[k.gov];
  const num = g.elect ? '' : (r.num > 1 ? ' ' + ordinal(r.num) : '');
  const tr = rulerTraits(k);
  return `${g.r[r.fem ? 1 : 0]} ${r.name}${num}${tr.length ? ' ' + TRAITS[tr[0]].ep : ''}`;
}
function setCapital(k, s) {
  const old = G.sMap.get(k.capital); if (old) old.isCap = false;
  k.capital = s.id; s.isCap = true;
}
function pickCapital(k) {
  let best = null;
  for (const id of k.sids) { const s = G.sMap.get(id); if (s && (!best || s.pop > best.pop)) best = s; }
  if (best) setCapital(k, best); else k.capital = -1;
}
function killKingdom(k, how) {
  if (!k.alive) return;
  k.alive = false; k.fell = year();
  G.kingdoms = G.kingdoms.filter(x => x !== k);
  for (const o of G.kingdoms) { o.rel.delete(k.id); o.wars.delete(k.id); o.allies.delete(k.id); o.trade.delete(k.id); }
  G.stats.fallen++;
  k.fellHow = (how || 'its last people scattered').replace(/<[^>]+>/g, '');
  const lr = k.rulerLog[k.rulerLog.length - 1]; if (lr && !lr.to) { lr.to = year(); lr.fate = 'outlived the realm'; }
  for (const w of k.warLog) if (!w.y1) w.y1 = year();
  annal(k, 'fall', `The realm fell, ${k.fellHow}.`);
  const big = k.peakPop > 80 || k.era >= 3;
  logEvent('fall', `${kSpan(k)} has fallen${how ? ', ' + how : ''}. It endured ${year() - k.founded} years.`, k.cx, k.cy, big);
}

/* ---------- settlements ---------- */
function foundSettlement(x, y, kid, linId, members, opts) {
  opts = opts || {};
  let k = G.kMap.get(kid);
  const fresh = !k || !k.alive;
  if (fresh) k = newKingdom(linId, opts.kopts);
  const L = G.lineages[linId];
  const s = {
    id: G.nid++, name: opts.name || genName(k.lang, 'place'), x, y, kid: k.id, lin: linId, pop: 0, people: [],
    foodS: 25, wood: 14, stone: 4, gold: 0, faith: 0, plan: null, housing: 5, tier: 0,
    happy: 0.7, founded: year(), genes: Object.assign({}, opts.genes || L.genes), muts: (opts.muts || L.muts).slice(),
    rel: k.religion, plague: null, immuneT: 0, blessT: 0, curseT: 0, tiles: [], nb: 0, farms: 0, cnt: new Array(17).fill(0),
    coastal: false, radius: 2.5, isCap: false, siege: 0, evoT: randi(0, 9), nbrs: [], relic: false, area: 0, alarm: 0, food: 1,
    crime: 0.1, unsolved: 0, cases: [], ore: newOre(), goods: newGoods(), cleared: 0,
    toolQ: 1, armsQ: 1,
    shaft: -1, ugLv: [newDig(), newDig(), newDig()], ugB: [0, 0, 0, 0, 0]
  };
  G.settlements.push(s); G.sMap.set(s.id, s);
  k.sids.push(s.id);
  if (k.capital < 0) setCapital(k, s);
  const ci = idx(x, y);
  if (G.bType[ci]) destroyBuilding(ci, false);
  G.farm[ci] = 0;
  placeBuilding(ci, BT.CENTER, s);
  for (const m of members || []) {
    m.grp = 0; m.st = 'idle'; m.mv = false; m.lin = linId; setHome(m, s.id); if (m.job === 'settler' || m.job === 'nomad') m.job = 'gatherer'; recalcStats(m);
    story(m, '🏕️', fresh ? `Helped found ${who(s)}, first village of ${kName(k)}.` : `Helped found the village of ${who(s)}.`);
  }
  if (fresh || !k.rulerId || !G.uMap.get(k.rulerId)) newRuler(k, false);
  if (fresh) {
    const o = k.origin;
    o.city = s.name; o.n = (members || []).length; o.species = L.name;
    if (!o.founder) { const r = G.uMap.get(k.rulerId); o.founder = r ? r.name : null; }
    annal(k, 'found', o.how === 'couple' ? `${o.founder} and ${o.partner} lit the first fire at ${who(s)}.` : `${o.n} ${who(L)} settlers${o.founder ? ' led by ' + o.founder : ''} founded ${who(s)}${o.how === 'splinter' ? ', breaking away from ' + o.from : ''}.`);
  } else annal(k, 'city', `Founded the settlement of ${who(s)}.`);
  assignJobs(s, k);
  G.dirtyTerritory = true;
  if (k.sids.length > 1 && k.era >= 1) queueRoad(s.id, nearestOwnSettlement(s, k));
  return s;
}
function nearestOwnSettlement(s, k) {
  let best = -1, bd = 1e9;
  for (const id of k.sids) {
    if (id === s.id) continue;
    const o = G.sMap.get(id); if (!o) continue;
    const d = dist(s.x, s.y, o.x, o.y);
    if (d < bd && G.landId[idx(o.x, o.y)] === G.landId[idx(s.x, s.y)]) { bd = d; best = id; }
  }
  return bd < 45 ? best : -1;
}
function queueRoad(a, b) { if (a >= 0 && b >= 0 && G.roadQueue.length < 60) G.roadQueue.push([a, b]); }
function processRoadQueue() {
  if (!G.roadQueue.length) return;
  const [a, b] = G.roadQueue.shift();
  const A = G.sMap.get(a), B = G.sMap.get(b);
  if (!A || !B) return;
  const path = astar(idx(A.x, A.y), idx(B.x, B.y), walkCost, 9000);
  if (!path || path.length > 90) return;
  for (const i of path) if (walkable(i) && G.tile[i] !== T.PEAK) G.road[i] = 1;
  G.dirtyRoads = true;
}
function abandonSettlement(s, silent, how, killAll) {
  if (!G.sMap.has(s.id)) return;
  const k = G.kMap.get(s.kid);
  underForget(s);
  for (const p of s.people.slice()) { if (killAll) killPerson(p, how || 'when the city fell'); else { setHome(p, -1); p.st = 'idle'; } }
  G.sMap.delete(s.id);
  G.settlements = G.settlements.filter(x => x !== s);
  const r = 18;
  for (let y = Math.max(0, s.y - r); y <= Math.min(G.H - 1, s.y + r); y++) for (let x = Math.max(0, s.x - r); x <= Math.min(G.W - 1, s.x + r); x++) {
    const i = idx(x, y);
    if (G.bOwn[i] === s.id) destroyBuilding(i, false);
    if (G.ownS[i] === s.id && G.farm[i] && chance(0.7)) { G.farm[i] = 0; markDirtyTile(i); }
  }
  if (!silent) logEvent('fall', `${sName(s)} was abandoned${how ? ' ' + how : ''}.`, s.x, s.y, false);
  G.dirtyTerritory = true; G.dirtyRoads = true;
  if (k) {
    k.sids = k.sids.filter(id => id !== s.id);
    if (k.capital === s.id) { k.capital = -1; pickCapital(k); }
    if (!k.sids.length) killKingdom(k, how ? how : 'its last people scattered');
  }
}
function transferSettlement(s, nk, how) {
  const ok = G.kMap.get(s.kid);
  if (ok === nk) return;
  if (ok) {
    ok.sids = ok.sids.filter(id => id !== s.id);
    if (ok.capital === s.id) { s.isCap = false; ok.capital = -1; pickCapital(ok); }
  }
  s.kid = nk.id; s.isCap = false;
  nk.sids.push(s.id);
  if (nk.capital < 0) setCapital(nk, s);
  for (const p of s.people.slice()) {
    if (p.grp) { setHome(p, -1); continue; }
    if (ok && ok.rulerId === p.id) { ok.rulerFell = { cause: 'when the capital fell', age: ageY(p) }; p.job = 'gatherer'; story(p, '💔', `Lost the throne when ${who(s)} fell.`); }
    p.kid = nk.id; if (p.st === 'fight' || p.st === 'flee') p.st = 'idle';
    if (how !== 'quiet') story(p, '🏳️', `Became a subject of ${kName(nk)} when ${who(s)} changed hands.`);
  }
  s.alarm = 0;
  markBldDirtyArea(s.x, s.y, (s.radius || 3) + 2);
  G.dirtyTerritory = true; G.dirtyRoads = true;
  if (ok && !ok.sids.length) killKingdom(ok, how && how !== 'quiet' ? how : `conquered by ${kSpan(nk)}`);
}

/* ---------- buildings ---------- */
function placeBuilding(i, type, s, v) {
  if (G.bType[i] === BT.RUIN || G.bType[i] === BT.RELIC) G.bType[i] = 0;
  // building in the woods means felling the trees first (a lumber camp keeps its forest)
  if (G.timber && G.timber[i] && type !== BT.LUMBER && type !== BT.RUIN && type !== BT.RELIC) { s.wood += G.timber[i] / 25; clearForest(i); }
  G.bType[i] = type; G.bOwn[i] = s.id; G.bVar[i] = v !== undefined ? v : randi(0, 255);
  s.cnt[type]++; s.nb++;
  markBldDirty(i);
}
function destroyBuilding(i, burn) {
  const t = G.bType[i]; if (!t) return;
  markBldDirty(i);
  if (t !== BT.RUIN && t !== BT.RELIC && typeof noteDamage === 'function') noteDamage(G.sMap.get(G.bOwn[i]), G.dCause || (burn ? 'fire' : null), 'b');
  if (t === BT.RUIN || t === BT.RELIC) { G.bType[i] = 0; G.bOwn[i] = -1; return; }
  const s = G.sMap.get(G.bOwn[i]);
  if (s) { s.cnt[t] = Math.max(0, s.cnt[t] - 1); s.nb = Math.max(0, s.nb - 1); }
  if (t === BT.WONDER) {
    for (const e in G.wonders) if (G.wonders[e].i === i && !G.wonders[e].destroyed) { G.wonders[e].destroyed = year(); logEvent('wonder', `${esc(G.wonders[e].name)} was destroyed.`, i % G.W, (i / G.W) | 0, true); }
  }
  G.bType[i] = BT.RUIN; G.bOwn[i] = -1;
  G.ruins.push({ i, t: randi(15, 50) });
  if (burn && typeof fxSmoke === 'function') fxSmoke((i % G.W) + 0.5, ((i / G.W) | 0) + 0.5, 4);
}
function freeTile(i) { return !G.bType[i] || G.bType[i] === BT.RUIN; }
function findTileFor(s, pred, lim) {
  const n = Math.min(s.tiles.length, lim);
  if (!n) return -1;
  const start = randi(0, Math.min(n - 1, 6));
  for (let k = 0; k < n; k++) {
    const i = s.tiles[(start + k) % n];
    if (pred(i)) return i;
  }
  return -1;
}
const isHillTile = i => (G.tile[i] === T.HILLS || G.tile[i] === T.MOUNTAIN) && !G.scar[i];
function seaAdjacent(i) {
  const x = i % G.W, y = (i / G.W) | 0;
  for (const [dx, dy] of DIRS4) { const nx = x + dx, ny = y + dy; if (inb(nx, ny) && isSeaT(G.tile[idx(nx, ny)])) return true; }
  return false;
}
const houseOK = i => freeTile(i) && buildable(i) && G.tile[i] !== T.MOUNTAIN;
// civic buildings go toward the edge of town, so work pulls people away from the square
function outskirtTile(s, pred) {
  const n = s.tiles.length; if (!n) return -1;
  const a = Math.floor(n * 0.3), span = n - a;
  for (let t = 0; t < 30; t++) { const i = s.tiles[a + randi(0, span - 1)]; if (pred(i)) return i; }
  return findTileFor(s, pred, n);
}
// leave lanes between homes: a new house may touch at most two built neighbors
function roomy(i) {
  const x = i % G.W, y = (i / G.W) | 0; let n = 0;
  for (const [dx, dy] of DIRS4) { const nx = x + dx, ny = y + dy; if (inb(nx, ny)) { const b = G.bType[idx(nx, ny)]; if (b && b !== BT.RUIN) n++; } }
  return n <= 2;
}
function housingOf(s, k) {
  const c = HCAP[k.era];
  return 5 + s.cnt[BT.HOUSE] * c + s.cnt[BT.TOWER] * c * 3 + (s.extraHomes || 0) + ugHousing(s, c);
}
// wood, stone, iron, coal
function buildCost(type, era) {
  if (type === BT.HOUSE) return era >= 3 ? [3, 2, 0, 0] : [3, 0, 0, 0];
  if (type === BT.TOWER) return [4, 8, 3, 0];
  if (type === BT.FACTORY) return [6, 4, 8, 4];
  if (type === BT.SPACEPORT) return [10, 10, 25, 5];
  return [6, era >= 2 ? 4 : 0, 0, 0];
}
function planBuilding(s, k, type, i) {
  const [w, st, fe, co] = buildCost(type, k.era);
  if (s.wood < w || s.stone < st || s.ore.iron < fe || s.ore.coal < co) return false;
  s.wood -= w; s.stone -= st; s.ore.iron -= fe; s.ore.coal -= co;
  s.plan = { i, type, t: 30 };
  return true;
}
function buildPlan(s, k) {
  const pl = s.plan; if (!pl) return;
  s.plan = null;
  if (!houseOK(pl.i) && !(pl.type === BT.MINE && freeTile(pl.i))) return;
  if (G.bType[pl.i] === BT.RUIN) G.bType[pl.i] = 0;
  if (G.farm[pl.i]) { G.farm[pl.i] = 0; s.farms = Math.max(0, s.farms - 1); markDirtyTile(pl.i); }
  placeBuilding(pl.i, pl.type, s);
  if (pl.type === BT.WONDER) {}
}
function growBuildings(s, k) {
  if (!s.tiles.length) return;
  const era = k.era, n = s.cnt;
  s.housing = housingOf(s, k);
  if (!n[BT.CENTER]) {
    const ci = idx(s.x, s.y);
    if (buildable(ci)) { if (G.bType[ci]) destroyBuilding(ci); G.bType[ci] = 0; placeBuilding(ci, BT.CENTER, s); }
    return;
  }
  if (s.plan) { if (--s.plan.t <= 0) buildPlan(s, k); return; }
  const lim = Math.max(14, s.nb * 2 + 10);
  // housing first
  if (s.pop >= s.housing * 0.7) {
    let type = BT.HOUSE, i = -1;
    if (era >= 8 && s.tier >= 4 && n[BT.TOWER] < (s.tier - 3) * 4) { type = BT.TOWER; i = findTileFor(s, houseOK, Math.min(lim, 12 + s.tier * 5)); }
    if (i < 0) { type = BT.HOUSE; i = findTileFor(s, j => houseOK(j) && roomy(j), lim + 12); if (i < 0) i = findTileFor(s, houseOK, lim); }
    if (i >= 0 && planBuilding(s, k, type, i)) return;
  }
  // a town with no mine sinks a shaft, on a hill if it has one and through the plain if not, to reach the
  // seams in the rock below; this comes before the other civic buildings, however many the town has
  if (!n[BT.MINE] && era >= 2 && s.tier >= 1 && underOn()) {
    let i = findTileFor(s, j => freeTile(j) && isHillTile(j), s.tiles.length);
    if (i < 0) i = outskirtTile(s, houseOK);
    if (i >= 0 && planBuilding(s, k, BT.MINE, i)) return;
  }
  // civic buildings by size
  const others = s.nb - n[BT.HOUSE] - n[BT.TOWER];
  if (others < TIER_BLD[s.tier]) {
    let type = 0, i = -1;
    if (era >= 1 && !n[BT.TEMPLE] && s.tier >= 1) { type = BT.TEMPLE; i = findTileFor(s, houseOK, lim); }
    else if (n[BT.MINE] < 1 + (s.tier >> 2) && (i = findTileFor(s, j => freeTile(j) && isHillTile(j), s.tiles.length)) >= 0) type = BT.MINE;
    else if (era < 9 && n[BT.LUMBER] < 1 && (i = findTileFor(s, j => BIOMES[G.tile[j]].tree && houseOK(j), s.tiles.length)) >= 0) type = BT.LUMBER;
    else if (s.coastal && era >= 1 && n[BT.DOCK] < 1 + (s.tier >> 2) && (i = findTileFor(s, j => houseOK(j) && seaAdjacent(j), s.tiles.length)) >= 0) type = BT.DOCK;
    else if (era >= 1 && s.tier >= 1 && n[BT.WORKSHOP] < 1 + (s.tier >> 2)) { type = BT.WORKSHOP; i = outskirtTile(s, houseOK); }
    else if (era >= 1 && s.tier >= 2 && n[BT.BARRACKS] < 1 + (s.tier >> 2)) { type = BT.BARRACKS; i = outskirtTile(s, houseOK); }
    else if (era >= 2 && s.tier >= 2 && n[BT.SCHOOL] < 1 + (s.tier >> 3)) { type = BT.SCHOOL; i = outskirtTile(s, houseOK); }
    else if (era >= 2 && s.tier >= 2 && n[BT.MARKET] < 1 + (s.tier >> 2)) { type = BT.MARKET; i = outskirtTile(s, j => houseOK(j) && (G.road[j] || chance(0.3))); if (i < 0) i = outskirtTile(s, houseOK); }
    else if (era >= 7 && n[BT.FACTORY] < 1 + (s.tier >> 1)) { type = BT.FACTORY; i = findTileFor(s, houseOK, lim + 10); }
    else if (era >= 11 && s.isCap && !n[BT.SPACEPORT] && s.tier >= 3) { type = BT.SPACEPORT; i = findTileFor(s, houseOK, lim); }
    if (type && i >= 0) { planBuilding(s, k, type, i); return; }
  }
  // decay when emptied
  if (s.pop < s.housing * 0.3 && n[BT.HOUSE] > 2 && chance(0.15)) {
    for (let t = 0; t < 8; t++) { const i = pick(s.tiles); if (G.bOwn[i] === s.id && G.bType[i] === BT.HOUSE) { destroyBuilding(i); break; } }
  }
  // towers replace houses in the core
  if (era >= 8 && s.tier >= 4 && chance(0.08)) {
    const i = s.tiles[randi(0, Math.min(s.tiles.length - 1, 10))];
    if (G.bType[i] === BT.HOUSE && G.bOwn[i] === s.id && s.stone >= 6 && s.ore.iron >= 3) { s.stone -= 6; s.ore.iron -= 3; s.cnt[BT.HOUSE]--; s.cnt[BT.TOWER]++; G.bType[i] = BT.TOWER; markBldDirty(i); }
  }
}

/* ---------- territory ---------- */
function settlementRadius(s, k) { return Math.min(13, 2.4 + s.tier * 1.2 + k.era * 0.15 + (s.isCap ? 0.8 : 0)); }
function tileFood(i, s, k, sp) {
  const sc = G.scar[i];
  if (sc) return sc === S.CRYSTAL ? 0.6 : 0;
  const t = G.tile[i];
  let f = BIOMES[t].food;
  if (t <= 2) {
    if (t === T.SHALLOW) f = k.tech > TECH_IDX['Sailing'] ? 0.55 : 0.3;
    else if (t === T.OCEAN) f = k.tech > TECH_IDX['Sailing'] ? 0.25 : 0.03;
    else f = k.era >= 6 ? 0.12 : 0;
    if (s._gills) f *= 2;
  } else if (G.farm[i]) f = 1.6 + (k.era >= 7 ? 0.8 : 0);
  if (G.river[i]) f += 0.4;
  f *= sp.affA[t];
  return f;
}
let SPIRAL = null;
function spiralOffsets() {
  if (SPIRAL) return SPIRAL;
  const a = [];
  for (let dy = -16; dy <= 16; dy++) for (let dx = -16; dx <= 16; dx++) { const d = Math.hypot(dx, dy); if (d <= 16) a.push([dx, dy, d]); }
  a.sort((p, q) => p[2] - q[2]);
  return (SPIRAL = a);
}
function recomputeTerritory() {
  const W = G.W, H = G.H;
  const ownS = G.ownS, sc = G.ownScore, ownK = G.ownK;
  ownS.fill(-1); sc.fill(0); ownK.fill(-1);
  const SP = spiralOffsets();
  for (const s of G.settlements) {
    const k = G.kMap.get(s.kid); if (!k) continue;
    const r = settlementRadius(s, k); s.radius = r;
    const lim = r + 0.7;
    for (let n = 0; n < SP.length; n++) {
      const o = SP[n]; if (o[2] > lim) break;
      const x = s.x + o[0], y = s.y + o[1];
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x; const t = G.tile[i];
      if (t <= 1 || t === T.ICE) continue;
      const v = r - o[2] + (G.bOwn[i] === s.id ? 0.6 : 0);
      if (v > 0 && v > sc[i]) { sc[i] = v; ownS[i] = s.id; }
    }
  }
  for (const s of G.settlements) {
    s.tiles = []; s.food = 0; s.coastal = false; s.relic = false;
    const k = G.kMap.get(s.kid); if (!k) continue;
    s._gills = hasMut(s, 'gills');
    const sp = SPECIES[G.lineages[s.lin].base];
    const lim = s.radius + 0.7;
    for (let n = 0; n < SP.length; n++) {
      const o = SP[n]; if (o[2] > lim) break;
      const x = s.x + o[0], y = s.y + o[1];
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x;
      if (ownS[i] !== s.id) continue;
      ownK[i] = s.kid;
      s.food += tileFood(i, s, k, sp);
      if (walkable(i)) s.tiles.push(i); else if (G.tile[i] === T.SHALLOW) s.coastal = true;
      if (G.bType[i] === BT.RELIC) s.relic = true;
    }
    s.area = s.tiles.length;
  }
  G.borders.clear();
  const acc = new Map();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, a = ownK[i];
    if (a < 0) continue;
    let o = acc.get(a); if (!o) { o = [0, 0, 0]; acc.set(a, o); }
    o[0] += x; o[1] += y; o[2]++;
    if (x + 1 < W) { const b = ownK[i + 1]; if (b >= 0 && b !== a) G.borders.add(pairKey(a, b)); }
    if (y + 1 < H) { const b = ownK[i + W]; if (b >= 0 && b !== a) G.borders.add(pairKey(a, b)); }
  }
  for (const k of G.kingdoms) {
    const o = acc.get(k.id);
    if (o) { k.cx = o[0] / o[2]; k.cy = o[1] / o[2]; k.area = o[2]; }
    else { const c = G.sMap.get(k.capital); if (c) { k.cx = c.x; k.cy = c.y; } k.area = 0; }
  }
  G.dirtyTerritory = false; G.dirtyPol = true; G.dirtyRoads = true;
}

/* ---------- monthly settlement update ---------- */
function plagueResist(s, k) {
  let m = 1 / s.genes.res;
  if (hasTech(k, 'Sanitation')) m *= 0.6;
  if (hasTech(k, 'Vaccines')) m *= 0.35;
  if (hasTech(k, 'Genetic Engineering')) m *= 0.5;
  if (hasMut(s, 'chitin')) m *= 0.6;
  return m;
}
function infect(s, plague, sev) {
  if (s.plague || s.immuneT > 0) return false;
  s.plague = { name: plague, sev, t: randi(14, 40) * 3 };
  const k = G.kMap.get(s.kid);
  if (k && !(k.annals.length && k.annals[k.annals.length - 1].t.includes(plague))) annal(k, 'plague', `${cap(plague)} broke out in ${who(s)}.`);
  return true;
}
function updateSettlement(s) {
  const k = G.kMap.get(s.kid);
  if (!k) { abandonSettlement(s, true); return; }
  s.pop = s.people.length;
  if (s.blessT > 0) s.blessT--;
  if (s.curseT > 0) s.curseT--;
  if (s.immuneT > 0) s.immuneT--;
  if (s.siege > 0) s.siege--;
  if (s.plague) {
    const p = s.plague;
    if (chance(p.sev * 0.17)) {
      const v = pick(s.people);
      if (s.healerT === undefined || s.healerT !== G.tick) { s.healerT = G.tick; s.healer = s.people.find(h => h.traits.indexOf('healer') >= 0 && !h.grp) || null; }
      const care = s.healer && !s.healer.dead ? 0.6 : 1;
      if (v && !(v.traits.indexOf('hale') >= 0 && chance(0.7))) { v.hp -= v.hpMax * 0.5 * care * plagueResist(s, k) * (v.traits.indexOf('sickly') >= 0 ? 2 : 1); v.caughtPlague = p.name; if (v.hp <= 0) { noteDamage(s, 'plague', 'd'); killPerson(v, 'of ' + p.name); } else if (care < 1 && chance(0.2)) { story(v, '🌿', `Was nursed through ${p.name} by ${who(s.healer)}.`); bond(v, s.healer, 15, 5); growTrait(s.healer, 'kind', 0.05); } }
    }
    if (chance(p.sev * 0.017) && s.nbrs.length) { const o = G.sMap.get(pick(s.nbrs)); if (o) infect(o, p.name, p.sev * rand(0.75, 1.0)); }
    if (--p.t <= 0) {
      s.plague = null; s.immuneT = 360; s.genes.res = Math.min(4, s.genes.res + 0.07);
      for (const v of s.people) {
        story(v, '🦠', v.caughtPlague === p.name ? `Caught ${who(p)} and lived to tell of it.` : `Survived ${who(p)} in ${who(s)}.`);
        learn(v, 'life:plague', null);
        if (v.caughtPlague === p.name) growTrait(v, 'hale', 0.45, 'after beating the plague');
      }
    }
  }
  if (s.pop === 0) {
    let incoming = false;
    for (const g of G.groups.values()) if (g.tsid === s.id && g.kid === s.kid) { incoming = true; break; }
    if (!incoming) { abandonSettlement(s, false, s.plague ? 'after plague emptied its streets' : 'when its last people died'); return; }
  }
  let tier = 0; while (tier < 7 && s.pop >= TIER_POP[tier + 1]) tier++;
  if (tier !== s.tier) {
    if (tier > s.tier && tier >= 5 && !s['logTier' + tier]) {
      s['logTier' + tier] = 1;
      logEvent('found', `${sName(s)} of ${kSpan(k)} has grown into a ${TIERS[tier].toLowerCase()} of ${s.pop} people.`, s.x, s.y, tier >= 6);
    }
    s.tier = tier; G.dirtyTerritory = true;
  }
}

/* ---------- yearly settlement life ---------- */
function computeNeighbors() {
  const list = G.settlements;
  for (const s of list) s.nbrs = [];
  for (let a = 0; a < list.length; a++) {
    const A = list[a];
    for (let b = a + 1; b < list.length; b++) {
      const B = list[b];
      const dx = A.x - B.x, dy = A.y - B.y;
      if (dx * dx + dy * dy < 24 * 24) { A.nbrs.push(B.id); B.nbrs.push(A.id); }
    }
  }
}
function assignJobs(s, k) {
  const adults = [];
  for (const p of s.people) {
    if (p.grp || p.job === 'leader' || p.jailT) continue;
    if (p.age < 13 * TPY) { if (p.job !== 'child') setJob(p, 'child'); continue; }
    if (p.age > p.life * TPY * 0.85) { if (p.job !== 'elder') setJob(p, 'elder'); continue; }
    adults.push(p);
  }
  const n = adults.length; if (!n) return;
  const war = k.wars.size > 0;
  const agri = hasTech(k, 'Agriculture');
  const want = {
    warrior: n >= 4 ? Math.max(1, Math.round(n * (war ? 0.26 : 0.12))) : 0,
    farmer: agri ? Math.round(n * 0.34) : 0,
    gatherer: agri ? Math.round(n * 0.08) : Math.round(n * 0.44),
    hunter: k.era <= 3 ? Math.round(n * 0.08) : 0,
    fisher: s.coastal ? Math.round(n * 0.1) : 0,
    woodcutter: n >= 3 ? Math.max(1, Math.round(n * 0.1)) : 0,
    miner: s.cnt[BT.MINE] ? Math.max(1, Math.round(n * (0.06 + 0.02 * Math.min(3, s.cnt[BT.MINE])))) : 0,
    builder: n >= 3 ? Math.max(1, Math.round(n * 0.06)) : 0,
    artisan: s.cnt[BT.WORKSHOP] && law('crafts', true) ? Math.max(1, Math.round(n * 0.05)) : 0,
    scholar: k.era >= 2 ? Math.round(n * 0.06) : 0,
    priest: s.cnt[BT.TEMPLE] ? Math.max(1, Math.round(n * 0.03)) : 0,
    merchant: k.era >= 3 ? Math.round(n * 0.04) : 0,
  };
  // tiny hamlets can't afford miners and builders: everyone forages first
  if (n <= 3) { want.miner = 0; want.builder = 0; want.artisan = 0; want.scholar = 0; want.priest = 0; want.merchant = 0; if (n < 3) want.woodcutter = 0; }
  const isFood = j => j === 'farmer' || j === 'gatherer' || j === 'hunter' || j === 'fisher';
  const foodMin = Math.max(1, Math.ceil(n * (s.hungry ? 0.6 : 0.42)));
  const foodWant = want.farmer + want.gatherer + want.hunter + want.fisher;
  if (foodWant < foodMin) { if (agri) want.farmer += foodMin - foodWant; else want.gatherer += foodMin - foodWant; }
  const cnt = {}; const free = [];
  // villagers who've been talked into (or have learned to love) other work ask to switch
  for (const p of adults) {
    const j = p.job;
    const restless = (p.wantJob && p.wantJob !== j && want[p.wantJob]) || (p.pref && (p.pref[j] || 0) < -3);
    if (!restless && want[j] && (cnt[j] || 0) < want[j]) cnt[j] = (cnt[j] || 0) + 1; else free.push(p);
  }
  const order = ['farmer', 'gatherer', 'warrior', 'woodcutter', 'fisher', 'hunter', 'builder', 'miner', 'artisan', 'scholar', 'merchant', 'priest'];
  // what suits a villager: what they want, what they're skilled at, what they enjoy, and what their traits fit
  const TRAIT_FIT = { farmer: ['greenthumb'], gatherer: ['greenthumb', 'swift'], hunter: ['tracker', 'keen', 'swift'], fisher: ['tracker'], woodcutter: ['strong', 'crafter'], miner: ['strong', 'tough', 'crafter'], builder: ['crafter'], artisan: ['crafter'], warrior: ['veteran', 'brave', 'strong', 'bloodthirsty', 'commanding'], scholar: ['learned', 'bright', 'genius'], merchant: ['silver', 'greedy'], priest: ['pious', 'healer'] };
  const fit = (p, j) => (p.wantJob === j ? 30 : 0) + ((p.skill && p.skill[j]) || 0) * 0.6 + prefOf(p, j) * 2 + (TRAIT_FIT[j] || []).reduce((a, t) => a + (p.traits.indexOf(t) >= 0 ? 6 : 0), 0) - (j === 'warrior' && p.traits.indexOf('cowardly') >= 0 ? 12 : 0) - (j === 'warrior' && p.traits.indexOf('peaceful') >= 0 ? 6 : 0);
  for (const p of free) {
    let job = null, best = -1e9;
    for (const j of order) if ((cnt[j] || 0) < want[j]) { const f = fit(p, j) - order.indexOf(j) * 0.4; if (f > best) { best = f; job = j; } }
    if (!job) job = p.wantJob && want[p.wantJob] ? p.wantJob : 'gatherer';
    if (job === p.wantJob) p.wantJob = null;
    cnt[job] = (cnt[job] || 0) + 1;
    if (p.job !== job) setJob(p, job);
  }
  // if the larder is still short of hands, pull people off other work
  let fc = 0; for (const p of adults) if (isFood(p.job)) fc++;
  if (fc < foodMin) for (const p of adults) {
    if (fc >= foodMin) break;
    if (isFood(p.job) || (p.job === 'warrior' && war)) continue;
    setJob(p, agri ? 'farmer' : 'gatherer'); fc++;
  }
  // warriors whose gear has fallen behind the age are re-armed from the armory, if it has the arms
  for (const p of s.people) if (p.job === 'warrior' && p.wpn && p.wpn.era < k.era) armFromStock(p, s, k);
}
function settlementYear(s) {
  const k = G.kMap.get(s.kid); if (!k) return;
  s.housing = housingOf(s, k);
  // food & famine
  let need = 0; for (const p of s.people) need += p.job === 'child' || p.job === 'elder' ? 0.5 : 1;
  if (k.era >= 7) need *= 0.85;
  s.foodS -= need;
  if (s.foodS < 0) {
    s.foodS = 0;
    s.hungry = (s.hungry || 0) + 1; s.lastHungry = year();
    if (s.hungry >= 2 && s.pop > 3) {
      hurtSettlement(s, 0.05, 'of hunger');
      if (s.hungry === 2) { for (const p of s.people) remember(p, -25, 'My stomach is writing angry letters.'); disasterStruck(s, k, 'famine', 0, 0); if (s.pop > 15) annal(k, 'famine', `Famine struck ${who(s)}.`); }
      if (s.pop > 40 && chance(0.3)) logEvent('disaster', `Famine struck ${sName(s)}.`, s.x, s.y, false);
    }
  } else s.hungry = 0;
  s.foodS = Math.min(s.foodS, (s.pop * 4 + 30) * (s.ugB && s.ugB[UGB.GRANARY] ? 1.5 : 1));
  s.wood = Math.min(s.wood, 80 + s.pop); s.stone = Math.min(s.stone, 80 + s.pop);
  // love, friendship, births
  const omF = G.omen && G.omen.fer ? G.omen.fer : 1;
  // friendships, crushes, love, feuds, help and teaching all grow out of everyday encounters
  socialYear(s, k);
  arrangedMatches(s);
  adoptionYear(s);
  const cap = G.laws.popCap || 4000;
  const glob = clamp((cap - G.personCount) / (cap * 0.2), 0, 1);
  const room = s.housing - s.pop;
  if (room > 0 && glob > 0) {
    let born = 0;
    for (const mom of s.people.slice()) {
      if (born >= room) break;
      if (!mom.fem || mom.grp || mom.age < 16 * TPY || mom.age > 45 * TPY) continue;
      const dad = G.uMap.get(mom.lover); if (!dad || dad.sid !== s.id) continue;
      if (s.foodS < s.pop * 0.5) break;
      const p = 0.15 * s.genes.fer * tmul(mom, 'fer') * tmul(dad, 'fer') * omF * glob * (hasMut(s, 'giant') ? 0.75 : 1) * traitMul(k, 'growth') * (s.blessT > 0 ? 1.4 : 1) * (s.curseT > 0 ? 0.4 : 1) * (mom.kids >= 6 ? 0.4 : 1) * law('birthRate', 1) * (G.mode === 'couple' && G.personCount < 30 ? 2.6 : 1);
      if (!chance(p)) continue;
      const kidN = chance(0.03) ? 2 : 1;
      for (let c = 0; c < kidN; c++) {
        const baby = spawnPerson({ lin: s.lin, kid: s.kid, sid: s.id, x: mom.x, y: mom.y, age: 0, mom: mom.id, dad: dad.id });
        mom.kids++; dad.kids++; born++;
        for (const par of [mom, dad]) story(par, '🍼', par.kids === 10 ? `Welcomed a tenth child, ${who(baby)}. The house is never quiet.` : kidN === 2 && c === 1 ? `Twins! The second was named ${who(baby)}.` : `Welcomed a child, ${who(baby)}.`);
        if (mom.fav || dad.fav) logEvent('fav', `⭐ ${esc(mom.name)} and ${esc(dad.name)} welcomed a child, ${esc(baby.name)}.`, s.x, s.y, false);
      }
    }
  }
  // ageing, birthdays and the odd moment worth remembering
  const era = k.era;
  let oldest = null;
  for (const p of s.people.slice()) {
    if (!oldest || p.age > oldest.age) oldest = p;
    // Towns take their years on different ticks (townYears), so someone who moved here may
    // already have had this year in their old town, or may have waited more or less than a year.
    if (p.yrT >= 0 && p.yrT <= G.tick && Math.floor(p.yrT / TPY) === Math.floor(G.tick / TPY)) continue;
    const since = p.yrT >= 0 && p.yrT <= G.tick ? G.tick - p.yrT : TPY;
    p.yrT = G.tick;
    const a = ageY(p), was = Math.floor((p.age - since) / TPY);
    const turned = was < 100 && a >= 100 ? 100 : was < 75 && a >= 75 ? 75 : was < 50 && a >= 50 ? 50 : 0;
    if (turned) story(p, '🎂', turned === 100 ? `Turned one hundred. Demanded a bigger cake.` : turned === 75 ? `Turned seventy-five and outlived most of their friends.` : `Turned fifty and started complaining about their knees.`);
    if (turned === 100) nickname(p, 'old');
    if (!p.dead) lifeYear(p, s, k);
    if (p.dead || p.sid !== s.id) continue;
    if (p.traits.indexOf('unaging') >= 0 || !G.laws.aging) continue;
    const max = p.life * TPY * (1 + era * 0.03);
    if (p.age > max && chance(0.5)) killPerson(p, 'of old age');
  }
  if (oldest && !oldest.dead && ageY(oldest) >= 60 && s.oldestId !== oldest.id) { s.oldestId = oldest.id; story(oldest, '👴', `Became the oldest person in ${who(s)}.`); }
  if (G.sMap.has(s.id)) { positionsYear(s, k); crimeYear(s, k); economyYear(s, k); underYear(s, k); if (s.ugB && s.ugB[UGB.SHRINE]) s.faith = (s.faith || 0) + 2; }
  if (G.sMap.has(s.id)) { disasterYear(s, k); if (s.blightT > 0) s.blightT -= TPY; townYear(s, k); }
  assignJobs(s, k);
  // happiness
  const cap2 = G.sMap.get(k.capital);
  let h = 0.68 + traitAdd(k, 'happy');
  if (cap2 && cap2 !== s) {
    h -= dist(s.x, s.y, cap2.x, cap2.y) / (60 + k.era * 14) * 0.25;
    if (G.landId[idx(cap2.x, cap2.y)] !== G.landId[idx(s.x, s.y)] && k.era >= 5) h -= 0.14;
  }
  if (k.religion >= 0 && s.rel !== k.religion) h -= 0.12;
  if (G.lineages[s.lin].base !== k.sp) h -= 0.1;
  h -= k.wars.size * 0.05;
  h -= Math.max(0, k.sids.length - 10) * 0.012;
  if (s.plague) h -= 0.15;
  if (s.foodS < s.pop * 0.2) h -= 0.12;
  if (s.blessT > 0) h += 0.25;
  if (s.curseT > 0) h -= 0.35;
  if (k.goldenT > 0) h += 0.1;
  if (k.darkT > 0) h -= 0.08;
  h += k.wonders.length * 0.03;
  if (hasMut(s, 'psychic')) h += 0.1;
  s.happy = clamp(lerp(s.happy, h, 0.5), 0, 1);
  if (G.laws.rebellion && !s.isCap && k.sids.length >= 3 && s.happy < 0.3 && k.gov !== GOV.Collective && k.gov !== GOV.Dominion && s.pop >= 6) {
    if (chance(0.07 * (1 - s.happy * 2.5) * (hasMut(s, 'psychic') ? 0.5 : 1))) { rebellion(s, k); return; }
  }
  tryExpand(s, k);
  // religion
  if (s.rel >= 0 && s.nbrs.length) {
    const o = G.sMap.get(pick(s.nbrs));
    if (o && o.rel !== s.rel) {
      const ok = G.kMap.get(o.kid);
      let p = 0.05 * (s.cnt[BT.TEMPLE] ? 1.6 : 1) * traitMul(k, 'faith') * (1 + Math.min(2, (s.faith || 0) / 10)) * (Math.sqrt(s.pop + 1) / (Math.sqrt(s.pop + 1) + Math.sqrt(o.pop + 1)) * 2);
      if (k.era >= 10) p *= 0.3;
      if (o.rel < 0) p *= 2;
      if (ok && ok.religion === o.rel && o.isCap) p *= 0.3;
      if (chance(p)) {
        const oldRel = o.rel; o.rel = s.rel;
        if (o.isCap && ok && ok.religion !== s.rel) { ok.religion = s.rel; const r = G.rMap.get(s.rel); if (r && oldRel >= 0) logEvent('faith', `${kSpan(ok)} converted to the ${esc(r.name)}.`, o.x, o.y, false); }
      }
    }
    s.faith = 0;
  } else if (s.rel < 0 && k.religion >= 0 && chance(0.2)) s.rel = k.religion;
  s.evoT = (s.evoT + 1) % 10;
  if (s.evoT === 0) evolveSettlement(s, k);
}

/* ---------- expansion ---------- */
function siteOK(i, sp) {
  if (!walkable(i) || !buildable(i)) return false;
  if (!sp.settleA[G.tile[i]]) return false;
  if (G.ownS[i] >= 0) return false;
  const x = i % G.W, y = (i / G.W) | 0;
  for (const s of G.settlements) { const dx = s.x - x, dy = s.y - y; if (dx * dx + dy * dy < 64) return false; }
  return true;
}
function siteScore(x, y, sp) {
  let f = 0;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue;
    const i = idx(nx, ny), t = G.tile[i];
    if (G.scar[i]) continue;
    let v = t === T.SHALLOW ? 0.4 : t <= 1 ? 0.05 : BIOMES[t].food;
    if (G.river[i]) v += 0.5;
    f += v * sp.affA[t];
  }
  return f;
}
function findSite(x, y, minR, maxR, linId, sameLand) {
  const sp = SPECIES[G.lineages[linId].base];
  const land = G.landId[idx(x, y)];
  let best = -1, bs = 9;
  for (let t = 0; t < 40; t++) {
    const a = rand(0, TAU), r = rand(minR, maxR);
    const nx = Math.round(x + Math.cos(a) * r), ny = Math.round(y + Math.sin(a) * r);
    if (!inb(nx, ny)) continue;
    const i = idx(nx, ny);
    if (sameLand && G.landId[i] !== land) continue;
    if (!siteOK(i, sp)) continue;
    const sc = siteScore(nx, ny, sp) - r * 0.08;
    if (sc > bs) { bs = sc; best = i; }
  }
  return best;
}
function coastWater(x, y, r) { return nearestTile(x, y, r, j => navigable(j) && G.seaId[j] >= 0); }
function findOverseasSite(s, k) {
  const sp = SPECIES[G.lineages[s.lin].base];
  const myLand = G.landId[idx(s.x, s.y)];
  const src = coastWater(s.x, s.y, 4); if (src < 0) return -1;
  const sea = G.seaId[src];
  const maxD = k.era >= 6 ? 9999 : 40 + k.era * 10;
  let best = -1, bs = 6;
  for (let t = 0; t < 70; t++) {
    const x = randi(2, G.W - 3), y = randi(2, G.H - 3), i = idx(x, y);
    if (G.landId[i] === myLand && chance(0.85)) continue;
    if (dist(x, y, s.x, s.y) > maxD) continue;
    if (!siteOK(i, sp)) continue;
    const w = coastWater(x, y, 3); if (w < 0 || G.seaId[w] !== sea) continue;
    const sc = siteScore(x, y, sp);
    if (sc > bs) { bs = sc; best = i; }
  }
  return best;
}
function tryExpand(s, k) {
  if (!G.laws.expansion) return;
  if (s.pop < 24 || s.pop < s.housing * 0.8 || s.foodS < s.pop) return;
  let p = 0.14 * traitMul(k, 'expand') * (k.era <= 1 ? 1.3 : 1);
  if (k.sids.length > 22) p *= 0.35;
  if (settlersOut(k) >= 2) return;
  if (G.personCount > (G.laws.popCap || 4000) * 0.92) p *= 0.2;
  if (!chance(p)) return;
  const wing = hasMut(s, 'winged');
  const site = findSite(s.x, s.y, 8, 20 + k.era * 1.5, s.lin, !wing);
  if (site >= 0) { spawnSettlers(s, k, site); return; }
  if (k.tech > TECH_IDX['Sailing'] && s.coastal && chance(0.5)) {
    const site2 = findOverseasSite(s, k);
    if (site2 >= 0 && law('colonies', true)) spawnColonyShip(s, k, site2);
  }
}

/* ---------- evolution ---------- */
function geneDistance(a, b) {
  let d = 0;
  for (const key of GENE_KEYS) { const r = Math.log(a[key] / b[key]); d += r * r; }
  return Math.sqrt(d);
}
function evolveSettlement(s, k) {
  if (!G.laws.evolution) return;
  const isSynth = G.lineages[s.lin].base === 'synth';
  const rate = 0.02 * G.laws.evoSpeed * (hasTech(k, 'Genetic Engineering') ? 1.8 : 1) * (isSynth ? 0.3 : 1);
  const gn = s.genes;
  for (const key of GENE_KEYS) gn[key] *= Math.exp(gauss() * rate * 0.6);
  const t = G.temp[idx(s.x, s.y)] + G.tOff + G.tShiftApplied;
  const up = (key, f) => { if (gn[key] < 2.2) gn[key] *= 1 + f; };
  if (t < 0.3) up('cold', rate); if (t > 0.72) up('heat', rate);
  if (k.wars.size) { up('str', rate * 0.8); up('agg', rate * 0.6); }
  else { up('int', rate * 0.5); gn.agg *= 1 - rate * 0.3; }
  if (s.foodS < s.pop * 0.3) up('fer', rate * 0.3); else gn.fer *= 1 - rate * 0.2;
  if (s.plague) up('res', rate);
  if (k.era >= 8) up('lon', rate * 0.3);
  const base = G.lineages[s.lin].base;
  let cnt = 0; const avg = {}; for (const key of GENE_KEYS) avg[key] = 0;
  for (const id of s.nbrs) {
    const o = G.sMap.get(id); if (!o || G.lineages[o.lin].base !== base) continue;
    cnt++; for (const key of GENE_KEYS) avg[key] += Math.log(o.genes[key]);
  }
  if (cnt) for (const key of GENE_KEYS) gn[key] = Math.exp(lerp(Math.log(gn[key]), avg[key] / cnt, 0.22));
  for (const key of GENE_KEYS) gn[key] = clamp(gn[key], 0.3, 4);
  if (!isSynth && chance(0.006 * G.laws.evoSpeed) && s.muts.length < 4) {
    const m = pick(MUT_KEYS.filter(x => s.muts.indexOf(x) < 0));
    if (m) {
      s.muts.push(m);
      if (m === 'fireborn') gn.heat *= 1.4;
      if (m === 'eye') gn.int *= 1.3;
      if (m === 'glow' || m === 'twohead') gn.int *= 1.15;
      if (m === 'twohead') gn.agg *= 1.2;
      const first = !G['mut_' + m]; G['mut_' + m] = 1;
      logEvent('evo', `A mutation spreads through ${sName(s)}: the ${esc(G.lineages[s.lin].name)} there are now <b>${MUTATIONS[m].n}</b>. ${MUTATIONS[m].d}.`, s.x, s.y, first);
      for (const id of s.nbrs) { const o = G.sMap.get(id); if (o && o.lin === s.lin && chance(0.4) && o.muts.indexOf(m) < 0) o.muts.push(m); }
      for (const p of s.people) recalcStats(p);
    }
  }
  const L = G.lineages[s.lin];
  const newMuts = s.muts.filter(m => L.muts.indexOf(m) < 0);
  const d = geneDistance(gn, L.genes) + newMuts.length * 0.25;
  if (d > 0.8 && s.pop >= 8 && chance(0.5) && year() - (G.lastSpec || -99) >= 14 / G.laws.evoSpeed) { G.lastSpec = year(); speciate(s, k, L, newMuts); }
}
const FRESH_SUFFIX = { ashkin: 'kin', verdani: 'dani', durrock: 'rok', skarr: 'arr', tidewyn: 'wyn', duneborn: 'born', synth: 'oid' };
function speciate(s, k, L, newMuts) {
  const drift = GENE_KEYS.map(key => [key, Math.log(s.genes[key] / L.genes[key])]).sort((a, b) => b[1] - a[1]);
  const dom = drift[0][0], dom2 = drift[1][0];
  const depth = L.depth + 1;
  const taken = n => G.lineages.some(x => x.name === n);
  const root = (L.root || L.name).replace(/^(\S+ )+/, '');
  const opts = [];
  if (newMuts.length) opts.push([MUTATIONS[newMuts[newMuts.length - 1]].pre + ' ' + root, `marked by the ${MUTATIONS[newMuts[newMuts.length - 1]].n.toLowerCase()} trait`]);
  opts.push([GENE_PREFIX[dom] + ' ' + root, `shaped by ${GENE_NAMES[dom].toLowerCase()}`]);
  opts.push([GENE_PREFIX[dom2] + ' ' + root, `shaped by ${GENE_NAMES[dom2].toLowerCase()}`]);
  const pickO = opts.find(o => !taken(o[0]));
  let name, reason;
  if (!pickO || (depth >= 3 && chance(0.7))) {
    const lg = LANG[L.base] || LANG.ashkin;
    for (let t = 0; t < 12; t++) { name = cleanName(pick(lg.a) + pick(['', '', 'a', 'e', 'o']) + FRESH_SUFFIX[L.base]); if (!taken(name)) break; }
    reason = `a wholly new species, generations removed from the ${esc(L.name)}`;
  } else { name = pickO[0]; reason = pickO[1]; }
  const NL = newLineage(L.base, L.id, s.genes, s.muts, name, depth);
  NL.root = name.includes(' ') ? (L.root || L.name) : name;
  NL.origin = s.name; NL.kid = k.id;
  const moved = [s];
  for (const id of s.nbrs) { const o = G.sMap.get(id); if (o && o.lin === L.id && geneDistance(o.genes, s.genes) < 0.32) moved.push(o); }
  for (const o of moved) { o.lin = NL.id; for (const p of o.people) p.lin = NL.id; }
  const cap = G.sMap.get(k.capital);
  if (cap && cap.lin === NL.id) k.lin = NL.id;
  G.stats.species++;
  logEvent('evo', `A new people has emerged around ${sName(s)}: the <b style="color:${NL.css}">${esc(name)}</b>, ${reason}. (${moved.length} settlement${moved.length > 1 ? 's' : ''})`, s.x, s.y, true);
}

/* ---------- religion ---------- */
function makeReligionName(founder) {
  if (chance(0.15)) return founder + 'ism';
  return pick(REL_FMT).replace('{a}', pick(REL_ADJ)).replace('{n}', pick(REL_NOUN));
}
function foundReligion(s, k, viaGod) {
  const prophet = s.people.length ? pick(s.people) : null;
  const founder = prophet ? prophet.name : genName(k.lang, 'person');
  if (prophet) { addTrait(prophet, 'pious'); if (prophet.job !== 'leader') setJob(prophet, 'priest'); }
  const r = { id: G.nid++, name: makeReligionName(founder), rgb: hsl(rand(0, 360), 55, 62), founded: year(), origin: s.name, founder };
  r.css = rgbs(r.rgb);
  G.religions.push(r); G.rMap.set(r.id, r);
  s.rel = r.id;
  if (s.isCap || k.religion < 0) k.religion = r.id;
  if (prophet) story(prophet, '📿', `Had a vision${viaGod ? ' sent by the gods' : ''} and founded the ${who(r)}.`);
  logEvent('faith', `${viaGod ? 'Touched by a divine vision, ' : ''}the prophet ${esc(founder)} of ${sName(s)} founded the <b style="color:${r.css}">${esc(r.name)}</b>.`, s.x, s.y, viaGod || G.religions.length <= 3);
  return r;
}

/* ---------- rebellion & civil war ---------- */
function rebellion(s, k, forced) {
  const g = k.era >= 6 ? GOV.Republic : (k.gov <= 1 ? k.gov : (k.sp === 'skarr' ? GOV.Horde : GOV.Kingdom));
  const nk = newKingdom(s.lin, { tech: k.tech, gov: g, religion: s.rel, base: s.name, origin: { how: 'rebellion', from: kName(k), fromId: k.id, city: s.name } });
  annal(k, 'rebel', `${who(s)} rose in rebellion and broke away as ${kName(nk)}.`);
  annal(nk, 'found', `The people of ${who(s)} rose against ${kName(k)} and declared independence.`);
  const moved = [s];
  for (const id of s.nbrs) {
    const o = G.sMap.get(id);
    if (o && o.kid === k.id && !o.isCap && o.happy < 0.48 && moved.length < Math.max(1, k.sids.length / 3)) moved.push(o);
  }
  for (const o of moved) { transferSettlement(o, nk, 'quiet'); for (const p of o.people) story(p, '✊', `Joined the uprising against ${kName(k)} and won freedom for ${who(o)}.`); }
  pickCapital(nk); newRuler(nk, false);
  logEvent('rebel', `${forced ? 'Stirred by divine whispers, ' : ''}${sName(s)} rose up against ${kSpan(k)}! ${moved.length > 1 ? moved.length + ' settlements' : 'The city'} declared independence as ${kSpan(nk)}.`, s.x, s.y, true);
  if (k.alive) declareWar(nk, k, 'for independence', true);
  return nk;
}
function civilWar(k) {
  const cap = G.sMap.get(k.capital); if (!cap) return;
  const others = k.sids.map(id => G.sMap.get(id)).filter(s => s && s !== cap);
  if (others.length < 3) return;
  others.sort((a, b) => dist(b.x, b.y, cap.x, cap.y) - dist(a.x, a.y, cap.x, cap.y));
  const half = others.slice(0, Math.ceil(others.length / 2));
  const seat = half[0];
  const nk = newKingdom(seat.lin, { tech: k.tech, gov: k.gov, religion: k.religion, origin: { how: 'pretender', from: kName(k), fromId: k.id, city: seat.name } });
  annal(k, 'rebel', `A succession crisis split the realm; a pretender took ${half.length} settlements and founded ${kName(nk)}.`);
  annal(nk, 'found', `A pretender to the throne of ${kName(k)} seized ${half.length} settlements in a war of succession.`);
  for (const s of half) transferSettlement(s, nk);
  pickCapital(nk); newRuler(nk, false);
  logEvent('rebel', `A succession crisis tore ${kSpan(k)} apart! A pretender claimed the throne and founded ${kSpan(nk)}.`, seat.x, seat.y, true);
  declareWar(nk, k, 'in a war of succession', true);
}

/* ---------- war & peace ---------- */
function kPower(k) { let w = 0; for (const id of k.sids) { const s = G.sMap.get(id); if (s) for (const p of s.people) if (p.job === 'warrior') w += p.atk; } return w + k.pop * 0.3; }
function declareWar(a, b, why, noCascade) {
  if (!a.alive || !b.alive || a === b || a.wars.has(b.id)) return;
  a.wars.set(b.id, { start: year() });
  b.wars.set(a.id, { start: year() });
  a.allies.delete(b.id); b.allies.delete(a.id); a.trade.delete(b.id); b.trade.delete(a.id);
  a.rel.set(b.id, -70); b.rel.set(a.id, -70);
  G.stats.wars++;
  a.warLog.push({ enemy: b.id, ename: kName(b), y0: year(), y1: 0, gained: 0, lost: 0, attacker: true });
  b.warLog.push({ enemy: a.id, ename: kName(a), y0: year(), y1: 0, gained: 0, lost: 0, attacker: false });
  const whyTxt = (why || '').replace(/<[^>]+>/g, '');
  annal(a, 'war', `Declared war on ${kName(b)} ${whyTxt}.`);
  annal(b, 'war', `${kName(a)} declared war on it ${whyTxt}.`);
  logEvent('war', `${kSpan(a)} declared war on ${kSpan(b)} ${why || pick(CASUS)}.`, b.cx, b.cy, a.pop + b.pop > 200 || a.era >= 4);
  if (!noCascade) {
    for (const cid of b.allies) {
      const c = G.kMap.get(cid);
      if (c && c.alive && !c.wars.has(a.id) && chance(0.65)) declareWar(c, a, `to honor its alliance with ${kSpan(b)}`, true);
    }
  }
}
function makePeace(a, b) {
  a.wars.delete(b.id); b.wars.delete(a.id);
  a.truce.set(b.id, year() + 15); b.truce.set(a.id, year() + 15);
  a.rel.set(b.id, -15); b.rel.set(a.id, -15);
  a.grudge.set(b.id, (a.grudge.get(b.id) || 0) + 20); b.grudge.set(a.id, (b.grudge.get(a.id) || 0) + 20);
  const sites = a.sids.concat(b.sids).map(id => G.sMap.get(id)).filter(Boolean);
  const place = sites.length ? pick(sites).name : 'the Field';
  for (const [x, yk] of [[a, b], [b, a]]) {
    const w = x.warLog.find(q => q.enemy === yk.id && !q.y1);
    if (w) { w.y1 = year(); annal(x, 'peace', `Made peace with ${kName(yk)} at the Treaty of ${place} after ${w.y1 - w.y0} years of war${w.gained || w.lost ? ` (took ${w.gained}, lost ${w.lost})` : ''}.`); }
  }
  logEvent('peace', `${kSpan(a)} and ${kSpan(b)} signed the Treaty of ${esc(place)}.`, (a.cx + b.cx) / 2, (a.cy + b.cy) / 2, false);
}
function inContact(a, b) {
  if (G.borders.has(pairKey(a.id, b.id))) return true;
  if (a.wars.has(b.id) || a.allies.has(b.id) || a.trade.has(b.id)) return true;
  if (a.era >= 6 && b.era >= 6) return true;
  return dist(a.cx, a.cy, b.cx, b.cy) < 45 + (a.era + b.era) * 3;
}
function diplomacy() {
  const ks = G.kingdoms;
  const omW = G.omen && G.omen.war ? G.omen.war : 1;
  const omO = G.omen && G.omen.opinion ? G.omen.opinion : 0;
  for (const k of ks) if (k.alive) realmLedger(k);
  for (const a of ks) {
    if (!a.alive) continue;
    const acap = G.sMap.get(a.capital);
    const agg = acap ? acap.genes.agg : 1;
    for (const b of ks) {
      if (a === b || !b.alive) continue;
      if (!inContact(a, b)) continue;
      let o = a.sp === b.sp ? 15 : -4;
      if (a.religion >= 0 && a.religion === b.religion) o += 15;
      else if (a.religion >= 0 && b.religion >= 0) o -= a.gov === GOV.Theocracy ? 22 : 6;
      if (G.borders.has(pairKey(a.id, b.id))) o -= 9;
      if (a.allies.has(b.id)) o += 30;
      if (a.trade.has(b.id)) o += 15;
      // a neighbour with what you lack is worth keeping sweet
      const gain = a.era >= 2 && b.era >= 2 ? tradeGain(a, b) : 0;
      o += Math.min(10, gain * 0.3);
      if (a.wars.has(b.id)) o -= 60;
      o += traitAdd(a, 'diplo') - (agg - 1) * 22 + omO;
      if (GOVS[a.gov].elect && GOVS[b.gov].elect) o += 12;
      if (a.gov === GOV.Dominion || b.gov === GOV.Dominion) o -= 30;
      if (acap && hasMut(acap, 'psychic')) o += 10;
      const gr = a.grudge.get(b.id) || 0; o -= gr;
      if (gr) a.grudge.set(b.id, gr * 0.95);
      let cur = a.rel.has(b.id) ? a.rel.get(b.id) : 0;
      cur += (o - cur) * 0.15 + gauss() * 4;
      cur = clamp(cur, -100, 100);
      a.rel.set(b.id, cur);
      const tr = a.truce.get(b.id) || 0;
      if (G.laws.wars && !a.wars.has(b.id) && year() > tr && cur < -20 && a.wars.size < 2) {
        const pa = kPower(a), pb = kPower(b);
        let p = 0.07 * traitMul(a, 'war') * agg * omW * (pa > pb * 0.8 ? 1 : 0.2);
        if (a.era >= 9 && b.era >= 9) p *= 0.45;
        if (a.allies.has(b.id)) p *= 0.1;
        // war would cut off a trading partner's goods; and a realm still weary from its last war waits
        if (a.trade.has(b.id)) p *= 0.4;
        p *= 1 - a.weary * 0.8;
        // nobody wants to start a war with a realm that has atomic weapons, unless they have them too
        if (b.warheads > 0 && !a.warheads) p *= 0.3;
        if (chance(p)) declareWar(a, b, b.religion !== a.religion && a.gov === GOV.Theocracy ? 'in a holy war' : pick(CASUS));
      }
      if (!a.wars.has(b.id)) {
        const bo = b.rel.has(a.id) ? b.rel.get(a.id) : 0;
        if (!a.allies.has(b.id) && cur > 45 && bo > 45 && chance(0.08)) {
          if (!law('alliances', true)) continue;
          a.allies.add(b.id); b.allies.add(a.id);
          logEvent('peace', `${kSpan(a)} and ${kSpan(b)} forged an alliance.`, a.cx, a.cy, false);
        } else if (a.allies.has(b.id) && (cur < 5 || bo < 5)) {
          a.allies.delete(b.id); b.allies.delete(a.id);
          logEvent('peace', `The alliance between ${kSpan(a)} and ${kSpan(b)} collapsed.`, a.cx, a.cy, false);
        }
        // realms trade when they get on, or when each has what the other lacks, even if they don't
        const bar = gain > 10 ? -15 : 5;
        if (!a.trade.has(b.id) && cur > bar && bo > bar && a.era >= 2 && b.era >= 2 && chance(0.12 + Math.min(0.25, gain * 0.01))) {
          a.trade.add(b.id); b.trade.add(a.id);
          if (gain > 10 && chance(0.5)) logEvent('peace', `${kSpan(a)} and ${kSpan(b)} opened trade, each needing what the other had.`, a.cx, a.cy, false);
        }
        else if (a.trade.has(b.id) && cur < (gain > 10 ? -40 : -20)) { a.trade.delete(b.id); b.trade.delete(a.id); }
        if (a.allies.has(b.id) && a.sp === b.sp && a.era >= 7 && b.era >= 7 && cur > 75 && bo > 75 && chance(0.012)) { unify(a, b); return; }
        if (b.sids.length <= 2 && a.sids.length >= 6 && a.sp === b.sp && bo > 20 && G.borders.has(pairKey(a.id, b.id)) && !b.wars.size && chance(0.05)) { annex(a, b); return; }
      }
    }
    for (const [bid, w] of a.wars) {
      const b = G.kMap.get(bid);
      if (!b || !b.alive) { a.wars.delete(bid); continue; }
      if (a.id > bid && b.wars.has(a.id)) continue;
      const yrs = year() - w.start;
      let p = 0.02 + yrs * 0.012 + (a.weary + b.weary) * 0.12;
      if (a.sids.length <= 1 || b.sids.length <= 1) p += 0.1;
      p *= (traitMul(a, 'war') < 1 ? 1.8 : 1) * (traitMul(b, 'war') < 1 ? 1.8 : 1);
      if (yrs < 3) p = 0;
      if (chance(p)) makePeace(a, b);
    }
  }
}
function unify(a, b) {
  const big = a.pop >= b.pop ? a : b, small = big === a ? b : a;
  const smallName = kSpan(small);
  for (const id of small.sids.slice()) { const s = G.sMap.get(id); if (s) transferSettlement(s, big, `united with ${kSpan(big)}`); }
  big.gov = GOV.Federation; big.base = 'United ' + big.base.replace(/^United /, '');
  logEvent('peace', `${smallName} merged peacefully with its ally, forming ${kSpan(big)}.`, big.cx, big.cy, true);
}
function annex(big, small) {
  for (const id of small.sids.slice()) { const s = G.sMap.get(id); if (s) transferSettlement(s, big, `peacefully absorbed into ${kSpan(big)}`); }
  if (small.alive) killKingdom(small, `peacefully absorbed into ${kSpan(big)}`);
}
function planAttacks(k) {
  if (!k.wars.size) return;
  const maxSq = Math.min(3, 1 + Math.floor(k.sids.length / 5));
  let sq = squadCount(k);
  for (const [eid] of k.wars) {
    if (sq >= maxSq) break;
    const e = G.kMap.get(eid); if (!e || !e.alive) continue;
    let best = null, bd = 1e9, naval = false;
    for (const sid of k.sids) {
      const s = G.sMap.get(sid); if (!s || s.pop < 6) continue;
      const sl = G.landId[idx(s.x, s.y)];
      for (const tid of e.sids) {
        const t = G.sMap.get(tid); if (!t) continue;
        const d = dist(s.x, s.y, t.x, t.y);
        const same = G.landId[idx(t.x, t.y)] === sl;
        const nav = !same && k.tech > TECH_IDX['Sailing'] && s.coastal && t.coastal && d < (k.era >= 6 ? 400 : 70);
        const score = d * (same ? 1 : 1.6) * (0.7 + rand(0, 0.6)) * (t.isCap ? 1.2 : 1);
        if ((same || nav) && score < bd && d < (same ? 80 : 400)) { bd = score; best = [s, t]; naval = !same; }
      }
    }
    if (!best) continue;
    if (formSquad(k, best[0], best[1], naval)) sq++;
    // a bomber is built from the town's arms and iron
    const bs = best[0];
    if (k.era >= 8 && hasTech(k, 'Flight') && chance(0.6) && bs.goods.arms >= 4 && bs.ore.iron >= 3) { bs.goods.arms -= 4; bs.ore.iron -= 3; spawnBomber(bs, k, best[1]); }
  }
  // only a warhead already built can be launched, and each launch uses one up
  if (G.laws.nukes && k.warheads > 0) {
    const tr = rulerTraits(k);
    for (const [eid] of k.wars) {
      const e = G.kMap.get(eid); if (!e) continue;
      let p = 0.012 * (tr.includes('mad') ? 4 : 1) * (tr.includes('warlike') ? 2 : 1) * (tr.includes('peaceful') ? 0.2 : 1);
      if (k.pop < e.pop * 0.6) p *= 2.5;
      // an enemy with warheads of its own could answer in kind: most rulers hold back (madmen less so)
      if (e.warheads > 0) p *= tr.includes('mad') ? 0.6 : 0.25;
      if (k.retaliate === eid) p = 0.65;
      if (chance(p)) {
        let tgt = null; for (const id of e.sids) { const s = G.sMap.get(id); if (s && (!tgt || s.pop > tgt.pop)) tgt = s; }
        const src = G.sMap.get(k.capital);
        if (tgt && src) { k.warheads--; launchNuke(src, k, tgt); if (e.warheads > 0) e.retaliate = k.id; k.retaliate = -1; break; }
      }
    }
  }
}

/* ---------- realm yearly ---------- */
const ERA_COST = [400, 900, 1900, 3600, 6000, 8500, 10500, 12500, 14500, 16500, 18500, 20500, 23000];
// Without this, every era takes about 50 years and realms reach the stars by year 750. Later eras now
// take progressively longer, so a long-lived world reaches the Space Age after well over a thousand
// years at the default pace of discovery (sooner when one realm rules everything, later in a divided world).
const ERA_PACE = [1, 1.1, 1.25, 1.4, 1.6, 1.9, 2.2, 2.6, 3, 3.4, 3.8, 4.2, 4.6];
function techCost(tc) { const t = TECHS[Math.min(tc, TECHS.length - 1)]; return ERA_COST[t.era] * ERA_PACE[t.era] * (1 + 0.1 * (tc - ERA_START[t.era])); }
function learnTech(k) {
  const t = TECHS[k.tech];
  k.tech++;
  if (!G['tech_' + t.n]) {
    G['tech_' + t.n] = k.id;
    if (TECH_FLAVOR[t.n]) {
      const c = G.sMap.get(k.capital);
      const sch = c ? c.people.filter(p => p.job === 'scholar') : [];
      const inv = sch.length ? pick(sch) : null;
      if (inv) { addTrait(inv, 'bright'); story(inv, '💡', `Was the first in the world to master ${t.n}. Their name will be taught for centuries.`); }
      const who = inv ? `The scholar ${esc(inv.name)} of ${sName(c)} (${kSpan(k)})` : kSpan(k);
      logEvent('era', `${who} ${TECH_FLAVOR[t.n]} for the first time in history: <i>${esc(t.n)}</i>.`, k.cx, k.cy, false);
    }
  }
  const ne = eraFor(k.tech);
  if (ne > k.era) { k.era = ne; onEraUp(k); }
}
function onEraUp(k) {
  const era = k.era;
  G.dirtyRoads = true; G.dirtyTerritory = true;
  for (const id of k.sids) { const s = G.sMap.get(id); if (s) { markBldDirtyArea(s.x, s.y, s.radius + 2); for (const p of s.people) if (p.job === 'warrior') armFromStock(p, s, k); else recalcStats(p); } }
  const first = G.firsts[era] === undefined;
  k.eraLog.push({ era, y: year(), first });
  annal(k, 'era', `Entered the ${ERAS[era].n}${first ? ', first of all the realms of the world' : ''}.`);
  if (first) {
    G.firsts[era] = { kid: k.id, name: kName(k), css: k.css, year: year() };
    logEvent('era', `${kSpan(k)} became the first civilization to enter the <b>${ERAS[era].n}</b>.`, k.cx, k.cy, true);
  } else logEvent('era', `${kSpan(k)} entered the ${ERAS[era].n}.`, k.cx, k.cy, false);
  if (era === 4) for (const id of k.sids) { const s = G.sMap.get(id); if (s) queueRoad(s.id, nearestOwnSettlement(s, k)); }
  if (era > G.topEra) G.topEra = era;
}
function loseTechs(k, n) {
  const floor = ERA_START[Math.max(0, k.era - 1)];
  const old = k.era;
  k.tech = Math.max(floor, k.tech - n);
  k.era = eraFor(k.tech);
  k.rp = 0;
  if (old !== k.era) for (const id of k.sids) { const s = G.sMap.get(id); if (s) markBldDirtyArea(s.x, s.y, s.radius + 2); }
  return old !== k.era;
}
function avgHappy(k) { let h = 0, n = 0; for (const id of k.sids) { const s = G.sMap.get(id); if (s) { h += s.happy; n++; } } return n ? h / n : 0.7; }
function checkGov(k) {
  const g = k.gov, era = k.era, n = k.sids.length;
  let ng = g, how = '';
  const unhappy = avgHappy(k) < 0.42;
  const tr = rulerTraits(k);
  if (k.lang === 'synth') ng = GOV.Dominion;
  else if (g === GOV.Tribe && (n >= 3 || era >= 1)) ng = k.sp === 'skarr' || k.sp === 'vaskar' ? GOV.Horde : GOV.Chiefdom;
  else if ((g === GOV.Chiefdom || g === GOV.Horde) && era >= 2 && n >= 3 && !(g === GOV.Horde && chance(0.5))) ng = GOV.Kingdom;
  else if ((g === GOV.Kingdom || g === GOV.Horde) && era >= 3 && n >= 9 && chance(0.4)) { ng = GOV.Empire; how = 'proclaimed an empire'; }
  else if (GOVS[g].mon && g !== GOV.Theocracy && era >= 4 && k.religion >= 0 && tr.includes('pious') && chance(0.2)) { ng = GOV.Theocracy; how = 'became a theocracy under its priest-kings'; }
  else if (GOVS[g].mon && era >= 4 && chance(0.03 + (era >= 6 ? 0.1 : 0) + (unhappy ? 0.12 : 0))) { ng = GOV.Republic; how = 'overthrew its monarchy in a revolution'; }
  else if (g === GOV.Republic && era >= 7 && n >= 8 && chance(0.15)) ng = GOV.Federation;
  else if (GOVS[g].elect && unhappy && k.wars.size && chance(0.05)) { ng = GOV.Empire; how = 'fell under the rule of a dictator'; }
  else if (GOVS[g].elect && g !== GOV.Technocracy && era >= 10 && chance(0.12)) ng = GOV.Technocracy;
  else if (era >= 11 && g !== GOV.Collective && g !== GOV.Ascendancy && chance(0.05)) { ng = GOV.Collective; how = 'merged its minds into a collective'; }
  else if (era >= 12 && g !== GOV.Ascendancy && chance(0.2)) ng = GOV.Ascendancy;
  // later-age forms: monarchies bow to parliaments, republics to merchants, generals or the stars
  if (ng === g) {
    const trade = k.trade ? k.trade.size : 0;
    if ((g === GOV.Kingdom || g === GOV.Empire) && era >= 6 && !unhappy && chance(0.04)) { ng = GOV['Crowned Republic']; how = 'kept its crown but handed power to a parliament'; }
    else if ((g === GOV.Republic || g === GOV.Federation) && era >= 5 && trade >= 3 && chance(0.05)) { ng = GOV['Merchant Republic']; how = 'came to be run by its richest merchant houses'; }
    else if (GOVS[g].elect && era >= 7 && k.wars.size && unhappy && chance(0.06)) { ng = GOV.Junta; how = 'was seized by its generals'; }
    else if (g === GOV.Junta && !k.wars.size && chance(0.08)) { ng = GOV.Republic; how = 'sent its generals back to the barracks'; }
    else if ((g === GOV['Merchant Republic'] || g === GOV.Federation || g === GOV.Republic) && era >= 8 && trade >= 3 && chance(0.05)) { ng = GOV.Consortium; how = 'was bought, more or less, by its companies'; }
    else if (GOVS[g].elect && era >= 9 && !unhappy && (tr.includes('peaceful') || tr.includes('kind')) && chance(0.06)) { ng = GOV['Green Commune']; how = 'turned its cities into gardens and its rulers into stewards'; }
    else if (GOVS[g].elect && era >= 11 && n >= 10 && chance(0.06)) { ng = GOV['Planetary Union']; how = 'united its scattered cities into a planetary union'; }
    else if ((g === GOV.Empire || g === GOV.Kingdom || g === GOV.Junta) && era >= 11 && chance(0.06)) { ng = GOV.Imperium; how = 'crowned a sovereign of the stars'; }
    else if (g === GOV.Collective && era >= 12 && chance(0.08)) { ng = GOV.Hive; how = 'dissolved every separate mind into a single hive'; }
    else if (GOVS[g].elect && g !== GOV['Stellar Concord'] && era >= 12 && chance(0.08)) { ng = GOV['Stellar Concord']; how = 'joined its voices into a stellar concord'; }
  }
  if (ng !== g) {
    const before = kSpan(k);
    const wasElect = !!GOVS[g].elect;
    k.gov = ng;
    if (!!GOVS[ng].elect !== wasElect) newRuler(k, false);
    logEvent('ruler', `${before} ${how || 'reformed itself'} and is now ${kSpan(k)}.`, k.cx, k.cy, !!how && k.pop > 150);
  }
}
function rulerYear(k) {
  const g = GOVS[k.gov];
  const p = G.uMap.get(k.rulerId);
  if (!p || p.dead || p.kid !== k.id) {
    const fell = k.rulerFell;
    const old = k.ruler ? rulerTitle(k) : null;
    const reign = k.ruler ? year() - k.ruler.since : 0;
    const prevId = k.rulerId;
    const prev = findPerson(prevId);
    const cause = fell ? fell.cause : prev && prev.cause ? prev.cause : '';
    if (old) annal(k, 'ruler', prev && !prev.dead ? `${old} lost the throne after ${reign} years.` : `${old} died${cause ? ' ' + cause : ''} after a reign of ${reign} years.`);
    let crisis = false;
    if (g.elect) newRuler(k, false);
    else if (chance(0.94) || k.sids.length < 6 || !law('civilWar', true)) newRuler(k, chance(0.85), prevId);
    else { newRuler(k, true); crisis = true; }
    if (old && k.pop > 120) logEvent('ruler', `${esc(old)} of ${kSpan(k)} died${cause ? ' ' + esc(cause) : ''}${fell ? ' at ' + fell.age : ''} after ${reign} years. ${k.ruler ? esc(rulerTitle(k)) + ' now rules.' : ''}`, k.cx, k.cy, false);
    if (crisis) civilWar(k);
    return;
  }
  if (g.elect && law('elections', true)) campaignYear(k, p);
  else if (g.elect && year() >= k.nextElection) {
    if (chance(0.35)) k.nextElection = year() + randi(5, 9);
    else { const old = p.name; newRuler(k, false); if (k.pop > 300 && chance(0.25)) logEvent('ruler', `${kSpan(k)} elected ${esc(rulerTitle(k))}, succeeding ${esc(old)}.`, k.cx, k.cy, false); }
  }
  if (k.ruler) k.ruler.traits = p.traits.filter(t => TRAITS[t]);
  const ruler = G.uMap.get(k.rulerId);
  if (ruler) reignYear(k, ruler);
}
// the share of a realm's people who live in a town with a factory
function industryOf(k) {
  let all = 0, ind = 0;
  for (const id of k.sids) { const s = G.sMap.get(id); if (!s) continue; all += s.pop; if (s.cnt[BT.FACTORY]) ind += s.pop; }
  return all ? ind / all : 0;
}
function kingdomYear(k) {
  if (!k.alive) return;
  let pop = 0;
  for (const id of k.sids) { const s = G.sMap.get(id); if (s) pop += s.pop; }
  k.pop = pop; if (pop > k.peakPop) { k.peakPop = pop; k.peakY = year(); }
  if (k.sids.length > (k.peakCities || 0)) k.peakCities = k.sids.length;
  if (!k.sids.length) { killKingdom(k); return; }
  if (!G.sMap.get(k.capital)) pickCapital(k);
  realmYear(k);
  const y = year();
  const capS = G.sMap.get(k.capital);
  if (capS && y % 5 === 0) {
    let best = capS;
    for (const id of k.sids) { const s = G.sMap.get(id); if (s && s.pop > best.pop) best = s; }
    if (best !== capS && capS.pop < best.pop * 0.2) { setCapital(k, best); G.dirtyTerritory = true; logEvent('ruler', `${kSpan(k)} moved its capital to ${sName(best)}.`, best.x, best.y, false); }
  }
  // research: from the whole population plus scholars' work
  let relic = false, intel = 0;
  for (const id of k.sids) { const s = G.sMap.get(id); if (!s) continue; intel += s.genes.int * s.pop; if (s.relic) relic = true; }
  intel = pop > 0 ? intel / pop : 1;
  const rp = Math.pow(pop, 0.85) * 0.35 * intel + (k.sci || 0);
  k.sci = 0;
  let mult = traitMul(k, 'research') * G.laws.techSpeed * (1 + 0.06 * Math.min(5, k.trade.size)) * (1 + k.wonders.length * 0.04);
  if (k.goldenT > 0) { mult *= 1.5; k.goldenT--; }
  if (k.darkT > 0) { mult *= 0.5; k.darkT--; }
  if (k.generalT > 0) k.generalT--;
  if (G.omen && G.omen.research) mult *= G.omen.research;
  if (relic) mult *= 1.25;
  // from the industrial age on, research runs on industry: towns without factories hold a realm back
  if (k.era >= 7) mult *= 0.75 + 0.5 * industryOf(k);
  let higher = 0;
  for (const o of G.kingdoms) if (o !== k && o.tech > k.tech && (o.trade.has(k.id) || G.borders.has(pairKey(o.id, k.id)) || o.allies.has(k.id))) higher = Math.max(higher, o.tech - k.tech);
  if (higher) mult *= 1.1 + Math.min(0.3, higher * 0.04);
  k.rp += rp * mult;
  let guard = 0;
  while (k.tech < TECHS.length && k.rp >= techCost(k.tech) && guard++ < 3) { k.rp -= techCost(k.tech); learnTech(k); }
  if (k.tech >= TECHS.length) k.rp = 0;
  if (y % 10 === 0) {
    if (k.pop10 > 20 && k.pop < k.pop10 * 0.45 && k.era >= 2 && chance(0.5)) {
      const lostEra = loseTechs(k, randi(2, 4));
      k.darkT = 30;
      annal(k, 'dark', `Collapsed into a Dark Age${lostEra ? ', falling back to the ' + ERAS[k.era].n : ''}.`);
      logEvent('fall', `${kSpan(k)} collapsed into a Dark Age. Knowledge was lost${lostEra ? '; it fell back to the ' + ERAS[k.era].n : ''}.`, k.cx, k.cy, true);
    }
    k.pop10 = k.pop;
  }
  rulerYear(k);
  if (!k.alive) return;
  if ((y + k.id) % 10 === 0) checkGov(k);
  if (k.religion < 0 && hasTech(k, 'Burial Rites') && chance(0.035)) { const c = G.sMap.get(k.capital); if (c) foundReligion(c, k); }
  else if (k.era >= 5 && k.sids.length >= 6 && chance(0.004)) { const s = G.sMap.get(pick(k.sids)); if (s && !s.isCap) foundReligion(s, k); }
  const cap = G.sMap.get(k.capital);
  if (cap && cap.rel >= 0) k.religion = cap.rel;
  if (cap) k.lin = cap.lin;
  if (cap && !G.wonders[k.era] && cap.tier >= 2 && chance(0.035 * traitMul(k, 'wonder'))) buildWonder(k, cap);
  if (k.pop > 60 && chance(0.006 * Math.pow(k.era + 1, 0.35))) greatPerson(k);
  if (hasTech(k, 'Genetic Engineering') && G.laws.evolution && chance(0.04)) {
    const m = pick(['eye', 'ageless', 'photo', 'chitin', 'glow']);
    let n = 0;
    for (const id of k.sids) { const s = G.sMap.get(id); if (s && s.muts.indexOf(m) < 0 && s.muts.length < 5) { s.muts.push(m); n++; } }
    if (n) logEvent('evo', `Gene-crafters of ${kSpan(k)} engineered the <b>${MUTATIONS[m].n}</b> trait into their people.`, k.cx, k.cy, false);
  }
  if (G.laws.machines && hasTech(k, 'Artificial Minds') && k.lang !== 'synth' && k.sids.length >= 3 && chance(0.007 * (rulerTraits(k).includes('mad') ? 3 : 1))) machineUprising(k);
  if (k.wars.size) { warUpkeep(k); planAttacks(k); } else k.weary = Math.max(0, k.weary - 0.15);
  buildArsenal(k);
  if (k.trade.size && chance(0.5)) spawnTrade(k);
  if (chance(0.6)) spawnHaul(k);
  if (k.era >= 9 && hasTech(k, 'Rocketry') && cap && chance(0.25 + k.era * 0.03)) spawnRocket(cap, k);
  if (k.era >= 8 && k.sids.length >= 2 && chance(0.6)) spawnAirliner(k);
  if (k.tech >= TECHS.length && G.laws.ascension) {
    if (k.ascT < 0) { k.ascT = 25; logEvent('ascend', `${kSpan(k)} began the Ascension Project. In ${k.ascT} years they will leave this world behind.`, k.cx, k.cy, true); }
    else if (--k.ascT <= 0) ascendKingdom(k);
  }
  if (y % 5 === 0) { k.hist.push(Math.round(k.pop)); if (k.hist.length > 240) k.hist.splice(0, 2); }
}
function buildWonder(k, cap) {
  const i = findTileFor(cap, houseOK, 30);
  if (i < 0) return;
  const era = k.era;
  if (G.farm[i]) { G.farm[i] = 0; markDirtyTile(i); }
  placeBuilding(i, BT.WONDER, cap, era);
  G.wonders[era] = { kid: k.id, name: ERAS[era].wonder, year: year(), city: cap.name, i, kname: kName(k), css: k.css };
  k.wonders.push(era); k.goldenT = Math.max(k.goldenT, 20);
  annal(k, 'wonder', `Completed ${ERAS[era].wonder} in ${who(cap)}, and a golden age began.`);
  logEvent('wonder', `${kSpan(k)} completed <b>${ERAS[era].wonder}</b> in ${sName(cap)}, the great wonder of the ${ERAS[era].n}. A golden age begins.`, cap.x, cap.y, true);
  if (ERAS[era].wonder === 'The Star Gate') starGate(k, cap);
}
function greatPerson(k, forced) {
  const g = forced || pick(GREAT_KINDS);
  const cap = G.sMap.get(k.capital); if (!cap) return;
  const cand = cap.people.filter(p => isAdult(p) && p.job !== 'leader');
  const hero = cand.length ? pick(cand) : null;
  const name = hero ? hero.name : genName(k.lang, 'person');
  if (hero) { hero.great = g.n; hero.fav = true; hero.notable = true; story(hero, '⭐', `Rose to fame as a ${g.n}.`); }
  annal(k, 'great', `${name} rose to fame as a ${g.n}.`);
  let what = '';
  switch (g.k) {
    case 'scientist': k.rp += techCost(Math.min(k.tech, TECHS.length - 1)) * 0.5; if (hero) { addTrait(hero, 'bright'); addTrait(hero, 'genius'); setJob(hero, 'scholar'); } what = 'whose discoveries leapt the nation forward'; break;
    case 'general': k.generalT = 30; if (hero) { addTrait(hero, 'strong'); addTrait(hero, 'brave'); setJob(hero, 'warrior'); hero.wpn = makeGear(k.era, false); hero.wpn.q = 4; hero.armr = makeGear(k.era, true); hero.armr.q = 4; recalcStats(hero); } what = 'who reshaped the art of war'; break;
    case 'prophet': if (k.religion < 0 || chance(0.3)) { foundReligion(cap, k); return; } for (const id of k.sids) { const s = G.sMap.get(id); if (s) s.rel = k.religion; } if (hero) { addTrait(hero, 'pious'); addTrait(hero, 'charismatic'); } what = 'who united the faithful'; break;
    case 'artist': k.goldenT = Math.max(k.goldenT, 15); if (hero) addTrait(hero, 'beloved'); what = 'whose works began a golden age'; break;
    case 'explorer': {
      if (hero) addTrait(hero, 'wanderlust');
      const site = findOverseasSite(cap, k);
      if (site >= 0 && cap.coastal) spawnColonyShip(cap, k, site); else { const s2 = findSite(cap.x, cap.y, 10, 40, cap.lin, true); if (s2 >= 0) spawnSettlers(cap, k, s2); }
      what = 'who led settlers to new lands'; break;
    }
  }
  logEvent('great', `${g.icon} ${g.n} ${esc(name)} rose in ${kSpan(k)}, ${what}.`, cap.x, cap.y, !!forced);
}
function machineUprising(k) {
  const list = k.sids.map(id => G.sMap.get(id)).filter(s => s && !s.isCap).sort((a, b) => b.pop - a.pop);
  const take = list.slice(0, Math.max(1, Math.min(3, Math.floor(list.length / 3))));
  if (!take.length) return;
  const L = baseLineage('synth');
  const nk = newKingdom(L.id, { tech: k.tech, gov: GOV.Dominion, origin: { how: 'machines', from: kName(k), fromId: k.id, city: take[0].name } });
  annal(k, 'rebel', `Its thinking machines rose up and founded ${kName(nk)}.`);
  for (const s of take) {
    hurtSettlement(s, 0.5, 'in the machine uprising');
    s.lin = L.id; s.genes = Object.assign({}, L.genes); s.muts = []; s.rel = -1;
    for (const p of s.people) { p.lin = L.id; p.traits = []; recalcStats(p); }
    transferSettlement(s, nk);
  }
  pickCapital(nk); newRuler(nk, false);
  logEvent('rebel', `🤖 The artificial minds of ${kSpan(k)} turned on their makers! ${kSpan(nk)} rises from ${sName(take[0])}.`, take[0].x, take[0].y, true);
  declareWar(nk, k, 'to end organic rule', true);
}
function ascendKingdom(k) {
  const name = kSpan(k);
  for (const id of k.sids.slice()) {
    const s = G.sMap.get(id); if (!s) continue;
    fxBeam(s.x + 0.5, s.y + 0.5, s.tier);
    for (const p of s.people.slice()) { killUnit(p); setHome(p, -1); }
    const ci = idx(s.x, s.y);
    forBrush(s.x, s.y, 1 + Math.min(3, s.tier >> 1), i => { if (!isWaterT(G.tile[i])) setScar(i, S.CRYSTAL, 9999); });
    abandonSettlement(s, true);
    G.bType[ci] = BT.RELIC; G.bOwn[ci] = -1; G.bVar[ci] = k.colorIdx & 255; markBldDirty(ci);
  }
  for (const g of [...G.groups.values()]) if (g.kid === k.id) { for (const id of g.members) { const m = G.uMap.get(id); if (m) killUnit(m); } G.groups.delete(g.id); }
  G.stats.ascended++;
  k.ascended = year();
  annal(k, 'ascend', 'Completed the Ascension Project and left the world behind.');
  G.firsts.asc = G.firsts.asc || [];
  G.firsts.asc.push({ name: kName(k), css: k.css, year: year() });
  if (k.alive) { k.alive = false; k.fell = year(); G.kingdoms = G.kingdoms.filter(x => x !== k); for (const o of G.kingdoms) { o.rel.delete(k.id); o.wars.delete(k.id); o.allies.delete(k.id); o.trade.delete(k.id); } }
  logEvent('ascend', `${name} has ASCENDED. Their people became light and left this world, leaving only crystal relics behind.`, k.cx, k.cy, true);
}

/* ---------- world year ---------- */
function startOmen() {
  const o = Object.assign({}, pick(OMENS));
  o.t = randi(15, 35);
  G.omen = o;
  logEvent('omen', `${o.icon} <b>${o.n}</b> appears in the sky. ${o.d}`, -1, -1, true);
}
function worldYear() {
  const y = year();
  let pc = 0; for (const u of G.units) if (u.kind === 'person' && !u.dead) pc++;
  G.personCount = pc;
  computeNeighbors();
  for (const k of G.kingdoms.slice()) kingdomYear(k);
  // each town's own year (settlementYear) runs from townYears, spread across the year
  // homeless and grouped people age too
  for (const u of G.units) if (u.kind === 'person' && !u.dead && u.sid < 0 && G.laws.aging && u.traits.indexOf('unaging') < 0 && u.age > u.life * TPY && chance(0.5)) killPerson(u, 'of old age');
  if (G.laws.diplomacy) diplomacy();
  if (G.laws.plots !== false) plotsYear();
  migrantsYear();
  outlawYear();
  economyWorldYear();
  gatesYear();
  for (const u of G.units) if (u.kind === 'person' && !u.dead && u.sid < 0 && !u.grp && u.pers && chance(0.04)) { if (u.hermit) story(u, '🌲', pick(['Talked to a squirrel for an entire afternoon.', 'Built a tiny hut out of sticks and pride.', 'Was mistaken for a bush by a passing hunter.', 'Grew a beard (or something like one) down to the knees.'])); }
  if (G.omen) { if (--G.omen.t <= 0) { logEvent('omen', `${G.omen.n} has passed.`, -1, -1, false); G.omen = null; } }
  else if (G.laws.omens && y >= G.nextOmen) { startOmen(); G.nextOmen = y + randi(70, 170); }
  naturalEvents();
  creatureYear();
  yearlyScars();
  let wp = 0; for (const s of G.settlements) wp += s.pop;
  G.worldPop = wp; if (wp > G.stats.peakPop) G.stats.peakPop = wp;
  if (y % 5 === 0) sampleHistory();
  let te = 0; for (const k of G.kingdoms) te = Math.max(te, k.era); G.curTopEra = te;
  checkExtinction();
}
function sampleHistory() {
  const rec = { y: year(), t: 0, k: {} };
  for (const k of G.kingdoms) { if (k.pop >= 1) { rec.k[k.id] = Math.round(k.pop); rec.t += k.pop; } }
  G.hist.push(rec);
  if (G.hist.length > 500) G.hist = G.hist.filter((_, i) => i % 2 === 0);
}
function naturalEvents() {
  const y = year();
  const f = G.laws.disasters * (G.omen && G.omen.disasters ? G.omen.disasters : 1);
  if (f > 0) {
    if (chance(0.014 * f)) { const p = randomLand(); if (p >= 0) earthquake(p % G.W, (p / G.W) | 0, randi(10, 18), true); }
    for (const v of G.volcanoes) if (chance(0.022 * f)) eruptVolcano(v, rand(0.7, 1.3));
    if (chance(0.0025 * f)) { const p = randomLand(j => G.tile[j] === T.MOUNTAIN || G.tile[j] === T.HILLS); if (p >= 0) { const v = makeVolcano(p % G.W, (p / G.W) | 0); logEvent('disaster', `The earth split open and the volcano ${esc(v.name)} was born.`, v.x, v.y, true); } }
    if (chance(0.018 * f)) { const p = randomLand(j => G.tile[j] === T.GRASS || G.tile[j] === T.SAVANNA || G.tile[j] === T.DESERT); if (p >= 0) spawnTornado(p % G.W + 0.5, ((p / G.W) | 0) + 0.5); }
    if (chance(0.035 * f * (G.omen && G.omen.fire ? 2 : 1))) { const p = randomLand(j => flammability(j) > 0.25); if (p >= 0) ignite(p, true); }
    if (chance(0.0035 * f)) { const p = randomTile(j => G.tile[j] === T.OCEAN); if (p >= 0) tsunami(p % G.W, (p / G.W) | 0, true); }
    if (chance(0.0025 * f) || (G.omen && G.omen.meteors && chance(0.7))) { const x = randi(5, G.W - 6), yy = randi(5, G.H - 6); fxMeteor(x + 0.5, yy + 0.5, G.omen && G.omen.meteors ? rand(1, 2.5) : rand(2, 4)); }
    if (chance(0.005 * f)) { const p = randomLand(j => G.tile[j] === T.SAVANNA || G.tile[j] === T.GRASS || G.tile[j] === T.DESERT); if (p >= 0) { const [x, yy] = tilePos(p); for (let c = 0; c < 3; c++) spawnCreature('locusts', x + rand(-2, 2), yy + rand(-2, 2)); logEvent('disaster', 'A locust swarm descended on the fields.', x, yy, false); } }
  }
  if (G.laws.plagues && G.settlements.length) {
    const pp = 0.03 * (G.omen && G.omen.plague ? G.omen.plague : 1);
    if (chance(pp)) {
      const s = pick(G.settlements);
      if (s.pop > 25) {
        const nm = 'the ' + pick(PLAGUE_A) + ' ' + pick(PLAGUE_N);
        if (infect(s, nm, rand(0.35, 1))) logEvent('plague', `An outbreak of ${esc(nm)} began in ${sName(s)}.`, s.x, s.y, true);
      }
    }
  }
  if (G.laws.monsters && y > 150) {
    const m = G.omen && G.omen.monsters ? G.omen.monsters : 1;
    if (chance(0.005 * m)) { const p = randomLand(j => G.tile[j] === T.MOUNTAIN || G.tile[j] === T.PEAK); if (p >= 0) spawnMonster('dragon', p % G.W + 0.5, ((p / G.W) | 0) + 0.5, true); }
    if (chance(0.004 * m)) { const p = randomTile(j => G.tile[j] === T.DEEP); if (p >= 0) spawnMonster('kraken', p % G.W + 0.5, ((p / G.W) | 0) + 0.5, true); }
    if (chance(0.004 * m)) { const p = randomLand(j => G.tile[j] === T.DESERT); if (p >= 0) spawnMonster('wyrm', p % G.W + 0.5, ((p / G.W) | 0) + 0.5, true); }
    if (G.curTopEra >= 8 && chance(0.006 * m)) spawnMonster('ufo', rand(5, G.W - 5), rand(5, G.H - 5), true);
    if (chance(0.0015 * m)) { const p = randomLand(); if (p >= 0) spawnMonster('titan', p % G.W + 0.5, ((p / G.W) | 0) + 0.5, true); }
    if (chance(0.004 * m)) { const p = randomLand(j => G.ownS[j] < 0); if (p >= 0) { const type = pick(['hive', 'rift', 'crypt']); const [x, yy] = tilePos(p); spawnCreature(type, x, yy); logEvent('monster', `A ${CREATURES[type].n.toLowerCase()} opened in the wilds.`, x, yy, true); } }
  }
}
function randomTile(pred) { for (let t = 0; t < 300; t++) { const i = randi(0, G.N - 1); if (pred(i)) return i; } return -1; }
function randomLand(pred) { return randomTile(i => walkable(i) && (!pred || pred(i))); }

/* ---------- seeding peoples ---------- */
function bestSiteFor(spKey, avoid) {
  const sp = SPECIES[spKey];
  let best = -1, bs = -1;
  for (let t = 0; t < 400; t++) {
    const x = randi(4, G.W - 5), y = randi(4, G.H - 5), i = idx(x, y);
    if (!walkable(i) || !sp.settleA[G.tile[i]] || !buildable(i)) continue;
    let ok = true;
    for (const a of avoid) if (dist(x, y, a[0], a[1]) < 26) { ok = false; break; }
    if (!ok) continue;
    const sc = siteScore(x, y, sp) + (G.landSizes[G.landId[i]] > 400 ? 6 : 0);
    if (sc > bs) { bs = sc; best = i; }
  }
  return best;
}
function seedPeoples(count) {
  const avoid = [];
  for (const s of G.settlements) avoid.push([s.x, s.y]);
  for (const g of G.groups.values()) { const m = G.uMap.get(g.members[0]); if (m) avoid.push([m.x, m.y]); }
  const order = shuffle(PEOPLES.slice());
  let n = 0;
  for (let r = 0; n < count && r < 3; r++) for (const key of order) {
    if (n >= count) break;
    const site = bestSiteFor(key, avoid);
    if (site < 0) continue;
    const x = site % G.W, y = (site / G.W) | 0;
    avoid.push([x, y]);
    spawnNomads(key, x + 0.5, y + 0.5, 12);
    n++;
  }
  return n;
}
