'use strict';
/* ============================================================
   YAN BOX — the world: state, generation, terrain, nature, paths
   ============================================================ */
let G = null;
const TPS = 6;            // simulation ticks (months) per second at 1x
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function defaultLaws() {
  return {
    aging: true, diplomacy: true, wars: true, rebellion: true, expansion: true,
    evolution: true, evoSpeed: 1, techSpeed: 1, disasters: 0.5, monsters: true, popCap: 3000,
    plagues: true, nukes: true, ascension: false, omens: true, machines: true,
    dayNight: 'auto', clouds: true, weather: true,
    // realms & politics
    civilWar: true, plots: true, treachery: true, secession: true, colonies: true, alliances: true, elections: true, borderWars: true,
    reputation: true, tribute: true, federation: true,
    // economy
    gold: true, wealthGap: 1, books: true, inventions: true, setbacks: true, expeditions: true,
    // people & society
    birthRate: 1, lifespan: 1, romance: true, anyLove: true, infidelity: true, infidelityRate: 1, arranged: true, socialPace: 1,
    finite: true, crafts: true, richness: 1, underground: true, gates: true,
    crime: true, crimeRate: 1, prisons: true, outlaws: true, justice: 'normal', violence: 1, cooperation: true, migrants: true, strangers: true, breakdowns: true, mayors: true,
    // growth & learning
    names: 'mixed',
    learning: true, teaching: true, teachPace: 1, traitPace: 1, inherit: 1, skillPace: 1, artifacts: 1
  };
}

function createState(W, H, seed) {
  const N = W * H;
  G = {
    W, H, N, seed,
    hgt: new Float32Array(N), temp: new Float32Array(N), moist: new Float32Array(N),
    tile: new Uint8Array(N), scar: new Uint8Array(N), scarT: new Uint16Array(N),
    fire: new Uint8Array(N), farm: new Uint8Array(N), river: new Uint8Array(N), road: new Uint8Array(N),
    bType: new Uint8Array(N), bOwn: new Int32Array(N).fill(-1), bVar: new Uint8Array(N),
    ownS: new Int32Array(N).fill(-1), ownK: new Int32Array(N).fill(-1), ownScore: new Float32Array(N),
    landId: new Int32Array(N).fill(-1), seaId: new Int32Array(N).fill(-1), landSizes: [], seaSizes: [],
    rivers: [], sea: 0.5, tOff: 0, tShift: 0, tShiftApplied: 0,
    tick: 0, nid: 1, paused: false, speed: 3,
    settlements: [], sMap: new Map(), kingdoms: [], kMap: new Map(), units: [],
    lineages: [], religions: [], rMap: new Map(), events: [], hist: [], firsts: [], wonders: {},
    volcanoes: [], fireList: [], fireNew: [], lavaList: [], scarList: [], ruins: [], rains: [],
    borders: new Set(), omen: null, nextOmen: 60 + randi(0, 80),
    laws: defaultLaws(),
    dirtyT: null, tDirty: new Set(), bDirty: new Set(), dirtyTerritory: true, dirtyPol: true, dirtyRoads: true, dirtyLand: true,
    uMap: new Map(), groups: new Map(), graves: new Map(), legends: new Map(), personCount: 0,
    artifacts: [], aMap: new Map(), plots: [], mode: 'peoples', founders: [], extinct: 0, everPeople: false, deaths: 0,
    stats: { wars: 0, battles: 0, nukes: 0, ascended: 0, fallen: 0, peakPop: 0, species: 0 },
    wild: [{ births: 0, form: 0 }, { births: 0, form: 0 }],
    roadQueue: [], nukeWinter: 0, worldPop: 0, topEra: 0,
  };
  return G;
}
const TPY = 36;           // simulation ticks per year (a tick is about ten days)
const year = () => Math.floor(G.tick / TPY) + 1;
const ageY = p => Math.floor(p.age / TPY);
const idx = (x, y) => y * G.W + x;
const inb = (x, y) => x >= 0 && y >= 0 && x < G.W && y < G.H;
const isWaterT = t => t <= 2 || t === T.ICE;
const isSeaT = t => t <= 2;
function walkable(i) { const t = G.tile[i]; return t > 2 && G.scar[i] !== S.LAVA; }
function buildable(i) { const t = G.tile[i]; return !isWaterT(t) && t !== T.PEAK && G.scar[i] !== S.LAVA && G.scar[i] !== S.WASTE && !G.fire[i]; }
function navigable(i) { return G.tile[i] <= 2; }

