'use strict';
/* ============================================================
   YAN BOX — main loop
   ============================================================ */
const LOOP = { last: 0, acc: 0, lastLand: 0, lastClimate: 0, simMs: 0 };

function newWorld(opts) {
  colorSeq = randi(0, 40);
  GRID = null;
  generateWorld({ W: opts.W, H: opts.H, seed: opts.seed, type: opts.type });
  ensureVeins(); underNewWorld();
  G.news = []; G.books = []; G.inventions = []; G.ancestry = new Map();
  G.laws.popCap = Math.round(opts.W * opts.H / 12 / 250) * 250;
  FX.parts.length = 0; FX.effects.length = 0; FX.shake = 0; FX.flash = 0;
  rendererNewWorld();
  UI.tabs = []; UI.active = -1; UI.inspHidden = false; UI.histSel = 0; UI.plotSel = 0; R.bubbles = [];
  if (UI.mono) UI.mono.clear();
  $('#extinct').hidden = true; $('#prehist').hidden = true;
  let founders = null;
  const start = opts.start || (opts.life ? 'peoples' : 'none');
  if (start === 'peoples') { seedPeoples(opts.W >= 256 ? 8 : 6); seedWildlife(90); }
  else if (start === 'couple') {
    const sp = opts.species && opts.species !== 'random' ? opts.species : pick(PEOPLES);
    founders = spawnCouple(sp);
    if (!founders) { for (const k of shuffle(PEOPLES.slice())) { founders = spawnCouple(k); if (founders) break; } }
    seedWildlife(70);
  }
  else if (opts.type !== 'blank') seedWildlife(60);
  recomputeTerritory();
  renderPolitical(); renderInfra();
  R.sel = null; UI.follow = null; UI.focus = null;
  $('#toasts').innerHTML = '';
  if (founders) {
    for (const p of founders) UI.tabs.push({ type: 'unit', id: p.id });
    UI.active = 0;
    R.cam.x = founders[0].x; R.cam.y = founders[0].y; R.cam.z = 16; clampCam();
    logEvent('found', `Two ${esc(SPECIES[G.lineages[founders[0].lin].base].name)} wanderers, ${esc(founders[0].name)} and ${esc(founders[1].name)}, woke up in an empty world.`, founders[0].x, founders[0].y, true);
  }
  // a world made from the title screen starts a new atlas; one discovered from the Atlas joins it
  atlasAdd(!opts.linked);
  renderInspector();
  setSpeed(1);
  LOOP.acc = 0;
}

function frame(now) {
  const dt = Math.min(0.1, (now - LOOP.last) / 1000 || 0.016);
  LOOP.last = now;
  if (G) {
    if (G.prehist) {
      // generating history: run flat out, redraw a few times a second as a time-lapse
      if (prehistoryStep(120)) finishPrehistory();
      R.alpha = 1;
    } else if (!G.paused) {
      // every world in the atlas moves at the watched world's speed, tick for tick; when the
      // machine can't keep up they all slow down together
      LOOP.acc += dt * TPS * G.speed;
      const t0 = performance.now(), bg = backgroundWorlds();
      while (LOOP.acc >= 1) {
        simTick();
        for (const w of bg) inBackground(w, simTick);
        LOOP.acc -= 1;
        if (performance.now() - t0 > 22) { LOOP.acc = Math.min(LOOP.acc, 1); break; }
      }
      for (const w of bg) inBackground(w, () => backgroundUpkeep(w, now, dt));
      LOOP.simMs = LOOP.simMs * 0.9 + (performance.now() - t0) * 0.1;
      R.alpha = clamp(LOOP.acc, 0, 1);
    } else R.alpha = 1;
    if (G.dirtyLand && now - LOOP.lastLand > 400) { computeLandmasses(); LOOP.lastLand = now; }
    if (Math.abs(G.tShift - G.tShiftApplied) > 0.025 && now - LOOP.lastClimate > 2500) {
      G.tShiftApplied = G.tShift; LOOP.lastClimate = now; rederiveAll();
    }
    processChunks(G.paused ? 12 : 5);
    const polWait = G.paused || G.speed <= 3 ? 250 : 600;
    if (G.dirtyPol && now - R.lastPol > polWait) { renderPolitical(); R.lastPol = now; }
    if (G.dirtyRoads && now - R.lastInfra > 1500) { renderInfra(); R.lastInfra = now; }
    updateFX(dt);
    uiFrame(now, dt);
    drawWorld(dt);
  }
  requestAnimationFrame(frame);
}

// what the frame loop does for the watched world, done for one out of sight (G is that world)
function backgroundUpkeep(w, now, dt) {
  updateFX(dt);   // meteors still land and waves still break
  if (G.dirtyLand && now - w.lastLand > 400) { computeLandmasses(); w.lastLand = now; }
  if (Math.abs(G.tShift - G.tShiftApplied) > 0.025 && now - w.lastClimate > 2500) {
    G.tShiftApplied = G.tShift; w.lastClimate = now; rederiveAll();
  }
}

function boot() {
  installCauses();
  initRenderer($('#view'));
  initUI();
  newWorld({ W: 256, H: 160, seed: randi(1000, 999999), type: 'continents', life: true });
  setSpeed(10);
  LOOP.last = performance.now();
  requestAnimationFrame(frame);
}
window.addEventListener('load', boot);
