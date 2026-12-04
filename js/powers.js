'use strict';
/* ============================================================
   YAN BOX — god powers
   ============================================================ */
const POWER_CATS = [
  { id: 'terrain', n: 'Land', icon: '⛰️' },
  { id: 'peoples', n: 'Peoples', icon: '🧑' },
  { id: 'animals', n: 'Animals', icon: '🦌' },
  { id: 'beasts', n: 'Beasts', icon: '🐉' },
  { id: 'nature', n: 'Weather', icon: '🌦️' },
  { id: 'disaster', n: 'Cataclysm', icon: '☄️' },
  { id: 'divine', n: 'Divine', icon: '✨' },
  { id: 'tools', n: 'Tools', icon: '🔍' },
];
const C_ICON = {
  deer: '🦌', stag: '🦌', sheep: '🐑', stormram: '🐏', aurochs: '🐂', behemoth: '🦏', boar: '🐗', tusker: '🐗', rabbit: '🐇', jackalope: '🐰',
  goat: '🐐', camel: '🐪', crab: '🦀', kingcrab: '🦀', frog: '🐸', bogtoad: '🐸', penguin: '🐧', wolf: '🐺', direwolf: '🐺', bear: '🐻', cavebear: '🐻',
  fox: '🦊', croc: '🐊', beetle: '🪲', warbeetle: '🪲', ants: '🐜', bees: '🐝', locusts: '🦗', spider: '🕷️', fireflies: '✨',
  phoenix: '🐦', moonhorn: '🦄', wisp: '💠', slime: '🟢', stormbird: '🌩️', frostwalker: '☃️', treant: '🌳', cinderwalker: '♨️', dunestrider: '🐫', stonegiant: '🗻',
  hive: '🍯', rift: '👹', crypt: '⚰️', imp: '👺', undead: '🧟'
};
// rep: ms between repeats while held (0 = one per click); brush: uses brush size; target: needs a settlement
const POWERS = [
  { id: 'raise', cat: 'terrain', icon: '⬆️', n: 'Raise Land', d: 'Lift the earth. Hold to pile up hills, then mountains.', brush: 1, rep: 45 },
  { id: 'lower', cat: 'terrain', icon: '⬇️', n: 'Lower Land', d: 'Sink the earth. Hold to carve bays and seas.', brush: 1, rep: 45 },
  { id: 'p_DEEP', cat: 'terrain', icon: '🌑', n: 'Deep Ocean', d: 'Paint abyssal water.', brush: 1, rep: 40, sw: [16, 36, 72] },
  { id: 'p_SHALLOW', cat: 'terrain', icon: '💧', n: 'Shallows', d: 'Paint shallow coastal water. Fish teem here.', brush: 1, rep: 40, sw: [48, 118, 148] },
  { id: 'p_SAND', cat: 'terrain', icon: '🏖️', n: 'Beach', d: 'Paint sandy shores.', brush: 1, rep: 40, sw: [214, 196, 146] },
  { id: 'p_GRASS', cat: 'terrain', icon: '🌱', n: 'Grassland', d: 'Paint fertile plains. The best farmland.', brush: 1, rep: 40, sw: [114, 156, 76] },
  { id: 'p_FOREST', cat: 'terrain', icon: '🌲', n: 'Forest', d: 'Paint temperate forest.', brush: 1, rep: 40, sw: [50, 98, 54] },
  { id: 'p_JUNGLE', cat: 'terrain', icon: '🌴', n: 'Jungle', d: 'Paint hot, wet jungle.', brush: 1, rep: 40, sw: [30, 104, 62] },
  { id: 'p_SAVANNA', cat: 'terrain', icon: '🦒', n: 'Savanna', d: 'Paint warm grassland.', brush: 1, rep: 40, sw: [176, 164, 92] },
  { id: 'p_DESERT', cat: 'terrain', icon: '🏜️', n: 'Desert', d: 'Paint dunes. Only the Duneborn love it.', brush: 1, rep: 40, sw: [220, 188, 126] },
  { id: 'p_SWAMP', cat: 'terrain', icon: '🪷', n: 'Swamp', d: 'Paint marshland. The Skarr thrive here.', brush: 1, rep: 40, sw: [82, 102, 72] },
  { id: 'p_TAIGA', cat: 'terrain', icon: '🌳', n: 'Taiga', d: 'Paint cold pine forest.', brush: 1, rep: 40, sw: [60, 94, 76] },
  { id: 'p_TUNDRA', cat: 'terrain', icon: '🪨', n: 'Tundra', d: 'Paint cold barren plains.', brush: 1, rep: 40, sw: [138, 146, 120] },
  { id: 'p_SNOW', cat: 'terrain', icon: '❄️', n: 'Snowfield', d: 'Paint frozen land.', brush: 1, rep: 40, sw: [234, 238, 245] },
  { id: 'p_HILLS', cat: 'terrain', icon: '🌄', n: 'Highlands', d: 'Paint rolling hills. Durrock country.', brush: 1, rep: 40, sw: [126, 132, 88] },
  { id: 'p_MOUNTAIN', cat: 'terrain', icon: '⛰️', n: 'Mountains', d: 'Paint impassable mountains.', brush: 1, rep: 40, sw: [120, 108, 96] },
  { id: 'river', cat: 'terrain', icon: '🏞️', n: 'Draw River', d: 'Drag to carve a river. Rivers feed cities.', drag: 1 },

  { id: 'seed', cat: 'peoples', icon: '🌍', n: 'Seed Peoples', d: 'Scatter a handful of the ten peoples across the world at good sites.', rep: 0 },
  ...PEOPLES.map(k => ({ id: 'sp_' + k, cat: 'peoples', icon: SPECIES[k].icon, n: SPECIES[k].name, d: SPECIES[k].desc + ' Drops a band of 12.', rep: 350, sw: SPECIES[k].rgb })),

  ...Object.keys(CREATURES).map(k => {
    const C = CREATURES[k];
    const cat = C.cat === 'animal' || C.cat === 'evolved' ? 'animals' : 'beasts';
    const cn = CREATURE_CATS.find(c => c.id === C.cat);
    return { id: 'c_' + k, cat, icon: C_ICON[k] || '🐾', n: C.n, d: `${cn ? cn.n.replace(/s$/, '') : ''}${C.diet === 'hunt' ? ' · hunter' : ''}${C.special ? ' · ' + C.special : ''}. ${C.cat === 'evolved' ? 'An evolved form.' : ''}`, rep: C.cat === 'spawner' || C.cat === 'terra' ? 600 : 140, sw: C.r1 };
  }),
  { id: 'm_dragon', cat: 'beasts', icon: '🐉', n: 'Dragon', d: 'A fire-breathing terror of the skies.', rep: 600 },
  { id: 'm_kraken', cat: 'beasts', icon: '🦑', n: 'Kraken', d: 'Drags ships into the deep. Place in water.', rep: 600 },
  { id: 'm_wyrm', cat: 'beasts', icon: '🪱', n: 'Sandwyrm', d: 'Burrows beneath the land, swallowing travelers.', rep: 600 },
  { id: 'm_ufo', cat: 'beasts', icon: '🛸', n: 'Visitors', d: 'Strangers from the stars. They take an interest in people.', rep: 600 },
  { id: 'm_titan', cat: 'beasts', icon: '🗿', n: 'Stone Titan', d: 'A walking mountain that flattens cities.', rep: 800 },
  { id: 'm_undead', cat: 'beasts', icon: '💀', n: 'Undead Rising', d: 'Raise a horde of the dead. Their victims rise to join them.', rep: 400 },

  { id: 'rain', cat: 'nature', icon: '🌧️', n: 'Rain', d: 'Douses fires and makes the land greener.', brush: 1, rep: 120 },
  { id: 'bloom', cat: 'nature', icon: '🌳', n: 'Bloom', d: 'Moisten the land so forests take root.', brush: 1, rep: 60 },
  { id: 'drought', cat: 'nature', icon: '🏜️', n: 'Drought', d: 'Parch the land toward savanna and desert.', brush: 1, rep: 60 },
  { id: 'freeze', cat: 'nature', icon: '🥶', n: 'Deep Freeze', d: 'Chill the land. Snow and ice spread.', brush: 1, rep: 60 },
  { id: 'heat', cat: 'nature', icon: '🌡️', n: 'Heatwave', d: 'Warm the land. Ice melts, deserts grow.', brush: 1, rep: 60 },
  { id: 'fire', cat: 'nature', icon: '🔥', n: 'Wildfire', d: 'Set the land ablaze. Fire spreads through forest and towns.', brush: 1, rep: 80 },
  { id: 'lightning', cat: 'nature', icon: '⚡', n: 'Lightning', d: 'Strike a point. Kills, burns, hurts monsters.', rep: 140 },
  { id: 'tornado', cat: 'nature', icon: '🌪️', n: 'Tornado', d: 'A wandering vortex that tears buildings apart.', rep: 500 },

  { id: 'meteor', cat: 'disaster', icon: '☄️', n: 'Meteor', d: 'A falling star. Craters, fire and shockwaves.', rep: 450 },
  { id: 'starfall', cat: 'disaster', icon: '🌠', n: 'Starfall', d: 'A shower of small meteors around the cursor.', rep: 0 },
  { id: 'quake', cat: 'disaster', icon: '🏚️', n: 'Earthquake', d: 'Shake the land. Fissures open, buildings fall.', rep: 700 },
  { id: 'volcano', cat: 'disaster', icon: '🌋', n: 'Volcano', d: 'Raise a volcano that erupts for ages.', rep: 0 },
  { id: 'tsunami', cat: 'disaster', icon: '🌊', n: 'Tsunami', d: 'Send a wave crashing onto every coast in reach. Click the sea.', rep: 0 },
  { id: 'plague', cat: 'disaster', icon: '🦠', n: 'Plague', d: 'Infect a city. Disease travels along roads and trade.', rep: 0, target: 1 },
  { id: 'nuke', cat: 'disaster', icon: '☢️', n: 'Atom Bomb', d: 'Atomic fire. Leaves wasteland and cools the world.', rep: 0 },
  { id: 'well', cat: 'disaster', icon: '🕳️', n: 'Void Rift', d: 'Tear reality open. Everything nearby falls in.', rep: 0 },

  { id: 'gate', cat: 'divine', icon: '🌀', n: 'World Gate', d: 'Open a gate to another world in your Atlas. Wanderers and colonists will cross it.' },
  { id: 'bless', cat: 'divine', icon: '😇', n: 'Bless', d: 'A city prospers: more children, more joy, for 25 years.', target: 1 },
  { id: 'curse', cat: 'divine', icon: '😈', n: 'Curse', d: 'A city withers and seethes with unrest.', target: 1 },
  { id: 'heal', cat: 'divine', icon: '💚', n: 'Heal', d: 'Close every wound under the brush.', brush: 1, rep: 120 },
  { id: 'inspire', cat: 'divine', icon: '💡', n: 'Spark of Genius', d: 'Grant a realm a flash of insight toward its next discovery.', target: 1 },
  { id: 'uplift', cat: 'divine', icon: '⏫', n: 'Uplift', d: 'Push a realm straight into its next age.', target: 1 },
  { id: 'hero', cat: 'divine', icon: '⭐', n: 'Great Person', d: 'A legendary scientist, general, prophet, artist or explorer rises.', target: 1 },
  { id: 'golden', cat: 'divine', icon: '🌟', n: 'Golden Age', d: '25 years of flourishing growth and learning.', target: 1 },
  { id: 'prophet', cat: 'divine', icon: '📿', n: 'Prophet', d: 'A new religion is born in this city.', target: 1 },
  { id: 'discord', cat: 'divine', icon: '⚔️', n: 'Discord', d: 'Whisper hatred. The realm attacks its nearest rival.', target: 1 },
  { id: 'harmony', cat: 'divine', icon: '🕊️', n: 'Harmony', d: 'End every war this realm is fighting.', target: 1 },
  { id: 'madness', cat: 'divine', icon: '🌀', n: 'Madness', d: 'The ruler loses their mind.', target: 1 },
  { id: 'rebel', cat: 'divine', icon: '✊', n: 'Incite Revolt', d: 'This city rises up and breaks away.', target: 1 },
  { id: 'cure', cat: 'divine', icon: '💊', n: 'Cure', d: 'Lift a plague and grant lasting immunity.', target: 1 },
  { id: 'ascend', cat: 'divine', icon: '🌌', n: 'Ascend', d: 'Information Age or later: the realm transcends this world.', target: 1 },
  { id: 'cupid', cat: 'divine', icon: '💘', n: "Cupid's Arrow", d: 'Love blooms all over a town. Crushes, confessions, a few bad decisions.', target: 1 },
  { id: 'wisdom', cat: 'divine', icon: '📜', n: 'Gift of Knowledge', d: 'Everyone in a town suddenly understands their craft, and remembers what was forgotten.', target: 1 },
  { id: 'harvest', cat: 'divine', icon: '🌾', n: 'Bountiful Harvest', d: 'Granaries overflow and hunger ends.', target: 1 },
  { id: 'brotherhood', cat: 'divine', icon: '🤝', n: 'Brotherhood', d: 'Old feuds melt away. Neighbors embrace.', target: 1 },
  { id: 'strife', cat: 'divine', icon: '🗯️', n: 'Sow Discord', d: 'Whisper suspicion into every ear. Friends fall out, feuds begin.', target: 1 },
  { id: 'muse', cat: 'divine', icon: '🎭', n: 'The Muse', d: 'The most gifted villager in town is seized by inspiration and makes a masterpiece.', target: 1 },
  { id: 'champion', cat: 'divine', icon: '🛡️', n: 'Anoint Champion', d: 'The bravest warrior in town becomes a living legend.', target: 1 },
  { id: 'secrets', cat: 'divine', icon: '👁️', n: 'Reveal Secrets', d: 'Every affair and conspiracy in the realm comes to light at once.', target: 1 },
  { id: 'locust', cat: 'disaster', icon: '🦗', n: 'Locust Swarm', d: 'A cloud of locusts strips a town\'s fields bare. Famine follows.', rep: 0, target: 1 },
  { id: 'flood', cat: 'disaster', icon: '🌊', n: 'Great Flood', d: 'Waters rise over a town, washing away homes and stores.', rep: 0, target: 1 },
  { id: 'firestorm', cat: 'disaster', icon: '🔥', n: 'Firestorm', d: 'A town bursts into flame. Libraries burn, and knowledge with them.', rep: 0, target: 1 },
  { id: 'blight', cat: 'disaster', icon: '🍂', n: 'Blight', d: 'Crops wither for a decade. Farms yield half as much.', rep: 0, target: 1 },
  { id: 'famine', cat: 'disaster', icon: '🥣', n: 'Famine', d: 'The granaries of a town spoil overnight.', rep: 0, target: 1 },
  { id: 'sinkhole', cat: 'disaster', icon: '🕳️', n: 'Sinkhole', d: 'The ground swallows everything under the brush.', brush: 1, rep: 0 },
  { id: 'amnesia', cat: 'disaster', icon: '🌫️', n: 'Fog of Forgetting', d: 'A strange fog rolls through a town. Its people forget their crafts and lessons.', rep: 0, target: 1 },

  { id: 'inspect', cat: 'tools', icon: '🔍', n: 'Inspect', d: 'Click any person, creature, city or realm. Edit traits, follow them, mark favorites.' },
  { id: 'erase', cat: 'tools', icon: '🧹', n: 'Erase', d: 'Remove creatures, people and buildings under the brush.', brush: 1, rep: 80 },
];
const POWER = {}; POWERS.forEach(p => POWER[p.id] = p);