/* ---------- biome derivation ---------- */
// forest that has been cut down stays open land until it regrows (economy.js)
function deriveTile(i) { const t = deriveTileBase(i); return G.cut && G.cut[i] && BIOMES[t].tree ? clearedTile(t) : t; }
function deriveTileBase(i) {
  const h = G.hgt[i], sea = G.sea;
  const t0 = G.temp[i] + G.tOff + G.tShiftApplied;
  if (h < sea) {
    const d = sea - h;
    if (t0 < 0.06 + Math.min(0.05, d * 0.2)) return T.ICE;
    return d > 0.19 ? T.DEEP : d > 0.055 ? T.OCEAN : T.SHALLOW;
  }
  const e = (h - sea) / (1 - sea);
  const t = t0 - e * 0.4;
  const m = G.moist[i];
  if (e > 0.76 || (e > 0.64 && t < 0.25)) return T.PEAK;
  if (e > 0.52) return T.MOUNTAIN;
  if (e < 0.025 && m < 0.8 && t > 0.15) return T.SAND;
  if (t < 0.08) return T.SNOW;
  if (e > 0.36) return t < 0.2 ? T.TUNDRA : T.HILLS;
  if (t < 0.2) return m > 0.55 ? T.TAIGA : T.TUNDRA;
  if (t < 0.32) return m > 0.5 ? T.TAIGA : m > 0.3 ? T.GRASS : T.TUNDRA;
  if (m > 0.82 && e < 0.12) return T.SWAMP;
  if (t > 0.68) {
    if (m < 0.28) return T.DESERT;
    if (m < 0.45) return T.SAVANNA;
    if (m > 0.62) return T.JUNGLE;
    return T.GRASS;
  }
  if (m < 0.2) return T.DESERT;
  if (m < 0.35) return t > 0.55 ? T.SAVANNA : T.GRASS;
  if (m > 0.6) return T.FOREST;
  return T.GRASS;
}

const MAP_TYPES = {
  continents: { n: 'Continents', land: 0.42, f: 2.3 },
  pangaea: { n: 'Pangaea', land: 0.46, f: 2.0 },
  archipelago: { n: 'Archipelago', land: 0.32, f: 4.6 },
  islands: { n: 'Scattered Isles', land: 0.22, f: 7.5 },
  inland: { n: 'Inland Sea', land: 0.6, f: 2.4 },
  twin: { n: 'Twin Worlds', land: 0.4, f: 2.6 },
  blank: { n: 'Endless Ocean', land: 0, f: 1 },
};

