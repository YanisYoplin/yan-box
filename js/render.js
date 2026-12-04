'use strict';
/* ============================================================
   YAN BOX — renderer: relief terrain, borders, roads, era-evolving
   architecture, people, monsters, weather, night lights
   ============================================================ */
const TS = 6;   // terrain canvas px per tile
const PS = 3;   // political canvas px per tile
const SPR = 24; // sprite px per tile
const BPX = 8;  // cached building-layer px per tile
const DIRECT_Z = 9; // above this zoom, buildings are drawn live
const R = {
  cv: null, ctx: null, dpr: 1, w: 0, h: 0, cam: { x: 0, y: 0, z: 6 },
  terrain: null, tctx: null, pol: null, pctx: null, polImg: null, infra: null, ictx: null,
  bld: null, bctx: null, lit: null, lctx: null,
  sprites: new Map(), glows: new Map(), mode: 'terrain', clouds: [], dayT: 18, alpha: 0,
  layer: 'surface', ugLv: 0, mouse: { x: -1, y: -1, wx: 0, wy: 0, in: false }, lastPol: 0, lastInfra: 0, sel: null, time: 0, brush: 3, tool: 'inspect'
};
const WATER_LUT = [];
(function () {
  const stops = [[0, [74, 160, 178]], [0.06, [48, 122, 156]], [0.2, [30, 78, 128]], [0.5, [18, 46, 92]], [1, [10, 26, 58]]];
  for (let i = 0; i <= 64; i++) {
    const d = i / 64;
    let a = stops[0], b = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s++) if (d >= stops[s][0] && d <= stops[s + 1][0]) { a = stops[s]; b = stops[s + 1]; break; }
    const t = (d - a[0]) / Math.max(1e-6, b[0] - a[0]);
    WATER_LUT.push(mixC(a[1], b[1], t));
  }
})();

function initRenderer(cv) {
  R.cv = cv; R.ctx = cv.getContext('2d');
  resizeView();
  window.addEventListener('resize', resizeView);
}
function resizeView() {
  R.dpr = Math.min(2, window.devicePixelRatio || 1);
  R.w = R.cv.clientWidth; R.h = R.cv.clientHeight;
  R.cv.width = Math.round(R.w * R.dpr); R.cv.height = Math.round(R.h * R.dpr);
}
function rendererNewWorld() {
  const W = G.W, H = G.H;
  R.terrain = document.createElement('canvas'); R.terrain.width = W * TS; R.terrain.height = H * TS;
  R.tctx = R.terrain.getContext('2d');
  R.pol = document.createElement('canvas'); R.pol.width = W * PS; R.pol.height = H * PS;
  R.pctx = R.pol.getContext('2d'); R.polImg = R.pctx.createImageData(W * PS, H * PS);
  R.infra = document.createElement('canvas'); R.infra.width = W * TS; R.infra.height = H * TS;
  R.ictx = R.infra.getContext('2d');
  R.bld = document.createElement('canvas'); R.bld.width = W * BPX; R.bld.height = H * BPX;
  R.bctx = R.bld.getContext('2d');
  R.lit = document.createElement('canvas'); R.lit.width = W * BPX; R.lit.height = H * BPX;
  R.lctx = R.lit.getContext('2d');
  R.ug = document.createElement('canvas'); R.ug.width = W * UPX; R.ug.height = H * UPX;
  R.ugctx = R.ug.getContext('2d'); R.ugImg = R.ugctx.createImageData(W * UPX, H * UPX); R.ugLast = 0;
  if (G.ug) G.ugDirty = true;
  R.sprites.clear();
  fitCamera();
  makeClouds();
  renderTerrainRegion(0, 0, W, H);
  G.tDirty.clear();
}
/* ---------- gates to other worlds ---------- */
function drawGates(ctx, v) {
  if (typeof gatesHere !== 'function') return;
  const { ox, oy, z } = v;
  for (const g of gatesHere()) {
    const e = gateEnd(g, G.worldId), far = atlasWorld(gateFar(g, G.worldId).w);
    const X = ox + (e.x + 0.5) * z, Y = oy + (e.y + 0.5) * z, r = Math.max(9, z * 1.2);
    const glow = glowSprite('170,140,255');
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7 + 0.2 * Math.sin(R.time * 2);
    ctx.drawImage(glow, X - r * 2.2, Y - r * 2.2, r * 4.4, r * 4.4);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(2, z * 0.16);
    for (let n = 0; n < 3; n++) {
      ctx.strokeStyle = n === 0 ? '#e8dcff' : n === 1 ? '#9f7dff' : '#5f9dff';
      const a0 = R.time * (1.2 + n * 0.5) + n * 2;
      ctx.beginPath(); ctx.ellipse(X, Y, r * (1 - n * 0.18), r * 0.62 * (1 - n * 0.18), 0, a0, a0 + Math.PI * 1.4); ctx.stroke();
    }
    if (z >= 4 && far) {
      ctx.font = `600 ${Math.max(10, Math.min(13, z * 0.9))}px ${getComputedStyle(document.body).getPropertyValue('--f-body') || 'sans-serif'}`;
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(232,220,255,0.92)';
      ctx.fillText(`Gate to ${far.name}`, X, Y - r - 4);
    }
  }
}

/* ---------- the underground view ---------- */
const UPX = 2;   // underground image px per tile
function viewRect(ox, oy, z) {
  return { ox, oy, z, vx0: Math.max(0, Math.floor(-ox / z) - 2), vy0: Math.max(0, Math.floor(-oy / z) - 2),
    vx1: Math.min(G.W - 1, Math.ceil((R.w - ox) / z) + 2), vy1: Math.min(G.H - 1, Math.ceil((R.h - oy) / z) + 3) };
}
// one pass over the level of rock being viewed (R.ugLv) into a small image; redrawn only when tunnels change
function renderUnderImage() {
  const W = G.W, H = G.H, img = R.ugImg, d = img.data, PW = W * UPX;
  const l = G.ugLv ? clamp(R.ugLv, 0, G.ugLv.length - 1) : 0, A = G.ugLv ? G.ugLv[l] : { ug: G.ug, seen: G.ugSeen, own: G.ugOwn, dep: G.ugDep };
  // deeper rock is darker and warmer
  const dk = l * 7;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, t = A.ug[i], seen = A.seen[i], st = G.tile[i];
    let c;
    const own = A.own[i] >= 0 ? G.sMap.get(A.own[i]) : null, ok = own ? G.kMap.get(own.kid) : null;
    if (t === UG.TUNNEL) c = ok ? mixC([176, 140, 96], ok.rgb, 0.16) : [96, 84, 70];
    else if (t === UG.CAVE) c = seen ? (ok ? mixC([104, 92, 80], ok.rgb, 0.1) : [96, 84, 74]) : [50, 45, 43];
    else if (t === UG.WATER) c = seen ? [34, 78, 104] : [36, 42, 52];
    else if (t === UG.MAGMA) c = seen ? [196, 72, 24] : [74, 36, 26];
    else if (isSeaT(st)) c = [9, 13, 22];
    else c = l ? [44 - dk + l * 4, 36 - dk, 33 - dk] : st === T.PEAK || st === T.MOUNTAIN ? [60, 54, 52] : st === T.HILLS ? [52, 46, 43] : [42, 37, 34];
    for (let py = 0; py < UPX; py++) for (let px = 0; px < UPX; px++) {
      const n = (hash2(x * UPX + px, y * UPX + py, 7) - 0.5) * (t === UG.TUNNEL ? 10 : 14);
      const o = ((y * UPX + py) * PW + x * UPX + px) * 4;
      d[o] = clamp(c[0] + n, 0, 255); d[o + 1] = clamp(c[1] + n, 0, 255); d[o + 2] = clamp(c[2] + n, 0, 255); d[o + 3] = 255;
    }
    // a seam the miners can see shows its colour in the rock
    const dep = A.dep[i];
    if (dep && seen) { const rgb = hexToRgb(DEPOSITS[dep].col), o = (y * UPX * PW + x * UPX) * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; }
  }
  R.ugctx.putImageData(img, 0, 0);
  G.ugDirty = false; R.ugLast = R.time;
}
const UGB_COL = [null, '#e9c890', '#ff8a3a', '#c8a060', '#b79cff'];
function drawUnderground(ctx, v) {
  if (!G.ug) return;
  if (G.ugDirty && R.time - (R.ugLast || 0) > 0.4) renderUnderImage();
  const { ox, oy, z } = v;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(R.ug, ox, oy, G.W * z, G.H * z);
  ctx.imageSmoothingEnabled = true;
  // the surface above, barely visible, so you can find your way
  ctx.globalAlpha = 0.1; ctx.drawImage(R.terrain, ox, oy, G.W * z, G.H * z); ctx.globalAlpha = 1;
  // shafts, rooms and the people working below; on the deeper levels, the shafts that come down from above
  const l = R.ugLv;
  for (const s of G.settlements) {
    if (!s.ugLv) continue;
    const st = s.ugLv[l]; if (!st || !st.list.length) continue;
    const sh = l ? st.entry : s.shaft;
    if (sh >= 0) {
      const X = ox + (sh % G.W + 0.5) * z, Y = oy + (((sh / G.W) | 0) + 0.5) * z;
      ctx.strokeStyle = 'rgba(255,224,160,0.9)'; ctx.lineWidth = Math.max(1, z * 0.12);
      ctx.beginPath(); ctx.arc(X, Y, Math.max(2, z * 0.38), 0, TAU); ctx.stroke();
    }
    // the next level's shaft mouth, seen from above
    const dn = s.ugLv[l + 1];
    if (dn && dn.entry >= 0) {
      const X = ox + (dn.entry % G.W + 0.5) * z, Y = oy + (((dn.entry / G.W) | 0) + 0.5) * z;
      ctx.fillStyle = 'rgba(10,8,6,0.9)'; ctx.strokeStyle = 'rgba(255,224,160,0.7)'; ctx.lineWidth = Math.max(1, z * 0.08);
      ctx.beginPath(); ctx.arc(X, Y, Math.max(1.5, z * 0.28), 0, TAU); ctx.fill(); ctx.stroke();
    }
    if (z < 3 || l) continue;
    for (const i of st.list) {
      const b = G.ugB[i]; if (!b) continue;
      const X = ox + (i % G.W) * z, Y = oy + ((i / G.W) | 0) * z;
      ctx.fillStyle = UGB_COL[b];
      if (b === UGB.HALL) { ctx.fillRect(X + z * 0.2, Y + z * 0.35, z * 0.6, z * 0.5); ctx.beginPath(); ctx.arc(X + z * 0.5, Y + z * 0.35, z * 0.3, Math.PI, 0); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(X + z * 0.5, Y + z * 0.5, z * 0.3, 0, TAU); ctx.fill(); }
    }
  }
  const a = R.alpha;
  for (const u of G.units) {
    if (u.dead || u.z !== -1 - l) continue;
    const ux = u.px + (u.x - u.px) * a, uy = u.py + (u.y - u.py) * a;
    if (ux < v.vx0 - 2 || ux > v.vx1 + 2 || uy < v.vy0 - 2 || uy > v.vy1 + 2) continue;
    const X = ox + ux * z, Y = oy + uy * z;
    const g = glowSprite('255,190,110'), r = Math.max(4, z * 0.9);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5;
    ctx.drawImage(g, X - r, Y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (z >= 6) drawPerson(ctx, u, X, Y, z, z < 4.5);
    else { ctx.fillStyle = '#ffe2b0'; ctx.fillRect(X - 1, Y - 1, 2, 2); }
  }
}

/* ---------- cached building & light layers (rebuilt per 16x16 chunk) ---------- */
function markBldDirty(i) {
  if (!G || !G.bDirty) return;
  const x = i % G.W, y = (i / G.W) | 0, cw = Math.ceil(G.W / CHUNK);
  const cx = (x / CHUNK) | 0, cy = (y / CHUNK) | 0;
  G.bDirty.add(cy * cw + cx);
  if (y % CHUNK < 3 && cy > 0) G.bDirty.add((cy - 1) * cw + cx);
  if (x % CHUNK === 0 && cx > 0) G.bDirty.add(cy * cw + cx - 1);
  if (x % CHUNK === CHUNK - 1 && cx + 1 < cw) G.bDirty.add(cy * cw + cx + 1);
}
function markBldDirtyArea(x, y, r) {
  if (!G || !G.bDirty) return;
  const cw = Math.ceil(G.W / CHUNK), ch = Math.ceil(G.H / CHUNK);
  const x0 = clamp(((x - r) / CHUNK) | 0, 0, cw - 1), x1 = clamp(((x + r) / CHUNK) | 0, 0, cw - 1);
  const y0 = clamp(((y - r - 3) / CHUNK) | 0, 0, ch - 1), y1 = clamp(((y + r) / CHUNK) | 0, 0, ch - 1);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) G.bDirty.add(cy * cw + cx);
}
function renderBldChunk(cid) {
  const cw = Math.ceil(G.W / CHUNK);
  const cx = cid % cw, cy = (cid / cw) | 0;
  const x0 = cx * CHUNK, y0 = cy * CHUNK, x1 = Math.min(G.W, x0 + CHUNK), y1 = Math.min(G.H, y0 + CHUNK);
  const B = BPX, c = R.bctx, l = R.lctx;
  for (const g of [c, l]) { g.save(); g.beginPath(); g.rect(x0 * B, y0 * B, (x1 - x0) * B, (y1 - y0) * B); g.clip(); g.clearRect(x0 * B, y0 * B, (x1 - x0) * B, (y1 - y0) * B); }
  l.globalCompositeOperation = 'lighter';
  const k = B / SPR;
  for (let y = y0; y < Math.min(G.H, y1 + 3); y++) for (let x = Math.max(0, x0 - 1); x < Math.min(G.W, x1 + 1); x++) {
    const i = y * G.W + x, bt = G.bType[i];
    if (!bt) continue;
    const s = G.sMap.get(G.bOwn[i]);
    const kk = s ? G.kMap.get(s.kid) : null;
    const era = kk ? kk.era : 0;
    const sp = buildingSprite(bt, era, kk, G.bVar[i]);
    if (!sp) continue;
    const w = sp.width * k, h = sp.height * k;
    const gy = bt === BT.CENTER ? 44 : bt === BT.WONDER ? 52 : bt === BT.TOWER ? 62 : 36;
    c.drawImage(sp, (x + 0.5) * B - w / 2, (y + 0.92) * B - gy * k, w, h);
    if (bt === BT.RUIN || bt === BT.MINE) continue;
    let col, inten;
    if (bt === BT.RELIC) { col = '200,170,255'; inten = 1.2; }
    else if (kk) {
      [col, inten] = lightFor(era);
      if (s && hasMut(s, 'glow')) col = '120,255,200';
      if (bt === BT.TOWER) inten *= 1.6; else if (bt === BT.CENTER || bt === BT.WONDER) inten *= 1.5; else if (bt === BT.FACTORY) inten *= 1.2;
    } else continue;
    const sz = B * 1.05 * inten;
    l.globalAlpha = 0.7 + 0.3 * hash2(x, y, 99);
    l.drawImage(glowSprite(col), (x + 0.5) * B - sz / 2, (y + 0.4) * B - sz / 2, sz, sz);
  }
  c.restore(); l.restore();
}
function processChunks(budgetMs) {
  const t0 = performance.now();
  const cw = Math.ceil(G.W / CHUNK);
  for (const cid of G.tDirty) {
    G.tDirty.delete(cid);
    const cx = cid % cw, cy = (cid / cw) | 0;
    renderTerrainRegion(cx * CHUNK, cy * CHUNK, cx * CHUNK + CHUNK, cy * CHUNK + CHUNK);
    if (performance.now() - t0 > budgetMs) return;
  }
  for (const cid of G.bDirty) {
    G.bDirty.delete(cid);
    renderBldChunk(cid);
    if (performance.now() - t0 > budgetMs * 1.6) return;
  }
}
function fitCamera() {
  let z = Math.min(R.w / G.W, (R.h - 40) / G.H) * 0.98;
  if (R.w < 700) z = Math.max(z, (R.h - 330) / G.H);
  R.cam.z = z; R.cam.minZ = Math.min(z, R.w / G.W) * 0.8; R.cam.x = G.W / 2; R.cam.y = G.H / 2;
  if (R.w < 700) R.cam.y = G.H / 2 + 20 / z;
}
function clampCam() {
  const c = R.cam;
  c.z = clamp(c.z, c.minZ || 2, 48);
  c.x = clamp(c.x, 0, G.W); c.y = clamp(c.y, 0, G.H);
}
const toScreen = (wx, wy) => [(wx - R.cam.x) * R.cam.z + R.w / 2, (wy - R.cam.y) * R.cam.z + R.h / 2];
const toWorld = (sx, sy) => [(sx - R.w / 2) / R.cam.z + R.cam.x, (sy - R.h / 2) / R.cam.z + R.cam.y];

