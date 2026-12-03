'use strict';
/* ============================================================
   YAN BOX — the underground: a second layer of rock beneath the
   map. Mines become real tunnels that follow ore seams deeper;
   natural caverns hide richer deposits and things better left
   asleep; mountain peoples carve halls, forges, granaries and
   shrines below their towns.
   ============================================================ */
const UG = { ROCK: 0, TUNNEL: 1, CAVE: 2, WATER: 3, MAGMA: 4 };
const UGB = { NONE: 0, HALL: 1, FORGE: 2, GRANARY: 3, SHRINE: 4 };
const UGB_INFO = [null,
  { n: 'Delving hall', d: 'Homes carved into the living rock' },
  { n: 'Deep forge', d: 'Artisans work a third faster beside the deep fires' },
  { n: 'Cold granary', d: 'Food keeps for longer in the cool dark' },
  { n: 'Deep shrine', d: 'Faith grows in the quiet below' },
];
const DELVERS = new Set(['durrock']);    // peoples born to dig
const underOn = () => law('underground', true);

// The levels of rock under the map. The first lies just below the surface. Each deeper one is
// harder to cut, so it needs better picks (a town's toolQ, see GRADES) and a discovery to reach,
// and holds richer seams (uranium and orichalcum only lie this deep), more magma and worse things.
// Starting values, to be checked with tools/sim-check.js: realms should reach the deep rock around
// the Classical age and the abyss around the Industrial age.
const UG_LEVELS = [
  { n: 'Underground', hard: 0, grade: 0, tech: null, cave: 0.8, water: -0.35, lair: 0.012, rocky: [1.4, 0.6], amt: 2, yield: 1, collapse: 1 },
  { n: 'Deep rock', hard: 5, grade: 3, tech: 'Engineering', cave: 0.78, water: -0.5, lair: 0.02, rocky: [1.2, 0.6], amt: 3, yield: 1.4, collapse: 1.3 },
  { n: 'Abyss', hard: 8, grade: 4, tech: 'Metallurgy', cave: 0.76, water: -0.7, lair: 0.035, rocky: [1, 1], amt: 4, yield: 1.8, collapse: 1.6 },
];
const UG_SINK_AT = 25;    // tunnels a town needs on one level before it sinks a shaft to the next
// a town's digging on one level: its tunnels, the seams reached, the rock being cut, and where its shaft comes down
const newDig = () => ({ list: [], seams: [], face: -1, prog: 0, entry: -1 });

function underNewWorld() {
  const N = G.N, W = G.W, H = G.H;
  G.ugLv = UG_LEVELS.map(() => ({ ug: new Uint8Array(N), dep: new Uint8Array(N), amt: new Uint16Array(N), own: new Int32Array(N).fill(-1), seen: new Uint8Array(N), lair: new Uint8Array(N) }));
  // the first level keeps its older names, which the renderer and inspector use
  const L0 = G.ugLv[0];
  G.ug = L0.ug; G.ugDep = L0.dep; G.ugAmt = L0.amt; G.ugOwn = L0.own; G.ugSeen = L0.seen; G.ugLair = L0.lair;
  G.ugB = new Uint8Array(N);
  G.ugDirty = true; G.ugTunnels = 0; G.ugDeepest = 0;
  const asp = H / W, rich = law('richness', 1);
  for (let l = 0; l < UG_LEVELS.length; l++) {
    const Lv = UG_LEVELS[l], A = G.ugLv[l];
    const P = new Perlin(G.seed + 909 + l * 101), P2 = new Perlin(G.seed + 919 + l * 101);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, t = G.tile[i];
      if (isSeaT(t)) continue;                 // under the sea: solid, and nobody digs there
      const nx = x / W, ny = y / H;
      const cave = P.ridged(nx * 9, ny * 9 * asp, 3);
      const mt = t === T.MOUNTAIN || t === T.PEAK;
      if (cave > Lv.cave) {
        A.ug[i] = P2.noise(nx * 14, ny * 14 * asp) < Lv.water ? UG.WATER : UG.CAVE;
        if (A.ug[i] === UG.CAVE && chance(Lv.lair)) A.lair[i] = 1;
      } else {
        // fire lies under the mountains near the top, and almost anywhere in the abyss
        const m = P2.noise(nx * 6 + 3, ny * 6 * asp);
        if (l === 0 ? mt && m > 0.5 : l === 1 ? (mt || t === T.HILLS) && m > 0.35 : m > 0.25) A.ug[i] = UG.MAGMA;
      }
      // deep seams are richer, and are found even under the plains
      if (A.ug[i] === UG.ROCK || A.ug[i] === UG.CAVE) {
        const rocky = isRockyT(t);
        for (let d = 1; d < DEPOSITS.length; d++) {
          if (A.dep[i]) break;
          const D = DEPOSITS[d], f = D.lv[l + 1];
          if (!f) continue;
          if (!chance(D.per * f * (rocky ? Lv.rocky[0] : Lv.rocky[1]) * rich)) continue;
          // like the seams near the surface, a deep seam wanders a few tiles through the rock
          let sx = x, sy = y;
          for (let n = randi(2, 5); n > 0; n--) {
            if (inb(sx, sy)) {
              const j = sy * W + sx;
              if (!A.dep[j] && !isSeaT(G.tile[j]) && (A.ug[j] === UG.ROCK || A.ug[j] === UG.CAVE)) { A.dep[j] = d; A.amt[j] = Math.min(65000, Math.round(randi(D.amt[0], D.amt[1]) * Lv.amt)); }
            }
            sx += randi(-1, 1); sy += randi(-1, 1);
          }
        }
      }
    }
  }
}