function generateWorld(opts) {
  const W = opts.W, H = opts.H, seed = opts.seed;
  createState(W, H, seed);
  const type = MAP_TYPES[opts.type] ? opts.type : 'continents';
  const mt = MAP_TYPES[type];
  const P = new Perlin(seed), P2 = new Perlin(seed + 101), P3 = new Perlin(seed + 202), P4 = new Perlin(seed + 303);
  const N = G.N, raw = new Float32Array(N);
  const asp = H / W;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const nx = x / W, ny = y / H;
      const wx = P4.fbm(nx * 3, ny * 3 * asp, 3) * 0.22, wy = P4.fbm(nx * 3 + 5.2, ny * 3 * asp + 1.3, 3) * 0.22;
      let e = P.fbm((nx + wx) * mt.f, (ny + wy) * mt.f * asp, 6);
      const cx = nx - 0.5, cy = (ny - 0.5) * asp * 1.6;
      const rad = Math.sqrt(cx * cx + cy * cy);
      if (type === 'pangaea') e = e * 0.75 + (0.42 - rad) * 0.9;
      else if (type === 'inland') e = e * 0.7 + (rad - 0.22) * 0.8;
      else if (type === 'twin') {
        const b1 = 0.3 - Math.hypot(nx - 0.27, (ny - 0.5) * asp * 1.4), b2 = 0.3 - Math.hypot(nx - 0.73, (ny - 0.5) * asp * 1.4);
        e = e * 0.7 + Math.max(b1, b2) * 1.1;
      } else if (type === 'continents') e = e + (0.3 - rad) * 0.25;
      const edge = Math.min(nx, 1 - nx, ny, 1 - ny);
      const ef = clamp(edge / 0.07, 0, 1);
      e -= (1 - ef) * (1 - ef) * 1.2;
      raw[i] = e;
    }
  }
  if (type === 'blank') {
    for (let i = 0; i < N; i++) G.hgt[i] = 0.3 + raw[i] * 0.1;
  } else {
    const sorted = Float32Array.from(raw).sort();
    const tval = sorted[Math.floor(N * (1 - mt.land))];
    const mn = sorted[0], mx = sorted[N - 1];
    for (let i = 0; i < N; i++) {
      const r = raw[i];
      if (r < tval) { const d = (tval - r) / (tval - mn); G.hgt[i] = 0.5 - Math.pow(d, 0.6) * 0.5; }
      else { const e01 = (r - tval) / (mx - tval); G.hgt[i] = 0.5 + Math.pow(e01, 1.6) * 0.34; }
    }
    // mountain ranges along ridges, stronger inland
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; const h = G.hgt[i];
      if (h < 0.5) continue;
      const inland = clamp((h - 0.5) * 7, 0, 1);
      const rd = P2.ridged(x / W * 5.5, y / H * 5.5 * asp, 5);
      G.hgt[i] = Math.min(0.999, h + Math.pow(rd, 4) * 0.36 * inland);
    }
  }
  // temperature & moisture
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; const ny = y / H, nx = x / W;
    const lat = Math.abs(ny - 0.5) * 2;
    G.temp[i] = clamp(1.02 - Math.pow(lat, 1.25) * 1.08 + P3.fbm(nx * 4, ny * 4, 3) * 0.16, -0.1, 1.1);
    G.moist[i] = 0.52 + P3.fbm(nx * 5 + 10, ny * 5 * asp + 10, 4) * 0.7 + 0.1 * Math.cos(lat * Math.PI * 3);
  }
  // coastal moisture
  const dw = distanceToWater(12);
  for (let i = 0; i < N; i++) G.moist[i] = clamp(G.moist[i] + (dw[i] < 12 ? (1 - dw[i] / 12) * 0.16 : -0.05), 0, 1);
  for (let i = 0; i < N; i++) G.tile[i] = deriveTile(i);
  if (type !== 'blank') genRivers(Math.round(W * H / 900));
  for (let i = 0; i < N; i++) G.tile[i] = deriveTile(i);
  computeLandmasses();
  G.dirtyT = { x0: 0, y0: 0, x1: W, y1: H };
}

function distanceToWater(maxD) {
  const N = G.N, W = G.W, H = G.H;
  const d = new Uint8Array(N).fill(255);
  const q = [];
  for (let i = 0; i < N; i++) if (G.hgt[i] < G.sea) { d[i] = 0; q.push(i); }
  let qi = 0;
  while (qi < q.length) {
    const i = q[qi++]; const x = i % W, y = (i / W) | 0;
    if (d[i] >= maxD) continue;
    for (const [dx, dy] of DIRS4) {
      const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue;
      const j = ny * W + nx; if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); }
    }
  }
  return d;
}

