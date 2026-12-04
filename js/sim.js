'use strict';
/* ============================================================
   YAN BOX — simulation step and fast-forward. No drawing here,
   so tools/sim-check.js can run it in Node.
   ============================================================ */
function simTick() {
  G.tick++;
  updateUnits();
  updateFires();
  if (G.tick % 2 === 0) updateLava();
  updateRains();
  const list = G.settlements;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (G.sMap.has(s.id)) updateSettlement(s);
  }
  if (G.tick % 3 === 0) {
    for (const s of G.settlements.slice()) { if (!G.sMap.has(s.id)) continue; const k = G.kMap.get(s.kid); if (k) growBuildings(s, k); }
  }
  if ((G.dirtyTerritory && G.tick - (G._terrT || 0) >= 4) || G.tick - (G._terrT || 0) >= 12) { recomputeTerritory(); G._terrT = G.tick; }
  if (G.tick % 2 === 0) processRoadQueue();
  if (G.tick % TPY === 0) worldYear();
  townYears();
}

// Each town has its year (settlementYear) on its own tick of the year, picked by its id,
// so the work is spread over all TPY ticks instead of landing on one frame as a long stall.
// Every town still has exactly one year per year; settlementYear makes sure people who move
// between towns have one too.
function townYears() {
  const slot = G.tick % TPY, list = G.settlements;
  let due = null;
  for (let i = 0; i < list.length; i++) if (list[i].id % TPY === slot) (due || (due = [])).push(list[i]);
  if (due) for (const s of due) if (G.sMap.has(s.id)) settlementYear(s);
}

/* ---------- history before the player arrives ---------- */
// Runs the world as fast as the machine allows for a number of years. While G.prehist is set,
// the main loop calls prehistoryStep() each frame instead of its timed ticks, so the map keeps
// redrawing as a time-lapse and the page stays responsive.
function beginPrehistory(years) {
  G.prehist = { from: G.tick, to: G.tick + Math.round(years * TPY), years, t0: performance.now() };
}
// returns true once the requested years have passed (or history was ended early)
function prehistoryStep(budgetMs) {
  const P = G.prehist; if (!P) return true;
  const t0 = performance.now();
  while (G.tick < P.to && performance.now() - t0 < budgetMs) {
    simTick();
    if (G.prehist !== P) return true;
  }
  return G.tick >= P.to;
}
function endPrehistory() { const P = G.prehist; G.prehist = null; return P; }