/* ---------- terrain painting ---------- */
const SCAR_COL = [null, [58, 48, 42], [236, 96, 32], [98, 92, 88], [128, 136, 62], [190, 170, 250]];
function renderTerrainRegion(x0, y0, x1, y1) {
  const W = G.W, H = G.H;
  x0 = clamp(x0, 0, W); y0 = clamp(y0, 0, H); x1 = clamp(x1, 0, W); y1 = clamp(y1, 0, H);
  if (x1 <= x0 || y1 <= y0) return;
  const pw = (x1 - x0) * TS, ph = (y1 - y0) * TS;
  const img = R.tctx.createImageData(pw, ph); const d = img.data;
  const hg = G.hgt, sea = G.sea, tile = G.tile, scar = G.scar, farm = G.farm;
  // smooth base colours per tile (blended between tile centres)
  const cx0 = Math.max(0, x0 - 1), cy0 = Math.max(0, y0 - 1), cx1 = Math.min(W - 1, x1), cy1 = Math.min(H - 1, y1);
  const cw = cx1 - cx0 + 1;
  const TC = new Float32Array(cw * (cy1 - cy0 + 1) * 3);
  for (let ty = cy0; ty <= cy1; ty++) for (let tx = cx0; tx <= cx1; tx++) {
    const i = ty * W + tx; const t = tile[i];
    let c = BIOMES[t <= 2 ? T.SAND : t].c;
    if (scar[i]) c = SCAR_COL[scar[i]];
    else if (farm[i]) c = [168, 166, 86];
    else {
      const e = (hg[i] - sea) / (1 - sea);
      if (e > 0.3 && t !== T.PEAK && t !== T.SNOW) c = mixC(c, [150, 140, 126], Math.min(0.5, (e - 0.3) * 1.2));
    }
    const v = 0.96 + hash2(tx, ty, 5) * 0.08;
    const o = ((ty - cy0) * cw + (tx - cx0)) * 3;
    TC[o] = c[0] * v; TC[o + 1] = c[1] * v; TC[o + 2] = c[2] * v;
  }
  const tco = (tx, ty) => ((clamp(ty, cy0, cy1) - cy0) * cw + (clamp(tx, cx0, cx1) - cx0)) * 3;
  let p = 0;
  for (let py = 0; py < ph; py++) {
    const ay = y0 * TS + py;
    const gy = ay / TS + 0.5 / TS;
    const fy = gy - 0.5;
    let ty0 = Math.floor(fy); const vy = fy - ty0;
    let ty1 = ty0 + 1; if (ty0 < 0) ty0 = 0; if (ty1 > H - 1) ty1 = H - 1;
    for (let px = 0; px < pw; px++) {
      const ax = x0 * TS + px;
      const gx = ax / TS + 0.5 / TS;
      const fx = gx - 0.5;
      let tx0 = Math.floor(fx); const vx = fx - tx0;
      let tx1 = tx0 + 1; if (tx0 < 0) tx0 = 0; if (tx1 > W - 1) tx1 = W - 1;
      const h00 = hg[ty0 * W + tx0], h10 = hg[ty0 * W + tx1], h01 = hg[ty1 * W + tx0], h11 = hg[ty1 * W + tx1];
      const h = (h00 * (1 - vx) + h10 * vx) * (1 - vy) + (h01 * (1 - vx) + h11 * vx) * vy;
      const dhx = (h10 - h00) * (1 - vy) + (h11 - h01) * vy;
      const dhy = (h01 - h00) * (1 - vx) + (h11 - h10) * vx;
      const n = hash2(ax, ay, 3);
      let jx = Math.floor(gx + (hash2(ax, ay, 7) - 0.5) * 0.8), jy = Math.floor(gy + (hash2(ax, ay, 13) - 0.5) * 0.8);
      if (jx < 0) jx = 0; else if (jx >= W) jx = W - 1;
      if (jy < 0) jy = 0; else if (jy >= H) jy = H - 1;
      const i = jy * W + jx;
      const t = tile[i];
      let r, g, b;
      if (h < sea && t !== T.ICE || (t <= 2 && h < sea + 0.004)) {
        const depth = clamp((sea - h) / sea * 1.6, 0, 1);
        const c = WATER_LUT[(depth * 64) | 0];
        const s = 1 + (dhx + dhy) * 1.2 + (n - 0.5) * 0.05;
        r = c[0] * s; g = c[1] * s; b = c[2] * s;
        if (depth < 0.02) { const f = (1 - depth / 0.02) * 0.45; r = lerp(r, 205, f); g = lerp(g, 232, f); b = lerp(b, 236, f); }
      } else {
        const tt = t <= 2 ? T.SAND : t;
        const o00 = tco(tx0, ty0), o10 = tco(tx1, ty0), o01 = tco(tx0, ty1), o11 = tco(tx1, ty1), oj = tco(jx, jy);
        const w00 = (1 - vx) * (1 - vy), w10 = vx * (1 - vy), w01 = (1 - vx) * vy, w11 = vx * vy;
        let cr = (TC[o00] * w00 + TC[o10] * w10 + TC[o01] * w01 + TC[o11] * w11) * 0.55 + TC[oj] * 0.45;
        let cg = (TC[o00 + 1] * w00 + TC[o10 + 1] * w10 + TC[o01 + 1] * w01 + TC[o11 + 1] * w11) * 0.55 + TC[oj + 1] * 0.45;
        let cb = (TC[o00 + 2] * w00 + TC[o10 + 2] * w10 + TC[o01 + 2] * w01 + TC[o11 + 2] * w11) * 0.55 + TC[oj + 2] * 0.45;
        let m = 1;
        const sc = scar[i];
        if (sc) {
          let c = SCAR_COL[sc];
          if (sc === S.BURNT && n > 0.965) c = [190, 86, 38];
          else if (sc === S.LAVA) c = n < 0.3 ? [130, 40, 18] : n > 0.85 ? [255, 190, 70] : c;
          else if (sc === S.WASTE && n > 0.72) c = [74, 80, 42];
          else if (sc === S.CRYSTAL && n > 0.88) c = [245, 235, 255];
          cr = c[0]; cg = c[1]; cb = c[2];
        } else if (farm[i]) {
          const lx = ax % TS, ly = ay % TS;
          const orient = hash2(jx, jy, 9) > 0.5;
          const stripe = ((orient ? lx : ly) >> 1) & 1;
          const crop = hash2(jx, jy, 11);
          const c = stripe ? (crop > 0.5 ? [204, 184, 100] : [180, 170, 84]) : (crop > 0.5 ? [150, 168, 80] : [132, 150, 70]);
          cr = c[0]; cg = c[1]; cb = c[2];
          if (lx === 0 || ly === 0) m *= 0.84;
        } else if (BIOMES[tt].tree) {
          const cn = hash2(ax >> 1, ay >> 1, 21);
          if (cn > 0.58) m *= 0.72; else if (cn < 0.2) m *= 1.16;
        } else if (tt === T.ICE) {
          const cr2 = hash2(ax >> 1, ay >> 1, 31);
          if (cr2 > 0.9) m *= 0.9; else if (cr2 < 0.1) m *= 1.04;
        } else if (tt === T.DESERT || tt === T.SAND) {
          m *= 0.97 + Math.sin((ax + ay * 0.6) * 0.7 + hash2(jx, jy, 2) * 6) * 0.025;
        }
        const e = (h - sea) / (1 - sea);
        const K = tt === T.SNOW || tt === T.PEAK ? 5 : 7.5;
        let s = clamp(1 + (dhx + dhy) * K * (1 + e), 0.5, 1.5);
        s *= 0.97 + n * 0.05;
        r = cr * m * s; g = cg * m * s; b = cb * m * s;
      }
      d[p++] = r > 255 ? 255 : r; d[p++] = g > 255 ? 255 : g; d[p++] = b > 255 ? 255 : b; d[p++] = 255;
    }
  }
  R.tctx.putImageData(img, x0 * TS, y0 * TS);
  drawRivers(x0, y0, x1, y1);
}
function drawRivers(x0, y0, x1, y1) {
  const c = R.tctx, W = G.W;
  c.save();
  c.beginPath(); c.rect(x0 * TS, y0 * TS, (x1 - x0) * TS, (y1 - y0) * TS); c.clip();
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(58,124,170,0.95)';
  for (const path of G.rivers) {
    if (path.length < 2) continue;
    let bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1;
    for (const i of path) { const x = i % W, y = (i / W) | 0; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    if (bx1 < x0 - 2 || bx0 > x1 + 1 || by1 < y0 - 2 || by0 > y1 + 1) continue;
    const P = path.map(i => [(i % W + 0.5) * TS, (((i / W) | 0) + 0.5) * TS, isWaterT(G.tile[i])]);
    const CH = 6;
    for (let s = 1; s < P.length; s += CH) {
      c.lineWidth = TS * (0.16 + Math.min(0.32, s / 80));
      c.beginPath();
      let started = false;
      for (let k = s; k < Math.min(P.length, s + CH); k++) {
        const a = P[k - 1], b = P[k];
        if (a[2] && b[2]) { started = false; continue; }
        const mx0 = k >= 2 ? (P[k - 2][0] + a[0]) / 2 : a[0], my0 = k >= 2 ? (P[k - 2][1] + a[1]) / 2 : a[1];
        const mx1 = (a[0] + b[0]) / 2, my1 = (a[1] + b[1]) / 2;
        if (!started) { c.moveTo(mx0, my0); started = true; }
        c.quadraticCurveTo(a[0], a[1], mx1, my1);
        if (k === P.length - 1) c.lineTo(b[0], b[1]);
      }
      c.stroke();
    }
  }
  c.restore();
}

/* ---------- political / data overlay ---------- */
function overlayColor(i) {
  const sid = G.ownS[i]; if (sid < 0) return null;
  const s = G.sMap.get(sid); if (!s) return null;
  const k = G.kMap.get(s.kid); if (!k) return null;
  switch (R.mode) {
    case 'era': return ERAS[k.era].rgb;
    case 'faith': { const r = G.rMap.get(s.rel); return r ? r.rgb : [90, 90, 96]; }
    case 'species': return G.lineages[s.lin].rgb;
    case 'pop': { const v = clamp(Math.log10(Math.max(1, s.pop)) / 7.3, 0, 1); return mixC([40, 60, 110], [255, 214, 120], v); }
    default: return k.rgb;
  }
}
function overlayKey(i) {
  const sid = G.ownS[i]; if (sid < 0) return -1;
  if (R.mode === 'terrain' || R.mode === 'resources' || R.mode === 'political' || R.mode === 'era') return G.ownK[i];
  return sid;
}
function renderPolitical() {
  const W = G.W, H = G.H, img = R.polImg, d = img.data;
  d.fill(0);
  const soft = R.mode === 'terrain' || R.mode === 'resources';
  const fillA = soft ? 46 : 140, edgeA = soft ? 200 : 235;
  const PW = W * PS;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const key = overlayKey(i);
    if (key < 0) continue;
    const c = overlayColor(i); if (!c) continue;
    const L = x > 0 ? overlayKey(i - 1) !== key : true, Rr = x < W - 1 ? overlayKey(i + 1) !== key : true;
    const U = y > 0 ? overlayKey(i - W) !== key : true, D = y < H - 1 ? overlayKey(i + W) !== key : true;
    const kb = G.ownK[i];
    const kL = x > 0 && G.ownK[i - 1] !== kb, kR = x < W - 1 && G.ownK[i + 1] !== kb, kU = y > 0 && G.ownK[i - W] !== kb, kD = y < H - 1 && G.ownK[i + W] !== kb;
    for (let sy = 0; sy < PS; sy++) for (let sx = 0; sx < PS; sx++) {
      const o = ((y * PS + sy) * PW + x * PS + sx) * 4;
      const edge = (sx === 0 && L) || (sx === PS - 1 && Rr) || (sy === 0 && U) || (sy === PS - 1 && D);
      const kedge = (sx === 0 && kL) || (sx === PS - 1 && kR) || (sy === 0 && kU) || (sy === PS - 1 && kD);
      if (edge) {
        const f = kedge || R.mode === 'terrain' || R.mode === 'political' || R.mode === 'era' ? 1.25 : 1.05;
        d[o] = Math.min(255, c[0] * f); d[o + 1] = Math.min(255, c[1] * f); d[o + 2] = Math.min(255, c[2] * f); d[o + 3] = kedge || R.mode !== 'terrain' ? edgeA : 120;
      } else { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = fillA; }
    }
  }
  R.pctx.putImageData(img, 0, 0);
  G.dirtyPol = false;
}

/* ---------- roads ---------- */
function roadStyle(era) {
  if (era >= 11) return ['rgba(120,210,255,0.9)', 0.24, 'rgba(220,250,255,0.9)'];
  if (era >= 8) return ['rgba(64,64,72,0.95)', 0.3, 'rgba(230,210,120,0.7)'];
  if (era >= 7) return ['rgba(70,58,54,0.95)', 0.22, 'rgba(150,140,130,0.8)'];
  if (era >= 4) return ['rgba(176,166,146,0.95)', 0.24, null];
  return ['rgba(150,118,80,0.8)', 0.16, null];
}
function renderInfra() {
  const c = R.ictx, W = G.W, H = G.H;
  c.clearRect(0, 0, R.infra.width, R.infra.height);
  c.lineCap = 'round';
  const groups = new Map();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!G.road[i]) continue;
    const k = G.kMap.get(G.ownK[i]);
    const era = k ? k.era : 1;
    const sty = roadStyle(era).join();
    let arr = groups.get(sty); if (!arr) { arr = []; groups.set(sty, arr); }
    const nbs = [[1, 0], [0, 1], [1, 1], [-1, 1]];
    for (const [dx, dy] of nbs) {
      const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue;
      const j = idx(nx, ny); if (!G.road[j]) continue;
      if (dx !== 0 && dy !== 0 && (G.road[idx(x + dx, y)] || G.road[idx(x, y + dy)])) continue;
      arr.push(x, y, nx, ny);
    }
  }
  for (const [sty, arr] of groups) {
    const [col, w, mid] = sty.split(',').length > 3 ? parseStyle(sty) : parseStyle(sty);
    c.strokeStyle = col; c.lineWidth = TS * w;
    c.beginPath();
    for (let k = 0; k < arr.length; k += 4) { c.moveTo((arr[k] + 0.5) * TS, (arr[k + 1] + 0.5) * TS); c.lineTo((arr[k + 2] + 0.5) * TS, (arr[k + 3] + 0.5) * TS); }
    c.stroke();
    if (mid) {
      c.strokeStyle = mid; c.lineWidth = TS * 0.07;
      c.setLineDash([TS * 0.25, TS * 0.25]);
      c.beginPath();
      for (let k = 0; k < arr.length; k += 4) { c.moveTo((arr[k] + 0.5) * TS, (arr[k + 1] + 0.5) * TS); c.lineTo((arr[k + 2] + 0.5) * TS, (arr[k + 3] + 0.5) * TS); }
      c.stroke(); c.setLineDash([]);
    }
  }
  G.dirtyRoads = false;
}
function parseStyle(s) {
  const m = s.match(/rgba\([^)]*\)|[\d.]+|null/g);
  return [m[0], parseFloat(m[1]), m[2] === 'null' || !m[2] ? null : m[2]];
}