function genRivers(count) {
  const W = G.W, H = G.H;
  let made = 0, tries = 0;
  while (made < count && tries < count * 25) {
    tries++;
    const x = randi(4, W - 5), y = randi(4, H - 5), i = idx(x, y);
    const e = (G.hgt[i] - G.sea) / (1 - G.sea);
    if (e < 0.28 || e > 0.7 || G.moist[i] < 0.42 || G.river[i]) continue;
    const path = [i]; const seen = new Set([i]);
    let cur = i, ok = false, carved = 0;
    const carves = [];
    for (let step = 0; step < 400; step++) {
      const cx = cur % W, cy = (cur / W) | 0;
      let best = -1, bh = G.hgt[cur];
      for (const [dx, dy] of DIRS8) {
        const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue;
        const j = ny * W + nx; if (seen.has(j)) continue;
        const hj = G.hgt[j] + (dx && dy ? 0.0004 : 0);
        if (hj < bh) { bh = hj; best = j; }
      }
      if (best < 0) {
        // carve through the lowest unseen neighbour, but not for long
        if (++carved > 10) break;
        let lo = 9;
        for (const [dx, dy] of DIRS8) {
          const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue;
          const j = ny * W + nx; if (seen.has(j)) continue;
          if (G.hgt[j] < lo) { lo = G.hgt[j]; best = j; }
        }
        if (best < 0) break;
        carves.push([best, G.hgt[best]]);
        G.hgt[best] = Math.max(G.sea + 0.001, G.hgt[cur] - 0.0005);
      } else carved = 0;
      seen.add(best); path.push(best); cur = best;
      if (G.hgt[cur] < G.sea) { ok = true; break; }
      if (G.river[cur]) { ok = true; break; }
    }
    if (!ok || path.length < 10) { for (const [j, h] of carves) G.hgt[j] = h; continue; }
    for (const j of path) if (G.hgt[j] >= G.sea) {
      G.river[j] = 1;
      const jx = j % W, jy = (j / W) | 0;
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
        if (!inb(jx + ox, jy + oy)) continue;
        const k = idx(jx + ox, jy + oy); G.moist[k] = Math.min(1, G.moist[k] + 0.05);
      }
    }
    G.rivers.push(path);
    made++;
  }
}

/* ---------- landmasses & seas (connected components) ---------- */
function computeLandmasses() {
  const N = G.N, W = G.W;
  G.landId.fill(-1); G.seaId.fill(-1); G.landSizes = []; G.seaSizes = [];
  const q = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    const land = walkable(s);
    const arr = land ? G.landId : G.seaId;
    if (arr[s] >= 0) continue;
    if (!land && !navigable(s)) continue;
    const id = land ? G.landSizes.length : G.seaSizes.length;
    let qh = 0, qt = 0; q[qt++] = s; arr[s] = id; let cnt = 0;
    while (qh < qt) {
      const i = q[qh++]; cnt++;
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of DIRS4) {
        const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue;
        const j = ny * W + nx;
        if (arr[j] >= 0) continue;
        if (land ? walkable(j) : navigable(j)) { arr[j] = id; q[qt++] = j; }
      }
    }
    (land ? G.landSizes : G.seaSizes).push(cnt);
  }
  G.dirtyLand = false;
}

/* ---------- dirty regions ---------- */
const CHUNK = 16;
function markDirty(x0, y0, x1, y1) {
  x0 = clamp(Math.floor(x0), 0, G.W - 1); y0 = clamp(Math.floor(y0), 0, G.H - 1);
  x1 = clamp(Math.ceil(x1), 0, G.W); y1 = clamp(Math.ceil(y1), 0, G.H);
  if (x1 <= x0 || y1 <= y0) return;
  const cw = Math.ceil(G.W / CHUNK);
  for (let cy = (y0 / CHUNK) | 0; cy <= ((y1 - 1) / CHUNK | 0); cy++) for (let cx = (x0 / CHUNK) | 0; cx <= ((x1 - 1) / CHUNK | 0); cx++) G.tDirty.add(cy * cw + cx);
}
function markDirtyTile(i) { const x = i % G.W, y = (i / G.W) | 0; markDirty(x - 1, y - 1, x + 2, y + 2); }

