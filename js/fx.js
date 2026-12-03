'use strict';
/* ============================================================
   YAN BOX — particles, visual effects and catastrophes
   ============================================================ */
const FX = { parts: [], effects: [], shake: 0, flash: 0, flashCol: '255,255,255' };
const MAX_PARTS = 3600;

function part(o) {
  if (FX.parts.length >= MAX_PARTS) return;
  o.life = o.max = o.life || 1;
  o.vx = o.vx || 0; o.vy = o.vy || 0; o.g = o.g || 0; o.s = o.s || 0.2; o.gs = o.gs || 0;
  FX.parts.push(o);
}
function burst(x, y, n, opts) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), sp = rand(opts.v0 || 0, opts.v1 || 1);
    part({ t: opts.t, x: x + rand(-(opts.r || 0), opts.r || 0), y: y + rand(-(opts.r || 0), opts.r || 0), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + (opts.up ? -rand(0, opts.up) : 0), life: rand(opts.l0 || 0.5, opts.l1 || 1.2), s: rand(opts.s0 || 0.1, opts.s1 || 0.3), g: opts.g || 0, gs: opts.gs || 0, c: opts.c });
  }
}
function fxSmoke(x, y, n) { burst(x, y, n || 4, { t: 'smoke', v0: 0, v1: 0.3, up: 0.6, l0: 1.2, l1: 2.6, s0: 0.25, s1: 0.5, gs: 0.35, r: 0.3 }); }
function fxDust(x, y) { burst(x, y, 6, { t: 'dust', v0: 0.3, v1: 1.1, l0: 0.6, l1: 1.3, s0: 0.2, s1: 0.4, gs: 0.5 }); }
function spawnSteam(i) { const x = i % G.W + 0.5, y = ((i / G.W) | 0) + 0.5; burst(x, y, 3, { t: 'steam', v0: 0, v1: 0.2, up: 0.8, l0: 1, l1: 2, s0: 0.2, s1: 0.4, gs: 0.4 }); }
function fxSplash(x, y) { burst(x, y, 10, { t: 'splash', v0: 0.5, v1: 1.6, up: 1, g: 3, l0: 0.4, l1: 0.8, s0: 0.06, s1: 0.12 }); }
function fxClash(x, y, era) {
  if (FX.parts.length > MAX_PARTS * 0.8) return;
  if (era >= 8) burst(x, y, 3, { t: 'fire', v0: 0.2, v1: 0.8, up: 0.5, l0: 0.3, l1: 0.6, s0: 0.1, s1: 0.25, r: 0.4 });
  if (era >= 6) burst(x, y, 2, { t: 'smoke', v0: 0, v1: 0.3, up: 0.4, l0: 0.8, l1: 1.5, s0: 0.15, s1: 0.3, gs: 0.3, r: 0.4 });
  burst(x, y, 3, { t: 'spark', v0: 0.8, v1: 2, l0: 0.15, l1: 0.35, s0: 0.05, s1: 0.09, r: 0.3, c: era < 0 ? '150,255,140' : null });
}
function fxShot(x0, y0, x1, y1, era) {
  if (FX.effects.length > 500) return;
  FX.effects.push({ type: 'shot', x: x0, y: y0, x1, y1, t: 0, dur: era >= 6 ? 0.12 : 0.3, col: era >= 11 ? '140,240,255' : era >= 6 ? '255,232,160' : '214,196,150', era });
  if (era >= 6 && Math.random() < 0.4) part({ t: 'spark', x: x0, y: y0, life: 0.1, s: 0.08, c: '255,220,120' });
}
function fxExplosion(x, y, size) {
  size = size || 1;
  burst(x, y, Math.round(14 * size), { t: 'fire', v0: 0.3, v1: 2.2 * size, up: 0.5, l0: 0.3, l1: 0.8, s0: 0.15, s1: 0.4 * size });
  burst(x, y, Math.round(8 * size), { t: 'smoke', v0: 0.1, v1: 0.8 * size, up: 0.6, l0: 1.2, l1: 2.8, s0: 0.3, s1: 0.6 * size, gs: 0.4 });
  burst(x, y, Math.round(8 * size), { t: 'debris', v0: 1, v1: 3 * size, up: 2, g: 6, l0: 0.5, l1: 1.0, s0: 0.05, s1: 0.1 });
  FX.effects.push({ type: 'ring', x, y, r: 0, r1: 2.2 * size, t: 0, dur: 0.45, col: '255,210,150' });
  FX.shake = Math.max(FX.shake, 2 * size);
}
function fxEruption(x, y, power) {
  burst(x, y, Math.round(30 * power), { t: 'lava', v0: 1, v1: 4, up: 4, g: 5, l0: 0.8, l1: 1.6, s0: 0.08, s1: 0.18 });
  burst(x, y, Math.round(24 * power), { t: 'ash', v0: 0.2, v1: 1, up: 1.5, l0: 3, l1: 6, s0: 0.5, s1: 1.1, gs: 0.35 });
  FX.shake = Math.max(FX.shake, 5 * power);
}
function fxBeam(x, y, tier) { FX.effects.push({ type: 'beam', x, y, t: 0, dur: 5 + rand(0, 1.5), w: 0.6 + tier * 0.25 }); burst(x, y, 30, { t: 'glow', v0: 0.2, v1: 1.5, up: 2, l0: 1.5, l1: 3, s0: 0.1, s1: 0.25, c: '200,170,255' }); }
function fxRocket(x, y, era) { FX.effects.push({ type: 'rocket', x, y, t: 0, dur: 4.2, era }); }
function fxBreath(x0, y0, x1, y1) {
  for (let i = 0; i < 16; i++) {
    const f = rand(0, 1);
    part({ t: 'fire', x: lerp(x0, x1, f * 0.3), y: lerp(y0, y1, f * 0.3), vx: (x1 - x0) * rand(0.8, 1.6), vy: (y1 - y0) * rand(0.8, 1.6), life: rand(0.35, 0.7), s: rand(0.15, 0.35) });
  }
}
function fxLaser(x0, y0, x1, y1) { FX.effects.push({ type: 'laser', x: x0, y: y0, x1, y1, t: 0, dur: 0.35 }); fxExplosion(x1, y1, 0.5); }
function fxAbduct(x, y, ux, uy) { FX.effects.push({ type: 'tractor', x: ux, y: uy, x1: x, y1: y, t: 0, dur: 1.2 }); }
function fxSparkle(x, y, col) { burst(x, y, 40, { t: 'glow', v0: 0.2, v1: 1.6, up: 1, l0: 0.8, l1: 1.8, s0: 0.08, s1: 0.2, r: 1.5, c: col || '255,215,120' }); }
function fxBolt(x, y) {
  const pts = []; let px = x + rand(-3, 3), py = y - 18;
  pts.push([px, py]);
  while (py < y) { py += rand(1, 2.5); px += rand(-0.9, 0.9); px = lerp(px, x, (py - (y - 18)) / 18 * 0.35); pts.push([px, Math.min(py, y)]); }
  pts.push([x, y]);
  FX.effects.push({ type: 'bolt', x, y, pts, t: 0, dur: 0.3 });
  FX.flash = Math.max(FX.flash, 0.18); FX.flashCol = '210,220,255';
  burst(x, y, 10, { t: 'spark', v0: 0.5, v1: 2.5, l0: 0.2, l1: 0.5, s0: 0.05, s1: 0.1, c: '200,220,255' });
}
function fxMeteor(x, y, size) { FX.effects.push({ type: 'meteor', x, y, size, t: 0, dur: 0.9 + size * 0.06, sx: x - 18 - size * 3, sy: y - 28 - size * 3 }); }