/* ---------- shafts and digging ---------- */
// a town's shaft is the mouth of its mine
function shaftOf(s) {
  const st = s.ugLv[0];
  if (s.shaft >= 0 && G.bType[s.shaft] === BT.MINE && G.bOwn[s.shaft] === s.id) return s.shaft;
  s.shaft = -1;
  if (!s.cnt[BT.MINE]) return -1;
  for (const i of s.tiles) if (G.bType[i] === BT.MINE && G.bOwn[i] === s.id) {
    s.shaft = i;
    if (G.ug[i] !== UG.TUNNEL) { G.ug[i] = UG.TUNNEL; G.ugOwn[i] = s.id; st.list.push(i); G.ugDirty = true; revealAround(i, G.ugLv[0]); }
    return i;
  }
  return -1;
}
function canDelve(s, k) { return underOn() && (k.era >= 1 || DELVERS.has(G.lineages[s.lin].base)); }
// whether the town's miners can cut new rock on a level: the first needs nothing, deeper ones need
// the discovery, and picks of good enough metal in the stores
function canCut(s, k, l) {
  if (!l) return true;
  const Lv = UG_LEVELS[l];
  return hasTech(k, Lv.tech) && s.goods.tools >= 1 && s.toolQ >= Lv.grade - 0.3;
}
function revealAround(i, A) {
  const seen = (A || G.ugLv[0]).seen;
  const x = i % G.W, y = (i / G.W) | 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (inb(xx, yy)) seen[yy * G.W + xx] = 1; }
}
// called when a miner picks a day's work: some days are spent below
function goesDeep(u, s, k) {
  if (u.job !== 'miner' || !canDelve(s, k)) return -1;
  const sh = shaftOf(s); if (sh < 0) return -1;
  const dwarf = DELVERS.has(G.lineages[s.lin].base);
  // a shaft sunk through the plain has nothing to dig at the top: its miners nearly always go down
  return chance(dwarf ? 0.65 : !isRockyT(G.tile[sh]) ? 0.85 : 0.4) ? sh : -1;
}
// at the shaft: climb down to the dig face of one of the town's levels (shown on the underground view);
// the deeper levels a town has opened draw more of its miners down
function descend(u, s) {
  let l = 0;
  for (let d = UG_LEVELS.length - 1; d > 0; d--) if (s.ugLv[d].list.length && chance(0.45)) { l = d; break; }
  const st = s.ugLv[l]; if (!st.list.length) return;
  const face = st.face >= 0 ? st.face : st.list[st.list.length - 1];
  u.z = -1 - l; u.x = (face % G.W) + 0.5 + rand(-0.3, 0.3); u.y = ((face / G.W) | 0) + 0.5 + rand(-0.3, 0.3); u.px = u.x; u.py = u.y;
}
function ascend(u, s) {
  u.z = 0; u.deep = false;
  const sh = s.shaft >= 0 ? s.shaft : idx(s.x, s.y);
  u.x = (sh % G.W) + 0.5; u.y = ((sh / G.W) | 0) + 0.5; u.px = u.x; u.py = u.y;
}
// the next rock to cut: beside the town's tunnels on that level, drawn toward seams the miners can see
function pickFace(s, l) {
  const A = G.ugLv[l], st = s.ugLv[l], list = st.list; if (!list.length) return -1;
  let best = -1, bs = -1e9;
  const sh = l === 0 ? (s.shaft >= 0 ? s.shaft : list[0]) : (st.entry >= 0 ? st.entry : list[0]);
  const sx = sh % G.W, sy = (sh / G.W) | 0;
  for (let t = 0; t < 32; t++) {
    const i = list[t < 6 ? list.length - 1 - t : randi(0, list.length - 1)]; if (i === undefined || i < 0) continue;
    const x = i % G.W, y = (i / G.W) | 0;
    for (const [dx, dy] of DIRS4) {
      const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue;
      const j = yy * G.W + xx;
      if (A.ug[j] !== UG.ROCK || isSeaT(G.tile[j])) continue;
      // keep tunnels one tile wide: rock already touching two passages is left standing
      let open = 0;
      for (const [ex, ey] of DIRS4) { const qx = xx + ex, qy = yy + ey; if (inb(qx, qy) && A.ug[qy * G.W + qx] === UG.TUNNEL) open++; }
      if (open > 1) continue;
      let sc = rand(0, 3) - Math.hypot(xx - sx, yy - sy) * 0.03 + (t < 6 ? 1.5 : 0);
      if (A.dep[j] && A.seen[j]) sc += 8 + DEPOSITS[A.dep[j]].value * 2;
      if (sc > bs) { bs = sc; best = j; }
    }
  }
  return best;
}
// how much work a tile of rock takes: on the first level it depends on the ground above
function hardness(j, l) {
  if (l) return UG_LEVELS[l].hard;
  const t = G.tile[j]; return t === T.PEAK || t === T.MOUNTAIN ? 3 : t === T.HILLS ? 2 : 1.2;
}
// a working shift below: dig the tunnel on, or work a seam already reached
function underWork(u, s, k, work) {
  const l = clamp(-1 - u.z, 0, UG_LEVELS.length - 1), A = G.ugLv[l], st = s.ugLv[l];
  if (!st.list.length) return;
  if (st.seams.length && chance(0.55)) { workSeam(u, s, k, work, l); return; }
  // picks too poor for this rock: work what is already open, or just haul out spoil
  if (!canCut(s, k, l)) { if (st.seams.length) workSeam(u, s, k, work, l); else s.stone += work * 0.4; return; }
  if (st.face < 0 || A.ug[st.face] !== UG.ROCK) { st.face = pickFace(s, l); st.prog = 0; }
  const j = st.face; if (j < 0) return;
  const dwarf = DELVERS.has(G.lineages[s.lin].base);
  // better picks cut faster: flint 0.9, copper 1, iron 1.1, steel 1.2
  st.prog += work * (dwarf ? 1.6 : 1) * (hasTech(k, 'Engineering') ? 1.3 : 1) * (k.era >= 7 ? 1.6 : 1) * (0.8 + 0.1 * Math.min(4, s.toolQ));
  s.stone += work * 0.8;
  if (st.prog < hardness(j, l)) return;
  // the rock gives way
  st.prog = 0; st.face = -1;
  A.ug[j] = UG.TUNNEL; A.own[j] = s.id; st.list.push(j); G.ugTunnels++; G.ugDirty = true;
  revealAround(j, A);
  if (A.dep[j]) { st.seams.push(j); if (!did(u, 'seam') && once(u, 'seam')) story(u, '⛏️', `Broke through into a deep seam of ${DEPOSITS[A.dep[j]].n.toLowerCase()} far below ${who(s)}.`); }
  // what lies beyond the rock
  const x = j % G.W, y = (j / G.W) | 0;
  for (const [dx, dy] of DIRS4) {
    const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue;
    const n = yy * G.W + xx, t = A.ug[n];
    if (t === UG.CAVE) { openCavern(n, s, k, u, l); break; }
    if (t === UG.MAGMA && chance(0.35)) { underDisaster(s, k, u, 'magma', -1, l); return; }
    if (t === UG.WATER && chance(0.3)) { underDisaster(s, k, u, 'flood', -1, l); return; }
  }
  // cave-ins, rarer once engineers shore up the tunnels, more common the deeper they go
  if (chance(0.006 * UG_LEVELS[l].collapse * (hardness(j, l) < 2 ? 2 : 1) * (hasTech(k, 'Engineering') ? 0.35 : 1))) underDisaster(s, k, u, 'collapse', j, l);
}
function workSeam(u, s, k, work, l) {
  const A = G.ugLv[l], st = s.ugLv[l];
  const j = pick(st.seams);
  const type = A.dep[j];
  if (!type) { st.seams = st.seams.filter(x => x !== j); return; }
  if (!canMine(k, type)) { s.stone += work * 0.6; return; }
  const D = DEPOSITS[type];
  const amt = Math.min(A.amt[j], Math.max(1, Math.round(work * 6 * UG_LEVELS[l].yield)));
  if (finite()) A.amt[j] -= amt;
  G.mined[D.k] = (G.mined[D.k] || 0) + amt;
  if (type === DEP.GOLD) { if (law('gold', true)) s.gold += amt * 0.5; }
  else s.ore[D.k] = Math.min(60 + s.pop, s.ore[D.k] + amt);
  if (!k.struck) k.struck = {};
  if (!k.struck[D.k]) { k.struck[D.k] = year(); annal(k, 'life', `Delvers beneath ${who(s)} struck ${D.n.toLowerCase()} deep in the rock.`); }
  if (finite() && A.amt[j] <= 0) { A.dep[j] = 0; st.seams = st.seams.filter(x => x !== j); G.ugDirty = true; story(u, '🪨', `Followed the deep ${D.n.toLowerCase()} seam to its end.`); }
}
// breaking into a natural cavern: the whole cave system comes into view, and whatever sleeps there wakes
function openCavern(start, s, k, u, l) {
  const A = G.ugLv[l], st = s.ugLv[l];
  const q = [start]; const seen = new Set([start]); let lair = -1, n = 0;
  while (q.length && n < 600) {
    const i = q.pop(); n++;
    A.seen[i] = 1; if (A.lair[i]) lair = i;
    const x = i % G.W, y = (i / G.W) | 0;
    for (const [dx, dy] of DIRS4) { const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue; const j = yy * G.W + xx; if (!seen.has(j) && (A.ug[j] === UG.CAVE || A.ug[j] === UG.WATER)) { seen.add(j); q.push(j); } }
  }
  G.ugDirty = true;
  // the cavern counts as part of the town's delvings from now on
  for (const i of seen) if (A.ug[i] === UG.CAVE && A.own[i] < 0) { A.own[i] = s.id; st.list.push(i); if (A.dep[i]) st.seams.push(i); }
  story(u, '🕳️', `Broke through into a vast cavern ${l ? 'in the ' + UG_LEVELS[l].n.toLowerCase() : ''} beneath ${who(s)}. Lanterns could not reach the far wall.`);
  if (n > 40) annal(k, 'life', `Miners of ${who(s)} broke into a great cavern ${l ? 'in the ' + UG_LEVELS[l].n.toLowerCase() : 'under the earth'}.`);
  if (lair >= 0 && law('monsters', true)) {
    A.lair[lair] = 0;
    const type = chance(0.5) ? 'titan' : 'wyrm';
    const sh = s.shaft >= 0 ? s.shaft : idx(s.x, s.y);
    const m = spawnMonster(type, (sh % G.W) + 0.5, ((sh / G.W) | 0) + 0.5, false);
    logEvent('monster', `The miners of ${sName(s)} dug too deep. ${esc(m.name)}, a ${MONSTERS[type].n.toLowerCase()}, climbed out of the dark.`, s.x, s.y, true);
    annal(k, 'disaster', `Deep beneath ${who(s)}, the miners woke ${esc(m.name)}.`);
  }
}
function underDisaster(s, k, u, kind, j, l) {
  l = l || 0;
  const A = G.ugLv[l], st = s.ugLv[l], z = -1 - l;
  const below = s.people.filter(p => p.z === z && !p.dead);
  const victims = below.filter(() => chance(kind === 'collapse' ? 0.35 : 0.5));
  if (u && !victims.includes(u) && chance(0.5)) victims.push(u);
  const how = kind === 'magma' ? 'when the tunnel broke into a river of fire' : kind === 'flood' ? 'when black water burst into the tunnels' : 'in a cave-in';
  for (const p of victims) { if (p.traits.includes('lucky') && chance(0.6)) { story(p, '🍀', `Crawled out of the ${kind === 'collapse' ? 'rubble' : 'deep'} alive. Nobody else could believe it either.`); continue; } p.z = 0; killPerson(p, `deep below ${s.name}, ${how}`); }
  if (kind === 'collapse' && j >= 0 && j !== st.entry && j !== s.shaft) { A.ug[j] = UG.ROCK; A.own[j] = -1; st.list = st.list.filter(x => x !== j); st.seams = st.seams.filter(x => x !== j); }
  if (kind === 'flood') st.face = -1;
  G.ugDirty = true;
  const dead = victims.filter(p => p.dead).length;
  if (dead) {
    logEvent('disaster', `${dead > 1 ? dead + ' miners' : 'A miner'} died deep below ${sName(s)} ${how}.`, s.x, s.y, dead >= 3);
    if (dead >= 3) annal(k, 'disaster', `${dead} miners died beneath ${who(s)} ${how}.`);
    for (const p of s.people) if (chance(0.3)) remember(p, -10, 'The mine took good people today.');
  }
}
// sinking a shaft to the next level down, once the town has enough tunnels above and the picks and
// know-how to cut deeper rock. The shaft drops from a tunnel above into rock that isn't fire or water.
function sinkShaft(s, k) {
  for (let l = 1; l < UG_LEVELS.length; l++) {
    const st = s.ugLv[l]; if (st.list.length) continue;
    const up = s.ugLv[l - 1];
    if (up.list.length < UG_SINK_AT || !canCut(s, k, l) || s.stone < 20 || !chance(0.3)) return;
    const A = G.ugLv[l];
    for (let t = 0; t < 12; t++) {
      const i = up.list[randi(0, up.list.length - 1)];
      if (A.ug[i] === UG.MAGMA || A.ug[i] === UG.WATER || isSeaT(G.tile[i]) || A.own[i] >= 0) continue;
      const cave = A.ug[i] === UG.CAVE;
      if (!cave) A.ug[i] = UG.TUNNEL;
      A.own[i] = s.id; st.list.push(i); st.entry = i; if (A.dep[i]) st.seams.push(i);
      revealAround(i, A); s.stone -= 20; s.goods.tools = Math.max(0, s.goods.tools - 1); G.ugDirty = true;
      const name = UG_LEVELS[l].n.toLowerCase();
      annal(k, 'life', `Miners of ${who(s)} sank a shaft into the ${name}.`);
      if (l > (G.ugDeepest || 0)) {
        G.ugDeepest = l;
        logEvent('era', `⛏️ Miners of ${sName(s)} broke into the ${name}, deeper than anyone had dug before.`, s.x, s.y, true);
      }
      return;
    }
    return;
  }
}