function rederiveRect(x0, y0, x1, y1) {
  x0 = clamp(x0, 0, G.W - 1); y0 = clamp(y0, 0, G.H - 1); x1 = clamp(x1, 0, G.W - 1); y1 = clamp(y1, 0, G.H - 1);
  let landChanged = false;
  const drowned = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * G.W + x;
    const old = G.tile[i];
    const nt = deriveTile(i);
    if (nt !== old) {
      if (isSeaT(nt) !== isSeaT(old)) landChanged = true;
      G.tile[i] = nt;
      if (isWaterT(nt)) {
        if (G.bType[i] === BT.CENTER) { const s = G.sMap.get(G.bOwn[i]); if (s && s.x === x && s.y === y) drowned.push(s); }
        if (G.bType[i]) destroyBuilding(i, false);
        G.farm[i] = 0; G.fire[i] = 0;
        if (G.scar[i] === S.LAVA) G.scar[i] = S.NONE;
      }
    }
  }
  markDirty(x0 - 1, y0 - 1, x1 + 2, y1 + 2);
  if (landChanged) { G.dirtyLand = true; G.dirtyTerritory = true; }
  for (const s of drowned) {
    if (!G.sMap.has(s.id)) continue;
    logEvent('disaster', `${sName(s)} sank beneath the waves.`, s.x, s.y, s.tier >= 3);
    abandonSettlement(s, true, 'beneath the waves');
  }
}
function rederiveAll() {
  rederiveRect(0, 0, G.W - 1, G.H - 1);
  G.dirtyLand = true; G.dirtyTerritory = true;
  // drowned settlements
  for (const s of G.settlements.slice()) {
    const i = idx(s.x, s.y);
    if (isWaterT(G.tile[i])) {
      logEvent('disaster', `${sName(s)} vanished beneath the waves.`, s.x, s.y, true);
      abandonSettlement(s, true);
    }
  }
}

/* ---------- terrain sculpting ---------- */
const PAINT = {
  DEEP: { d: 0.26 }, OCEAN: { d: 0.1 }, SHALLOW: { d: 0.025 },
  SAND: { e: 0.012, m: 0.4, t: 0.6 }, GRASS: { e: 0.12, m: 0.46, t: 0.5 }, FOREST: { e: 0.12, m: 0.72, t: 0.5 },
  JUNGLE: { e: 0.1, m: 0.92, t: 0.86 }, SAVANNA: { e: 0.1, m: 0.37, t: 0.8 }, DESERT: { e: 0.1, m: 0.08, t: 0.82 },
  TUNDRA: { e: 0.13, m: 0.3, t: 0.15 }, TAIGA: { e: 0.12, m: 0.72, t: 0.15 }, SNOW: { e: 0.15, m: 0.5, t: -0.05 },
  SWAMP: { e: 0.05, m: 0.95, t: 0.55 }, HILLS: { e: 0.4, m: 0.45, t: 0.55 }, MOUNTAIN: { e: 0.58, m: 0.4, t: 0.55 },
  PEAK: { e: 0.82, m: 0.4, t: 0.5 },
};
function forBrush(cx, cy, r, fn) {
  const rr = r + 0.5;
  for (let y = Math.floor(cy - rr); y <= Math.ceil(cy + rr); y++) for (let x = Math.floor(cx - rr); x <= Math.ceil(cx + rr); x++) {
    if (!inb(x, y)) continue;
    const d = Math.hypot(x - cx, y - cy);
    if (d > rr) continue;
    fn(y * G.W + x, 1 - d / rr, x, y);
  }
}
function paintBiome(cx, cy, r, key) {
  const p = PAINT[key];
  forBrush(cx, cy, r, (i, f) => {
    if (f < 0.25 && !chance(f * 4)) return;
    if (p.d !== undefined) {
      G.hgt[i] = G.sea - p.d - rand(0, 0.01);
      if (G.river[i]) G.river[i] = 0;
    } else {
      const e = p.e + rand(-0.008, 0.008);
      G.hgt[i] = G.sea + e * (1 - G.sea);
      G.moist[i] = p.m;
      G.temp[i] = p.t + e * 0.4 - G.tOff - G.tShiftApplied;
      if (G.scar[i] && G.scar[i] !== S.CRYSTAL) G.scar[i] = S.NONE;
    }
  });
  rederiveRect(Math.floor(cx - r - 1), Math.floor(cy - r - 1), Math.ceil(cx + r + 1), Math.ceil(cy + r + 1));
}
function sculpt(cx, cy, r, amt) {
  forBrush(cx, cy, r, (i, f) => {
    const wasSea = G.hgt[i] < G.sea;
    G.hgt[i] = clamp(G.hgt[i] + amt * (0.3 + f * 0.7), 0.01, 0.999);
    if (wasSea && G.hgt[i] >= G.sea) { G.moist[i] = Math.max(G.moist[i], 0.45); }
  });
  rederiveRect(Math.floor(cx - r - 1), Math.floor(cy - r - 1), Math.ceil(cx + r + 1), Math.ceil(cy + r + 1));
}
function setSeaLevel(v) { G.sea = clamp(v, 0.3, 0.7); rederiveAll(); }
function setClimate(v) { G.tOff = clamp(v, -0.5, 0.5); rederiveAll(); }