/* ---------- catastrophic world changes ---------- */
function harmArea(x, y, r, killFrac, bldChance, cause) {
  forBrush(x - 0.5, y - 0.5, r, (i, f) => { if (G.bType[i] && chance(bldChance * f)) destroyBuilding(i, true); });
  for (const u of G.units) {
    if (u.dead) continue;
    const d = Math.hypot(u.x - x, u.y - y);
    if (d >= r) continue;
    const p = killFrac * (1 - d / r) * 1.4;
    if (u.kind === 'monster') damageMonster(u, 600 * (1 - d / r) * (killFrac + 0.3));
    else if (u.kind === 'person') { if (u.st === 'aboard' || chance(p)) killPerson(u, cause || 'in the cataclysm'); }
    else if (u.kind === 'creature') { if (chance(p)) killCreature(u); }
    else if (u.kind !== 'missile' && d < r * 0.6) killUnit(u);
  }
}
function impactMeteor(x, y, r) {
  const cx = x - 0.5, cy = y - 0.5;
  forBrush(cx, cy, r, (i, f) => {
    G.hgt[i] = Math.max(0.02, G.hgt[i] - f * 0.06 * Math.min(2.5, r / 2.5));
    if (G.bType[i]) destroyBuilding(i, true);
    G.farm[i] = 0;
  });
  rederiveRect(Math.floor(cx - r - 1), Math.floor(cy - r - 1), Math.ceil(cx + r + 1), Math.ceil(cy + r + 1));
  forBrush(cx, cy, r, (i, f) => { if (!isWaterT(G.tile[i])) setScar(i, f > 0.75 && r >= 3 ? S.LAVA : S.ROCK, randi(20, 50)); if (f > 0.75 && r >= 3 && !isWaterT(G.tile[i])) G.lavaList.push({ i, heat: 2 }); });
  forBrush(cx, cy, r * 2.2, (i, f) => { if (f < 0.55 && chance(0.25)) ignite(i); });
  harmArea(x, y, r * 2.6, 0.55, 0.6, 'when a meteor fell');
  fxExplosion(x, y, 1 + r * 0.5);
  FX.effects.push({ type: 'ring', x, y, r: 0, r1: r * 4, t: 0, dur: 0.8, col: '255,240,210' });
  FX.flash = Math.max(FX.flash, 0.25 + r * 0.05); FX.flashCol = '255,230,190';
  FX.shake = Math.max(FX.shake, 6 + r * 2);
  if (G.tile[idx(clamp(Math.floor(cx), 0, G.W - 1), clamp(Math.floor(cy), 0, G.H - 1))] <= 2) burst(x, y, 40, { t: 'splash', v0: 1, v1: 5, up: 3, g: 4, l0: 0.6, l1: 1.4, s0: 0.08, s1: 0.18 });
  G.dirtyLand = true;
}
function nukeAt(x, y, kid) {
  const cx = x - 0.5, cy = y - 0.5;
  forBrush(cx, cy, 6, (i, f) => { if (G.bType[i]) destroyBuilding(i, false); G.farm[i] = 0; G.hgt[i] = Math.max(0.02, G.hgt[i] - f * 0.03); });
  rederiveRect(Math.floor(cx - 8), Math.floor(cy - 8), Math.ceil(cx + 8), Math.ceil(cy + 8));
  forBrush(cx, cy, 11, (i, f) => { if (!isWaterT(G.tile[i]) && (f > 0.3 || chance(f * 3))) setScar(i, S.WASTE, randi(40, 110)); });
  forBrush(cx, cy, 14, (i, f) => { if (f < 0.35 && chance(0.3)) ignite(i); });
  const victims = [];
  for (const s of G.settlements.slice()) {
    const d = dist(s.x + 0.5, s.y + 0.5, x, y);
    if (d < 4.5) { victims.push(s); abandonSettlement(s, true, 'in atomic fire', true); }
    else if (d < 14) hurtSettlement(s, 1 - Math.pow(d / 14, 2) * 0.9, 'in atomic fire');
  }
  harmArea(x, y, 12, 0.9, 0.85, 'in atomic fire');
  G.nukeWinter = Math.min(0.35, G.nukeWinter + 0.06);
  G.stats.nukesHit = (G.stats.nukesHit || 0) + 1;
  FX.flash = 1; FX.flashCol = '255,255,255';
  FX.shake = 26;
  FX.effects.push({ type: 'ring', x, y, r: 0, r1: 22, t: 0, dur: 1.6, col: '255,250,235' });
  FX.effects.push({ type: 'ring', x, y, r: 0, r1: 12, t: 0, dur: 1.1, col: '255,170,90' });
  FX.effects.push({ type: 'mushroom', x, y, t: 0, dur: 7 });
  if (victims.length) logEvent('disaster', `${victims.map(sName).join(', ')} vanished in atomic fire.`, x, y, false);
  G.dirtyLand = true;
}
function earthquake(x, y, r, natural) {
  FX.shake = Math.max(FX.shake, 14);
  const cracks = [];
  for (let c = 0; c < randi(2, 4); c++) {
    let px = x, py = y, a = rand(0, TAU); const pts = [[px + 0.5, py + 0.5]];
    for (let s = 0; s < r * 0.9; s++) {
      a += rand(-0.5, 0.5); px += Math.cos(a); py += Math.sin(a);
      if (!inb(Math.round(px), Math.round(py))) break;
      const i = idx(Math.round(px), Math.round(py));
      pts.push([px + 0.5, py + 0.5]);
      if (!isWaterT(G.tile[i])) { G.hgt[i] = Math.max(0.02, G.hgt[i] - 0.025); setScar(i, S.ROCK, randi(10, 30)); if (G.bType[i]) destroyBuilding(i, true); }
    }
    cracks.push(pts);
  }
  FX.effects.push({ type: 'cracks', x, y, cracks, t: 0, dur: 3 });
  rederiveRect(Math.floor(x - r), Math.floor(y - r), Math.ceil(x + r), Math.ceil(y + r));
  let hit = [];
  for (const s of G.settlements) {
    const d = dist(s.x, s.y, x, y);
    if (d < r) {
      hurtSettlement(s, 0.1 * (1 - d / r), 'in an earthquake');
      for (const p of s.people) story(p, '🏚️', `Lived through the earthquake that shook ${who(s)}.`);
      hit.push(s);
      for (const j of s.tiles.slice(0, 60)) if (G.bOwn[j] === s.id && G.bType[j] !== BT.CENTER && chance(0.22 * (1 - d / r))) destroyBuilding(j, true);
    }
  }
  for (const v of G.volcanoes) if (dist(v.x, v.y, x, y) < r) eruptVolcano(v, 0.8);
  burst(x + 0.5, y + 0.5, 30, { t: 'dust', v0: 0.5, v1: 3, l0: 0.8, l1: 1.6, s0: 0.3, s1: 0.7, gs: 0.6, r: r * 0.4 });
  if (natural && hit.length) logEvent('disaster', `An earthquake shook ${hit.slice(0, 3).map(sName).join(', ')}${hit.length > 3 ? ' and more' : ''}.`, x, y, true);
  G.dirtyLand = true;
}
function tsunami(x, y, natural) {
  FX.effects.push({ type: 'tsunami', x: x + 0.5, y: y + 0.5, r: 0, r1: 34, t: 0, dur: 4.5, done: new Set() });
  if (natural) logEvent('disaster', `A great wave rose from the sea.`, x, y, true);
}
function tsunamiStep(e) {
  const r = e.r;
  const n = Math.ceil(r * 7);
  for (let k = 0; k < n; k++) {
    const a = k / n * TAU;
    for (let inland = 0; inland < 3; inland++) {
      const tx = Math.round(e.x - 0.5 + Math.cos(a) * (r + inland)), ty = Math.round(e.y - 0.5 + Math.sin(a) * (r + inland));
      if (!inb(tx, ty)) continue;
      const i = idx(tx, ty);
      if (e.done.has(i)) continue;
      e.done.add(i);
      if (isWaterT(G.tile[i])) continue;
      const e2 = (G.hgt[i] - G.sea) / (1 - G.sea);
      if (e2 > 0.2) continue;
      if (G.bType[i] && chance(0.6)) destroyBuilding(i, false);
      if (G.farm[i] && chance(0.5)) { G.farm[i] = 0; markDirtyTile(i); }
      if (G.fire[i]) G.fire[i] = 1;
      if (chance(0.15)) burst(tx + 0.5, ty + 0.5, 2, { t: 'splash', v0: 0.3, v1: 1.2, up: 1, g: 3, l0: 0.4, l1: 0.8, s0: 0.06, s1: 0.12 });
    }
  }
  for (const u of G.units) {
    if (u.dead || Math.abs(Math.hypot(u.x - e.x, u.y - e.y) - r) >= 1.5) continue;
    if (u.kind === 'person') { const i = uTile(u); if (i >= 0 && (G.hgt[i] - G.sea) / (1 - G.sea) < 0.2 && chance(0.25)) killPerson(u, 'in the great wave'); }
    else if (u.kind === 'creature' && chance(0.3)) killCreature(u);
    else if (u.kind === 'ship' && u.purpose === 'trade' && chance(0.5)) killUnit(u);
  }
}
function gravityWell(x, y) {
  FX.effects.push({ type: 'well', x, y, t: 0, dur: 7, r: 0 });
  logEvent('god', `A tear in reality opened. The world began to fall inward.`, x, y, false);
}
function wellStep(e, dt) {
  e.r = Math.min(9, e.t * 1.6);
  const cx = e.x - 0.5, cy = e.y - 0.5;
  forBrush(cx, cy, e.r, (i, f) => {
    if (chance(0.3 * dt * 6)) {
      G.hgt[i] = Math.max(0.03, G.hgt[i] - 0.05 * (0.3 + f));
      if (G.bType[i]) destroyBuilding(i, false);
      G.farm[i] = 0; G.fire[i] = 0;
      if (G.scar[i]) G.scar[i] = S.NONE;
    }
  });
  if (Math.random() < dt * 8) rederiveRect(Math.floor(cx - e.r - 1), Math.floor(cy - e.r - 1), Math.ceil(cx + e.r + 1), Math.ceil(cy + e.r + 1));
  for (const s of G.settlements.slice()) {
    const d = dist(s.x + 0.5, s.y + 0.5, e.x, e.y);
    if (d < e.r * 0.8) abandonSettlement(s, false, 'into the void', true);
  }
  for (const u of G.units) {
    if (u.dead) continue;
    const dx = e.x - u.x, dy = e.y - u.y, d = Math.hypot(dx, dy);
    if (d < e.r * 2.2 && d > 0.01) {
      u.x += dx / d * 0.08; u.y += dy / d * 0.08;
      if (d < 1.2) { if (u.kind === 'monster') damageMonster(u, 99999, 'the void'); else if (u.kind === 'person') killPerson(u, 'into the void'); else if (u.kind === 'creature') killCreature(u); else killUnit(u); }
    }
  }
  for (let k = 0; k < 6; k++) {
    const a = rand(0, TAU), rr = e.r * rand(1, 2.4);
    part({ t: 'void', x: e.x + Math.cos(a) * rr, y: e.y + Math.sin(a) * rr, life: rand(0.6, 1.2), s: rand(0.08, 0.2), cx: e.x, cy: e.y, ang: a, rad: rr });
  }
  G.dirtyLand = true;
  FX.shake = Math.max(FX.shake, 3);
}

