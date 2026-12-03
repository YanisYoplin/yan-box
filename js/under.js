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

function underNewWorld() {
  const N = G.N, W = G.W, H = G.H;
  G.ug = new Uint8Array(N); G.ugDep = new Uint8Array(N); G.ugAmt = new Uint16Array(N);
  G.ugB = new Uint8Array(N); G.ugOwn = new Int32Array(N).fill(-1); G.ugSeen = new Uint8Array(N); G.ugLair = new Uint8Array(N);
  G.ugDirty = true; G.ugTunnels = 0;
  const P = new Perlin(G.seed + 909), P2 = new Perlin(G.seed + 919);
  const asp = H / W;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (isSeaT(G.tile[i])) continue;                 // under the sea: solid, and nobody digs there
    const nx = x / W, ny = y / H;
    const cave = P.ridged(nx * 9, ny * 9 * asp, 3);
    if (cave > 0.8) {
      G.ug[i] = P2.noise(nx * 14, ny * 14 * asp) < -0.35 ? UG.WATER : UG.CAVE;
      if (G.ug[i] === UG.CAVE && chance(0.012)) G.ugLair[i] = 1;
    } else if ((G.tile[i] === T.MOUNTAIN || G.tile[i] === T.PEAK) && P2.noise(nx * 6 + 3, ny * 6 * asp) > 0.5) G.ug[i] = UG.MAGMA;
    // deep seams are richer, and are found even under the plains
    if (G.ug[i] === UG.ROCK || G.ug[i] === UG.CAVE) {
      const rocky = isRockyT(G.tile[i]);
      for (let d = 1; d < DEPOSITS.length; d++) {
        if (G.ugDep[i]) break;
        const D = DEPOSITS[d];
        if (chance(D.per * (rocky ? 1.4 : 0.35) * law('richness', 1))) { G.ugDep[i] = d; G.ugAmt[i] = Math.min(65000, Math.round(randi(D.amt[0], D.amt[1]) * 2)); }
      }
    }
  }
}