/* ---------- nature: fire, lava, scars, rain ---------- */
function flammability(i) {
  if (G.scar[i] || G.fire[i]) return 0;
  const t = G.tile[i];
  let f = BIOMES[t].flam || 0;
  if (G.bType[i] && G.bType[i] !== BT.RUIN && G.bType[i] !== BT.RELIC) f = Math.max(f, 0.35);
  if (G.farm[i]) f = Math.max(f, 0.12);
  f *= 1.4 - G.moist[i] * 0.7;
  if (G.omen && G.omen.fire) f *= G.omen.fire;
  for (const r of G.rains) if (Math.abs(r.x - (i % G.W)) < r.r && Math.abs(r.y - ((i / G.W) | 0)) < r.r) return 0;
  return f;
}
function ignite(i, force) {
  if (G.fire[i] || isWaterT(G.tile[i])) return;
  if (!force && flammability(i) <= 0) return;
  G.fire[i] = randi(6, 14);
  G.fireNew.push(i);
}
function updateFires() {
  if (!G.fireList.length && !G.fireNew.length) return;
  const list = G.fireNew.length ? G.fireList.concat(G.fireNew) : G.fireList;
  G.fireNew = [];
  const W = G.W, next = [];
  for (const i of list) {
    if (!G.fire[i]) continue;
    G.fire[i]--;
    const x = i % W, y = (i / W) | 0;
    for (let k = 0; k < 2; k++) {
      const [dx, dy] = DIRS8[randi(0, 7)];
      const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue;
      const j = ny * W + nx;
      if (!G.fire[j] && chance(flammability(j) * 0.3)) ignite(j);
    }
    if (G.bType[i] && G.bType[i] !== BT.RUIN && chance(0.25)) {
      destroyBuilding(i, true);
      if (chance(0.3)) hurtArea(x + 0.5, y + 0.5, 0.9, 0.5, 'in a fire');
    }
    if (G.fire[i] <= 0) {
      G.fire[i] = 0;
      setScar(i, S.BURNT, randi(8, 25));
      G.farm[i] = 0;
    } else next.push(i);
  }
  G.fireList = next.length > 8000 ? next.slice(0, 8000) : next;
}
function setScar(i, type, years) {
  if (G.scar[i] === S.CRYSTAL && type !== S.CRYSTAL) return;
  const had = G.scar[i];
  G.scar[i] = type; G.scarT[i] = years;
  if (!had) G.scarList.push(i);
  markDirtyTile(i);
}
function addLava(i, heat) {
  if (isWaterT(G.tile[i]) && G.tile[i] !== T.SHALLOW) return;
  if (G.tile[i] === T.SHALLOW) { // lava meets sea: new land
    G.hgt[i] = G.sea + 0.012; G.moist[i] = 0.3; G.tile[i] = deriveTile(i); setScar(i, S.ROCK, randi(30, 80)); G.dirtyLand = true;
    spawnSteam(i);
    return;
  }
  if (G.bType[i]) destroyBuilding(i, false);
  hurtArea(i % G.W + 0.5, ((i / G.W) | 0) + 0.5, 0.8, 0.8, 'in lava');
  G.farm[i] = 0;
  setScar(i, S.LAVA, randi(4, 9));
  G.lavaList.push({ i, heat });
}
function updateLava() {
  if (!G.lavaList.length) return;
  const W = G.W, keep = [];
  for (const L of G.lavaList) {
    if (G.scar[L.i] !== S.LAVA) continue;
    if (L.heat > 0 && chance(0.5)) {
      const x = L.i % W, y = (L.i / W) | 0;
      const h = G.hgt[L.i];
      let opts = [];
      for (const [dx, dy] of DIRS8) {
        const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue;
        const j = ny * W + nx; if (G.scar[j] === S.LAVA) continue;
        if (G.hgt[j] <= h + 0.004) opts.push(j);
        else if (chance(0.15)) ignite(j);
      }
      if (opts.length) { const j = pick(opts); addLava(j, L.heat - 1); }
      L.heat--;
    }
    if (L.heat <= 0 && chance(0.03)) { setScar(L.i, S.ROCK, randi(25, 70)); continue; }
    keep.push(L);
  }
  G.lavaList = keep;
}
function yearlyScars() {
  const keep = [];
  for (const i of G.scarList) {
    if (!G.scar[i]) continue;
    if (G.scar[i] === S.LAVA) { keep.push(i); continue; }
    if (G.scarT[i] > 0) { G.scarT[i]--; keep.push(i); continue; }
    if (G.scar[i] === S.WASTE) { G.scar[i] = S.ROCK; G.scarT[i] = 25; keep.push(i); markDirtyTile(i); continue; }
    if (G.scar[i] === S.CRYSTAL) { keep.push(i); continue; }
    G.scar[i] = S.NONE; markDirtyTile(i);
  }
  G.scarList = keep;
  // ruins decay
  G.ruins = G.ruins.filter(r => {
    if (G.bType[r.i] !== BT.RUIN) return false;
    if (--r.t <= 0) { G.bType[r.i] = 0; G.bOwn[r.i] = -1; return false; }
    return true;
  });
  // rains fade
  G.rains = G.rains.filter(r => (r.t -= TPY) > 0);
  // climate drift (omens, nuclear winter)
  let target = G.nukeWinter;
  if (G.omen && G.omen.temp) target += G.omen.temp;
  G.nukeWinter *= 0.94;
  G.tShift = target;
}
function updateRains() {
  for (const r of G.rains) {
    r.t--;
    // extinguish & green
    for (let k = 0; k < 6; k++) {
      const x = Math.round(r.x + rand(-r.r, r.r)), y = Math.round(r.y + rand(-r.r, r.r));
      if (!inb(x, y)) continue;
      const i = idx(x, y);
      if (G.fire[i]) G.fire[i] = 1;
    }
  }
  G.rains = G.rains.filter(r => r.t > 0);
}

