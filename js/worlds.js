'use strict';
/* ============================================================
   YAN BOX — linked worlds: an atlas of worlds that each keep
   their own history. Gates join two worlds; wanderers drift
   through them, realms beside a gate send colonists, and
   knowledge leaks across. Every world moves on at the same speed;
   the one you are watching is drawn, the rest run out of sight
   (inBackground).
   ============================================================ */
const ATLAS = { worlds: [], gates: [], nextId: 1, nextGate: 1 };
const atlasWorld = id => ATLAS.worlds.find(w => w.id === id);
const currentWorld = () => ATLAS.worlds.find(w => w.G === G);
// run something against another world's state for a moment
function withWorld(w, fn) { const prev = G; G = w.G; try { return fn(); } finally { G = prev; } }

// Simulate a world you are not watching. Besides G, the spatial grid and the effect list belong
// to the world being run; its particles go to a scratch list nobody draws, and while BG is set
// the interface hooks (toasts, the extinction screen) stay quiet.
let BG = null;
const BG_PARTS = [];
function inBackground(w, fn) {
  const pG = G, pGrid = GRID, pGW = GW, pGH = GH, pE = FX.effects, pP = FX.parts, sh = FX.shake, fl = FX.flash, fc = FX.flashCol;
  G = w.G; GRID = w.grid || null; GW = w.gw || 0; GH = w.gh || 0;
  FX.effects = w.fx || []; FX.parts = BG_PARTS; BG = w;
  try { return fn(); }
  finally {
    w.grid = GRID; w.gw = GW; w.gh = GH; w.fx = FX.effects; BG_PARTS.length = 0;
    G = pG; GRID = pGrid; GW = pGW; GH = pGH;
    FX.effects = pE; FX.parts = pP; FX.shake = sh; FX.flash = fl; FX.flashCol = fc; BG = null;
  }
}
// the worlds that run out of sight alongside the one being watched
const backgroundWorlds = () => ATLAS.worlds.filter(w => w.G !== G && !w.G.prehist);

// the world now in G joins the atlas; a fresh atlas forgets every other world
function atlasAdd(fresh) {
  if (fresh) { ATLAS.worlds.length = 0; ATLAS.gates.length = 0; }
  const w = { id: ATLAS.nextId++, name: genName(pick(PEOPLES), 'place'), G, inbox: [], cam: null, autoGateFrom: 0, grid: null, gw: 0, gh: 0, fx: [], lastLand: 0, lastClimate: 0 };
  G.worldId = w.id;
  ATLAS.worlds.push(w);
  return w;
}

/* ---------- gates ---------- */
// somewhere to stand near the heart of a world: its greatest realm's capital, or any open land
function landingSpot() {
  const k = G.kingdoms.slice().sort((a, b) => b.pop - a.pop)[0];
  const c = k ? G.sMap.get(k.capital) : null;
  for (let t = 0; t < 60; t++) {
    const x = c ? c.x + randi(-14, 14) : randi(4, G.W - 5), y = c ? c.y + randi(-14, 14) : randi(4, G.H - 5);
    if (!inb(x, y)) continue;
    const i = idx(x, y);
    if (walkable(i) && !G.bType[i] && (!c || dist(x, y, c.x, c.y) > 5)) return [x, y];
  }
  const i = nearestTile(G.W / 2, G.H / 2, Math.max(G.W, G.H), j => walkable(j) && !G.bType[j]);
  return i >= 0 ? [i % G.W, (i / G.W) | 0] : null;
}
function openGate(x, y, toId, by) {
  const here = currentWorld(), there = atlasWorld(toId);
  if (!here || !there || here === there) return null;
  const land = withWorld(there, landingSpot);
  if (!land) return null;
  const g = { id: ATLAS.nextGate++, ends: [{ w: here.id, x, y }, { w: there.id, x: land[0], y: land[1] }], y: year(), by: by || 'the gods', crossed: 0 };
  ATLAS.gates.push(g);
  logEvent('god', `A gate to the world of <b>${esc(there.name)}</b> tore open ${by && by !== 'the gods' ? 'at the command of ' + by : 'in the land'}. Light from another sky spilled through.`, x, y, true);
  withWorld(there, () => logEvent('god', `A gate opened onto this world from the world of <b>${esc(here.name)}</b>.`, land[0], land[1], false));
  return g;
}
const gateEnd = (g, wid) => g.ends.find(e => e.w === wid);
const gateFar = (g, wid) => g.ends.find(e => e.w !== wid);
function gatesHere() { const id = G.worldId; return ATLAS.gates.filter(g => gateEnd(g, id)); }