/* ---------- sprite art ---------- */
function sprite(key, w, h, draw) {
  let s = R.sprites.get(key);
  if (s) return s;
  s = document.createElement('canvas'); s.width = w; s.height = h;
  const c = s.getContext('2d');
  draw(c, w, h);
  R.sprites.set(key, s);
  if (R.sprites.size > 4000) R.sprites.clear();
  return s;
}
const fr = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
function poly(c, pts, col) { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); }
function circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function windows(c, x, y, w, h, cols, rows, col, gap) {
  const cw = w / cols, rh = h / rows;
  for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) fr(c, x + a * cw + gap, y + b * rh + gap, Math.max(1, cw - gap * 2), Math.max(1, rh - gap * 2), col);
}
// building sprites: 24 wide x 40 tall, ground line y=36
function artHouse(c, era, kc, v) {
  const K = rgbs(kc), Kd = rgbs(shadeC(kc, 0.62)), vr = v % 4, hv = (v >> 2) % 3;
  if (era === 0) {
    const n = vr < 2 ? 1 : 2;
    for (let t = 0; t < n; t++) {
      const x = n === 1 ? 12 : (t ? 16 : 8), w = n === 1 ? 15 : 10, h = n === 1 ? 14 : 11;
      fr(c, x - 0.5, 36 - h - 3, 1, 4, '#5a4030');
      poly(c, [x - w / 2, 36, x, 36 - h, x + w / 2, 36], '#a87e56');
      poly(c, [x, 36 - h, x + w / 2, 36, x + 1, 36], '#7d5a3c');
      fr(c, x - w / 4, 36 - h * 0.55, w / 2, 1.6, K);
      poly(c, [x - 1.5, 36, x, 36 - h * 0.42, x + 1.5, 36], '#2e2118');
    }
  } else if (era === 1) {
    fr(c, 5, 27, 14, 9, '#9a7048'); fr(c, 13, 27, 6, 9, '#7a5634');
    poly(c, [2, 28.5, 12, 15 - hv, 22, 28.5], '#ccab5c'); poly(c, [12, 15 - hv, 22, 28.5, 13, 28.5], '#a88c46');
    fr(c, 10, 30, 3, 6, '#33251a'); fr(c, 11, 14 - hv, 2, 2, K);
  } else if (era <= 3) {
    const front = era === 2 ? '#d2b07e' : '#aaa296', side = era === 2 ? '#a88a5e' : '#86807a', top = era === 2 ? '#e2c898' : '#c4bdb2';
    const hh = 11 + hv * 2;
    fr(c, 4, 36 - hh, 12, hh, front); fr(c, 16, 36 - hh + 2, 5, hh - 2, side); fr(c, 4, 36 - hh - 2, 17, 3, top);
    fr(c, 8, 30, 3, 6, '#3a2a1e'); fr(c, 12.5, 36 - hh + 3, 2, 2, '#3a2a1e');
    fr(c, 4, 36 - hh - 3, 6, 1.5, K);
  } else if (era === 4) {
    fr(c, 4, 23, 16, 13, '#e8e1cf'); fr(c, 16, 23, 4, 13, '#c9c1ad');
    poly(c, [2, 24, 12, 16, 22, 24], '#b85c3c'); poly(c, [12, 16, 22, 24, 12, 24], '#97482e');
    for (let k = 0; k < 4; k++) fr(c, 5.5 + k * 3.6, 25, 1.2, 11, '#fffaf0');
    fr(c, 10, 30, 3, 6, '#5a4232'); fr(c, 3, 35, 18, 1.5, '#cfc5ae');
  } else if (era === 5) {
    const hh = 12 + hv;
    fr(c, 5, 36 - hh, 14, hh, '#ece3cd'); fr(c, 15, 36 - hh, 4, hh, '#cdc3ac');
    c.strokeStyle = '#5c3d28'; c.lineWidth = 1.1;
    c.strokeRect(5.5, 36 - hh + 0.5, 13, hh - 1);
    c.beginPath(); c.moveTo(5.5, 36 - hh + 0.5); c.lineTo(18.5, 35.5); c.moveTo(18.5, 36 - hh + 0.5); c.lineTo(5.5, 35.5); c.stroke();
    poly(c, [3, 37 - hh, 12, 24 - hh, 21, 37 - hh], Kd); poly(c, [12, 24 - hh, 21, 37 - hh, 13, 37 - hh], rgbs(shadeC(kc, 0.48)));
    fr(c, 16, 26 - hh, 2.5, 6, '#7d6a5a'); fr(c, 10, 31, 3, 5, '#4a3020');
  } else if (era === 6) {
    const hh = 16 + hv * 2;
    fr(c, 4, 36 - hh, 16, hh, '#dfc9a2'); fr(c, 16, 36 - hh, 4, hh, '#bba57f');
    windows(c, 5, 38 - hh, 11, hh - 8, 3, 2, '#4d5a6a', 1.2);
    poly(c, [3, 37 - hh, 12, 29 - hh, 21, 37 - hh], '#934c37');
    fr(c, 9, 31, 4, 5, '#5a3a28'); fr(c, 4, 37 - hh, 16, 1, K);
  } else if (era === 7) {
    const hh = 17 + hv * 2;
    fr(c, 3, 36 - hh, 18, hh, '#9c4f3c'); fr(c, 17, 36 - hh, 4, hh, '#7d3d2e');
    windows(c, 4, 38 - hh, 13, hh - 8, 3, 3, '#e8d9a8', 1.3);
    poly(c, [2, 37 - hh, 12, 31 - hh, 22, 37 - hh], '#5d5a5c');
    fr(c, 15, 28 - hh, 3, 6, '#6c3a2e'); fr(c, 9, 31, 3, 5, '#2a1f1a');
  } else if (era === 8) {
    const hh = 12 + hv * 3, wall = ['#cdc2aa', '#b9a48a', '#d8cfc0', '#a99a86'][vr];
    fr(c, 4, 36 - hh, 16, hh, wall); fr(c, 16, 36 - hh, 4, hh, rgbs(shadeC(hexToRgb(wall), 0.8)));
    windows(c, 5, 38 - hh, 11, hh - 6, 3, Math.max(1, Math.round(hh / 5)), '#43566a', 1.1);
    fr(c, 3, 35 - hh, 18, 2, '#9a9080'); fr(c, 9, 31, 4, 5, '#2b2a2a'); fr(c, 4, 33 - hh, 4, 2, K);
  } else if (era === 9) {
    const hh = 12 + hv * 4, wall = ['#dcdcd5', '#c8ccd2', '#e2d9c8', '#b7c0c6'][vr];
    fr(c, 4, 36 - hh, 16, hh, wall); fr(c, 16, 36 - hh, 4, hh, rgbs(shadeC(hexToRgb(wall), 0.8)));
    for (let y = 38 - hh; y < 32; y += 3.2) fr(c, 4, y, 16, 1.6, vr === 1 ? '#6b7f6a' : '#4f6475');
    fr(c, 4, 36 - hh, 16, 1.5, K);
    if (vr === 3) { fr(c, 2, 33, 4, 3, '#5b8a4a'); fr(c, 18, 33, 4, 3, '#5b8a4a'); }
  } else if (era === 10) {
    const hh = 13 + hv * 5;
    const hues = [['#9cc3e0', '#5f86ab'], ['#a6d8d2', '#5f9e98'], ['#c4c9d4', '#7d8696'], ['#b3c6ee', '#6c84b8']][vr];
    const gr = c.createLinearGradient(5, 0, 19, 0); gr.addColorStop(0, hues[0]); gr.addColorStop(1, hues[1]);
    c.fillStyle = gr; c.fillRect(5, 36 - hh, 14, hh);
    c.globalAlpha = 0.35; poly(c, [5, 36 - hh + 6, 11, 36 - hh, 15, 36 - hh, 5, 36 - hh + 14], '#ffffff'); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(30,50,70,0.4)'; c.lineWidth = 0.6;
    for (let y = 38 - hh; y < 36; y += 2.5) { c.beginPath(); c.moveTo(5, y); c.lineTo(19, y); c.stroke(); }
    fr(c, 5, 36 - hh, 14, 1.6, K);
  } else if (era === 11) {
    const hh = 15 + hv * 4;
    fr(c, 7, 36 - hh + 4, 10, hh - 4, '#e9eef3'); circ(c, 12, 36 - hh + 4, 5, '#f4f7fa');
    fr(c, 14, 36 - hh + 4, 3, hh - 4, '#c6ced8');
    for (let y = 40 - hh; y < 34; y += 4) fr(c, 7, y, 10, 0.9, '#6ff0ff');
    fr(c, 11.5, 36 - hh - 4, 1, 4, '#cfd8e2'); circ(c, 12, 36 - hh - 4, 1, K);
  } else {
    // stellar habitat pods: glassy domes on a pale plinth
    const cc = mixC(kc, [225, 215, 255], 0.65);
    const r = 7 + hv;
    fr(c, 3, 33, 18, 3, '#e6e2f2');
    const gr = c.createRadialGradient(10, 33 - r * 0.7, 1, 12, 33, r + 2);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, rgbs(cc, 0.85)); gr.addColorStop(1, rgbs(shadeC(cc, 0.7), 0.9));
    c.fillStyle = gr; c.beginPath(); c.ellipse(12, 33, r, r * 0.95, 0, Math.PI, 0); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 0.6;
    c.beginPath(); c.ellipse(12, 33, r * 0.55, r * 0.95, 0, Math.PI, 0); c.stroke();
    if (vr >= 2) { fr(c, 11.6, 33 - r - 5, 0.8, 5, '#d9d2ee'); circ(c, 12, 33 - r - 5, 1, '#ffffff'); }
  }
}
function artTower(c, era, kc, v) {
  const K = rgbs(kc), hv = v % 4;
  const top = 2;
  if (era <= 8) {
    const hh = 40 + hv * 3;
    fr(c, 6, 62 - hh, 12, hh, '#d8cba8'); fr(c, 14, 62 - hh, 4, hh, '#b2a582');
    fr(c, 8, 58 - hh, 8, 4, '#d8cba8'); fr(c, 10, 54 - hh, 4, 4, '#cbbd98'); fr(c, 11.5, 48 - hh, 1, 6, '#9a8f78');
    windows(c, 7, 64 - hh, 7, hh - 6, 2, Math.round(hh / 4), '#4d5d6c', 0.8);
    fr(c, 6, 62 - hh, 12, 1.5, K);
  } else if (era === 9) {
    const hh = 44 + hv * 3;
    fr(c, 6, 62 - hh, 12, hh, '#c9ccd0'); fr(c, 14, 62 - hh, 4, hh, '#a1a5aa');
    for (let y = 64 - hh; y < 60; y += 2.6) fr(c, 6, y, 12, 1.2, '#41596b');
    fr(c, 6, 62 - hh, 12, 2, K);
  } else if (era === 10) {
    const hh = 48 + hv * 3;
    const gr = c.createLinearGradient(6, 0, 18, 0); gr.addColorStop(0, '#a8d0ec'); gr.addColorStop(1, '#4f7ba3');
    c.fillStyle = gr; poly(c, [6, 62, 6, 62 - hh + 6, 12, 62 - hh, 18, 62 - hh + 6, 18, 62], gr);
    c.globalAlpha = 0.3; poly(c, [6, 62 - hh + 10, 12, 62 - hh + 2, 14, 62 - hh + 2, 6, 62 - hh + 22], '#fff'); c.globalAlpha = 1;
    fr(c, 11.5, 62 - hh - 5, 1, 5, '#cfd8e2'); fr(c, 6, 62 - hh + 6, 12, 1.2, K);
  } else if (era === 11) {
    const hh = 52 + hv * 2;
    poly(c, [8, 62, 9, 62 - hh + 8, 12, 62 - hh, 15, 62 - hh + 8, 16, 62], '#eef2f6');
    poly(c, [12, 62 - hh, 15, 62 - hh + 8, 16, 62, 13, 62], '#c4ccd6');
    c.strokeStyle = '#7ff3ff'; c.lineWidth = 1; c.beginPath(); c.ellipse(12, 62 - hh * 0.6, 7, 2, 0, 0, TAU); c.stroke();
    for (let y = 62 - hh + 12; y < 60; y += 5) fr(c, 9, y, 6, 0.8, '#7ff3ff');
    circ(c, 12, 62 - hh, 1.2, K);
  } else {
    const hh = 54 + hv * 2;
    const cc = mixC(kc, [215, 195, 255], 0.5);
    c.globalAlpha = 0.9;
    poly(c, [12, 62 - hh, 17, 62 - hh * 0.5, 15, 62, 9, 62, 7, 62 - hh * 0.5], rgbs(cc));
    poly(c, [12, 62 - hh, 17, 62 - hh * 0.5, 15, 62, 12, 62], rgbs(shadeC(cc, 0.75)));
    c.globalAlpha = 0.7; poly(c, [12, 62 - hh, 9.5, 62 - hh * 0.6, 11, 62 - hh * 0.4], '#fff'); c.globalAlpha = 1;
    circ(c, 12, 62 - hh + 2, 1.4, '#ffffff');
  }
  void top;
}
function flag(c, x, y, K, h) { fr(c, x, y, 0.8, h || 7, '#3d3028'); poly(c, [x + 0.8, y, x + 6, y + 1.5, x + 0.8, y + 3.2], K); }
// seat of power: 36 wide x 48 tall, ground y=44
function artCenter(c, era, kc, v) {
  const K = rgbs(kc), Kd = rgbs(shadeC(kc, 0.6));
  if (era === 0) {
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; fr(c, 18 + Math.cos(a) * 9 - 1, 40 + Math.sin(a) * 3.5 - 4, 2, 4, '#8b7d6c'); }
    fr(c, 16.5, 22, 3, 20, '#6e4d33'); fr(c, 15, 24, 6, 3, K); fr(c, 15, 30, 6, 2, '#c08a4a'); circ(c, 18, 22, 2.5, '#6e4d33');
    circ(c, 18, 41, 3, '#ff9a3a'); circ(c, 18, 40, 1.8, '#ffe08a');
  } else if (era === 1) {
    fr(c, 4, 32, 28, 12, '#8e6844'); fr(c, 24, 32, 8, 12, '#70502f');
    poly(c, [1, 33, 6, 22, 30, 22, 35, 33], '#c7a557'); poly(c, [30, 22, 35, 33, 24, 33], '#a68a44');
    fr(c, 15, 36, 5, 8, '#32241a'); flag(c, 29, 13, K, 10);
  } else if (era === 2) {
    poly(c, [3, 44, 33, 44, 29, 37, 7, 37], '#cfa970'); poly(c, [8, 37, 28, 37, 25, 30, 11, 30], '#d9b67e');
    poly(c, [12, 30, 24, 30, 22, 23, 14, 23], '#e3c28c'); fr(c, 15, 18, 6, 5, '#c79a5c'); fr(c, 15, 17, 6, 1.5, K);
    fr(c, 17, 37, 2, 7, '#6f5236'); fr(c, 17, 30, 2, 7, '#6f5236');
  } else if (era === 3) {
    fr(c, 5, 26, 26, 18, '#aaa194'); fr(c, 24, 26, 7, 18, '#857e74'); fr(c, 4, 24, 28, 3, '#c1b8aa');
    fr(c, 15, 34, 6, 10, '#3d2e24'); fr(c, 8, 29, 3, 12, K); fr(c, 25, 29, 3, 12, K); flag(c, 17, 13, K, 11);
  } else if (era === 4) {
    fr(c, 3, 41, 30, 3, '#d8cfbb'); fr(c, 4, 26, 28, 15, '#efe8d6');
    poly(c, [2, 27, 18, 17, 34, 27], '#ece4d0'); poly(c, [5, 26, 18, 19, 31, 26], '#c75f3e');
    for (let k = 0; k < 7; k++) fr(c, 5 + k * 4, 28, 1.6, 13, '#ffffff');
    fr(c, 15.5, 33, 5, 8, '#6a4c38'); flag(c, 17.5, 9, K, 9);
  } else if (era === 5) {
    fr(c, 9, 20, 18, 24, '#9a958c'); fr(c, 21, 20, 6, 24, '#7a766e');
    fr(c, 3, 26, 7, 18, '#a6a197'); fr(c, 26, 26, 7, 18, '#86827a');
    for (let k = 0; k < 4; k++) { fr(c, 9 + k * 5, 17, 3, 3, '#9a958c'); }
    fr(c, 3, 23, 2, 3, '#a6a197'); fr(c, 8, 23, 2, 3, '#a6a197'); fr(c, 26, 23, 2, 3, '#86827a'); fr(c, 31, 23, 2, 3, '#86827a');
    poly(c, [14, 44, 14, 38, 18, 35, 22, 38, 22, 44], '#3a2b22'); fr(c, 12, 26, 2, 3, '#2d2a28'); fr(c, 22, 26, 2, 3, '#2d2a28');
    flag(c, 17.5, 6, K, 11); fr(c, 9, 32, 18, 1.5, Kd);
  } else if (era === 6) {
    fr(c, 3, 28, 30, 16, '#e3d2b0'); fr(c, 26, 28, 7, 16, '#c2b08e'); fr(c, 12, 20, 12, 8, '#e8d8b8');
    c.fillStyle = K; c.beginPath(); c.arc(18, 20, 6.5, Math.PI, 0); c.fill();
    fr(c, 17.4, 9, 1.2, 5, '#c8a24a'); circ(c, 18, 9, 1.2, '#e8c35a');
    windows(c, 4, 31, 22, 8, 6, 1, '#4d5868', 1); fr(c, 15, 37, 6, 7, '#5a3c2a');
  } else if (era === 7) {
    fr(c, 3, 28, 30, 16, '#9e5442'); fr(c, 26, 28, 7, 16, '#7f4234'); windows(c, 4, 31, 22, 10, 6, 2, '#ead9a6', 1.2);
    fr(c, 14, 10, 8, 20, '#a95c48'); poly(c, [13, 11, 18, 4, 23, 11], '#5d5a5c');
    circ(c, 18, 16, 2.8, '#f5efdc'); fr(c, 17.6, 14, 0.8, 2.2, '#222'); fr(c, 18, 15.6, 1.8, 0.8, '#222'); flag(c, 18, -2, K, 6);
  } else if (era === 8) {
    fr(c, 2, 30, 32, 14, '#efece4'); fr(c, 27, 30, 7, 14, '#cfcac0'); fr(c, 1, 28, 34, 3, '#dcd7cc');
    for (let k = 0; k < 8; k++) fr(c, 4 + k * 3.8, 31, 1.4, 12, '#ffffff');
    fr(c, 12, 22, 12, 6, '#e8e4da'); c.fillStyle = '#f6f4ee'; c.beginPath(); c.arc(18, 22, 6, Math.PI, 0); c.fill();
    fr(c, 17.4, 12, 1.2, 5, '#bdb7aa'); flag(c, 18, 5, K, 7);
  } else if (era <= 10) {
    const hh = era === 9 ? 34 : 40;
    fr(c, 2, 36, 32, 8, '#cfd3d8'); fr(c, 10, 44 - hh, 16, hh, era === 9 ? '#d7dadd' : '#7fa6c8');
    fr(c, 21, 44 - hh, 5, hh, era === 9 ? '#aeb2b7' : '#557c9f');
    for (let y = 46 - hh; y < 42; y += 3) fr(c, 10, y, 16, 1.2, era === 9 ? '#41596b' : 'rgba(255,255,255,0.35)');
    fr(c, 10, 44 - hh, 16, 2.5, K); fr(c, 17.5, 36 - hh, 1, 8, '#c4ccd4');
  } else if (era === 11) {
    fr(c, 4, 38, 28, 6, '#dfe5eb');
    poly(c, [12, 44, 14, 6, 18, 0, 22, 6, 24, 44], '#eef2f6'); poly(c, [18, 0, 22, 6, 24, 44, 18, 44], '#c3ccd6');
    c.strokeStyle = '#7ff3ff'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(18, 18, 13, 3.5, 0, 0, TAU); c.stroke();
    c.beginPath(); c.ellipse(18, 30, 10, 2.5, 0, 0, TAU); c.stroke(); circ(c, 18, 1.5, 1.6, K);
  } else {
    const cc = mixC(kc, [225, 205, 255], 0.5);
    c.globalAlpha = 0.92;
    poly(c, [18, 0, 25, 24, 22, 44, 14, 44, 11, 24], rgbs(cc));
    poly(c, [18, 0, 25, 24, 22, 44, 18, 44], rgbs(shadeC(cc, 0.75)));
    poly(c, [8, 44, 6, 32, 10, 26, 13, 44], rgbs(shadeC(cc, 0.9))); poly(c, [23, 44, 26, 26, 30, 32, 28, 44], rgbs(shadeC(cc, 0.8)));
    c.globalAlpha = 0.75; poly(c, [18, 0, 14, 18, 16, 26], '#ffffff'); c.globalAlpha = 1;
    circ(c, 18, 4, 2, '#ffffff');
  }
}
function artTemple(c, era, kc, v) {
  const K = rgbs(kc);
  if (era <= 1) {
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; const x = 12 + Math.cos(a) * 8, y = 31 + Math.sin(a) * 3.5; fr(c, x - 1.2, y - 7, 2.4, 7, '#8f877c'); fr(c, x - 1.2, y - 7, 1, 7, '#a9a196'); }
    fr(c, 11, 26, 2, 6, '#7b7369');
  } else if (era <= 4) {
    poly(c, [3, 36, 21, 36, 17, 30, 7, 30], '#d8c39a'); poly(c, [8, 30, 16, 30, 14, 24, 10, 24], '#e3d0a8');
    fr(c, 10.5, 19, 3, 5, K); fr(c, 11, 31, 2, 5, '#5a4232');
  } else if (era <= 6) {
    fr(c, 5, 22, 14, 14, '#d4ccbb'); fr(c, 15, 22, 4, 14, '#b2aa98');
    poly(c, [4, 23, 12, 14, 20, 23], '#6c6a78'); fr(c, 10.5, 4, 3, 12, '#cfc7b6'); poly(c, [10, 5, 12, 0, 14, 5], '#6c6a78');
    circ(c, 12, 27, 2.2, K); fr(c, 10.5, 31, 3, 5, '#4a3628');
  } else if (era <= 9) {
    fr(c, 4, 24, 16, 12, '#e4dfd4'); fr(c, 16, 24, 4, 12, '#c3bdb0');
    c.fillStyle = '#b9c3ca'; c.beginPath(); c.arc(12, 24, 6, Math.PI, 0); c.fill(); fr(c, 11.5, 13, 1, 5, '#a8a29a');
    windows(c, 5, 27, 10, 4, 3, 1, K, 0.8); fr(c, 10.5, 31, 3, 5, '#4a3628');
  } else {
    circ(c, 12, 25, 9, '#f1f4f8'); circ(c, 14, 27, 7, '#d3dae3'); circ(c, 12, 25, 3, K); fr(c, 4, 34, 16, 2, '#cfd6de');
  }
}
function artMine(c, era) {
  if (era < 7) {
    poly(c, [1, 36, 8, 22, 16, 20, 23, 36], '#8a7c6c'); poly(c, [16, 20, 23, 36, 14, 36], '#6c6052');
    c.fillStyle = '#1f1a16'; c.beginPath(); c.arc(11, 36, 4.5, Math.PI, 0); c.fill();
    fr(c, 6, 31, 1.2, 5, '#6e4d33'); fr(c, 15, 31, 1.2, 5, '#6e4d33'); fr(c, 6, 30.5, 10, 1.2, '#6e4d33');
    fr(c, 17, 32, 5, 3, '#5a4a3c'); circ(c, 18, 35.5, 1, '#333'); circ(c, 21, 35.5, 1, '#333'); fr(c, 17.5, 31, 4, 1.5, '#d0a040');
  } else {
    poly(c, [1, 36, 6, 28, 18, 28, 23, 36], '#7d7064');
    c.strokeStyle = '#4b4f55'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(7, 36); c.lineTo(12, 8); c.lineTo(17, 36); c.moveTo(8.5, 28); c.lineTo(15.5, 28); c.moveTo(10, 20); c.lineTo(14, 20); c.moveTo(8, 32); c.lineTo(14, 20); c.stroke();
    circ(c, 12, 8, 2.4, '#5d6168'); circ(c, 12, 8, 1, '#a5aab0');
  }
}
// training grounds, schools, markets and workshops: where villagers go to learn and work
function artBarracks(c, era, kc) {
  const K = rgbs(kc);
  if (era < 7) {
    fr(c, 2, 26, 16, 10, '#8a6a48'); poly(c, [1, 27, 10, 21, 19, 27], '#5e4630'); fr(c, 8, 30, 3, 6, '#3d2c1e');
    for (let k = 0; k < 5; k++) fr(c, 1 + k * 5, 33, 1, 4, '#6e5236'); fr(c, 1, 33.5, 22, 0.8, '#6e5236');
    fr(c, 20, 18, 1, 18, '#5a4030'); poly(c, [21, 18, 24, 20, 21, 22.5], K);
    fr(c, 19, 30, 3, 1.2, '#c8c8c8'); fr(c, 20.2, 27, 0.8, 5, '#8b7a60');
  } else {
    fr(c, 2, 24, 20, 12, '#6f7468'); fr(c, 2, 24, 20, 2, '#575b52'); windows(c, 3, 27, 18, 4, 5, 1, '#b8c0a0', 1);
    fr(c, 10, 31, 4, 5, '#3a3d36'); fr(c, 21, 12, 1, 12, '#444'); poly(c, [22, 12, 24, 13.5, 22, 15], K);
  }
}
function artSchool(c, era, kc) {
  const K = rgbs(kc);
  fr(c, 3, 24, 18, 12, era >= 7 ? '#c7b8a0' : '#b08a62'); poly(c, [2, 25, 12, 17, 22, 25], era >= 7 ? '#7a4a3a' : '#6b4a2e');
  fr(c, 10.5, 12, 3, 6, '#8a6a48'); circ(c, 12, 13, 1.2, '#e0c060');
  windows(c, 4, 27, 16, 4, 4, 1, '#f2e2b0', 1); fr(c, 10.5, 31, 3, 5, '#4a3628');
  fr(c, 5, 22, 6, 1.5, K);
}
function artMarket(c, era, kc) {
  const K = rgbs(kc);
  for (let k = 0; k < 2; k++) {
    const x = 2 + k * 11;
    fr(c, x, 29, 9, 7, '#8a6440'); fr(c, x + 0.5, 30, 8, 2, '#c99a5a');
    for (let s = 0; s < 4; s++) poly(c, [x + s * 2.25, 24, x + s * 2.25 + 2.25, 24, x + s * 2.25 + 2.25, 28, x + s * 2.25, 28], s % 2 ? '#efe6d2' : (k ? K : '#c84a3a'));
    fr(c, x, 24, 0.8, 12, '#5a4030'); fr(c, x + 8.2, 24, 0.8, 12, '#5a4030');
    circ(c, x + 2.5, 29.5, 1, '#d24a3a'); circ(c, x + 5, 29.5, 1, '#e8c040'); circ(c, x + 7, 29.5, 1, '#7ac04a');
  }
}
function artWorkshop(c, era) {
  fr(c, 3, 25, 14, 11, era >= 7 ? '#8a8580' : '#7a5a3e'); poly(c, [2, 26, 10, 20, 18, 26], era >= 7 ? '#5a5650' : '#4e3a28');
  fr(c, 13, 14, 3, 9, '#6a5a4e'); circ(c, 14.5, 12, 2, 'rgba(200,200,200,0.5)'); circ(c, 16, 9, 2.5, 'rgba(200,200,200,0.35)');
  fr(c, 7, 30, 4, 6, '#2e241a'); fr(c, 18, 32, 5, 2, '#4a4a4e'); fr(c, 19, 34, 3, 2, '#3a3a3e'); poly(c, [18, 32, 17, 31, 23, 31, 23, 32], '#5a5a60');
}
function artLumber(c, era) {
  fr(c, 3, 26, 9, 10, '#8a6440'); poly(c, [2, 27, 7.5, 21, 13, 27], '#6b4a2e');
  for (let k = 0; k < 3; k++) { fr(c, 13, 34 - k * 2.2, 9, 2, '#9c7048'); circ(c, 22, 35 - k * 2.2, 1, '#d8b080'); }
  if (era >= 7) { fr(c, 7, 14, 2.5, 10, '#6c3a2e'); }
}
function artDock(c, era, kc) {
  fr(c, 2, 31, 20, 2.2, '#8a6440'); for (let k = 0; k < 4; k++) fr(c, 3 + k * 6, 33, 1.2, 4, '#6b4a2e');
  if (era >= 7) {
    c.strokeStyle = '#c98a2a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(6, 31); c.lineTo(6, 14); c.lineTo(18, 14); c.moveTo(6, 18); c.lineTo(10, 14); c.stroke();
    fr(c, 16, 14, 0.8, 8, '#333');
  } else {
    poly(c, [12, 30, 22, 30, 20, 33, 14, 33], '#6e4d33'); fr(c, 16.5, 20, 1, 10, '#5a4030'); poly(c, [17.5, 20, 22, 27, 17.5, 28], '#f2ead8'); fr(c, 17.5, 25, 4, 1.2, rgbs(kc));
  }
}
function artFactory(c, era, kc) {
  const K = rgbs(kc);
  if (era <= 9) {
    const wall = era === 7 ? '#94503e' : '#8e9297', side = era === 7 ? '#753f31' : '#6f7378';
    fr(c, 2, 24, 20, 12, wall); fr(c, 17, 24, 5, 12, side);
    for (let k = 0; k < 3; k++) poly(c, [2 + k * 6, 24, 5 + k * 6, 19, 8 + k * 6, 24], era === 7 ? '#5d5a5c' : '#6c7076');
    fr(c, 4, 8, 3, 16, era === 7 ? '#7d3d2e' : '#9a9ea4'); fr(c, 10, 11, 3, 13, era === 7 ? '#7d3d2e' : '#9a9ea4');
    fr(c, 4, 10, 3, 1.5, '#e8e0d0'); windows(c, 3, 27, 14, 5, 4, 1, era === 7 ? '#e8d9a8' : '#c8d4de', 0.8); fr(c, 2, 34, 20, 2, K);
  } else if (era === 10) {
    fr(c, 2, 26, 20, 10, '#eef1f4'); fr(c, 16, 26, 6, 10, '#cdd4db'); fr(c, 2, 26, 20, 1.5, K);
    circ(c, 7, 26, 4, '#dfe5eb'); windows(c, 3, 29, 12, 4, 4, 1, '#5fa8d8', 0.8);
  } else {
    c.fillStyle = '#e8edf3'; c.beginPath(); c.arc(12, 36, 10, Math.PI, 0); c.fill();
    c.globalAlpha = 0.85; circ(c, 12, 31, 3.5, era >= 12 ? '#e0b0ff' : '#8ff6ff'); c.globalAlpha = 1;
    c.strokeStyle = '#9aa6b2'; c.lineWidth = 0.8; c.beginPath(); c.arc(12, 36, 7, Math.PI, 0); c.stroke();
  }
}
function artSpaceport(c, era, kc) {
  fr(c, 1, 33, 22, 3, '#9aa2aa'); fr(c, 3, 10, 2, 23, '#6f7680');
  for (let y = 12; y < 32; y += 4) fr(c, 3, y, 6, 1, '#6f7680');
  fr(c, 11, 8, 5, 25, '#f3f5f7'); poly(c, [11, 8, 13.5, 1, 16, 8], rgbs(kc)); fr(c, 14, 8, 2, 25, '#cfd5dc');
  poly(c, [9, 33, 11, 26, 11, 33], '#8a929c'); poly(c, [18, 33, 16, 26, 16, 33], '#8a929c'); fr(c, 11, 16, 5, 1.2, rgbs(kc));
}
// wonders 40x56, ground y=52
function artWonder(c, era) {
  switch (era) {
    case 0: for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, x = 20 + Math.cos(a) * 15, y = 46 + Math.sin(a) * 5; fr(c, x - 2, y - 11, 4, 11, '#8f877c'); fr(c, x - 2, y - 11, 1.5, 11, '#aaa296'); } fr(c, 13, 33, 14, 3, '#8f877c'); fr(c, 14, 36, 3, 9, '#8f877c'); fr(c, 23, 36, 3, 9, '#8f877c'); break;
    case 1: c.fillStyle = '#6d8c4a'; c.beginPath(); c.ellipse(20, 52, 19, 16, 0, Math.PI, 0); c.fill(); c.fillStyle = '#56713a'; c.beginPath(); c.ellipse(24, 52, 13, 13, 0, Math.PI, 0); c.fill(); fr(c, 17, 46, 6, 6, '#2e2118'); break;
    case 2: for (let k = 0; k < 5; k++) fr(c, 2 + k * 3.5, 52 - (k + 1) * 6, 36 - k * 7, 6, k % 2 ? '#e0b762' : '#d4a74e'); fr(c, 17, 16, 6, 6, '#f2cc6a'); circ(c, 20, 14, 3, '#ffe590'); break;
    case 3: fr(c, 12, 46, 16, 6, '#7a756e'); fr(c, 16, 22, 8, 24, '#7f8890'); circ(c, 20, 17, 4.5, '#7f8890'); fr(c, 23, 14, 2, 18, '#7f8890'); fr(c, 9, 25, 7, 3, '#7f8890'); circ(c, 24, 12, 2.5, '#ffbf5a'); break;
    case 4: fr(c, 2, 47, 36, 5, '#d8cfbb'); fr(c, 4, 26, 32, 21, '#efe8d6'); poly(c, [1, 27, 20, 14, 39, 27], '#e6dcc4'); for (let k = 0; k < 8; k++) fr(c, 5.5 + k * 4, 28, 2, 19, '#ffffff'); fr(c, 17, 37, 6, 10, '#6a4c38'); break;
    case 5: fr(c, 6, 22, 28, 30, '#bdb5a6'); fr(c, 26, 22, 8, 30, '#9c9486'); fr(c, 6, 4, 6, 20, '#c7bfb0'); fr(c, 28, 4, 6, 20, '#a39b8d'); poly(c, [5, 5, 9, -6, 13, 5], '#6c6a78'); poly(c, [27, 5, 31, -6, 35, 5], '#5a5866'); circ(c, 20, 30, 5, '#8a4fa8'); circ(c, 20, 30, 3, '#d6a8f0'); poly(c, [16, 52, 16, 42, 20, 38, 24, 42, 24, 52], '#3a2b22'); break;
    case 6: fr(c, 6, 32, 28, 20, '#ded3bd'); c.fillStyle = '#7c8a96'; c.beginPath(); c.arc(20, 32, 12, Math.PI, 0); c.fill(); fr(c, 19, 20, 14, 3, '#3c3f44'); c.save(); c.translate(20, 26); c.rotate(-0.6); fr(c, 0, -1.5, 16, 3, '#3c3f44'); c.restore(); break;
    case 7: { const gr = c.createLinearGradient(0, 24, 0, 52); gr.addColorStop(0, '#d6f0ff'); gr.addColorStop(1, '#88b8d8'); c.fillStyle = gr; c.beginPath(); c.moveTo(2, 52); c.lineTo(2, 34); c.quadraticCurveTo(20, 14, 38, 34); c.lineTo(38, 52); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 0.8; for (let x = 6; x < 38; x += 4) { c.beginPath(); c.moveTo(x, 52); c.lineTo(x, 30); c.stroke(); } break; }
    case 8: fr(c, 18.5, 2, 3, 50, '#d8dde2'); poly(c, [12, 52, 18.5, 30, 18.5, 52], '#b8bfc6'); poly(c, [28, 52, 21.5, 30, 21.5, 52], '#a4abb3'); c.fillStyle = '#e8edf2'; c.beginPath(); c.ellipse(20, 16, 7, 3, 0, 0, TAU); c.fill(); circ(c, 20, 2, 1.5, '#ff5a5a'); break;
    case 9: for (const x of [10, 30]) { poly(c, [x - 8, 52, x - 6, 30, x - 7, 20, x + 7, 20, x + 6, 30, x + 8, 52], '#c9cdd2'); poly(c, [x, 20, x + 7, 20, x + 6, 30, x + 8, 52, x, 52], '#a6abb1'); } circ(c, 20, 44, 6, '#9fd36a'); break;
    case 10: fr(c, 12, 6, 16, 46, '#1d2228'); fr(c, 12, 6, 4, 46, '#2c333b'); for (let y = 10; y < 50; y += 4) fr(c, 17, y, 8, 1, '#4fb3e8'); break;
    case 11: fr(c, 18, 0, 4, 52, '#e8edf2'); fr(c, 20, 0, 2, 52, '#c4ccd6'); c.strokeStyle = '#7f8cff'; c.lineWidth = 2; c.beginPath(); c.ellipse(20, 10, 18, 5, 0, 0, TAU); c.stroke(); c.strokeStyle = '#c8d0ff'; c.lineWidth = 0.8; c.stroke(); break;
    default: { c.strokeStyle = '#d78cff'; c.lineWidth = 4; c.beginPath(); c.arc(20, 30, 15, 0, TAU); c.stroke(); c.strokeStyle = '#f5e0ff'; c.lineWidth = 1.2; c.stroke(); const gr = c.createRadialGradient(20, 30, 1, 20, 30, 13); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(160,90,255,0.2)'); c.fillStyle = gr; c.beginPath(); c.arc(20, 30, 13, 0, TAU); c.fill(); fr(c, 8, 47, 24, 5, '#cfc4e6'); }
  }
}
function artRuin(c, v) {
  fr(c, 4, 30, 4, 6, '#77716a'); fr(c, 4, 26, 2, 4, '#77716a'); fr(c, 12, 32, 7, 4, '#86807a'); fr(c, 15, 28, 3, 4, '#86807a');
  if (v % 2) fr(c, 9, 34, 3, 2, '#5e5954');
}
function artRelic(c) {
  const gr = c.createLinearGradient(0, 0, 0, 40); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#a98cff');
  c.globalAlpha = 0.95; poly(c, [12, 2, 17, 14, 15, 36, 9, 36, 7, 14], '#c9b6ff'); poly(c, [12, 2, 17, 14, 15, 36, 12, 36], '#9f86f0');
  c.globalAlpha = 0.8; poly(c, [12, 2, 9.5, 13, 11, 20], '#ffffff'); c.globalAlpha = 1; void gr;
}
function buildingSprite(t, era, k, v) {
  const kc = k ? k.rgb : [150, 150, 150];
  const ci = k ? k.colorIdx : 0;
  switch (t) {
    case BT.HOUSE: return sprite(`h${era}|${ci}|${v % 12}`, 24, 40, c => artHouse(c, era, kc, v % 12));
    case BT.TOWER: return sprite(`t${era}|${ci}|${v % 4}`, 24, 64, c => artTower(c, era, kc, v % 4));
    case BT.CENTER: return sprite(`c${era}|${ci}`, 36, 48, c => artCenter(c, era, kc, v));
    case BT.TEMPLE: return sprite(`p${era}|${ci}`, 24, 40, c => artTemple(c, era, kc, v));
    case BT.MINE: return sprite(`m${era >= 7 ? 1 : 0}`, 24, 40, c => artMine(c, era));
    case BT.LUMBER: return sprite(`l${era >= 7 ? 1 : 0}`, 24, 40, c => artLumber(c, era));
    case BT.DOCK: return sprite(`d${era >= 7 ? 1 : 0}|${ci}`, 24, 40, c => artDock(c, era, kc));
    case BT.FACTORY: return sprite(`f${era}|${ci}`, 24, 40, c => artFactory(c, era, kc));
    case BT.SPACEPORT: return sprite(`s|${ci}`, 24, 40, c => artSpaceport(c, era, kc));
    case BT.WONDER: return sprite(`w${v}`, 40, 56, c => artWonder(c, v));
    case BT.RUIN: return sprite(`r${v % 2}`, 24, 40, c => artRuin(c, v));
    case BT.RELIC: return sprite('relic', 24, 40, c => artRelic(c));
    case BT.BARRACKS: return sprite(`B${era >= 7 ? 1 : 0}|${ci}`, 24, 40, c => artBarracks(c, era, kc));
    case BT.SCHOOL: return sprite(`S${era >= 7 ? 1 : 0}|${ci}`, 24, 40, c => artSchool(c, era, kc));
    case BT.MARKET: return sprite(`M|${ci}`, 24, 40, c => artMarket(c, era, kc));
    case BT.WORKSHOP: return sprite(`W${era >= 7 ? 1 : 0}`, 24, 40, c => artWorkshop(c, era));
  }
  return null;
}
function glowSprite(col) {
  let g = R.glows.get(col);
  if (g) return g;
  g = document.createElement('canvas'); g.width = g.height = 64;
  const c = g.getContext('2d');
  const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${col},0.95)`); gr.addColorStop(0.25, `rgba(${col},0.45)`); gr.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  R.glows.set(col, g);
  return g;
}
function lightFor(era) {
  if (era >= 12) return ['225,175,255', 1.5];
  if (era >= 11) return ['150,225,255', 1.45];
  if (era >= 10) return ['255,240,215', 1.35];
  if (era >= 8) return ['255,222,150', 1.25];
  if (era >= 7) return ['255,196,110', 1.0];
  return ['255,160,70', 0.7];
}

/* ---------- clouds ---------- */
function makeClouds() {
  R.clouds = [];
  const n = Math.round(G.W * G.H / 2200);
  for (let i = 0; i < n; i++) {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 100;
    const c = cv.getContext('2d');
    for (let b = 0; b < 9; b++) {
      const x = rand(35, 125), y = rand(35, 65), r = rand(14, 30);
      const gr = c.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
    const sh = document.createElement('canvas'); sh.width = 160; sh.height = 100;
    const sc = sh.getContext('2d'); sc.drawImage(cv, 0, 0); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = '#000'; sc.fillRect(0, 0, 160, 100);
    R.clouds.push({ cv, sh, x: rand(0, G.W), y: rand(0, G.H), s: rand(10, 22), v: rand(0.6, 1.4) });
  }
}

/* ---------- main draw ---------- */
function dayNight() {
  const m = G.laws.dayNight;
  if (m === 'day') return 0;
  if (m === 'night') return 0.85;
  const t = (R.dayT % 80) / 80;
  // 0..0.55 day, 0.55..0.65 dusk, 0.65..0.9 night, 0.9..1 dawn
  if (t < 0.55) return 0;
  if (t < 0.65) return (t - 0.55) / 0.1 * 0.85;
  if (t < 0.9) return 0.85;
  return (1 - (t - 0.9) / 0.1) * 0.85;
}
function drawWorld(dt) {
  const ctx = R.ctx, cam = R.cam, z = cam.z;
  R.time += dt;
  R.dayT += dt;
  ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
  ctx.fillStyle = '#060912'; ctx.fillRect(0, 0, R.w, R.h);
  let sx = 0, sy = 0;
  if (FX.shake > 0) { sx = rand(-FX.shake, FX.shake) * 0.6; sy = rand(-FX.shake, FX.shake) * 0.6; }
  ctx.save();
  ctx.translate(sx, sy);
  const ox = R.w / 2 - cam.x * z, oy = R.h / 2 - cam.y * z;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (R.layer === 'under') {
    const view = viewRect(ox, oy, z);
    drawUnderground(ctx, view); drawLabels(ctx, view); drawCursor(ctx, view);
    ctx.restore();
    return;
  }
  ctx.drawImage(R.terrain, ox, oy, G.W * z, G.H * z);
  const vx0 = Math.max(0, Math.floor(-ox / z) - 2), vy0 = Math.max(0, Math.floor(-oy / z) - 2);
  const vx1 = Math.min(G.W - 1, Math.ceil((R.w - ox) / z) + 2), vy1 = Math.min(G.H - 1, Math.ceil((R.h - oy) / z) + 3);
  const view = { ox, oy, z, vx0, vy0, vx1, vy1 };
  drawLavaAndFire(ctx, view);
  ctx.globalAlpha = R.mode === 'terrain' || R.mode === 'resources' ? clamp(1.25 - z / 28, 0.4, 1) : 0.95;
  ctx.drawImage(R.pol, ox, oy, G.W * z, G.H * z);
  ctx.globalAlpha = 1;
  ctx.drawImage(R.infra, ox, oy, G.W * z, G.H * z);
  drawWalls(ctx, view);
  if (G.dep && (z >= 7 || R.mode === 'resources')) drawDeposits(ctx, view);
  if (z < DIRECT_Z) ctx.drawImage(R.bld, ox, oy, G.W * z, G.H * z);
  else drawBuildings(ctx, view);
  drawPlans(ctx, view);
  drawGates(ctx, view);
  drawUnits(ctx, view, false);
  drawParticles(ctx, view, false);
  drawUnits(ctx, view, true);
  drawRain(ctx, view, dt);
  if (G.laws.clouds) drawClouds(ctx, view, dt);
  const nf = dayNight();
  if (nf > 0.01) drawNight(ctx, view, nf);
  drawParticles(ctx, view, true);
  drawEffects(ctx, view);
  drawLabels(ctx, view);
  drawCursor(ctx, view);
  ctx.restore();
  if (FX.flash > 0) { ctx.fillStyle = `rgba(${FX.flashCol},${Math.min(1, FX.flash)})`; ctx.fillRect(0, 0, R.w, R.h); }
}
// ore seams glint in the rock when you zoom in close; the Resources view marks them at any zoom
// and shades forests by how much timber is left in them
function drawDeposits(ctx, v) {
  const { ox, oy, z } = v;
  const res = R.mode === 'resources';
  for (let y = v.vy0; y <= v.vy1; y++) for (let x = v.vx0; x <= v.vx1; x++) {
    const i = y * G.W + x;
    const X = ox + x * z, Y = oy + y * z;
    if (res && G.timber && BIOMES[G.tile[i]].tree && G.timber[i] < 160) {
      ctx.fillStyle = `rgba(120,84,40,${(1 - G.timber[i] / 160) * 0.55})`;
      ctx.fillRect(X, Y, z + 0.5, z + 0.5);
    }
    const d = G.dep[i]; if (!d) continue;
    const D = DEPOSITS[d];
    if (res) {
      const r = Math.max(1.6, z * 0.3);
      ctx.fillStyle = D.col; ctx.strokeStyle = 'rgba(10,8,6,0.85)'; ctx.lineWidth = Math.max(1, z * 0.06);
      ctx.beginPath(); ctx.arc(X + z / 2, Y + z / 2, r, 0, TAU); ctx.fill(); ctx.stroke();
      continue;
    }
    const n = d === DEP.GOLD ? G.vein[i] + 1 : 2;
    for (let k = 0; k < n; k++) {
      const px = X + ((x * 7 + k * 13) % 10) / 10 * z * 0.8 + z * 0.1, py = Y + ((y * 11 + k * 5) % 10) / 10 * z * 0.8 + z * 0.1;
      const tw = 0.6 + 0.4 * Math.sin(R.time * 3 + x + k);
      ctx.globalAlpha = 0.55 + tw * 0.4; ctx.fillStyle = D.col;
      ctx.fillRect(px, py, Math.max(1.5, z * 0.09), Math.max(1.5, z * 0.09));
    }
    ctx.globalAlpha = 1;
  }
}
function drawLavaAndFire(ctx, v) {
  const { ox, oy, z } = v;
  const t = R.time;
  if (G.lavaList.length) {
    ctx.globalCompositeOperation = 'lighter';
    const g = glowSprite('255,110,30');
    for (const L of G.lavaList) {
      const x = L.i % G.W, y = (L.i / G.W) | 0;
      if (x < v.vx0 || x > v.vx1 || y < v.vy0 || y > v.vy1) continue;
      const a = 0.35 + 0.25 * Math.sin(t * 3 + L.i);
      ctx.globalAlpha = a;
      ctx.drawImage(g, ox + (x - 0.6) * z, oy + (y - 0.6) * z, z * 2.2, z * 2.2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  if (G.fireList.length) {
    const g = glowSprite('255,140,40');
    for (const i of G.fireList) {
      const x = i % G.W, y = (i / G.W) | 0;
      if (x < v.vx0 || x > v.vx1 || y < v.vy0 || y > v.vy1) continue;
      const fx = ox + (x + 0.5) * z, fy = oy + (y + 0.5) * z;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.6; ctx.drawImage(g, fx - z, fy - z, z * 2, z * 2);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      const fl = 0.5 + 0.3 * Math.sin(t * 12 + i);
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath(); ctx.moveTo(fx - z * 0.3, fy + z * 0.25); ctx.quadraticCurveTo(fx, fy - z * (0.5 + fl * 0.4), fx + z * 0.3, fy + z * 0.25); ctx.fill();
      ctx.fillStyle = '#ffd34a';
      ctx.beginPath(); ctx.moveTo(fx - z * 0.15, fy + z * 0.25); ctx.quadraticCurveTo(fx, fy - z * (0.15 + fl * 0.3), fx + z * 0.15, fy + z * 0.25); ctx.fill();
      if (Math.random() < 0.04) part({ t: 'smoke', x: x + 0.5, y: y + 0.3, vx: rand(-0.1, 0.1), vy: -rand(0.2, 0.6), life: rand(1.5, 3), s: 0.3, gs: 0.4 });
    }
  }
}
function drawPlans(ctx, v) {
  const { ox, oy, z } = v;
  if (z < 5) return;
  ctx.strokeStyle = 'rgba(230,200,140,0.85)'; ctx.lineWidth = Math.max(1, z * 0.06);
  for (const s of G.settlements) {
    const pl = s.plan; if (!pl) continue;
    const x = pl.i % G.W, y = (pl.i / G.W) | 0;
    if (x < v.vx0 || x > v.vx1 || y < v.vy0 || y > v.vy1) continue;
    const X = ox + x * z, Y = oy + y * z;
    ctx.strokeRect(X + z * 0.15, Y + z * 0.2, z * 0.7, z * 0.7);
    ctx.beginPath(); ctx.moveTo(X + z * 0.15, Y + z * 0.9); ctx.lineTo(X + z * 0.85, Y + z * 0.2); ctx.stroke();
  }
}
function drawWalls(ctx, v) {
  const { ox, oy, z } = v;
  if (z < 3.6) return;
  for (const s of G.settlements) {
    if (s.tier < 3 || s.x < v.vx0 - 4 || s.x > v.vx1 + 4 || s.y < v.vy0 - 4 || s.y > v.vy1 + 4) continue;
    const kk = G.kMap.get(s.kid); if (!kk || kk.era < 2 || kk.era > 6) continue;
    const r = Math.min(4.5, 1.6 + s.tier * 0.55) * z;
    ctx.strokeStyle = kk.era >= 5 ? 'rgba(120,114,104,0.9)' : 'rgba(150,120,84,0.85)';
    ctx.lineWidth = Math.max(1, z * (kk.era >= 5 ? 0.22 : 0.14));
    ctx.setLineDash(kk.era >= 5 ? [z * 0.5, z * 0.18] : []);
    ctx.beginPath(); ctx.ellipse(ox + (s.x + 0.5) * z, oy + (s.y + 0.6) * z, r, r * 0.92, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
  }
}
function drawBuildings(ctx, v) {
  const { ox, oy, z } = v;
  const W = G.W;
  const small = false;
  const k = z / SPR;
  const t = R.time;
  if (false) {
    for (const s of G.settlements) {
      if (s.tier < 3 || s.x < v.vx0 - 4 || s.x > v.vx1 + 4 || s.y < v.vy0 - 4 || s.y > v.vy1 + 4) continue;
      const kk = G.kMap.get(s.kid); if (!kk || kk.era < 2 || kk.era > 6) continue;
      const r = Math.min(4.5, 1.6 + s.tier * 0.55) * z;
      ctx.strokeStyle = kk.era >= 5 ? 'rgba(120,114,104,0.9)' : 'rgba(150,120,84,0.85)';
      ctx.lineWidth = Math.max(1, z * (kk.era >= 5 ? 0.22 : 0.14));
      ctx.setLineDash(kk.era >= 5 ? [z * 0.5, z * 0.18] : []);
      ctx.beginPath(); ctx.ellipse(ox + (s.x + 0.5) * z, oy + (s.y + 0.6) * z, r, r * 0.92, 0, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  for (let y = v.vy0; y <= v.vy1; y++) {
    for (let x = v.vx0; x <= v.vx1; x++) {
      const i = y * W + x, bt = G.bType[i];
      if (!bt) continue;
      const s = G.sMap.get(G.bOwn[i]);
      const kk = s ? G.kMap.get(s.kid) : null;
      const era = kk ? kk.era : 0;
      if (small) {
        const c = bt === BT.RUIN ? [110, 104, 96] : bt === BT.RELIC ? [200, 180, 255] : (kk ? mixC(kk.rgb, [255, 255, 255], 0.25) : [160, 160, 160]);
        ctx.fillStyle = rgbs(c);
        const sz = bt === BT.CENTER || bt === BT.WONDER ? z * 1.3 : bt === BT.TOWER ? z * 1.0 : z * 0.8;
        ctx.fillRect(ox + (x + 0.5) * z - sz / 2, oy + (y + 0.5) * z - sz / 2, sz, sz);
        continue;
      }
      const sp = buildingSprite(bt, era, kk, G.bVar[i]);
      if (!sp) continue;
      const w = sp.width * k, h = sp.height * k;
      const gy = bt === BT.CENTER ? 44 : bt === BT.WONDER ? 52 : bt === BT.TOWER ? 62 : 36;
      const dx = ox + (x + 0.5) * z - w / 2, dy = oy + (y + 0.92) * z - gy * k;
      ctx.drawImage(sp, dx, dy, w, h);
      if (bt === BT.FACTORY && era < 10 && Math.random() < 0.02) part({ t: 'smoke', x: x + 0.3, y: y - 0.3, vx: rand(0.05, 0.2), vy: -rand(0.2, 0.5), life: rand(2, 4), s: 0.2, gs: 0.3 });
      if (bt === BT.HOUSE && era === 7 && Math.random() < 0.004) part({ t: 'smoke', x: x + 0.6, y: y - 0.2, vx: rand(0.05, 0.15), vy: -rand(0.2, 0.4), life: rand(1.5, 3), s: 0.12, gs: 0.25 });
      if (bt === BT.CENTER && era === 0 && Math.random() < 0.05) part({ t: 'fire', x: x + 0.5, y: y + 0.7, vx: rand(-0.1, 0.1), vy: -rand(0.3, 0.6), life: 0.5, s: 0.1 });
      if (bt === BT.RELIC && Math.random() < 0.03) part({ t: 'glow', x: x + 0.5 + rand(-0.3, 0.3), y: y + 0.2, vx: 0, vy: -rand(0.2, 0.5), life: rand(1, 2), s: 0.06, c: '210,190,255' });
    }
  }
  void t;
}
function personSprite(body, head, era, soldier) {
  return sprite(`P${body}|${head}|${soldier ? era : -1}`, 8, 12, c => {
    circ(c, 4, 2.6, 2, head);
    fr(c, 2, 4.6, 4, 5, body);
    fr(c, 2, 9.6, 1.5, 2.4, '#3a3028'); fr(c, 4.5, 9.6, 1.5, 2.4, '#3a3028');
    if (soldier) {
      if (era <= 1) fr(c, 6.2, 3, 1, 6, '#6e4d33');
      else if (era <= 4) { fr(c, 6.4, 0, 0.8, 10, '#8b7a60'); fr(c, 6, 0, 1.6, 1.5, '#cfcfcf'); }
      else if (era <= 5) { fr(c, 6.2, 2, 1, 7, '#d8d8d8'); fr(c, 2, 0.5, 4, 1.6, '#9aa0a6'); }
      else { fr(c, 6, 2, 1.2, 7, '#2a2a2a'); }
    }
  });
}
/* ---------- people & creatures ---------- */
function drawUnits(ctx, v, air) {
  const { ox, oy, z } = v;
  const a = R.alpha;
  const tiny = z < 4.5;
  for (const u of G.units) {
    if (u.dead || u.st === 'aboard' || u.z < 0) continue;
    const fly = u.kind === 'plane' || u.kind === 'missile' || (u.kind === 'monster' && (u.type === 'dragon' || u.type === 'ufo')) || (u.kind === 'creature' && CREATURES[u.type].fly);
    if (fly !== air) continue;
    const ux = u.px + (u.x - u.px) * a, uy = u.py + (u.y - u.py) * a;
    if (ux < v.vx0 - 3 || ux > v.vx1 + 3 || uy < v.vy0 - 3 || uy > v.vy1 + 3) continue;
    const X = ox + ux * z, Y = oy + uy * z;
    switch (u.kind) {
      case 'person': drawPerson(ctx, u, X, Y, z, tiny); break;
      case 'creature': drawCreature(ctx, u, X, Y, z, tiny); break;
      case 'ship': drawShip2(ctx, u, X, Y, z, tiny); break;
      case 'monster': drawMonster(ctx, u, X, Y, z); break;
      case 'caravan': {
        const k = G.kMap.get(u.kid);
        if (tiny) { ctx.fillStyle = u.fed ? FED_COL : '#d8b878'; ctx.fillRect(X - 1, Y - 1, 2, 2); break; }
        // the Federation's convoys fly its pennant
        if (u.fed) { ctx.fillStyle = '#3d3028'; ctx.fillRect(X + z * 0.12, Y - z * 0.62, z * 0.04, z * 0.5); ctx.fillStyle = FED_COL; ctx.fillRect(X + z * 0.16, Y - z * 0.62, z * 0.2, z * 0.12); }
        if ((k ? k.era : 0) >= 7) { ctx.fillStyle = k ? k.css : '#888'; ctx.fillRect(X - z * 0.25, Y - z * 0.14, z * 0.36, z * 0.22); ctx.fillStyle = '#ddd'; ctx.fillRect(X + z * 0.11, Y - z * 0.1, z * 0.12, z * 0.18); }
        else { ctx.fillStyle = '#8a6440'; ctx.fillRect(X - z * 0.2, Y - z * 0.14, z * 0.3, z * 0.18); ctx.fillStyle = '#efe7d4'; ctx.beginPath(); ctx.arc(X - z * 0.05, Y - z * 0.14, z * 0.15, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#6b5440'; ctx.fillRect(X + z * 0.14, Y - z * 0.1, z * 0.16, z * 0.12); }
        break;
      }
      case 'tornado': {
        for (let k2 = 0; k2 < 7; k2++) {
          const h = k2 * z * 0.35, r = z * (0.25 + k2 * 0.16);
          const wob = Math.sin(R.time * 9 + k2) * z * 0.12;
          ctx.fillStyle = `rgba(150,140,125,${0.45 - k2 * 0.04})`;
          ctx.beginPath(); ctx.ellipse(X + wob, Y - h, r, r * 0.35, 0, 0, TAU); ctx.fill();
        }
        if (Math.random() < 0.5) part({ t: 'dust', x: ux + rand(-0.5, 0.5), y: uy + rand(-0.2, 0.2), vx: rand(-1, 1), vy: rand(-1, 0), life: 0.8, s: 0.2, gs: 0.4 });
        break;
      }
      case 'plane': {
        const ang = Math.atan2(u.ty - u.y, u.tx - u.x);
        const s = Math.max(4, z * 0.7);
        ctx.save(); ctx.translate(X, Y - z * 0.6); ctx.rotate(ang);
        ctx.fillStyle = u.bomber ? '#4a4f56' : '#f2f4f6';
        ctx.fillRect(-s * 0.5, -s * 0.07, s, s * 0.14);
        ctx.beginPath(); ctx.moveTo(-s * 0.05, 0); ctx.lineTo(-s * 0.25, -s * 0.45); ctx.lineTo(s * 0.08, 0); ctx.lineTo(-s * 0.25, s * 0.45); ctx.fill();
        ctx.fillRect(-s * 0.5, -s * 0.2, s * 0.12, s * 0.4);
        ctx.restore();
        if (Math.random() < 0.5) part({ t: 'trail', x: ux - Math.cos(ang) * 0.5, y: uy - 0.6 - Math.sin(ang) * 0.5, life: 1.5, s: 0.06, gs: 0.08 });
        break;
      }
      case 'missile': {
        const f = u.t / u.dur;
        const arc = Math.sin(f * Math.PI) * Math.min(25, dist(u.x0, u.y0, u.x1, u.y1) * 0.35);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(X, Y - arc * z, Math.max(2, z * 0.2), 0, TAU); ctx.fill();
        part({ t: 'trail', x: ux, y: uy - arc, life: 2.5, s: 0.12, gs: 0.15 });
        part({ t: 'fire', x: ux, y: uy - arc, life: 0.25, s: 0.15 });
        break;
      }
    }
  }
  if (!air) drawGroupBanners(ctx, v);
}
function personSprite2(body, head, kind, era, hair) {
  return sprite(`Q${body}|${head}|${kind}|${era}|${hair}`, 10, 14, c => {
    // kind: 0 civilian, 1 warrior, 2 child, 3 elder, 4 leader
    const ox = 1;
    circ(c, ox + 4, 3, 2.1, head);
    if (hair) { c.fillStyle = hair; c.beginPath(); c.arc(ox + 4, 2.6, 2.2, Math.PI, 0); c.fill(); }
    fr(c, ox + 2, 5, 4, 5.2, body);
    fr(c, ox + 2, 10.2, 1.5, 2.6, '#3a3028'); fr(c, ox + 4.5, 10.2, 1.5, 2.6, '#3a3028');
    if (kind === 1) {
      if (era <= 1) fr(c, ox + 6.4, 3, 1, 6.5, '#6e4d33');
      else if (era <= 4) { fr(c, ox + 6.6, 0, 0.8, 11, '#8b7a60'); fr(c, ox + 6.2, 0, 1.6, 1.6, '#d8d8d8'); }
      else if (era <= 5) { fr(c, ox + 6.4, 2, 1, 7.5, '#e0e0e0'); fr(c, ox + 1.9, 0.6, 4.2, 1.7, '#9aa0a6'); }
      else if (era <= 10) { fr(c, ox + 6, 4.5, 2.4, 1.1, '#2a2a2a'); fr(c, ox + 1.9, 0.5, 4.2, 1.6, era >= 8 ? '#556048' : '#3a3a3a'); }
      else { fr(c, ox + 6, 4.5, 2.6, 1.2, era >= 12 ? '#e0b8ff' : '#7ff3ff'); fr(c, ox + 1.9, 0.5, 4.2, 1.6, '#c8d0dc'); }
      fr(c, ox + 2, 7, 4, 1, 'rgba(0,0,0,0.25)');
    } else if (kind === 4) { poly(c, [ox + 2, 1.2, ox + 2.6, -0.2, ox + 4, 0.8, ox + 5.4, -0.2, ox + 6, 1.2], '#ffd24a'); }
  });
}
const HAIR = ['#2b1d14', '#5a3a22', '#a8743a', '#d8b46a', '#1a1a1a', '#8a2e1c', '#c9c2b0', '#3d2a50', '#6a4a2a', '#e0c890'];
// everyday clothes say what a villager does; a stripe of realm color says who they belong to
const JOB_CLOTH = { farmer: '#6f8a3a', gatherer: '#8a6a3a', hunter: '#5e4430', fisher: '#36658a', woodcutter: '#8a4428', miner: '#5f6068', builder: '#b0702a', artisan: '#9a5f8a', scholar: '#4e3a86', priest: '#e4dccb', merchant: '#a8822a', elder: '#77707e', child: '#c9b38c', settler: '#857555', nomad: '#857555' };
const JOB_PROP = { farmer: 'hat', gatherer: 'basket', hunter: 'bow', fisher: 'rod', woodcutter: 'axe', miner: 'pick', builder: 'hammer', artisan: 'hammer', scholar: 'book', priest: 'staff', merchant: 'bag', elder: 'staff' };
function personSprite3(cloth, sash, skin, shade, hair, kind, era, fem, prop) {
  return sprite(`R${cloth}|${sash}|${skin}|${shade}|${hair}|${kind}|${era}|${fem}|${prop}`, 12, 15, c => {
    // kind: 0 civilian, 1 warrior, 2 child, 3 elder, 4 leader
    const ox = 2;
    // long hair falls behind the shoulders
    if (fem && hair) fr(c, ox + 1.6, 2.6, 4.8, 4.2, hair);
    circ(c, ox + 4, 3, 2.1, skin);
    if (shade) circ(c, ox + 4, 3, 2.1, shade);
    if (hair) { c.fillStyle = hair; c.beginPath(); c.arc(ox + 4, 2.6, 2.25, Math.PI, 0); c.fill(); }
    const bw = fem ? 3.6 : 4, bx = ox + (fem ? 2.2 : 2);
    fr(c, bx, 5, bw, 5.2, cloth);
    if (fem && kind !== 1) poly(c, [bx - 0.4, 10.2, bx + bw + 0.4, 10.2, bx + bw, 8, bx, 8], cloth);
    fr(c, bx, 7.6, bw, 0.9, sash);
    fr(c, ox + 2, 10.2, 1.5, 2.6, '#3a3028'); fr(c, ox + 4.5, 10.2, 1.5, 2.6, '#3a3028');
    if (kind === 1) {
      if (era <= 1) fr(c, ox + 6.4, 3, 1, 6.5, '#6e4d33');
      else if (era <= 4) { fr(c, ox + 6.6, 0, 0.8, 11, '#8b7a60'); fr(c, ox + 6.2, 0, 1.6, 1.6, '#d8d8d8'); }
      else if (era <= 5) { fr(c, ox + 6.4, 2, 1, 7.5, '#e0e0e0'); fr(c, ox + 1.9, 0.6, 4.2, 1.7, '#9aa0a6'); }
      else if (era <= 10) { fr(c, ox + 6, 4.5, 2.4, 1.1, '#2a2a2a'); fr(c, ox + 1.9, 0.5, 4.2, 1.6, era >= 8 ? '#556048' : '#3a3a3a'); }
      else { fr(c, ox + 6, 4.5, 2.6, 1.2, era >= 12 ? '#e0b8ff' : '#7ff3ff'); fr(c, ox + 1.9, 0.5, 4.2, 1.6, '#c8d0dc'); }
      return;
    }
    if (kind === 4) { poly(c, [ox + 2, 1.2, ox + 2.6, -0.2, ox + 4, 0.8, ox + 5.4, -0.2, ox + 6, 1.2], '#ffd24a'); fr(c, bx, 5, 0.9, 5.2, sash); return; }
    switch (prop) {
      case 'hat': fr(c, ox + 0.8, 1.2, 6.4, 0.9, '#e0c46a'); fr(c, ox + 2.2, 0.2, 3.6, 1.2, '#e0c46a'); break;
      case 'basket': fr(c, ox + 6.2, 7.2, 2.4, 2, '#b08850'); break;
      case 'bow': c.strokeStyle = '#7a5532'; c.lineWidth = 0.7; c.beginPath(); c.arc(ox + 6, 7, 3, -1.2, 1.2); c.stroke(); break;
      case 'rod': c.strokeStyle = '#9a7a52'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(ox + 6.2, 9); c.lineTo(ox + 9.6, 1); c.stroke(); break;
      case 'axe': fr(c, ox + 6.6, 4, 0.7, 6, '#7a5532'); fr(c, ox + 6.6, 3.6, 2, 1.6, '#bfc4c8'); break;
      case 'pick': fr(c, ox + 6.6, 4, 0.7, 6, '#7a5532'); fr(c, ox + 5.6, 3.6, 3, 0.9, '#9aa0a6'); break;
      case 'hammer': fr(c, ox + 6.6, 5, 0.7, 5, '#7a5532'); fr(c, ox + 6, 4.4, 2, 1.4, '#7a7f86'); break;
      case 'book': fr(c, ox + 5.6, 6.6, 2.2, 2.6, '#b03a3a'); fr(c, ox + 5.9, 6.9, 1.6, 2, '#f0e6d0'); break;
      case 'staff': fr(c, ox + 6.6, 1, 0.8, 11.5, '#8a6a42'); break;
      case 'bag': circ(c, ox + 6.8, 8.6, 1.4, '#d8b048'); break;
    }
  });
}
// is this villager resting indoors (and so not drawn or clickable)?
function isIndoors(u) {
  if (u.st === 'jail') return !(u.fav || (R.sel && R.sel.id === u.id));
  if (u.mv || !(u.st === 'idle' || u.st === 'back' || u.st === 'home') || u.t <= 0 || u.fav || (R.sel && R.sel.id === u.id)) return false;
  const i = uTile(u); if (i < 0) return false;
  const b = G.bType[i]; return b === BT.HOUSE || b === BT.TOWER || b === BT.CENTER;
}
function drawPerson(ctx, u, X, Y, z, tiny) {
  if (isIndoors(u)) return;
  const k = G.kMap.get(u.kid);
  const L = G.lineages[u.lin];
  const body = k ? k.css : '#a89880';
  if (tiny) {
    if (z < 2.2 && u.job !== 'warrior' && u.st !== 'fight') return;
    ctx.fillStyle = u.st === 'fight' ? '#ffe2a0' : body;
    const r = u.job === 'warrior' || u.st === 'fight' ? 1.6 : 1.2;
    ctx.fillRect(X - r / 2, Y - r, r, r);
    return;
  }
  const era = k ? k.era : 0;
  if (era >= 8 && u.mv && u.id % 3 === 0 && u.job !== 'warrior' && u.job !== 'child' && u.st !== 'fight') {
    const col = ['#d8d8d8', '#c94a3c', '#3c6fc9', '#e8c040', '#2c2c2c'][u.id % 5];
    if (era >= 11) { ctx.fillStyle = '#9ff6ff'; ctx.beginPath(); ctx.ellipse(X, Y, z * 0.16, z * 0.09, 0, 0, TAU); ctx.fill(); }
    else { ctx.fillStyle = col; ctx.fillRect(X - z * 0.16, Y - z * 0.09, z * 0.32, z * 0.17); ctx.fillStyle = 'rgba(180,220,255,0.8)'; ctx.fillRect(X - z * 0.05, Y - z * 0.08, z * 0.1, z * 0.14); }
    return;
  }
  const kind = u.job === 'warrior' || u.st === 'fight' && u.wpn ? 1 : u.job === 'child' ? 2 : u.job === 'elder' ? 3 : u.job === 'leader' ? 4 : 0;
  const s = G.sMap.get(u.sid);
  let head = L ? L.css : '#d9b48a';
  if (s && s.plague) head = '#9cc46a';
  // small per-person differences: skin shade, hair color, greying with age
  const shadeN = u.id % 5;
  const shade = shadeN === 0 ? 'rgba(0,0,0,0.16)' : shadeN === 1 ? 'rgba(255,240,220,0.14)' : shadeN === 2 ? 'rgba(60,30,10,0.1)' : '';
  const hair = kind === 3 || ageY(u) > 58 ? '#e4e4e4' : HAIR[(u.id * 7 + u.lin) % HAIR.length];
  const cloth = kind === 1 || kind === 4 ? body : JOB_CLOTH[u.job] || '#8a7a5a';
  const p = personSprite3(cloth, body, head, shade, hair, kind, era, u.fem ? 1 : 0, JOB_PROP[u.job] || '');
  const sc = z * 0.042 * (kind === 2 ? 0.7 : 1) * (u.traits.indexOf('towering') >= 0 ? 1.3 : u.traits.indexOf('small') >= 0 ? 0.8 : 1) * (u.fem ? 0.96 : 1);
  const jx = u.st === 'fight' ? rand(-0.6, 0.6) : 0;
  ctx.drawImage(p, X - 6 * sc + jx, Y - 14 * sc, 12 * sc, 15 * sc);
  if (u.hp < u.hpMax && z >= 10) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(X - z * 0.2, Y - 14 * sc, z * 0.4, 2); ctx.fillStyle = u.hp < u.hpMax * 0.35 ? '#e5534b' : '#7fd18a'; ctx.fillRect(X - z * 0.2, Y - 14 * sc, z * 0.4 * clamp(u.hp / u.hpMax, 0, 1), 2); }
  if (u.fav && z >= 7) { ctx.fillStyle = '#ffd24a'; ctx.font = `${Math.max(8, z * 0.35)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('★', X, Y - 14 * sc - 2); }
}
function drawGroupBanners(ctx, v) {
  const { ox, oy, z } = v;
  if (z < 4) return;
  for (const g of G.groups.values()) {
    if (g.type !== 'squad' && g.type !== 'settlers' && g.type !== 'band') continue;
    const L = G.uMap.get(g.members[0]); if (!L || L.st === 'aboard') continue;
    const X = ox + L.x * z, Y = oy + L.y * z;
    if (X < -20 || Y < -20 || X > R.w + 20 || Y > R.h + 20) continue;
    const k = G.kMap.get(g.kid);
    const col = k ? k.css : (G.lineages[g.lin] ? G.lineages[g.lin].css : '#ccc');
    const bx = X - z * 0.3, by = Y - z * 1.25;
    ctx.fillStyle = '#2f2620'; ctx.fillRect(bx, by, Math.max(1, z * 0.05), z * 0.8);
    ctx.fillStyle = col;
    if (g.type === 'squad') ctx.fillRect(bx + z * 0.05, by, z * 0.38, z * 0.24);
    else { ctx.beginPath(); ctx.moveTo(bx + z * 0.05, by); ctx.lineTo(bx + z * 0.45, by + z * 0.12); ctx.lineTo(bx + z * 0.05, by + z * 0.24); ctx.fill(); }
    if (z >= 8) {
      ctx.font = `600 ${Math.max(9, z * 0.38)}px "Alegreya Sans", system-ui, sans-serif`;
      ctx.textAlign = 'left'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.fillStyle = '#fff';
      const t = (g.type === 'squad' ? '⚔ ' : '') + g.members.length;
      ctx.strokeText(t, bx + z * 0.5, by + z * 0.2); ctx.fillText(t, bx + z * 0.5, by + z * 0.2);
    }
  }
}
function drawCreature(ctx, u, X, Y, z, tiny) {
  const C = CREATURES[u.type];
  // small animals get a minimum size and a ground shadow so they stand out from the terrain
  const s = Math.max(tiny ? 2 : 7, C.size * z * 1.2);
  if (tiny && z < 3) { const w = Math.max(2.2, s * 0.4), h = Math.max(2, s * 0.3); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(X - 1.5, Y - 1.5, w + 1, h + 1); ctx.fillStyle = C.c1; ctx.fillRect(X - 1, Y - 1, w, h); return; }
  if (!C.fly) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(X, Y + 0.5, s * 0.38, Math.max(1.2, s * 0.1), 0, 0, TAU); ctx.fill(); }
  const t = R.time + u.id;
  const dir = u.tx >= u.x ? 1 : -1;
  const c1 = C.c1, c2 = C.c2;
  switch (C.shape) {
    case 'quad': {
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.ellipse(X, Y - s * 0.25, s * 0.34, s * 0.2, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(X + dir * s * 0.32, Y - s * 0.38, s * 0.14, s * 0.12, 0, 0, TAU); ctx.fill();
      const step = Math.sin(t * 8) * s * 0.04 * (u.x !== u.px ? 1 : 0);
      ctx.fillStyle = rgbs(shadeC(C.r1, 0.6));
      ctx.fillRect(X - s * 0.22, Y - s * 0.12 + step, s * 0.07, s * 0.16); ctx.fillRect(X + s * 0.14, Y - s * 0.12 - step, s * 0.07, s * 0.16);
      ctx.fillStyle = c2; ctx.fillRect(X + dir * s * 0.36 - s * 0.03, Y - s * 0.42, Math.max(1, s * 0.05), Math.max(1, s * 0.05));
      if (C.horns) { ctx.strokeStyle = c2; ctx.lineWidth = Math.max(1, s * 0.05); ctx.beginPath(); ctx.moveTo(X + dir * s * 0.3, Y - s * 0.48); ctx.lineTo(X + dir * s * 0.42, Y - s * 0.66); ctx.moveTo(X + dir * s * 0.36, Y - s * 0.48); ctx.lineTo(X + dir * s * 0.5, Y - s * 0.6); ctx.stroke(); }
      break;
    }
    case 'serpent': {
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.ellipse(X, Y - s * 0.1, s * 0.5, s * 0.12, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(X + dir * s * 0.5, Y - s * 0.12, s * 0.16, s * 0.09, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = c2; ctx.fillRect(X - s * 0.4, Y - s * 0.04, s * 0.8, Math.max(1, s * 0.04));
      break;
    }
    case 'bird': {
      const fl = Math.sin(t * (C.walk ? 2 : 9)) * s * 0.3;
      const hy = C.fly ? Y - z * 0.8 : Y - s * 0.3;
      if (C.fly) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(X, Y, s * 0.3, s * 0.08, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = c1;
      if (C.walk) { ctx.beginPath(); ctx.ellipse(X, hy, s * 0.18, s * 0.3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(X + dir * s * 0.05, hy + s * 0.04, s * 0.1, s * 0.2, 0, 0, TAU); ctx.fill(); }
      else {
        ctx.beginPath(); ctx.moveTo(X - s * 0.55, hy - fl); ctx.lineTo(X, hy); ctx.lineTo(X + s * 0.55, hy - fl); ctx.lineTo(X, hy + s * 0.1); ctx.fill();
        ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(X, hy, s * 0.14, s * 0.1, 0, 0, TAU); ctx.fill();
        if (u.type === 'phoenix' && Math.random() < 0.3) part({ t: 'fire', x: u.x + rand(-0.2, 0.2), y: u.y - 0.8, vy: 0.5, life: 0.5, s: 0.12 });
      }
      break;
    }
    case 'bug': case 'crab': {
      ctx.strokeStyle = rgbs(shadeC(C.r1, 0.6)); ctx.lineWidth = Math.max(1, s * 0.04);
      ctx.beginPath();
      for (let l = -1; l <= 1; l++) { ctx.moveTo(X - s * 0.32, Y - s * 0.15 + l * s * 0.1); ctx.lineTo(X + s * 0.32, Y - s * 0.15 - l * s * 0.1); }
      ctx.stroke();
      ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(X, Y - s * 0.15, s * 0.24, s * 0.18, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(X + dir * s * 0.2, Y - s * 0.17, s * 0.08, s * 0.07, 0, 0, TAU); ctx.fill();
      if (C.shape === 'crab') { ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(X - s * 0.3, Y - s * 0.3, s * 0.08, 0, TAU); ctx.arc(X + s * 0.3, Y - s * 0.3, s * 0.08, 0, TAU); ctx.fill(); }
      if (C.horns) { ctx.strokeStyle = c2; ctx.beginPath(); ctx.moveTo(X + dir * s * 0.25, Y - s * 0.2); ctx.lineTo(X + dir * s * 0.45, Y - s * 0.35); ctx.stroke(); }
      break;
    }
    case 'swarm': {
      for (let n = 0; n < 9; n++) {
        const a2 = t * 3 + n * 0.7, r2 = s * (0.15 + (n % 3) * 0.12);
        ctx.fillStyle = n % 3 ? c1 : c2;
        ctx.fillRect(X + Math.cos(a2) * r2, Y - s * 0.4 + Math.sin(a2 * 1.3) * r2 * 0.6, Math.max(1, s * 0.07), Math.max(1, s * 0.07));
      }
      break;
    }
    case 'blob': {
      const sq = 1 + Math.sin(t * 4) * 0.08;
      ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(X, Y - s * 0.18 * sq, s * 0.3 / sq, s * 0.22 * sq, 0, Math.PI, 0); ctx.lineTo(X + s * 0.3, Y); ctx.lineTo(X - s * 0.3, Y); ctx.fill();
      ctx.fillStyle = c2; ctx.fillRect(X - s * 0.1, Y - s * 0.24, Math.max(1, s * 0.06), Math.max(1, s * 0.06)); ctx.fillRect(X + s * 0.06, Y - s * 0.24, Math.max(1, s * 0.06), Math.max(1, s * 0.06));
      break;
    }
    case 'orb': {
      const hy = Y - z * 0.6 + Math.sin(t * 2) * z * 0.1;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(glowSprite(C.glow), X - s, hy - s, s * 2, s * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(X, hy, s * 0.15, 0, TAU); ctx.fill();
      break;
    }
    case 'humanoid': {
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(X, Y - s * 0.75, s * 0.14, 0, TAU); ctx.fill();
      ctx.fillRect(X - s * 0.14, Y - s * 0.62, s * 0.28, s * 0.36);
      ctx.fillStyle = rgbs(shadeC(C.r1, 0.6)); ctx.fillRect(X - s * 0.13, Y - s * 0.26, s * 0.1, s * 0.26); ctx.fillRect(X + s * 0.03, Y - s * 0.26, s * 0.1, s * 0.26);
      ctx.fillStyle = c2; ctx.fillRect(X - s * 0.07, Y - s * 0.8, Math.max(1, s * 0.05), Math.max(1, s * 0.05)); ctx.fillRect(X + s * 0.03, Y - s * 0.8, Math.max(1, s * 0.05), Math.max(1, s * 0.05));
      if (u.type === 'imp') { ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(X - s * 0.12, Y - s * 0.86); ctx.lineTo(X - s * 0.08, Y - s * 1.0); ctx.lineTo(X - s * 0.03, Y - s * 0.86); ctx.moveTo(X + s * 0.12, Y - s * 0.86); ctx.lineTo(X + s * 0.08, Y - s * 1.0); ctx.lineTo(X + s * 0.03, Y - s * 0.86); ctx.fill(); }
      break;
    }
    case 'giant': {
      const st = Math.sin(t * 2) * s * 0.04;
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(X, Y, s * 0.4, s * 0.1, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgbs(shadeC(C.r1, 0.75));
      ctx.fillRect(X - s * 0.2, Y - s * 0.45 + st, s * 0.14, s * 0.45 - st); ctx.fillRect(X + s * 0.06, Y - s * 0.45 - st, s * 0.14, s * 0.45 + st);
      ctx.fillStyle = c1; ctx.fillRect(X - s * 0.28, Y - s * 1.05, s * 0.56, s * 0.62);
      ctx.fillRect(X - s * 0.42, Y - s * 1.0, s * 0.14, s * 0.5); ctx.fillRect(X + s * 0.28, Y - s * 1.0, s * 0.14, s * 0.5);
      ctx.fillRect(X - s * 0.14, Y - s * 1.3, s * 0.28, s * 0.25);
      ctx.fillStyle = c2; ctx.fillRect(X - s * 0.28, Y - s * 1.05, s * 0.56, s * 0.12);
      ctx.fillRect(X - s * 0.08, Y - s * 1.22, Math.max(1, s * 0.05), Math.max(1, s * 0.05)); ctx.fillRect(X + s * 0.04, Y - s * 1.22, Math.max(1, s * 0.05), Math.max(1, s * 0.05));
      if (u.type === 'treant') { ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(X, Y - s * 1.4, s * 0.32, 0, TAU); ctx.fill(); }
      if (u.type === 'cinderwalker' && Math.random() < 0.3) part({ t: 'fire', x: u.x + rand(-0.3, 0.3), y: u.y - 0.8, vy: -0.6, life: 0.6, s: 0.15 });
      if (u.type === 'frostwalker' && Math.random() < 0.3) part({ t: 'snow', x: u.x + rand(-0.6, 0.6), y: u.y - 1, vy: 0.4, life: 1, s: 0.06 });
      break;
    }
    case 'mound': {
      ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(X, Y, s * 0.5, s * 0.5, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = c2;
      for (let n = 0; n < 3; n++) { ctx.beginPath(); ctx.arc(X - s * 0.22 + n * s * 0.22, Y - s * 0.18 - (n % 2) * s * 0.12, s * 0.06, 0, TAU); ctx.fill(); }
      break;
    }
    case 'rift': {
      const pulse = 0.7 + Math.sin(t * 3) * 0.3;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(glowSprite(C.glow), X - s * pulse, Y - s * pulse * 0.6, s * 2 * pulse, s * 1.2 * pulse);
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = c2; ctx.lineWidth = Math.max(1.5, s * 0.1);
      ctx.beginPath(); ctx.moveTo(X - s * 0.4, Y - s * 0.1); ctx.lineTo(X - s * 0.1, Y + s * 0.05); ctx.lineTo(X + s * 0.05, Y - s * 0.15); ctx.lineTo(X + s * 0.4, Y); ctx.stroke();
      break;
    }
  }
  if (C.glow && C.shape !== 'orb' && C.shape !== 'rift' && Math.random() < 0.04) part({ t: 'glow', x: u.x + rand(-0.3, 0.3), y: u.y - 0.4, vy: -0.3, life: 0.8, s: 0.05, c: C.glow });
  if (u.hp < u.hpMax && (C.cat !== 'animal' || z >= 10) && z >= 5) hpBar(ctx, u, X, Y - s * (C.shape === 'giant' ? 1.45 : 0.9) - 4, z);
}
function drawShip2(ctx, u, X, Y, z, tiny) {
  const k = G.kMap.get(u.kid);
  const era = u.era || 0;
  const col = u.fed ? FED_COL : k ? k.css : '#999';
  const g = u.gid ? G.groups.get(u.gid) : null;
  if (tiny) { ctx.fillStyle = g && g.purpose === 'invade' ? col : '#eee'; ctx.fillRect(X - 1.5, Y - 1, 3, 2); return; }
  const s = z * (g ? 0.75 : 0.6);
  const ang = u.path && u.pi < u.path.length ? Math.sign((u.path[u.pi] % G.W + 0.5) - u.x) || 1 : 1;
  ctx.save(); ctx.translate(X, Y + Math.sin(R.time * 2 + u.id) * z * 0.03); ctx.scale(ang, 1);
  if (era >= 7) {
    ctx.fillStyle = era >= 10 ? '#d8dde3' : '#5d646c';
    ctx.beginPath(); ctx.moveTo(-s * 0.6, -s * 0.05); ctx.lineTo(s * 0.7, -s * 0.05); ctx.lineTo(s * 0.5, s * 0.2); ctx.lineTo(-s * 0.5, s * 0.2); ctx.fill();
    ctx.fillStyle = col; ctx.fillRect(-s * 0.25, -s * 0.3, s * 0.4, s * 0.25);
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(-s * 0.05, -s * 0.5, s * 0.12, s * 0.22);
  } else {
    ctx.fillStyle = '#6e4d33';
    ctx.beginPath(); ctx.moveTo(-s * 0.55, 0); ctx.lineTo(s * 0.6, 0); ctx.lineTo(s * 0.4, s * 0.2); ctx.lineTo(-s * 0.4, s * 0.2); ctx.fill();
    ctx.fillStyle = '#4a3424'; ctx.fillRect(-s * 0.02, -s * 0.75, s * 0.05, s * 0.75);
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath(); ctx.moveTo(s * 0.03, -s * 0.72); ctx.quadraticCurveTo(s * 0.45, -s * 0.4, s * 0.03, -s * 0.08); ctx.fill();
    if (era >= 6) { ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.55); ctx.quadraticCurveTo(0, -s * 0.3, -s * 0.3, -s * 0.08); ctx.fill(); }
    ctx.fillStyle = col; ctx.fillRect(s * 0.03, -s * 0.45, s * 0.22, s * 0.08);
  }
  ctx.restore();
  if (g && z >= 8) {
    ctx.font = `600 ${Math.max(9, z * 0.38)}px "Alegreya Sans", system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.fillStyle = '#fff';
    const t = (g.purpose === 'invade' ? '⚔ ' : '⛵ ') + g.members.length;
    ctx.strokeText(t, X, Y + z * 0.7); ctx.fillText(t, X, Y + z * 0.7);
  }
  if (Math.random() < 0.15) part({ t: 'wake', x: u.x, y: u.y + 0.1, life: 1.2, s: 0.08, gs: 0.15 });
}
function drawUnitsLegacy(ctx, v, air) {
  const { ox, oy, z } = v;
  const a = R.alpha;
  const tiny = z < 4.5;
  for (const u of G.units) {
    if (u.dead) continue;
    const isAir = u.kind === 'plane' || u.kind === 'missile' || (u.kind === 'monster' && (u.type === 'dragon' || u.type === 'ufo'));
    if (isAir !== air) continue;
    const ux = u.px + (u.x - u.px) * a, uy = u.py + (u.y - u.py) * a;
    if (ux < v.vx0 - 3 || ux > v.vx1 + 3 || uy < v.vy0 - 3 || uy > v.vy1 + 3) continue;
    const X = ox + ux * z, Y = oy + uy * z;
    switch (u.kind) {
      case 'walker': {
        const s = G.sMap.get(u.sid); if (!s) break;
        const k = G.kMap.get(s.kid); const era = k ? k.era : 0;
        if (tiny) { if (z > 3) { ctx.fillStyle = 'rgba(255,240,220,0.8)'; ctx.fillRect(X - 0.6, Y - 0.6, 1.2, 1.2); } break; }
        if (era >= 8) {
          const col = ['#d8d8d8', '#c94a3c', '#3c6fc9', '#e8c040', '#2c2c2c'][u.id % 5];
          if (era >= 11) { ctx.fillStyle = '#9ff6ff'; ctx.beginPath(); ctx.ellipse(X, Y, z * 0.14, z * 0.08, 0, 0, TAU); ctx.fill(); }
          else { ctx.fillStyle = col; ctx.fillRect(X - z * 0.15, Y - z * 0.08, z * 0.3, z * 0.16); ctx.fillStyle = 'rgba(180,220,255,0.8)'; ctx.fillRect(X - z * 0.04, Y - z * 0.07, z * 0.1, z * 0.14); }
        } else {
          const L = G.lineages[s.lin];
          const p = personSprite(k ? k.css : '#888', L ? L.css : '#c90', 0, false);
          const sc = z * 0.042;
          ctx.drawImage(p, X - 4 * sc, Y - 12 * sc, 8 * sc, 12 * sc);
        }
        break;
      }
      case 'boat': {
        if (tiny && z < 3) break;
        const bob = Math.sin(R.time * 2 + u.id) * z * 0.03;
        ctx.fillStyle = '#6e4d33'; ctx.beginPath(); ctx.ellipse(X, Y + bob, z * 0.22, z * 0.08, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#efe7d4'; ctx.beginPath(); ctx.moveTo(X, Y - z * 0.3 + bob); ctx.lineTo(X + z * 0.15, Y + bob); ctx.lineTo(X, Y + bob); ctx.fill();
        break;
      }
      case 'band': {
        const L = G.lineages[u.lin];
        const k = G.kMap.get(u.kid);
        const n = clamp(Math.round(Math.log2(u.n + 1)), 2, 6);
        if (tiny) { ctx.fillStyle = L ? L.css : '#fff'; ctx.beginPath(); ctx.arc(X, Y, Math.max(1.5, z * 0.35), 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.8; ctx.stroke(); break; }
        const p = personSprite(k ? k.css : '#9a8a70', L ? L.css : '#c90', 0, false);
        const sc = z * 0.045;
        for (let i = 0; i < n; i++) {
          const a2 = i / n * TAU + u.id, r = i ? z * 0.28 : 0;
          ctx.drawImage(p, X + Math.cos(a2) * r - 4 * sc, Y + Math.sin(a2) * r * 0.6 - 12 * sc, 8 * sc, 12 * sc);
        }
        if (u.kid >= 0 && k) { ctx.fillStyle = '#3d3028'; ctx.fillRect(X + z * 0.3, Y - z * 0.8, z * 0.04, z * 0.6); ctx.fillStyle = k.css; ctx.fillRect(X + z * 0.34, Y - z * 0.8, z * 0.22, z * 0.14); }
        break;
      }
      case 'army': case 'horde': drawArmy(ctx, u, X, Y, z, tiny); break;
      case 'fleet': case 'ship': drawShip(ctx, u, X, Y, z, tiny); break;
      case 'caravan': {
        const k = G.kMap.get(u.kid);
        if (tiny) { ctx.fillStyle = u.fed ? FED_COL : '#d8b878'; ctx.fillRect(X - 1, Y - 1, 2, 2); break; }
        // the Federation's convoys fly its pennant
        if (u.fed) { ctx.fillStyle = '#3d3028'; ctx.fillRect(X + z * 0.12, Y - z * 0.62, z * 0.04, z * 0.5); ctx.fillStyle = FED_COL; ctx.fillRect(X + z * 0.16, Y - z * 0.62, z * 0.2, z * 0.12); }
        if ((k ? k.era : 0) >= 7) { ctx.fillStyle = k ? k.css : '#888'; ctx.fillRect(X - z * 0.25, Y - z * 0.14, z * 0.36, z * 0.22); ctx.fillStyle = '#ddd'; ctx.fillRect(X + z * 0.11, Y - z * 0.1, z * 0.12, z * 0.18); }
        else { ctx.fillStyle = '#8a6440'; ctx.fillRect(X - z * 0.2, Y - z * 0.14, z * 0.3, z * 0.18); ctx.fillStyle = '#efe7d4'; ctx.beginPath(); ctx.arc(X - z * 0.05, Y - z * 0.14, z * 0.15, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#6b5440'; ctx.fillRect(X + z * 0.14, Y - z * 0.1, z * 0.16, z * 0.12); }
        break;
      }
      case 'animal': {
        const F = ANIMALS[u.line].forms[u.form];
        const s = F.size * z;
        ctx.fillStyle = rgbs(F.col);
        if (tiny) { ctx.fillRect(X - s * 0.25, Y - s * 0.2, Math.max(1, s * 0.5), Math.max(1, s * 0.35)); break; }
        const dir = u.tx >= u.x ? 1 : -1;
        ctx.beginPath(); ctx.ellipse(X, Y, s * 0.32, s * 0.2, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(X + dir * s * 0.3, Y - s * 0.12, s * 0.13, s * 0.11, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = rgbs(shadeC(F.col, 0.6));
        ctx.fillRect(X - s * 0.2, Y + s * 0.12, s * 0.06, s * 0.15); ctx.fillRect(X + s * 0.14, Y + s * 0.12, s * 0.06, s * 0.15);
        if (u.line === 0 && u.form >= 1) { ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = Math.max(1, s * 0.05); ctx.beginPath(); ctx.arc(X + dir * s * 0.36, Y - s * 0.24, s * 0.1, Math.PI, 0); ctx.stroke(); }
        if (u.line === 1) { ctx.fillStyle = '#ffdd55'; ctx.fillRect(X + dir * s * 0.33, Y - s * 0.15, Math.max(1, s * 0.04), Math.max(1, s * 0.04)); }
        break;
      }
      case 'monster': drawMonster(ctx, u, X, Y, z); break;
      case 'tornado': {
        for (let k2 = 0; k2 < 7; k2++) {
          const h = k2 * z * 0.35, r = z * (0.25 + k2 * 0.16);
          const wob = Math.sin(R.time * 9 + k2) * z * 0.12;
          ctx.fillStyle = `rgba(150,140,125,${0.45 - k2 * 0.04})`;
          ctx.beginPath(); ctx.ellipse(X + wob, Y - h, r, r * 0.35, 0, 0, TAU); ctx.fill();
        }
        if (Math.random() < 0.5) part({ t: 'dust', x: ux + rand(-0.5, 0.5), y: uy + rand(-0.2, 0.2), vx: rand(-1, 1), vy: rand(-1, 0), life: 0.8, s: 0.2, gs: 0.4 });
        break;
      }
      case 'plane': {
        const ang = Math.atan2(u.ty - u.y, u.tx - u.x);
        const s = Math.max(4, z * 0.7);
        ctx.save(); ctx.translate(X, Y - z * 0.6); ctx.rotate(ang);
        ctx.fillStyle = u.bomber ? '#4a4f56' : '#f2f4f6';
        ctx.fillRect(-s * 0.5, -s * 0.07, s, s * 0.14);
        ctx.beginPath(); ctx.moveTo(-s * 0.05, 0); ctx.lineTo(-s * 0.25, -s * 0.45); ctx.lineTo(s * 0.08, 0); ctx.lineTo(-s * 0.25, s * 0.45); ctx.fill();
        ctx.fillRect(-s * 0.5, -s * 0.2, s * 0.12, s * 0.4);
        ctx.restore();
        if (Math.random() < 0.5) part({ t: 'trail', x: ux - Math.cos(ang) * 0.5, y: uy - 0.6 - Math.sin(ang) * 0.5, life: 1.5, s: 0.06, gs: 0.08 });
        break;
      }
      case 'missile': {
        const f = u.t / u.dur;
        const arc = Math.sin(f * Math.PI) * Math.min(25, dist(u.x0, u.y0, u.x1, u.y1) * 0.35);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(X, Y - arc * z, Math.max(2, z * 0.2), 0, TAU); ctx.fill();
        part({ t: 'trail', x: ux, y: uy - arc, life: 2.5, s: 0.12, gs: 0.15 });
        part({ t: 'fire', x: ux, y: uy - arc, vx: 0, vy: 0, life: 0.25, s: 0.15 });
        break;
      }
    }
  }
}
function drawArmy(ctx, u, X, Y, z, tiny) {
  const undead = u.kind === 'horde';
  const k = undead ? null : G.kMap.get(u.kid);
  const era = k ? k.era : 0;
  const col = undead ? '#7fa06e' : (k ? k.css : '#888');
  const m = clamp(Math.round(Math.log2(u.n + 1)) - 1, 1, 9);
  if (tiny) {
    ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1;
    const r = Math.max(2, z * 0.45 + m * 0.2);
    ctx.beginPath(); ctx.moveTo(X, Y - r); ctx.lineTo(X + r, Y); ctx.lineTo(X, Y + r); ctx.lineTo(X - r, Y); ctx.closePath(); ctx.fill(); ctx.stroke();
    return;
  }
  const cols = Math.ceil(Math.sqrt(m));
  for (let i = 0; i < m; i++) {
    const gx = (i % cols) - (cols - 1) / 2, gy = Math.floor(i / cols) - (cols - 1) / 2;
    const px = X + gx * z * 0.32 + (u.fight ? rand(-1, 1) : 0), py = Y + gy * z * 0.26;
    if (!undead && era >= 8 && era <= 9) {
      ctx.fillStyle = '#5e6650'; ctx.fillRect(px - z * 0.16, py - z * 0.1, z * 0.32, z * 0.18);
      ctx.fillStyle = col; ctx.fillRect(px - z * 0.07, py - z * 0.17, z * 0.14, z * 0.09);
      ctx.fillStyle = '#3a3f36'; ctx.fillRect(px, py - z * 0.15, z * 0.2, z * 0.03);
    } else if (!undead && era >= 10) {
      ctx.fillStyle = era >= 12 ? 'rgba(220,180,255,0.9)' : '#8d96a3'; ctx.fillRect(px - z * 0.1, py - z * 0.28, z * 0.2, z * 0.24);
      ctx.fillStyle = col; ctx.fillRect(px - z * 0.06, py - z * 0.34, z * 0.12, z * 0.08);
      ctx.fillStyle = '#4a5260'; ctx.fillRect(px - z * 0.1, py - z * 0.04, z * 0.06, z * 0.08); ctx.fillRect(px + z * 0.04, py - z * 0.04, z * 0.06, z * 0.08);
    } else {
      const p = personSprite(col, undead ? '#9ab88a' : '#d9b48a', undead ? 1 : era, true);
      const sc = z * 0.042;
      ctx.drawImage(p, px - 4 * sc, py - 12 * sc, 8 * sc, 12 * sc);
    }
  }
  // banner
  const bx = X - z * 0.4, by = Y - z * 0.95;
  ctx.fillStyle = '#2f2620'; ctx.fillRect(bx, by, Math.max(1, z * 0.05), z * 0.7);
  ctx.fillStyle = col; ctx.fillRect(bx + z * 0.05, by, z * 0.34, z * 0.2);
  if (z >= 9) {
    ctx.font = `600 ${Math.max(9, z * 0.42)}px "Alegreya Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.fillStyle = '#fff';
    const txt = fmtNum(u.n);
    ctx.strokeText(txt, X, Y + z * 0.75); ctx.fillText(txt, X, Y + z * 0.75);
  }
}
function drawShip(ctx, u, X, Y, z, tiny) {
  const k = G.kMap.get(u.kid);
  const era = u.era || 0;
  const col = u.fed ? FED_COL : k ? k.css : '#999';
  if (tiny) { ctx.fillStyle = u.kind === 'fleet' ? col : '#eee'; ctx.fillRect(X - 1.5, Y - 1, 3, 2); return; }
  const s = z * (u.kind === 'fleet' ? 0.75 : 0.6);
  const ang = u.path && u.pi < u.path.length ? Math.sign((u.path[u.pi] % G.W + 0.5) - u.x) || 1 : 1;
  ctx.save(); ctx.translate(X, Y + Math.sin(R.time * 2 + u.id) * z * 0.03); ctx.scale(ang, 1);
  if (era >= 7) {
    ctx.fillStyle = era >= 10 ? '#d8dde3' : '#5d646c';
    ctx.beginPath(); ctx.moveTo(-s * 0.6, -s * 0.05); ctx.lineTo(s * 0.7, -s * 0.05); ctx.lineTo(s * 0.5, s * 0.2); ctx.lineTo(-s * 0.5, s * 0.2); ctx.fill();
    ctx.fillStyle = col; ctx.fillRect(-s * 0.25, -s * 0.3, s * 0.4, s * 0.25);
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(-s * 0.05, -s * 0.5, s * 0.12, s * 0.22);
    if (era < 9 && Math.random() < 0.08) part({ t: 'smoke', x: u.x, y: u.y - 0.5, vx: 0, vy: -0.3, life: 1.5, s: 0.12, gs: 0.2 });
  } else {
    ctx.fillStyle = '#6e4d33';
    ctx.beginPath(); ctx.moveTo(-s * 0.55, 0); ctx.lineTo(s * 0.6, 0); ctx.lineTo(s * 0.4, s * 0.2); ctx.lineTo(-s * 0.4, s * 0.2); ctx.fill();
    ctx.fillStyle = '#4a3424'; ctx.fillRect(-s * 0.02, -s * 0.75, s * 0.05, s * 0.75);
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath(); ctx.moveTo(s * 0.03, -s * 0.72); ctx.quadraticCurveTo(s * 0.45, -s * 0.4, s * 0.03, -s * 0.08); ctx.fill();
    if (era >= 6) { ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.55); ctx.quadraticCurveTo(0, -s * 0.3, -s * 0.3, -s * 0.08); ctx.fill(); }
    ctx.fillStyle = col; ctx.fillRect(s * 0.03, -s * 0.45, s * 0.22, s * 0.08);
  }
  ctx.restore();
  if (u.kind === 'fleet' && z >= 9) {
    ctx.font = `600 ${Math.max(9, z * 0.4)}px "Alegreya Sans", system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.fillStyle = '#fff';
    ctx.strokeText(fmtNum(u.n), X, Y + z * 0.7); ctx.fillText(fmtNum(u.n), X, Y + z * 0.7);
  }
  if (Math.random() < 0.15) part({ t: 'wake', x: u.x, y: u.y + 0.1, life: 1.2, s: 0.08, gs: 0.15 });
}
function drawMonster(ctx, u, X, Y, z) {
  const t = R.time;
  const s = Math.max(10, z * 1.8);
  switch (u.type) {
    case 'dragon': {
      const flap = Math.sin(t * 7 + u.id) * 0.5;
      const dir = u.tx >= u.x ? 1 : -1;
      const hy = Y - z * 1.2;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(X, Y + z * 0.2, s * 0.4, s * 0.12, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(X, hy); ctx.scale(dir, 1);
      ctx.fillStyle = '#8c2a22';
      ctx.beginPath(); ctx.moveTo(-s * 0.1, 0); ctx.lineTo(-s * 0.55, -s * (0.35 + flap * 0.4)); ctx.lineTo(-s * 0.35, s * 0.05); ctx.fill();
      ctx.beginPath(); ctx.moveTo(s * 0.05, 0); ctx.lineTo(-s * 0.15, -s * (0.45 + flap * 0.5)); ctx.lineTo(s * 0.2, -s * 0.02); ctx.fill();
      ctx.fillStyle = '#b33a2c'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.3, s * 0.1, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-s * 0.25, 0); ctx.quadraticCurveTo(-s * 0.55, s * 0.12, -s * 0.7, -s * 0.05); ctx.lineWidth = s * 0.05; ctx.strokeStyle = '#b33a2c'; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(s * 0.32, -s * 0.06, s * 0.11, s * 0.07, -0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd24a'; ctx.fillRect(s * 0.34, -s * 0.1, s * 0.03, s * 0.03);
      ctx.restore();
      hpBar(ctx, u, X, hy - s * 0.4, z);
      break;
    }
    case 'kraken': {
      ctx.fillStyle = '#6a3b6e';
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * TAU + t * 0.6;
        const r = s * (0.45 + Math.sin(t * 2 + k) * 0.1);
        ctx.beginPath(); ctx.ellipse(X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.6, s * 0.08, s * 0.2, a, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#7d4782'; ctx.beginPath(); ctx.ellipse(X, Y - s * 0.1, s * 0.3, s * 0.24, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe14a'; ctx.fillRect(X - s * 0.12, Y - s * 0.15, s * 0.06, s * 0.06); ctx.fillRect(X + s * 0.06, Y - s * 0.15, s * 0.06, s * 0.06);
      hpBar(ctx, u, X, Y - s * 0.5, z);
      break;
    }
    case 'wyrm': {
      ctx.fillStyle = 'rgba(160,130,80,0.6)'; ctx.beginPath(); ctx.ellipse(X, Y, s * 0.5, s * 0.18, 0, 0, TAU); ctx.fill();
      const up = Math.max(0, Math.sin(t * 1.5 + u.id));
      ctx.fillStyle = '#b9925a';
      for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(X - s * 0.35 + k * s * 0.2, Y - up * s * (0.15 + k * 0.05), s * (0.1 + k * 0.02), Math.PI, 0); ctx.fill(); }
      ctx.fillStyle = '#7a5a34'; ctx.beginPath(); ctx.arc(X + s * 0.35, Y - up * s * 0.35, s * 0.14, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(X + s * 0.42, Y - up * s * 0.35, s * 0.07, 0, TAU); ctx.fill();
      if (Math.random() < 0.3) part({ t: 'dust', x: u.x + rand(-0.5, 0.5), y: u.y, vx: rand(-0.5, 0.5), vy: -rand(0, 0.4), life: 1, s: 0.2, gs: 0.3 });
      hpBar(ctx, u, X, Y - s * 0.6, z);
      break;
    }
    case 'ufo': {
      const hy = Y - z * 1.6 + Math.sin(t * 2) * z * 0.15;
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(X, Y + z * 0.2, s * 0.35, s * 0.1, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(160,255,220,0.55)'; ctx.beginPath(); ctx.ellipse(X, hy - s * 0.08, s * 0.16, s * 0.14, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#aab4c0'; ctx.beginPath(); ctx.ellipse(X, hy, s * 0.42, s * 0.11, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7d8794'; ctx.beginPath(); ctx.ellipse(X, hy + s * 0.03, s * 0.42, s * 0.07, 0, 0, Math.PI); ctx.fill();
      for (let k = 0; k < 5; k++) { ctx.fillStyle = (Math.floor(t * 6) + k) % 2 ? '#ff5a5a' : '#ffe14a'; ctx.fillRect(X - s * 0.3 + k * s * 0.15, hy - s * 0.01, Math.max(1.5, s * 0.04), Math.max(1.5, s * 0.04)); }
      hpBar(ctx, u, X, hy - s * 0.35, z);
      break;
    }
    case 'titan': {
      const step = Math.sin(t * 3 + u.id) * s * 0.06;
      const hy = Y - s * 0.9;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(X, Y, s * 0.45, s * 0.12, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6f6a62';
      ctx.fillRect(X - s * 0.2, Y - s * 0.4 + step, s * 0.14, s * 0.4 - step); ctx.fillRect(X + s * 0.06, Y - s * 0.4 - step, s * 0.14, s * 0.4 + step);
      ctx.fillStyle = '#857f76'; ctx.fillRect(X - s * 0.28, hy, s * 0.56, s * 0.55);
      ctx.fillStyle = '#6f6a62'; ctx.fillRect(X - s * 0.42, hy + s * 0.05, s * 0.14, s * 0.45); ctx.fillRect(X + s * 0.28, hy + s * 0.05, s * 0.14, s * 0.45);
      ctx.fillStyle = '#857f76'; ctx.fillRect(X - s * 0.14, hy - s * 0.24, s * 0.28, s * 0.24);
      ctx.fillStyle = '#ffb347'; ctx.fillRect(X - s * 0.09, hy - s * 0.16, s * 0.06, s * 0.05); ctx.fillRect(X + s * 0.03, hy - s * 0.16, s * 0.06, s * 0.05);
      ctx.fillStyle = '#5d7a46'; ctx.fillRect(X - s * 0.28, hy, s * 0.2, s * 0.06);
      hpBar(ctx, u, X, hy - s * 0.35, z);
      break;
    }
  }
}
function hpBar(ctx, u, X, Y, z) {
  if (z < 5 || u.hp >= u.hpMax) return;
  const w = Math.max(16, z * 1.6);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(X - w / 2, Y, w, 3);
  ctx.fillStyle = '#e5534b'; ctx.fillRect(X - w / 2, Y, w * clamp(u.hp / u.hpMax, 0, 1), 3);
}
function drawParticles(ctx, v, top) {
  const { ox, oy, z } = v;
  for (const p of FX.parts) {
    const isTop = p.t === 'glow' || p.t === 'spark' || p.t === 'trail' || p.t === 'void' || p.t === 'fire' && p.s > 0.3;
    if (isTop !== top) continue;
    const X = ox + p.x * z, Y = oy + p.y * z;
    if (X < -50 || Y < -50 || X > R.w + 50 || Y > R.h + 50) continue;
    const f = p.life / p.max, r = Math.max(0.7, p.s * z);
    switch (p.t) {
      case 'smoke': ctx.fillStyle = `rgba(70,66,64,${0.35 * f})`; break;
      case 'ash': ctx.fillStyle = `rgba(40,36,36,${0.5 * f})`; break;
      case 'dust': ctx.fillStyle = `rgba(170,150,115,${0.4 * f})`; break;
      case 'steam': ctx.fillStyle = `rgba(235,240,245,${0.5 * f})`; break;
      case 'fire': ctx.fillStyle = f > 0.6 ? `rgba(255,230,120,${f})` : `rgba(255,${(90 + f * 120) | 0},30,${f})`; break;
      case 'lava': ctx.fillStyle = `rgba(255,${(80 + f * 100) | 0},20,${Math.min(1, f * 1.5)})`; break;
      case 'debris': ctx.fillStyle = `rgba(80,66,52,${f})`; break;
      case 'spark': ctx.fillStyle = p.c ? `rgba(${p.c},${f})` : `rgba(255,240,180,${f})`; break;
      case 'glow': ctx.fillStyle = `rgba(${p.c || '255,220,140'},${f})`; break;
      case 'splash': ctx.fillStyle = `rgba(220,240,255,${f})`; break;
      case 'snow': ctx.fillStyle = `rgba(240,248,255,${f})`; break;
      case 'trail': ctx.fillStyle = `rgba(240,240,240,${0.45 * f})`; break;
      case 'wake': ctx.fillStyle = `rgba(230,245,255,${0.35 * f})`; break;
      case 'void': ctx.fillStyle = `rgba(150,90,255,${f})`; break;
      default: ctx.fillStyle = `rgba(255,255,255,${f})`;
    }
    if (r < 2.2) ctx.fillRect(X - r / 2, Y - r / 2, r, r);
    else { ctx.beginPath(); ctx.arc(X, Y, r, 0, TAU); ctx.fill(); }
  }
}
function drawRain(ctx, v, dt) {
  if (!G.rains.length) return;
  const { ox, oy, z } = v;
  ctx.strokeStyle = 'rgba(170,200,255,0.5)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (const r of G.rains) {
    const n = Math.min(60, r.r * r.r * 2);
    for (let k = 0; k < n; k++) {
      const x = r.x + 0.5 + rand(-r.r, r.r), y = r.y + 0.5 + rand(-r.r, r.r);
      const X = ox + x * z, Y = oy + y * z;
      ctx.moveTo(X, Y); ctx.lineTo(X - z * 0.1, Y + z * 0.45);
    }
    ctx.fillStyle = 'rgba(60,70,90,0.12)';
    ctx.fillRect(ox + (r.x - r.r) * z, oy + (r.y - r.r) * z, r.r * 2 * z, r.r * 2 * z);
  }
  ctx.stroke();
}
function drawClouds(ctx, v, dt) {
  const { ox, oy, z } = v;
  const fade = clamp(1 - (z - 8) / 10, 0, 1);
  for (const c of R.clouds) {
    c.x += dt * c.v * 0.6 * Math.min(4, G.paused ? 0.3 : 1 + G.speed * 0.05);
    if (c.x > G.W + c.s) c.x = -c.s;
    if (fade <= 0) continue;
    const w = c.s * z, h = c.s * z * 0.62;
    const X = ox + c.x * z - w / 2, Y = oy + c.y * z - h / 2;
    if (X > R.w || Y > R.h || X + w < 0 || Y + h < 0) continue;
    ctx.globalAlpha = 0.14 * fade;
    ctx.drawImage(c.sh, X + z * 2.5, Y + z * 3, w, h);
    ctx.globalAlpha = 0.5 * fade;
    ctx.drawImage(c.cv, X, Y, w, h);
  }
  ctx.globalAlpha = 1;
}
function drawNight(ctx, v, nf) {
  const { ox, oy, z } = v;
  ctx.globalCompositeOperation = 'multiply';
  const k = 1 - nf * 0.78;
  ctx.fillStyle = `rgb(${(255 * k * 0.8 + 20) | 0},${(255 * k * 0.85 + 22) | 0},${(255 * k + 40 * nf) | 0})`;
  ctx.fillRect(-20, -20, R.w + 40, R.h + 40);
  ctx.globalCompositeOperation = 'lighter';
  const W = G.W;
  const sz0 = Math.max(3, z * 1.05);
  if (z < DIRECT_Z) { ctx.globalAlpha = nf * 0.62; ctx.drawImage(R.lit, ox, oy, G.W * z, G.H * z); }
  else for (let y = v.vy0; y <= v.vy1; y++) for (let x = v.vx0; x <= v.vx1; x++) {
    const i = y * W + x, bt = G.bType[i];
    if (!bt || bt === BT.RUIN || bt === BT.MINE) continue;
    let col, inten;
    if (bt === BT.RELIC) { col = '200,170,255'; inten = 1.2; }
    else {
      const s = G.sMap.get(G.bOwn[i]); if (!s) continue;
      const kk = G.kMap.get(s.kid); if (!kk) continue;
      [col, inten] = lightFor(kk.era);
      if (hasMut(s, 'glow')) col = '120,255,200';
      if (bt === BT.TOWER) inten *= 1.6; else if (bt === BT.CENTER || bt === BT.WONDER) inten *= 1.5; else if (bt === BT.FACTORY) inten *= 1.2;
    }
    const sz = sz0 * inten;
    ctx.globalAlpha = Math.min(1, nf * 0.62 * (0.7 + 0.3 * hash2(x, y, 99)));
    ctx.drawImage(glowSprite(col), ox + (x + 0.5) * z - sz / 2, oy + (y + 0.4) * z - sz / 2, sz, sz);
  }
  if (G.lavaList.length || G.fireList.length) {
    const g = glowSprite('255,120,40');
    ctx.globalAlpha = nf * 0.7;
    for (const L of G.lavaList) { const x = L.i % W, y = (L.i / W) | 0; ctx.drawImage(g, ox + (x - 1) * z, oy + (y - 1) * z, z * 3, z * 3); }
    for (const i of G.fireList) { const x = i % W, y = (i / W) | 0; if (x < v.vx0 || x > v.vx1 || y < v.vy0 || y > v.vy1) continue; ctx.drawImage(g, ox + (x - 1) * z, oy + (y - 1) * z, z * 3, z * 3); }
  }
  // glowing creatures
  ctx.globalAlpha = nf * 0.8;
  for (const u of G.units) {
    if (u.kind !== 'creature' || u.dead) continue;
    const C = CREATURES[u.type]; if (!C.glow) continue;
    if (u.x < v.vx0 || u.x > v.vx1 || u.y < v.vy0 || u.y > v.vy1) continue;
    const s = Math.max(6, z * 1.4 * C.size + 4);
    ctx.drawImage(glowSprite(C.glow), ox + u.x * z - s / 2, oy + (u.y - (C.fly ? 0.7 : 0.3)) * z - s / 2, s, s);
  }
  // satellites
  if (G.sats) {
    ctx.globalAlpha = nf;
    ctx.fillStyle = '#e8f4ff';
    for (let s = 0; s < G.sats; s++) {
      const ph = R.time * (0.02 + (s % 7) * 0.004) + s * 1.7;
      const X = ((ph * 0.9 % 1) + 1) % 1 * R.w, Y = (0.15 + 0.7 * ((Math.sin(ph * 2 + s) + 1) / 2)) * R.h;
      ctx.fillRect(X, Y, 1.6, 1.6);
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function drawEffects(ctx, v) {
  const { ox, oy, z } = v;
  for (const e of FX.effects) {
    const X = ox + e.x * z, Y = oy + e.y * z, f = e.t / e.dur;
    switch (e.type) {
      case 'ring': {
        const r = lerp(0, e.r1, Math.sqrt(f)) * z;
        ctx.strokeStyle = `rgba(${e.col},${(1 - f) * 0.9})`; ctx.lineWidth = Math.max(1.5, z * 0.35 * (1 - f));
        ctx.beginPath(); ctx.ellipse(X, Y, r, r * 0.8, 0, 0, TAU); ctx.stroke();
        break;
      }
      case 'meteor': {
        if (e.hit) break;
        const mx = ox + e.mx * z, my = oy + e.my * z;
        const g = glowSprite('255,200,120');
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(g, mx - z * 2, my - z * 2, z * 4, z * 4);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#fff2d0'; ctx.beginPath(); ctx.arc(mx, my, Math.max(2, z * 0.25 * e.size), 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,120,40,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(X, Y, z * e.size * (1 - f) * 2 + 2, z * e.size * (1 - f) + 1, 0, 0, TAU); ctx.stroke();
        break;
      }
      case 'beam': {
        const a = Math.sin(f * Math.PI);
        const w = z * e.w * (0.6 + a * 0.6);
        const gr = ctx.createLinearGradient(X - w, 0, X + w, 0);
        gr.addColorStop(0, 'rgba(200,170,255,0)'); gr.addColorStop(0.5, `rgba(250,240,255,${0.85 * a})`); gr.addColorStop(1, 'rgba(200,170,255,0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = gr; ctx.fillRect(X - w, -20, w * 2, Y + 20);
        ctx.drawImage(glowSprite('220,190,255'), X - z * 3, Y - z * 3, z * 6, z * 6);
        ctx.globalCompositeOperation = 'source-over';
        if (Math.random() < 0.5) part({ t: 'glow', x: e.x + rand(-0.4, 0.4), y: e.y, vx: 0, vy: -rand(2, 6), life: rand(0.8, 1.6), s: 0.08, c: '230,210,255' });
        break;
      }
      case 'bolt': {
        ctx.strokeStyle = `rgba(230,240,255,${1 - f})`; ctx.lineWidth = Math.max(1.5, z * 0.12);
        ctx.shadowColor = '#9fc0ff'; ctx.shadowBlur = 12;
        ctx.beginPath(); e.pts.forEach((p, k) => { const px = ox + p[0] * z, py = oy + p[1] * z; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.stroke();
        ctx.shadowBlur = 0;
        break;
      }
      case 'shot': {
        const x1 = ox + e.x1 * z, y1 = oy + e.y1 * z;
        ctx.strokeStyle = `rgba(${e.col},${1 - f})`; ctx.lineWidth = Math.max(1, z * 0.05);
        ctx.beginPath();
        if (e.era >= 6) { ctx.moveTo(X, Y); ctx.lineTo(x1, y1); }
        else { const hx = lerp(X, x1, f), hy = lerp(Y, y1, f) - Math.sin(f * Math.PI) * z * 0.4; const ang = Math.atan2(y1 - Y, x1 - X); ctx.moveTo(hx, hy); ctx.lineTo(hx - Math.cos(ang) * z * 0.3, hy - Math.sin(ang) * z * 0.3); }
        ctx.stroke();
        break;
      }
      case 'laser': {
        ctx.strokeStyle = `rgba(120,255,200,${1 - f})`; ctx.lineWidth = Math.max(1.5, z * 0.15);
        const sy = Y - z * 1.6;
        ctx.beginPath(); ctx.moveTo(X, sy); ctx.lineTo(ox + e.x1 * z, oy + e.y1 * z); ctx.stroke();
        break;
      }
      case 'tractor': {
        const sy = Y - z * 1.6;
        ctx.fillStyle = `rgba(160,255,220,${0.3 * (1 - f)})`;
        ctx.beginPath(); ctx.moveTo(X - z * 0.3, sy); ctx.lineTo(X + z * 0.3, sy); ctx.lineTo(ox + e.x1 * z + z * 0.6, oy + e.y1 * z); ctx.lineTo(ox + e.x1 * z - z * 0.6, oy + e.y1 * z); ctx.fill();
        break;
      }
      case 'rocket': {
        if (e.ry === undefined) break;
        const RY = oy + e.ry * z;
        if (RY < -30) break;
        const s = Math.max(3, z * 0.5);
        ctx.fillStyle = '#f2f4f6'; ctx.fillRect(X - s * 0.18, RY - s, s * 0.36, s);
        ctx.fillStyle = '#d04a3a'; ctx.beginPath(); ctx.moveTo(X - s * 0.18, RY - s); ctx.lineTo(X, RY - s * 1.4); ctx.lineTo(X + s * 0.18, RY - s); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glowSprite('255,200,120'), X - s, RY - s * 0.3, s * 2, s * 2); ctx.globalCompositeOperation = 'source-over';
        break;
      }
      case 'cracks': {
        ctx.strokeStyle = `rgba(30,20,14,${0.8 * (1 - f)})`; ctx.lineWidth = Math.max(1, z * 0.18);
        for (const pts of e.cracks) { ctx.beginPath(); pts.forEach((p, k) => { const px = ox + p[0] * z, py = oy + p[1] * z; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.stroke(); }
        break;
      }
      case 'tsunami': {
        const r = Math.max(0, e.r * z);
        ctx.strokeStyle = `rgba(225,245,255,${0.75 * (1 - f * 0.6)})`; ctx.lineWidth = Math.max(2, z * 0.9);
        ctx.beginPath(); ctx.arc(X, Y, r, 0, TAU); ctx.stroke();
        ctx.strokeStyle = `rgba(80,150,200,${0.5 * (1 - f)})`; ctx.lineWidth = Math.max(2, z * 1.8);
        ctx.beginPath(); ctx.arc(X, Y, Math.max(0, r - z * 1.5), 0, TAU); ctx.stroke();
        break;
      }
      case 'well': {
        const r = Math.max(4, e.r * z);
        const gr = ctx.createRadialGradient(X, Y, 0, X, Y, r * 1.6);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.45, 'rgba(10,0,25,0.95)'); gr.addColorStop(0.7, 'rgba(120,60,255,0.45)'); gr.addColorStop(1, 'rgba(120,60,255,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(X, Y, r * 1.6, 0, TAU); ctx.fill();
        break;
      }
    }
  }
}
function drawLabels(ctx, v) {
  const { ox, oy, z } = v;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const placed = [];
  const free = (x0, y0, x1, y1) => { for (const b of placed) if (!(x1 < b[0] || x0 > b[2] || y1 < b[1] || y0 > b[3])) return false; placed.push([x0, y0, x1, y1]); return true; };
  if (z < 10) {
    const ks = G.kingdoms.filter(k => k.area >= 12).sort((a, b) => b.area - a.area);
    for (const k of ks) {
      const X = ox + (k.cx + 0.5) * z, Y = oy + (k.cy + 0.5) * z;
      if (X < -100 || X > R.w + 100 || Y < -40 || Y > R.h + 40) continue;
      const fs = clamp(Math.sqrt(k.area) * z * 0.11, 10, 22);
      ctx.font = `600 ${fs}px "Pixelify Sans", "Trebuchet MS", sans-serif`;
      const name = kName(k).toUpperCase();
      const tw = ctx.measureText(name).width;
      if (!free(X - tw / 2 - 3, Y - fs * 0.6, X + tw / 2 + 3, Y + fs * 1.3)) continue;
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(6,9,18,0.8)'; ctx.fillStyle = '#f4efe4';
      ctx.strokeText(name, X, Y); ctx.fillText(name, X, Y);
      ctx.font = `500 ${Math.max(9, fs * 0.55)}px "Alegreya Sans", system-ui, sans-serif`;
      const sub = `${ERAS[k.era].s.toUpperCase()} · ${fmtNum(k.pop)}${k.wars.size ? ' · ⚔' : ''}`;
      ctx.lineWidth = 3; ctx.strokeText(sub, X, Y + fs * 0.85); ctx.fillStyle = k.css; ctx.fillText(sub, X, Y + fs * 0.85);
    }
  }
  if (z >= 7) {
    for (const s of G.settlements) {
      if (s.x < v.vx0 || s.x > v.vx1 || s.y < v.vy0 || s.y > v.vy1) continue;
      if (z < 11 && s.tier < 3 && !s.isCap) continue;
      const X = ox + (s.x + 0.5) * z, Y = oy + (s.y + 1.4) * z;
      const fs = clamp(z * 0.42, 10, 15);
      ctx.font = `600 ${fs}px "Alegreya Sans", system-ui, sans-serif`;
      const label = (s.isCap ? '★ ' : '') + s.name + (z >= 14 ? '  ' + fmtNum(s.pop) : '');
      const tw = ctx.measureText(label).width;
      if (!free(X - tw / 2, Y - fs * 0.6, X + tw / 2, Y + fs * 0.6)) continue;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,9,18,0.85)'; ctx.fillStyle = '#fff';
      ctx.strokeText(label, X, Y); ctx.fillText(label, X, Y);
      if (s.plague) { ctx.fillText('🦠', X + ctx.measureText(label).width / 2 + fs, Y); }
    }
  }
  // selection
  const sel = R.sel;
  if (sel) {
    let x, y, r;
    if (sel.type === 'settlement') { const s = G.sMap.get(sel.id); if (s) { x = s.x + 0.5; y = s.y + 0.5; r = Math.max(1.5, s.radius); } }
    else if (sel.type === 'unit') { const u = G.uMap.get(sel.id); if (u) { x = u.x; y = u.y - 0.3; r = u.kind === 'person' ? 0.7 : 1.2; } }
    if (x !== undefined) {
      const X = ox + x * z, Y = oy + y * z;
      ctx.strokeStyle = 'rgba(240,200,110,0.9)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -R.time * 20;
      ctx.beginPath(); ctx.arc(X, Y, r * z, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // a group selection (ctrl-click) gets soft rings
  if (typeof UI !== 'undefined' && UI.multi && UI.multi.length > 1) {
    ctx.strokeStyle = 'rgba(134,200,255,0.9)'; ctx.lineWidth = 1.4;
    for (const id of UI.multi) { const u = G.uMap.get(id); if (!u || u.dead) continue; const X = ox + u.x * z, Y = oy + (u.y - 0.3) * z; ctx.beginPath(); ctx.arc(X, Y, Math.max(5, 0.6 * z), 0, TAU); ctx.stroke(); }
  }
  // tracked people get a little gold pin
  if (typeof UI !== 'undefined' && UI.tabs.length && z >= 4) {
    for (const t of UI.tabs) {
      if (t.type !== 'unit') continue;
      const u = G.uMap.get(t.id); if (!u || u.dead || u.st === 'aboard') continue;
      const X = ox + u.x * z, Y = oy + (u.y - 0.75) * z - 6;
      if (X < -20 || X > R.w + 20 || Y < -20 || Y > R.h + 20) continue;
      const bob = Math.sin(R.time * 3 + t.id) * 1.5;
      ctx.fillStyle = '#f0c86e'; ctx.strokeStyle = 'rgba(6,9,18,0.85)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X, Y + 5 + bob); ctx.lineTo(X - 4, Y - 1 + bob); ctx.lineTo(X, Y - 6 + bob); ctx.lineTo(X + 4, Y - 1 + bob); ctx.closePath(); ctx.stroke(); ctx.fill();
    }
  }
}
function drawCursor(ctx, v) {
  const m = R.mouse; if (!m.in) return;
  const p = POWER[R.tool]; if (!p) return;
  const { ox, oy, z } = v;
  if (p.brush) {
    const r = (R.brush + 0.5) * z;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(m.x, m.y, r + 1.5, 0, TAU); ctx.stroke();
  } else if (R.tool !== 'inspect') {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(m.x - 8, m.y); ctx.lineTo(m.x + 8, m.y); ctx.moveTo(m.x, m.y - 8); ctx.lineTo(m.x, m.y + 8); ctx.stroke();
  }
  void ox; void oy;
}
function drawMinimap(mc) {
  const c = mc.getContext('2d');
  const w = mc.width, h = mc.height;
  c.imageSmoothingEnabled = true;
  c.drawImage(R.terrain, 0, 0, w, h);
  c.globalAlpha = 0.9; c.drawImage(R.pol, 0, 0, w, h); c.globalAlpha = 1;
  const [x0, y0] = toWorld(0, 0), [x1, y1] = toWorld(R.w, R.h);
  c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.5;
  c.strokeRect(x0 / G.W * w, y0 / G.H * h, (x1 - x0) / G.W * w, (y1 - y0) / G.H * h);
}