/* ---------- A* pathfinding ---------- */
const AS = { g: null, came: null, stamp: null, closed: null, gen: 0, heap: new Heap() };
function walkCost(i) { const t = G.tile[i]; if (t <= 2 || G.scar[i] === S.LAVA) return -1; let c = BIOMES[t].cost; if (G.road[i]) c *= 0.35; return c; }
function swimCost(i) { const t = G.tile[i]; if (t === T.SHALLOW) return 1.6; if (t <= 1) return -1; return walkCost(i); }
function flyCost(i) { return G.scar[i] === S.LAVA ? 3 : 1; }
function sailCost(i) { const t = G.tile[i]; return t <= 2 ? (t === T.SHALLOW ? 1.15 : 1) : -1; }
function astar(start, goal, costFn, maxNodes) {
  const N = G.N, W = G.W;
  if (!AS.g || AS.g.length !== N) { AS.g = new Float32Array(N); AS.came = new Int32Array(N); AS.stamp = new Uint32Array(N); AS.closed = new Uint32Array(N); AS.gen = 0; }
  if (start === goal) return [start];
  const gen = ++AS.gen;
  const g = AS.g, came = AS.came, stamp = AS.stamp, closed = AS.closed, heap = AS.heap;
  heap.clear();
  const gx = goal % W, gy = (goal / W) | 0;
  const h = i => { const dx = Math.abs(i % W - gx), dy = Math.abs(((i / W) | 0) - gy); return (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)) * 0.36; };
  g[start] = 0; stamp[start] = gen; came[start] = -1;
  heap.push(start, h(start));
  let n = 0; maxNodes = maxNodes || 40000;
  while (heap.size) {
    const cur = heap.pop();
    if (closed[cur] === gen) continue;
    closed[cur] = gen;
    if (cur === goal) {
      const path = []; let c = cur;
      while (c >= 0) { path.push(c); c = came[c]; }
      return path.reverse();
    }
    if (++n > maxNodes) return null;
    const cx = cur % W, cy = (cur / W) | 0;
    for (let d = 0; d < 8; d++) {
      const nx = cx + DIRS8[d][0], ny = cy + DIRS8[d][1];
      if (nx < 0 || ny < 0 || nx >= W || ny >= G.H) continue;
      const j = ny * W + nx;
      if (closed[j] === gen) continue;
      let c = j === goal ? 1 : costFn(j);
      if (c < 0) continue;
      if (d >= 4) c *= 1.414;
      const ng = g[cur] + c;
      if (stamp[j] !== gen || ng < g[j]) {
        stamp[j] = gen; g[j] = ng; came[j] = cur;
        heap.push(j, ng + h(j));
      }
    }
  }
  return null;
}
function nearestTile(x, y, maxR, pred) {
  x = Math.round(x); y = Math.round(y);
  if (inb(x, y) && pred(idx(x, y))) return idx(x, y);
  for (let r = 1; r <= maxR; r++) {
    for (let k = -r; k <= r; k++) {
      const pts = [[x + k, y - r], [x + k, y + r], [x - r, y + k], [x + r, y + k]];
      for (const [px, py] of pts) if (inb(px, py)) { const i = idx(px, py); if (pred(i)) return i; }
    }
  }
  return -1;
}