/* ---------- shafts and digging ---------- */
// a town's shaft is the mouth of its mine
function shaftOf(s) {
  if (s.shaft >= 0 && G.bType[s.shaft] === BT.MINE && G.bOwn[s.shaft] === s.id) return s.shaft;
  s.shaft = -1;
  if (!s.cnt[BT.MINE]) return -1;
  for (const i of s.tiles) if (G.bType[i] === BT.MINE && G.bOwn[i] === s.id) {
    s.shaft = i;
    if (G.ug[i] !== UG.TUNNEL) { G.ug[i] = UG.TUNNEL; G.ugOwn[i] = s.id; s.ugList.push(i); G.ugDirty = true; revealAround(i); }
    return i;
  }
  return -1;
}
function canDelve(s, k) { return underOn() && (k.era >= 1 || DELVERS.has(G.lineages[s.lin].base)); }
function revealAround(i) {
  const x = i % G.W, y = (i / G.W) | 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (inb(xx, yy)) G.ugSeen[yy * G.W + xx] = 1; }
}
// called when a miner picks a day's work: some days are spent below
function goesDeep(u, s, k) {
  if (u.job !== 'miner' || !canDelve(s, k)) return -1;
  const sh = shaftOf(s); if (sh < 0) return -1;
  const dwarf = DELVERS.has(G.lineages[s.lin].base);
  return chance(dwarf ? 0.65 : 0.4) ? sh : -1;
}
// at the shaft: climb down to the dig face (shown on the underground view)
function descend(u, s) {
  const list = s.ugList; if (!list.length) return;
  const face = s.ugFace >= 0 ? s.ugFace : list[list.length - 1];
  u.z = -1; u.x = (face % G.W) + 0.5 + rand(-0.3, 0.3); u.y = ((face / G.W) | 0) + 0.5 + rand(-0.3, 0.3); u.px = u.x; u.py = u.y;
}
function ascend(u, s) {
  u.z = 0; u.deep = false;
  const sh = s.shaft >= 0 ? s.shaft : idx(s.x, s.y);
  u.x = (sh % G.W) + 0.5; u.y = ((sh / G.W) | 0) + 0.5; u.px = u.x; u.py = u.y;
}
// the next rock to cut: beside the town's tunnels, drawn toward seams the miners can see
function pickFace(s) {
  const list = s.ugList; if (!list.length) return -1;
  let best = -1, bs = -1e9;
  const sh = s.shaft >= 0 ? s.shaft : list[0];
  const sx = sh % G.W, sy = (sh / G.W) | 0;
  for (let t = 0; t < 32; t++) {
    const i = list[t < 6 ? list.length - 1 - t : randi(0, list.length - 1)]; if (i === undefined || i < 0) continue;
    const x = i % G.W, y = (i / G.W) | 0;
    for (const [dx, dy] of DIRS4) {
      const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue;
      const j = yy * G.W + xx;
      if (G.ug[j] !== UG.ROCK || isSeaT(G.tile[j])) continue;
      // keep tunnels one tile wide: rock already touching two passages is left standing
      let open = 0;
      for (const [ex, ey] of DIRS4) { const qx = xx + ex, qy = yy + ey; if (inb(qx, qy) && G.ug[qy * G.W + qx] === UG.TUNNEL) open++; }
      if (open > 1) continue;
      let sc = rand(0, 3) - Math.hypot(xx - sx, yy - sy) * 0.03 + (t < 6 ? 1.5 : 0);
      if (G.ugDep[j] && G.ugSeen[j]) sc += 8 + DEPOSITS[G.ugDep[j]].value * 2;
      if (sc > bs) { bs = sc; best = j; }
    }
  }
  return best;
}
function hardness(j) { const t = G.tile[j]; return t === T.PEAK || t === T.MOUNTAIN ? 3 : t === T.HILLS ? 2 : 1.2; }
// a working shift below: dig the tunnel on, or work a seam already reached
function underWork(u, s, k, work) {
  if (!s.ugList.length) return;
  if (s.ugSeams.length && chance(0.55)) { workSeam(u, s, k, work); return; }
  if (s.ugFace < 0 || G.ug[s.ugFace] !== UG.ROCK) { s.ugFace = pickFace(s); s.ugProg = 0; }
  const j = s.ugFace; if (j < 0) return;
  const dwarf = DELVERS.has(G.lineages[s.lin].base);
  s.ugProg += work * (dwarf ? 1.6 : 1) * (hasTech(k, 'Engineering') ? 1.3 : 1) * (k.era >= 7 ? 1.6 : 1);
  s.stone += work * 0.8;
  if (s.ugProg < hardness(j)) return;
  // the rock gives way
  s.ugProg = 0; s.ugFace = -1;
  G.ug[j] = UG.TUNNEL; G.ugOwn[j] = s.id; s.ugList.push(j); G.ugTunnels++; G.ugDirty = true;
  revealAround(j);
  if (G.ugDep[j]) { s.ugSeams.push(j); if (!did(u, 'seam') && once(u, 'seam')) story(u, '⛏️', `Broke through into a deep seam of ${DEPOSITS[G.ugDep[j]].n.toLowerCase()} far below ${who(s)}.`); }
  // what lies beyond the rock
  const x = j % G.W, y = (j / G.W) | 0;
  for (const [dx, dy] of DIRS4) {
    const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue;
    const n = yy * G.W + xx, t = G.ug[n];
    if (t === UG.CAVE) { openCavern(n, s, k, u); break; }
    if (t === UG.MAGMA && chance(0.35)) { underDisaster(s, k, u, 'magma'); return; }
    if (t === UG.WATER && chance(0.3)) { underDisaster(s, k, u, 'flood'); return; }
  }
  // cave-ins, rarer once engineers shore up the tunnels
  if (chance(0.006 * (hardness(j) < 2 ? 2 : 1) * (hasTech(k, 'Engineering') ? 0.35 : 1))) underDisaster(s, k, u, 'collapse', j);
}
function workSeam(u, s, k, work) {
  const j = pick(s.ugSeams);
  const type = G.ugDep[j];
  if (!type) { s.ugSeams = s.ugSeams.filter(x => x !== j); return; }
  if (!canMine(k, type)) { s.stone += work * 0.6; return; }
  const D = DEPOSITS[type];
  const amt = Math.min(G.ugAmt[j], Math.max(1, Math.round(work * 6)));
  if (finite()) G.ugAmt[j] -= amt;
  G.mined[D.k] = (G.mined[D.k] || 0) + amt;
  if (type === DEP.GOLD) { if (law('gold', true)) s.gold += amt * 0.5; }
  else s.ore[D.k] = Math.min(60 + s.pop, s.ore[D.k] + amt);
  if (!k.struck) k.struck = {};
  if (!k.struck[D.k]) { k.struck[D.k] = year(); annal(k, 'life', `Delvers beneath ${who(s)} struck ${D.n.toLowerCase()} deep in the rock.`); }
  if (finite() && G.ugAmt[j] <= 0) { G.ugDep[j] = 0; s.ugSeams = s.ugSeams.filter(x => x !== j); G.ugDirty = true; story(u, '🪨', `Followed the deep ${D.n.toLowerCase()} seam to its end.`); }
}
// breaking into a natural cavern: the whole cave system comes into view, and whatever sleeps there wakes
function openCavern(start, s, k, u) {
  const q = [start]; const seen = new Set([start]); let lair = -1, n = 0;
  while (q.length && n < 600) {
    const i = q.pop(); n++;
    G.ugSeen[i] = 1; if (G.ugLair[i]) lair = i;
    const x = i % G.W, y = (i / G.W) | 0;
    for (const [dx, dy] of DIRS4) { const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue; const j = yy * G.W + xx; if (!seen.has(j) && (G.ug[j] === UG.CAVE || G.ug[j] === UG.WATER)) { seen.add(j); q.push(j); } }
  }
  G.ugDirty = true;
  // the cavern counts as part of the town's delvings from now on
  for (const i of seen) if (G.ug[i] === UG.CAVE && G.ugOwn[i] < 0) { G.ugOwn[i] = s.id; s.ugList.push(i); if (G.ugDep[i]) s.ugSeams.push(i); }
  story(u, '🕳️', `Broke through into a vast cavern beneath ${who(s)}. Lanterns could not reach the far wall.`);
  if (n > 40) annal(k, 'life', `Miners of ${who(s)} broke into a great cavern under the earth.`);
  if (lair >= 0 && law('monsters', true)) {
    G.ugLair[lair] = 0;
    const type = chance(0.5) ? 'titan' : 'wyrm';
    const sh = s.shaft >= 0 ? s.shaft : idx(s.x, s.y);
    const m = spawnMonster(type, (sh % G.W) + 0.5, ((sh / G.W) | 0) + 0.5, false);
    logEvent('monster', `The miners of ${sName(s)} dug too deep. ${esc(m.name)}, a ${MONSTERS[type].n.toLowerCase()}, climbed out of the dark.`, s.x, s.y, true);
    annal(k, 'disaster', `Deep beneath ${who(s)}, the miners woke ${esc(m.name)}.`);
  }
}
function underDisaster(s, k, u, kind, j) {
  const below = s.people.filter(p => p.z === -1 && !p.dead);
  const victims = below.filter(() => chance(kind === 'collapse' ? 0.35 : 0.5));
  if (u && !victims.includes(u) && chance(0.5)) victims.push(u);
  const how = kind === 'magma' ? 'when the tunnel broke into a river of fire' : kind === 'flood' ? 'when black water burst into the tunnels' : 'in a cave-in';
  for (const p of victims) { if (p.traits.includes('lucky') && chance(0.6)) { story(p, '🍀', `Crawled out of the ${kind === 'collapse' ? 'rubble' : 'deep'} alive. Nobody else could believe it either.`); continue; } p.z = 0; killPerson(p, `deep below ${s.name}, ${how}`); }
  if (kind === 'collapse' && j >= 0) { G.ug[j] = UG.ROCK; G.ugOwn[j] = -1; s.ugList = s.ugList.filter(x => x !== j); s.ugSeams = s.ugSeams.filter(x => x !== j); }
  if (kind === 'flood') s.ugFace = -1;
  G.ugDirty = true;
  const dead = victims.filter(p => p.dead).length;
  if (dead) {
    logEvent('disaster', `${dead > 1 ? dead + ' miners' : 'A miner'} died deep below ${sName(s)} ${how}.`, s.x, s.y, dead >= 3);
    if (dead >= 3) annal(k, 'disaster', `${dead} miners died beneath ${who(s)} ${how}.`);
    for (const p of s.people) if (chance(0.3)) remember(p, -10, 'The mine took good people today.');
  }
}