function targetSettlement(x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (inb(tx, ty)) { const sid = G.ownS[idx(tx, ty)]; if (sid >= 0 && G.sMap.get(sid)) return G.sMap.get(sid); }
  return nearestSettlement(x, y, 6);
}
function godLog(html, x, y) { logEvent('god', html, x, y, false); }

const RIVER_DRAW = { path: null, last: -1 };
function applyPower(id, x, y, phase, brush) {
  const p = POWER[id]; if (!p) return;
  const tx = Math.floor(x), ty = Math.floor(y);
  if (!inb(tx, ty)) return;
  const i = idx(tx, ty);
  if (id.startsWith('p_')) { paintBiome(x - 0.5, y - 0.5, brush, id.slice(2)); return; }
  if (id.startsWith('sp_')) {
    if (!walkable(i)) { uiNote('Peoples need dry land to stand on.'); return; }
    const key = id.slice(3);
    spawnNomads(key, x, y, 12);
    fxSparkle(x, y, SPECIES[key].rgb.join(','));
    return;
  }
  if (id.startsWith('c_')) {
    const key = id.slice(2), C = CREATURES[key];
    if (!C.fly && !walkable(i)) { uiNote(`The ${C.n} needs land.`); return; }
    const n = C.cat === 'spawner' || C.cat === 'terra' || C.cat === 'magic' ? 1 : C.diet === 'hunt' ? 2 : 3;
    for (let c = 0; c < n; c++) spawnCreature(key, x + (n > 1 ? rand(-0.8, 0.8) : 0), y + (n > 1 ? rand(-0.8, 0.8) : 0));
    if (C.cat !== 'animal') fxSparkle(x, y, C.glow || C.r1.join(','));
    return;
  }
  switch (id) {
    case 'raise': sculpt(x - 0.5, y - 0.5, brush, 0.012); break;
    case 'lower': sculpt(x - 0.5, y - 0.5, brush, -0.012); break;
    case 'river': {
      if (phase === 'down') { RIVER_DRAW.path = []; RIVER_DRAW.last = -1; G.rivers.push(RIVER_DRAW.path); }
      if (!RIVER_DRAW.path) return;
      const lx = RIVER_DRAW.last >= 0 ? RIVER_DRAW.last % G.W : tx, ly = RIVER_DRAW.last >= 0 ? (RIVER_DRAW.last / G.W) | 0 : ty;
      const addTile = j => {
        if (RIVER_DRAW.path[RIVER_DRAW.path.length - 1] === j) return;
        RIVER_DRAW.path.push(j);
        if (!isWaterT(G.tile[j])) {
          G.river[j] = 1;
          G.hgt[j] = Math.max(G.sea + 0.002, G.hgt[j] - 0.004);
          forBrush(j % G.W, (j / G.W) | 0, 2, k => G.moist[k] = Math.min(1, G.moist[k] + 0.04));
        }
      };
      if (RIVER_DRAW.last >= 0) {
        const x0 = RIVER_DRAW.last % G.W, y0 = (RIVER_DRAW.last / G.W) | 0;
        const steps = Math.max(Math.abs(tx - x0), Math.abs(ty - y0));
        for (let s = 1; s <= steps; s++) {
          const ax = Math.round(lerp(x0, tx, s / steps)), ay = Math.round(lerp(y0, ty, s / steps));
          const prev = RIVER_DRAW.path[RIVER_DRAW.path.length - 1];
          if (prev !== undefined) { const px = prev % G.W, py = (prev / G.W) | 0; if (px !== ax && py !== ay) addTile(idx(ax, py)); }
          addTile(idx(ax, ay));
        }
      } else addTile(i);
      RIVER_DRAW.last = i;
      markDirty(Math.min(lx, tx) - 3, Math.min(ly, ty) - 3, Math.max(lx, tx) + 4, Math.max(ly, ty) + 4);
      if (phase === 'up') {
        const done = RIVER_DRAW.path;
        if (done.length < 2) G.rivers = G.rivers.filter(r => r !== done);
        RIVER_DRAW.path = null; RIVER_DRAW.last = -1;
      }
      G.dirtyTerritory = true;
      break;
    }
    case 'seed': { const n = seedPeoples(6); seedWildlife(40); uiNote(n ? `${n} peoples have been placed. Watch them settle.` : 'No room left for new peoples.'); break; }
    case 'm_dragon': spawnMonster('dragon', x, y); fxSparkle(x, y, '255,120,60'); break;
    case 'm_kraken': if (!navigable(i)) { uiNote('The kraken needs open water.'); return; } spawnMonster('kraken', x, y); fxSplash(x, y); break;
    case 'm_wyrm': if (!walkable(i)) { uiNote('The sandwyrm needs land.'); return; } spawnMonster('wyrm', x, y); fxDust(x, y); break;
    case 'm_ufo': spawnMonster('ufo', x, y); fxSparkle(x, y, '150,255,210'); break;
    case 'gate': {
      if (!walkable(i)) { uiNote('A gate needs dry land to stand on.'); return; }
      const here = currentWorld(), others = ATLAS.worlds.filter(w => w !== here);
      if (!others.length) { uiNote('There is no other world to open a gate to yet. Discover one from the Atlas (O).'); return; }
      const to = others.find(w => w.id === UI.gateTo) || others[0];
      if (openGate(tx, ty, to.id, 'the gods')) fxSparkle(x, y, '170,140,255');
      break;
    }
    case 'm_titan': if (!walkable(i)) { uiNote('The titan needs land.'); return; } spawnMonster('titan', x, y); fxDust(x, y); FX.shake = 6; break;
    case 'm_undead': if (!walkable(i)) { uiNote('The dead rise from land, not water.'); return; } for (let c = 0; c < 12; c++) spawnCreature('undead', x + rand(-1.5, 1.5), y + rand(-1.5, 1.5)); fxSparkle(x, y, '140,255,140'); break;
    case 'rain':
      G.rains.push({ x: tx, y: ty, r: brush + 2, t: 24 });
      forBrush(x - 0.5, y - 0.5, brush + 1, j => { G.moist[j] = Math.min(1, G.moist[j] + 0.01); if (G.fire[j]) G.fire[j] = 1; });
      if (chance(0.15)) rederiveRect(tx - brush - 2, ty - brush - 2, tx + brush + 2, ty + brush + 2);
      break;
    case 'bloom': case 'drought': {
      const dm = id === 'bloom' ? 0.03 : -0.03;
      forBrush(x - 0.5, y - 0.5, brush, (j, f) => { G.moist[j] = clamp(G.moist[j] + dm * (0.4 + f), 0, 1); });
      rederiveRect(tx - brush - 1, ty - brush - 1, tx + brush + 1, ty + brush + 1);
      if (id === 'bloom') burst(x, y, 3, { t: 'glow', v0: 0, v1: 0.6, up: 0.6, l0: 0.5, l1: 1, s0: 0.06, s1: 0.12, r: brush * 0.6, c: '150,255,150' });
      break;
    }
    case 'freeze': case 'heat': {
      const dt = id === 'heat' ? 0.025 : -0.025;
      forBrush(x - 0.5, y - 0.5, brush, (j, f) => { G.temp[j] = clamp(G.temp[j] + dt * (0.4 + f), -0.4, 1.4); });
      rederiveRect(tx - brush - 1, ty - brush - 1, tx + brush + 1, ty + brush + 1);
      burst(x, y, 2, { t: id === 'heat' ? 'fire' : 'snow', v0: 0, v1: 0.5, up: 0.5, l0: 0.5, l1: 1, s0: 0.06, s1: 0.12, r: brush * 0.6 });
      break;
    }
    case 'fire': forBrush(x - 0.5, y - 0.5, Math.max(0, brush - 1), j => { if (chance(0.4)) ignite(j, true); }); break;
    case 'lightning':
      fxBolt(x, y);
      if (chance(0.7)) ignite(i, true);
      if (G.bType[i] && chance(0.4)) destroyBuilding(i, true);
      for (const u of G.units) {
        if (u.dead || Math.hypot(u.x - x, u.y - y) > 1.3) continue;
        if (u.kind === 'monster') damageMonster(u, 220, 'a bolt from the heavens');
        else if (u.kind === 'person') damagePerson(u, 40, null);
        else if (u.kind === 'creature') damageCreature(u, 60, null);
      }
      break;
    case 'heal': for (const u of G.units) if (!u.dead && (u.kind === 'person' || u.kind === 'creature') && Math.hypot(u.x - x, u.y - y) <= brush + 0.5) { u.hp = u.hpMax; } burst(x, y, 6, { t: 'glow', v0: 0, v1: 0.8, up: 0.8, l0: 0.5, l1: 1, s0: 0.06, s1: 0.12, r: brush * 0.6, c: '140,255,170' }); break;
    case 'tornado': spawnTornado(x, y); break;
    case 'meteor': fxMeteor(x, y, rand(2.5, 4)); break;
    case 'starfall': for (let k = 0; k < 9; k++) setTimeout(() => fxMeteor(x + rand(-12, 12), y + rand(-9, 9), rand(0.8, 1.8)), k * 140); break;
    case 'quake': earthquake(tx, ty, 14, false); break;
    case 'volcano': { if (!walkable(i)) { uiNote('Volcanoes rise from land.'); return; } const v = makeVolcano(tx, ty); godLog(`The god raised the volcano <b>${esc(v.name)}</b>.`, tx, ty); break; }
    case 'tsunami': if (!isSeaT(G.tile[i])) { uiNote('Click open water to start a tsunami.'); return; } tsunami(tx, ty, false); break;
    case 'nuke': nukeAt(x, y, -1); break;
    case 'well': gravityWell(x, y); break;
    case 'sinkhole': {
      let n = 0;
      forBrush(x - 0.5, y - 0.5, brush, j => { if (G.bType[j] && G.bType[j] !== BT.RUIN) { destroyBuilding(j, false); n++; } G.scar[j] = G.scar[j] || 1; markDirtyTile(j); });
      for (const u of G.units) if (!u.dead && u.kind === 'person' && Math.hypot(u.x - x, u.y - y) < brush + 0.3 && chance(0.6)) killPerson(u, 'swallowed by a sinkhole');
      fxDust(x, y); FX.shake = 5;
      const s = nearestSettlement(x, y, brush + 4);
      if (s) newsDisaster(s, 'sinkhole', `The ground opened beneath ${who(s)} and swallowed ${n} building${n === 1 ? '' : 's'}.`);
      break;
    }
    case 'erase':
      forBrush(x - 0.5, y - 0.5, brush, j => { if (G.bType[j] && G.bType[j] !== BT.CENTER) destroyBuilding(j, false); if (G.bType[j] === BT.RUIN || G.bType[j] === BT.RELIC) { G.bType[j] = 0; markBldDirty(j); } });
      for (const u of G.units) if (!u.dead && Math.hypot(u.x - x, u.y - y) < brush + 0.5) { if (u.kind === 'person') killPerson(u, 'by the hand of god'); else killUnit(u); }
      break;
    default:
      if (p.target) divine(id, x, y);
  }
}
function divine(id, x, y) {
  const s = targetSettlement(x, y);
  if (!s) { uiNote('Click on or near a settlement.'); return; }
  const k = G.kMap.get(s.kid); if (!k) return;
  const sx = s.x + 0.5, sy = s.y + 0.5;
  switch (id) {
    case 'plague': { const nm = 'the ' + pick(PLAGUE_A) + ' ' + pick(PLAGUE_N); s.immuneT = 0; s.plague = null; infect(s, nm, 1); logEvent('plague', `A divine pestilence, ${esc(nm)}, struck ${sName(s)}.`, s.x, s.y, false); fxSparkle(sx, sy, '160,220,90'); break; }
    case 'bless': s.blessT = TPY * 25; for (const p of s.people) story(p, '😇', `Felt the blessing of the heavens fall on ${who(s)}.`); s.happy = Math.min(1, s.happy + 0.3); s.foodS += s.pop * 2; fxSparkle(sx, sy); godLog(`${sName(s)} was blessed by the heavens.`, s.x, s.y); break;
    case 'curse': s.curseT = TPY * 25; for (const p of s.people) story(p, '😈', `Woke to find ${who(s)} cursed. Milk went sour for a decade.`); s.happy = Math.max(0, s.happy - 0.35); fxSparkle(sx, sy, '170,60,200'); godLog(`${sName(s)} was cursed.`, s.x, s.y); break;
    case 'inspire': {
      if (k.tech >= TECHS.length) { uiNote('This realm already knows everything.'); return; }
      const t = TECHS[k.tech].n; k.rp += techCost(k.tech) * 1.05;
      while (k.tech < TECHS.length && k.rp >= techCost(k.tech)) { k.rp -= techCost(k.tech); learnTech(k); }
      fxSparkle(sx, sy, '255,240,150'); godLog(`A spark of genius in ${sName(s)}: ${kSpan(k)} discovered <i>${esc(t)}</i>.`, s.x, s.y); break;
    }
    case 'uplift': {
      if (k.tech >= TECHS.length) { uiNote('This realm has reached the final age.'); return; }
      const e0 = k.era; let g = 0;
      while (k.era === e0 && k.tech < TECHS.length && g++ < 10) learnTech(k);
      k.rp = 0; fxBeam(sx, sy, 2); godLog(`The god uplifted ${kSpan(k)} into the ${ERAS[k.era].n}.`, s.x, s.y); break;
    }
    case 'hero': greatPerson(k, pick(GREAT_KINDS)); fxSparkle(sx, sy); break;
    case 'golden': k.goldenT = 25; fxSparkle(sx, sy); godLog(`A golden age dawned for ${kSpan(k)}.`, s.x, s.y); break;
    case 'prophet': foundReligion(s, k, true); fxSparkle(sx, sy, '230,200,255'); break;
    case 'discord': {
      let best = null, bd = 1e9;
      for (const o of G.kingdoms) { if (o === k || k.wars.has(o.id)) continue; const d = dist(o.cx, o.cy, k.cx, k.cy); if (d < bd) { bd = d; best = o; } }
      if (!best) { uiNote('There is no one left for them to hate.'); return; }
      k.truce.delete(best.id); declareWar(k, best, 'driven by whispers of discord'); planAttacks(k); fxSparkle(sx, sy, '255,80,80'); break;
    }
    case 'harmony': {
      if (!k.wars.size) { uiNote(`${kName(k)} is not at war.`); return; }
      for (const eid of [...k.wars.keys()]) { const e = G.kMap.get(eid); if (e) makePeace(k, e); else k.wars.delete(eid); }
      for (const o of G.kingdoms) if (o !== k) k.rel.set(o.id, Math.max(k.rel.get(o.id) || 0, 30));
      fxSparkle(sx, sy, '200,255,230'); break;
    }
    case 'madness': { const r = G.uMap.get(k.rulerId); if (r) { removeTrait(r, 'peaceful'); addTrait(r, 'mad'); } fxSparkle(sx, sy, '200,90,255'); godLog(`${esc(rulerTitle(k))} of ${kSpan(k)} went mad.`, s.x, s.y); break; }
    case 'rebel':
      if (k.sids.length < 2) { uiNote('A lone settlement has no one to rebel against.'); return; }
      if (s.isCap) { if (k.sids.length >= 4) civilWar(k); else { uiNote('The capital cannot rebel against itself.'); return; } }
      else rebellion(s, k, true);
      break;
    case 'cupid': {
      const ad = s.people.filter(p => isAdult(p) && p.pers && !p.grp);
      for (let n = 0; n < Math.min(40, ad.length * 2); n++) { const a = pick(ad), b = pick(ad); if (a !== b && attracted(a, b) && attracted(b, a)) { bond(a, b, 25, 15, 45); bond(b, a, 25, 15, 45); bondMilestones(a, b, a.rel[b.id], b.rel[a.id], s); } }
      fxSparkle(sx, sy, '255,140,190'); godLog(`Cupid's arrows rained on ${sName(s)}.`, s.x, s.y);
      for (const p of ad.slice(0, 30)) remember(p, 10, 'Something is in the air. Everyone looks very attractive today. Suspicious.');
      break;
    }
    case 'wisdom': {
      for (const p of s.people) { if (!p.pers) continue; if (FIRST_JOB[p.job]) learn(p, 'job:' + p.job, null); if (p.skill && JOBS[p.job]) p.skill[p.job] = (p.skill[p.job] || 0) + 6; restoreLore(s, p); story(p, '📜', 'Woke one morning understanding things they had never been taught. Could not explain it.'); }
      s.lore = Math.max(s.lore || 0, 1); fxSparkle(sx, sy, '255,230,140'); godLog(`Knowledge poured into the minds of ${sName(s)}.`, s.x, s.y);
      break;
    }
    case 'harvest': s.foodS = Math.max(s.foodS, s.pop * 4 + 30); s.hungry = 0; for (const p of s.people) story(p, '🌾', `Brought in the greatest harvest anyone in ${who(s)} had ever seen.`); fxSparkle(sx, sy, '240,220,120'); godLog(`A miraculous harvest filled the granaries of ${sName(s)}.`, s.x, s.y); break;
    case 'brotherhood': {
      for (const p of s.people) { if (!p.rel) continue; for (const id in p.rel) { const r = p.rel[id]; if (r.o < 30) r.o = Math.min(100, r.o + 50); } if (p.rival) { const r = G.uMap.get(p.rival); story(p, '🕊️', `Forgave ${r ? who(r) : 'their rival'}, overcome by a sudden warmth nobody could explain.`); p.rival = 0; } p.foes = []; }
      s.happy = clamp(s.happy + 0.25, 0, 1); fxSparkle(sx, sy, '170,230,255'); godLog(`Old feuds melted away in ${sName(s)}.`, s.x, s.y);
      break;
    }
    case 'strife': {
      const ad = s.people.filter(p => p.pers && isAdult(p));
      for (let n = 0; n < Math.min(60, ad.length * 2); n++) { const a = pick(ad), b = pick(ad); if (a !== b) { bond(a, b, -45); bond(b, a, -35); bondMilestones(a, b, a.rel[b.id], b.rel[a.id], s); } }
      s.happy = clamp(s.happy - 0.2, 0, 1); fxSparkle(sx, sy, '200,80,80'); godLog(`Suspicion spread through ${sName(s)} like smoke.`, s.x, s.y);
      break;
    }
    case 'muse': {
      const c = s.people.filter(p => isAdult(p) && p.pers).sort((a, b) => ((bestSkill(b) || [0, 0])[1]) - ((bestSkill(a) || [0, 0])[1]))[0];
      if (!c) { uiNote('Nobody here can hold a brush, let alone a chisel.'); return; }
      inspiration(c, s, k); fxSparkle(sx, sy, '255,200,255');
      break;
    }
    case 'champion': {
      const c = s.people.filter(p => isAdult(p) && !p.grp).sort((a, b) => (b.kills * 3 + (b.job === 'warrior' ? 20 : 0)) - (a.kills * 3 + (a.job === 'warrior' ? 20 : 0)))[0];
      if (!c) return;
      for (const t of ['brave', 'veteran', 'strong', 'commanding']) addTrait(c, t, true);
      if (c.job !== 'leader') setJob(c, 'warrior'); equip(c, k.era, true); c.wpn.q = 4; recalcStats(c); c.notable = true; c.fav = true;
      if (!c.nick) c.nick = pick(['the Chosen', 'Godsword', 'the Anointed', 'Heaven\'s Fist']);
      story(c, '🛡️', `Was anointed by the gods as champion of ${who(s)}. Light poured from their ${c.wpn.n.toLowerCase()}.`);
      fxBolt(c.x, c.y); godLog(`${who(c)} was anointed champion of ${sName(s)}.`, s.x, s.y);
      break;
    }
    case 'secrets': {
      let n = 0;
      for (const pl of G.plots) if (pl.kid === k.id && pl.status === 'brewing') { const fate = purge(pl, k); endPlot(pl, 'exposed', `Every secret of the conspiracy was laid bare by a sign from the heavens. Conspirators: ${fate}.`, '👁️'); n++; }
      for (const id of k.sids) { const st = G.sMap.get(id); if (st) for (const p of st.people.slice()) if (p.affair) { p.affair = 0; story(p, '👁️', 'Had their secret affair revealed to everyone by a vision from the heavens.'); esteem(p, -20); const l = G.uMap.get(p.lover); if (l) { bond(l, p, -50); story(l, '😡', `Learned the truth about ${who(p)} from a vision in the sky.`); } n++; } }
      fxSparkle(sx, sy, '255,255,255'); godLog(`The heavens laid bare ${n} secret${n === 1 ? '' : 's'} in ${kSpan(k)}.`, s.x, s.y);
      break;
    }
    case 'locust': case 'flood': case 'firestorm': case 'blight': case 'famine': case 'amnesia':
      townDisaster(s, k, id, true); fxSparkle(sx, sy, id === 'firestorm' ? '255,120,40' : id === 'flood' ? '90,160,255' : '160,140,90');
      break;
    case 'cure': if (!s.plague) { uiNote(`${s.name} is not sick.`); return; } s.plague = null; s.immuneT = TPY * 20; fxSparkle(sx, sy, '160,255,200'); godLog(`The plague in ${sName(s)} was lifted.`, s.x, s.y); break;
    case 'ascend':
      if (k.era < 10) { uiNote('Only Information Age civilizations or later can ascend.'); return; }
      while (k.tech < TECHS.length) learnTech(k);
      k.ascT = 2; fxBeam(sx, sy, 3); godLog(`The god opened the way beyond for ${kSpan(k)}.`, s.x, s.y); break;
  }
}