/* ---------- delvings: rooms carved below the town ---------- */
function underYear(s, k) {
  if (!s.ugLv || !underOn()) return;
  sinkShaft(s, k);
  const list = s.ugLv[0].list;
  if (list.length < 10 || !(DELVERS.has(G.lineages[s.lin].base) || hasTech(k, 'Engineering'))) return;
  if (!chance(DELVERS.has(G.lineages[s.lin].base) ? 0.5 : 0.2)) return;
  const want = s.pop > s.housing - 2 ? UGB.HALL
    : !s.ugB[UGB.FORGE] && s.people.filter(p => p.job === 'artisan').length >= 2 ? UGB.FORGE
    : !s.ugB[UGB.GRANARY] && s.pop >= 20 ? UGB.GRANARY
    : !s.ugB[UGB.SHRINE] && s.cnt[BT.TEMPLE] ? UGB.SHRINE
    : s.ugB[UGB.HALL] < list.length / 8 ? UGB.HALL : 0;
  if (!want) return;
  if (s.stone < 10) return;
  for (let t = 0; t < 12; t++) {
    const i = list[randi(0, list.length - 1)];
    if (i === s.shaft || G.ugB[i] || G.ugDep[i] || G.ug[i] !== UG.TUNNEL) continue;
    G.ugB[i] = want; s.ugB[want]++; s.stone -= 10; G.ugDirty = true;
    if (s.ugB[want] === 1 || want !== UGB.HALL) annal(k, 'city', `Carved ${want === UGB.HALL ? 'the first delving hall' : 'a ' + UGB_INFO[want].n.toLowerCase()} beneath ${who(s)}.`);
    return;
  }
}
// when a town is lost, its delvings go dark with it
function underForget(s) {
  if (!G.ugLv || !s.ugLv) return;
  for (let l = 0; l < UG_LEVELS.length; l++) {
    const A = G.ugLv[l];
    for (const i of s.ugLv[l].list) { if (A.own[i] === s.id) A.own[i] = -1; if (!l) G.ugB[i] = 0; }
  }
  G.ugDirty = true;
}
const ugHousing = (s, c) => s.ugB ? s.ugB[UGB.HALL] * c * 2 : 0;

// one line of underground numbers for tools/sim-check.js
function simCheckUnder() {
  if (!G.ug) return '';
  let delving = 0, halls = 0, below = 0;
  const deep = UG_LEVELS.map(() => 0);
  for (const s of G.settlements) if (s.ugLv) { if (s.ugLv[0].list.length > 1) delving++; halls += s.ugB[UGB.HALL]; for (let l = 1; l < UG_LEVELS.length; l++) if (s.ugLv[l].list.length) deep[l]++; }
  for (const u of G.units) if (u.z < 0 && !u.dead) below++;
  return `  tunnels ${G.ugTunnels} delving-towns ${delving} halls ${halls} below ${below} deep-towns ${deep.slice(1).join('/')}`;
}