/* ---------- per-frame update ---------- */
function updateFX(dt) {
  // particles
  const P = FX.parts;
  let w = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    p.life -= dt;
    if (p.life <= 0) continue;
    if (p.t === 'void') {
      p.rad *= 1 - dt * 1.6; p.ang += dt * (3 + 6 / Math.max(0.5, p.rad));
      p.x = p.cx + Math.cos(p.ang) * p.rad; p.y = p.cy + Math.sin(p.ang) * p.rad;
    } else {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.t !== 'debris' && p.t !== 'splash' && p.t !== 'lava') { p.vx *= 1 - dt * 1.5; p.vy *= 1 - dt * 1.2; }
      p.s += p.gs * dt;
    }
    P[w++] = p;
  }
  P.length = w;
  // effects
  const E = FX.effects;
  for (const e of E) {
    e.t += dt;
    switch (e.type) {
      case 'meteor': {
        const f = Math.min(1, e.t / e.dur);
        const mx = lerp(e.sx, e.x, f * f), my = lerp(e.sy, e.y, f * f);
        part({ t: 'fire', x: mx, y: my, vx: rand(-0.3, 0.3), vy: rand(-0.3, 0.3), life: 0.5, s: 0.25 + e.size * 0.06 });
        part({ t: 'smoke', x: mx, y: my, vx: rand(-0.2, 0.2), vy: rand(-0.2, 0.2), life: 1.4, s: 0.3, gs: 0.3 });
        e.mx = mx; e.my = my;
        if (f >= 1 && !e.hit) { e.hit = true; impactMeteor(e.x, e.y, e.size); }
        break;
      }
      case 'tsunami': e.r = e.r1 * Math.min(1, e.t / e.dur); tsunamiStep(e); break;
      case 'well': wellStep(e, dt); break;
      case 'rocket': {
        const f = e.t / e.dur;
        const alt = f * f * 30;
        e.ry = e.y - alt;
        if (f < 0.95) {
          part({ t: 'fire', x: e.x + rand(-0.1, 0.1), y: e.ry + 0.4, vx: rand(-0.2, 0.2), vy: rand(0.5, 1.5), life: 0.4, s: 0.18 });
          if (Math.random() < 0.7) part({ t: 'smoke', x: e.x + rand(-0.2, 0.2), y: e.ry + 0.6, vx: rand(-0.4, 0.4), vy: rand(0, 0.3), life: rand(1.5, 3), s: 0.3, gs: 0.45 });
        }
        break;
      }
      case 'mushroom': {
        if (e.t < 4) {
          const h = Math.min(9, e.t * 4);
          for (let k = 0; k < 5; k++) part({ t: 'fire', x: e.x + rand(-0.6, 0.6), y: e.y - rand(0, h), vx: rand(-0.3, 0.3), vy: -rand(0.5, 2), life: rand(0.5, 1), s: rand(0.3, 0.6) });
          for (let k = 0; k < 4; k++) { const a = rand(0, TAU), r = rand(0, Math.min(5, e.t * 2)); part({ t: 'smoke', x: e.x + Math.cos(a) * r, y: e.y - h + Math.sin(a) * r * 0.5, vx: Math.cos(a) * 0.4, vy: rand(-0.2, 0.1), life: rand(2.5, 4.5), s: rand(0.6, 1.1), gs: 0.25 }); }
        }
        break;
      }
    }
  }
  FX.effects = E.filter(e => e.t < e.dur);
  FX.shake *= Math.pow(0.02, dt);
  if (FX.shake < 0.05) FX.shake = 0;
  FX.flash *= Math.pow(0.08, dt);
  if (FX.flash < 0.01) FX.flash = 0;
}
