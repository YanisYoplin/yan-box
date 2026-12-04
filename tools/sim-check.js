// Headless simulation check: loads the simulation scripts into Node and runs a
// world for a number of years without the renderer or interface.
//
//   node tools/sim-check.js [years] [seed] [size] [start]
//     years  default 600
//     seed   default random
//     size   small | medium | large (default medium)
//     start  peoples | couple (default peoples)
//     LAWS   env var, e.g. LAWS="finite=false,crime=false", overrides world rules
//     ff     add the word ff to run in fast-forward mode (G.ff), as history generation does
//
// Prints a line every 50 years (population, realms, top era, resources) and
// exits non-zero on the first exception, with its stack.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SIM_FILES = ['util', 'data', 'names', 'lore', 'world', 'civ', 'agents', 'lives', 'minds', 'society', 'stories', 'justice', 'economy', 'diplomacy', 'federation', 'under', 'fx', 'powers', 'worlds', 'sim'];

const stubEl = () => new Proxy(function () {}, {
  get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'style' || k === 'dataset' || k === 'classList' ? stubEl() : stubEl(),
  set: () => true,
  apply: () => stubEl(),
});

function load() {
  // The simulation runs in Node's main context rather than a vm sandbox: a sandbox
  // routes every call to a top-level function through slow property interceptors.
  const stubs = {
    document: stubEl(), $: () => stubEl(),
    // interface hooks the simulation calls; the real ones live in ui.js / render.js
    uiNote: () => {}, renderInspector: () => {}, renderPolitical: () => {}, renderInfra: () => {}, rendererNewWorld: () => {},
    markBldDirty: () => {}, markBldDirtyArea: () => {}, R: { sel: null, cam: { x: 0, y: 0, z: 6 } },
  };
  Object.assign(globalThis, stubs);
  globalThis.window = globalThis;
  let src = '';
  for (const f of SIM_FILES) {
    const file = path.join(ROOT, 'js', f + '.js');
    if (fs.existsSync(file)) src += fs.readFileSync(file, 'utf8').replace(/^'use strict';/, '') + '\n';
  }
  vm.runInThisContext(src, { filename: 'yanbox-sim.js' });
  return globalThis;
}

function main() {
  const years = +(process.argv[2] || 600);
  const seed = +(process.argv[3] || Math.floor(Math.random() * 999999));
  const size = { small: [192, 120], medium: [256, 160], large: [320, 200] }[process.argv[4] || 'medium'];
  const start = process.argv[5] || 'peoples';
  const ff = process.argv.includes('ff');
  const c = load();
  // keep the run reproducible for a given seed
  Math.random = c.mulberry32(seed * 7 + 1);
  const run = code => vm.runInThisContext(code);
  run(`installCauses();
    generateWorld({ W: ${size[0]}, H: ${size[1]}, seed: ${seed}, type: 'continents' });
    ensureVeins(); underNewWorld();
    G.news = []; G.books = []; G.inventions = []; G.ancestry = new Map();
    G.laws.popCap = Math.round(G.W * G.H / 12 / 250) * 250;
    ${start === 'couple' ? 'spawnCouple(pick(PEOPLES)); seedWildlife(70);' : 'seedPeoples(G.W >= 256 ? 8 : 6); seedWildlife(90);'}
    recomputeTerritory(); G.ff = ${ff};`);
  // LAWS="finite=false,crafts=false" overrides world rules for comparisons
  for (const kv of (process.env.LAWS || '').split(',').filter(Boolean)) {
    const [k, v] = kv.split('=');
    run(`G.laws[${JSON.stringify(k)}] = ${v === 'true' || v === 'false' || !isNaN(+v) ? v : JSON.stringify(v)};`);
  }
  console.log(`seed ${seed}, ${size[0]}x${size[1]}, start ${start}`);
  const t0 = Date.now();
  const report = () => run(`(() => {
    const ks = G.kingdoms; let pop = 0, wood = 0, stone = 0, gold = 0, ss = 0;
    for (const s of G.settlements) { pop += s.pop; wood += s.wood; stone += s.stone; gold += s.gold; ss++; }
    const top = ks.reduce((m, k) => Math.max(m, k.era), 0);
    const eras = ks.map(k => k.era).sort((a, b) => b - a).slice(0, 5).join(',');
    const kinds = {}; for (const u of G.units) kinds[u.kind] = (kinds[u.kind] || 0) + 1;
    const extra = '  units ' + Object.entries(kinds).map(([k, n]) => k + ':' + n).join(' ')
      + (typeof simCheckJustice === 'function' ? simCheckJustice() : '') + (typeof simCheckEconomy === 'function' ? simCheckEconomy() : '') + (typeof simCheckDiplomacy === 'function' ? simCheckDiplomacy() : '') + (typeof simCheckUnder === 'function' ? simCheckUnder() : '');
    return 'y' + String(year()).padStart(5) + '  pop ' + String(pop).padStart(5) + '  towns ' + String(ss).padStart(3) + '  realms ' + String(ks.length).padStart(3)
      + '  topEra ' + String(top).padStart(2) + ' ' + ERAS[top].s.padEnd(11) + ' eras[' + eras + ']'
      + '  wood ' + Math.round(wood) + ' stone ' + Math.round(stone) + ' gold ' + Math.round(gold) + extra;
  })()`);
  try {
    for (let y = 1; y <= years; y++) {
      run(`for (let i = 0; i < TPY; i++) { simTick(); if (G.tick % 6 === 0 && FX.effects.length) updateFX(1); }`);
      if (y % 50 === 0 || y === years) console.log(report());
    }
  } catch (e) {
    console.error('\nEXCEPTION in year', run('year()'), '\n', e && e.stack || e);
    process.exit(1);
  }
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
if (require.main === module) main();
else module.exports = { load };