/* ---------- delvings: rooms carved below the town ---------- */
function underYear(s, k) {
  if (!s.ugList || !underOn()) return;
  if (s.ugList.length < 10 || !(DELVERS.has(G.lineages[s.lin].base) || hasTech(k, 'Engineering'))) return;
  if (!chance(DELVERS.has(G.lineages[s.lin].base) ? 0.5 : 0.2)) return;
  const want = s.pop > s.housing - 2 ? UGB.HALL
    : !s.ugB[UGB.FORGE] && s.people.filter(p => p.job === 'artisan').length >= 2 ? UGB.FORGE
    : !s.ugB[UGB.GRANARY] && s.pop >= 20 ? UGB.GRANARY
    : !s.ugB[UGB.SHRINE] && s.cnt[BT.TEMPLE] ? UGB.SHRINE
    : s.ugB[UGB.HALL] < s.ugList.length / 8 ? UGB.HALL : 0;
  if (!want) return;
  if (s.stone < 10) return;
  for (let t = 0; t < 12; t++) {
    const i = s.ugList[randi(0, s.ugList.length - 1)];
    if (i === s.shaft || G.ugB[i] || G.ugDep[i] || G.ug[i] !== UG.TUNNEL) continue;
    G.ugB[i] = want; s.ugB[want]++; s.stone -= 10; G.ugDirty = true;
    if (s.ugB[want] === 1 || want !== UGB.HALL) annal(k, 'city', `Carved ${want === UGB.HALL ? 'the first delving hall' : 'a ' + UGB_INFO[want].n.toLowerCase()} beneath ${who(s)}.`);
    return;
  }
}
// when a town is lost, its delvings go dark with it
function underForget(s) {
  if (!G.ug || !s.ugList) return;
  for (const i of s.ugList) { if (G.ugOwn[i] === s.id) G.ugOwn[i] = -1; G.ugB[i] = 0; }
  G.ugDirty = true;
}
const ugHousing = (s, c) => s.ugB ? s.ugB[UGB.HALL] * c * 2 : 0;

// one line of underground numbers for tools/sim-check.js
function simCheckUnder() {
  if (!G.ug) return '';
  let delving = 0, halls = 0, below = 0;
  for (const s of G.settlements) if (s.ugList) { if (s.ugList.length > 1) delving++; halls += s.ugB[UGB.HALL]; }
  for (const u of G.units) if (u.z === -1 && !u.dead) below++;
  return `  tunnels ${G.ugTunnels} delving-towns ${delving} halls ${halls} below ${below}`;
}