// a realm that raises the Star Gate opens a door to another world, or waits for one to exist
function starGate(k, cap) {
  const here = currentWorld(); if (!here) return;
  const other = ATLAS.worlds.find(w => w !== here);
  if (other) { openGate(cap.x + 2, cap.y + 1, other.id, kName(k)); return; }
  G.pendingGate = { kid: k.id, x: cap.x + 2, y: cap.y + 1 };
  annal(k, 'wonder', `The Star Gate in ${who(cap)} hums, opening onto nothing. Its keepers wait for another world to be found.`);
}

/* ---------- crossing ---------- */
const CROSS_RESET = { sid: -1, kid: -1, grp: 0, z: 0, deep: false, jailT: 0, jailS: 0, jailKind: undefined, mv: false, st: 'idle', t: 0, quest: 0, migrateTo: 0, debt: null, plot: undefined, foe: 0, exped: -1, exile: false, exileFrom: undefined, outlaw: false, guardian: undefined, berserk: 0 };
function crossGate(g, party, kind, k, s) {
  const here = currentWorld(), farEnd = gateFar(g, G.worldId), there = atlasWorld(farEnd.w);
  if (!there || !party.length) return;
  const L = G.lineages[party[0].lin];
  const pack = [];
  for (const p of party) {
    story(p, '🌀', `Stepped through the gate into the world of ${there.name}${kind === 'colonists' ? ', to found a colony on the other side' : ''}.`);
    if (p.sid >= 0) setHome(p, -1);
    if (p.grp) { const gr = G.groups.get(p.grp); if (gr) gr.members = gr.members.filter(id => id !== p.id); }
    const c = structuredClone(p);
    killUnit(p);   // gone from this world, not dead
    pack.push(c);
  }
  g.crossed += party.length;
  there.inbox.push({ gate: g.id, kind, people: pack, lineage: L ? structuredClone(L) : null, y: year(),
    origin: { world: here.name, wid: here.id, kid: k ? k.id : -1, kname: k ? kName(k) : null, base: k ? k.base : null, gov: k ? k.gov : null, tech: k ? k.tech : 0, city: s ? s.name : null } });
  if (kind === 'colonists' && k) {
    logEvent('colony', `${party.length} colonists from ${sName(s)} stepped through the gate to the world of <b>${esc(there.name)}</b>.`, g.ends[0].x, g.ends[0].y, true);
    annal(k, 'colony', `Sent ${party.length} colonists from ${who(s)} through the gate to the world of ${there.name}.`);
  }
}
// each year: wanderers drift through, nearby realms send colonists, and knowledge leaks across
function gatesYear() {
  const here = currentWorld();
  if (here && here.inbox.length) receiveTravelers();
  if (!law('gates', true)) return;
  for (const g of gatesHere()) {
    const e = gateEnd(g, G.worldId), there = atlasWorld(gateFar(g, G.worldId).w); if (!there) continue;
    // the homeless, the exiled and the curious
    const drifters = G.units.filter(u => u.kind === 'person' && !u.dead && u.sid < 0 && !u.grp && isAdult(u) && !u.hermit && (u.x - e.x) ** 2 + (u.y - e.y) ** 2 < 25 * 25 && chance(0.08));
    for (const u of drifters.slice(0, 6)) crossGate(g, [u], 'wanderer', null, null);
    // colonists from the nearest town that can spare them
    let best = null, bd = 30 * 30;
    for (const s of G.settlements) { const d = (s.x - e.x) ** 2 + (s.y - e.y) ** 2; if (d < bd && s.pop >= 30) { bd = d; best = s; } }
    if (best && chance(0.05)) {
      const k = G.kMap.get(best.kid);
      const go = shuffle(best.people.filter(p => isAdult(p) && !p.grp && !p.jailT && p.job !== 'leader' && ageY(p) < 45)).slice(0, randi(5, 10));
      if (k && k.era >= 1 && go.length >= 4) crossGate(g, go, 'colonists', k, best);
    }
    // traders and scholars carry ideas between the worlds
    const theirTop = there.G.curTopEra || 0;
    for (const k of G.kingdoms) {
      const c = G.sMap.get(k.capital); if (!c || (c.x - e.x) ** 2 + (c.y - e.y) ** 2 > 40 * 40) continue;
      k.sci = (k.sci || 0) + 6 + Math.max(0, theirTop - k.era) * 25;
    }
  }
}
// people waiting at this world's gates step out (each year, and when you visit)
function receiveTravelers() {
  const w = currentWorld(); if (!w || !w.inbox.length) return 0;
  let n = 0;
  for (const party of w.inbox) {
    const g = ATLAS.gates.find(x => x.id === party.gate); if (!g) continue;
    const e = gateEnd(g, w.id); if (!e) continue;
    // their people join this world's family tree of peoples
    let lin = 0;
    if (party.lineage) {
      const L = party.lineage;
      lin = G.lineages.findIndex(o => o.name === L.name && o.base === L.base);
      if (lin < 0) { lin = G.lineages.length; G.lineages.push(L); }
    }
    const idMap = new Map(), people = [];
    for (const c of party.people) {
      const old = c.id;
      Object.assign(c, CROSS_RESET);
      c.dead = false; c.lin = lin; c.arts = []; c.x = e.x + 0.5 + rand(-1, 1); c.y = e.y + 0.5 + rand(-1, 1); c.px = c.x; c.py = c.y; c.tx = c.x; c.ty = c.y;
      addUnit(c);
      idMap.set(old, c.id); people.push(c);
    }
    // relationships survive only among those who came through together
    const map = id => idMap.get(id) || 0;
    for (const c of people) {
      c.lover = map(c.lover); c.friend = map(c.friend); c.rival = map(c.rival); c.mentor = map(c.mentor); c.affair = map(c.affair); c.mom = map(c.mom); c.dad = map(c.dad);
      if (c.foes) c.foes = c.foes.map(map).filter(Boolean);
      if (c.rel) { const r = {}; for (const id in c.rel) { const m = map(+id); if (m) r[m] = c.rel[id]; } c.rel = r; }
      story(c, '🌅', `Stepped out of the gate under the strange sky of ${w.name}.`);
      recalcStats(c);
    }
    n += people.length;
    const O = party.origin;
    // later parties from the same realm join the colony it already has in this world
    if (!G.colonyOf) G.colonyOf = {};
    const ck = O.kid >= 0 ? O.wid + ':' + O.kid : null;
    const colony = ck ? G.kMap.get(G.colonyOf[ck]) : null;
    if (party.kind === 'colonists' && colony && colony.alive && colony.sids.length) {
      const home = colony.sids.map(id => G.sMap.get(id)).filter(Boolean).sort((a, b) => (a.pop - a.housing) - (b.pop - b.housing))[0];
      for (const c of people) { c.kid = colony.id; c.migrateTo = home.id; }
      annal(colony, 'colony', `${people.length} more settlers came through the gate from ${O.kname || 'the old country'} to ${who(home)}.`);
      continue;
    }
    if (party.kind === 'colonists' && people.length >= 4) {
      const i = nearestTile(e.x, e.y, 14, j => buildable(j) && G.ownS[j] < 0 && !G.bType[j] && walkable(j));
      if (i >= 0) {
        const kopts = { tech: O.tech || 0, base: O.base || undefined, origin: { how: 'gate' } };
        if (O.gov !== null && GOVS[O.gov]) kopts.gov = O.gov;
        const s = foundSettlement(i % G.W, (i / G.W) | 0, -1, lin, people, { name: O.city ? 'New ' + O.city : undefined, kopts });
        const k = G.kMap.get(s.kid);
        if (ck) G.colonyOf[ck] = k.id;
        annal(k, 'found', `Colonists from ${O.kname || 'another world'} came through the gate from the world of ${O.world} and founded ${who(s)}.`);
        logEvent('colony', `Colonists from the world of <b>${esc(O.world)}</b> came through the gate and founded ${sName(s)}, carrying the knowledge of the ${ERAS[eraFor(O.tech || 0)].n}.`, s.x, s.y, true);
        continue;
      }
    }
    logEvent('colony', `${people.length > 1 ? people.length + ' travelers' : 'A traveler'} from the world of <b>${esc(O.world)}</b> stepped out of the gate.`, e.x, e.y, people.length >= 3);
  }
  w.inbox = [];
  G.dirtyTerritory = true;
  return n;
}