/* ---------- volcanoes ---------- */
function makeVolcano(cx, cy) {
  cx = Math.round(cx); cy = Math.round(cy);
  const R = 6;
  forBrush(cx, cy, R, (i, f) => {
    const target = G.sea + (0.25 + f * 0.5) * (1 - G.sea);
    G.hgt[i] = Math.max(G.hgt[i], lerp(G.hgt[i], target, Math.min(1, f * 1.6)));
    G.moist[i] = Math.min(G.moist[i], 0.45);
  });
  rederiveRect(cx - R - 1, cy - R - 1, cx + R + 1, cy + R + 1);
  const v = { x: cx, y: cy, activity: 1, next: 0, name: genName('durrock', 'place') };
  G.volcanoes.push(v);
  G.dirtyLand = true;
  eruptVolcano(v, 1.4);
  return v;
}
function eruptVolcano(v, power) {
  power = power || 1;
  forBrush(v.x, v.y, 1, i => addLava(i, Math.round(rand(8, 16) * power)));
  fxEruption(v.x + 0.5, v.y + 0.5, power);
  for (const s of G.settlements.slice()) {
    const d = dist(s.x, s.y, v.x, v.y);
    if (d < 9) hurtSettlement(s, 0.15 - d / 60, 'in the eruption');
  }
}
