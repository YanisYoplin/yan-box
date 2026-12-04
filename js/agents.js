'use strict';
/* ============================================================
   YAN BOX — agents: every person is a real unit with a name,
   traits, family, job and gear. Plus creatures, monsters,
   groups (bands, settlers, war parties, fleets) and decor.
   ============================================================ */

/* ---------- registry ---------- */
function addUnit(u) {
  u.id = G.nid++; u.px = u.x; u.py = u.y; if (u.age === undefined) u.age = 0; u.dead = false;
  G.units.push(u); G.uMap.set(u.id, u);
  return u;
}
function killUnit(u) {
  if (u.dead) return;
  u.dead = true;
  G.uMap.delete(u.id);
  if (u.fed) { if (G.fed) G.fed.out = Math.max(0, G.fed.out - 1); }
  else if (u.kind === 'caravan' && u.home) { const k = G.kMap.get(u.kid); if (k) k.haulsOut = Math.max(0, (k.haulsOut || 0) - 1); }
  else if (u.kind === 'caravan' || (u.kind === 'ship' && u.purpose === 'trade')) { const k = G.kMap.get(u.kid); if (k) k.tradeOut = Math.max(0, (k.tradeOut || 0) - 1); }
  if (u.kind === 'ship' && u.gid) {
    const g = G.groups.get(u.gid);
    if (g && g.ship === u.id) { for (const id of g.members) { const m = G.uMap.get(id); if (m) killPerson(m, 'lost at sea'); } G.groups.delete(g.id); }
  }
}
function tilePos(i) { return [i % G.W + 0.5, ((i / G.W) | 0) + 0.5]; }
function uTile(u) { const x = Math.floor(u.x), y = Math.floor(u.y); return inb(x, y) ? idx(x, y) : -1; }
function moveToward(u, tx, ty, sp) {
  const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
  if (d <= sp) { u.x = tx; u.y = ty; return true; }
  u.x += dx / d * sp; u.y += dy / d * sp; return false;
}
function terrainSpeed(u, base) {
  const i = uTile(u); if (i < 0) return base;
  if (G.road[i]) return base * 1.7;
  const c = BIOMES[G.tile[i]].cost;
  return c > 0 ? base / Math.sqrt(c) : base * 0.7;
}
function followPathG(g, L, speed) {
  if (!g.path || g.pi >= g.path.length) return true;
  let rem = speed;
  while (rem > 0 && g.pi < g.path.length) {
    const i = g.path[g.pi];
    const tx = i % G.W + 0.5, ty = ((i / G.W) | 0) + 0.5;
    const dx = tx - L.x, dy = ty - L.y, d = Math.hypot(dx, dy);
    if (d <= rem) { L.x = tx; L.y = ty; g.pi++; rem -= d; }
    else { L.x += dx / d * rem; L.y += dy / d * rem; rem = 0; }
  }
  return g.pi >= g.path.length;
}
function followPath(u, speed) {
  if (!u.path || u.pi >= u.path.length) return true;
  return followPathG(u, u, speed);
}
function bandCost(lin, muts) {
  const sp = SPECIES[G.lineages[lin].base];
  if (muts && muts.indexOf('winged') >= 0) return flyCost;
  if (sp.swim || (muts && muts.indexOf('gills') >= 0)) return swimCost;
  return walkCost;
}

/* ---------- spatial grid ---------- */
const GC = 4;
let GRID = null, GW = 0, GH = 0;
function buildGrid() {
  GW = Math.ceil(G.W / GC); GH = Math.ceil(G.H / GC);
  if (!GRID || GRID.length !== GW * GH) { GRID = new Array(GW * GH); for (let i = 0; i < GRID.length; i++) GRID[i] = []; }
  else for (let i = 0; i < GRID.length; i++) GRID[i].length = 0;
  for (const u of G.units) {
    if (u.dead || u.st === 'aboard') continue;
    if (u.kind !== 'person' && u.kind !== 'creature' && u.kind !== 'monster') continue;
    const cx = clamp((u.x / GC) | 0, 0, GW - 1), cy = clamp((u.y / GC) | 0, 0, GH - 1);
    GRID[cy * GW + cx].push(u);
  }
}
function nearUnits(x, y, r, fn) {
  if (!GRID) return;
  const x0 = clamp(((x - r) / GC) | 0, 0, GW - 1), x1 = clamp(((x + r) / GC) | 0, 0, GW - 1);
  const y0 = clamp(((y - r) / GC) | 0, 0, GH - 1), y1 = clamp(((y + r) / GC) | 0, 0, GH - 1);
  const r2 = r * r;
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const cell = GRID[cy * GW + cx];
    for (let n = 0; n < cell.length; n++) {
      const o = cell[n];
      if (o.dead) continue;
      const dx = o.x - x, dy = o.y - y;
      if (dx * dx + dy * dy <= r2) { if (fn(o, dx * dx + dy * dy) === false) return; }
    }
  }
}

/* ---------- life stories ---------- */
// a villager mentioned in any text becomes a token "@[id:Name]" that the interface turns into a link
function who(x) { return !x ? 'someone' : x.kind === 'person' ? `@[${x.id}:${x.name}]` : (x.name || '?'); }
function whoF(x) { return !x ? 'someone' : x.kind === 'person' ? `@[${x.id}:${x.name}${x.nick ? ' ' + x.nick : ''}]` : (x.name || '?'); }
const plain = t => String(t || '').replace(/[@#]\[\d+:([^\]]*)\]/g, '$1');
const aAn = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
function story(p, icon, text, extra) {
  if (!p || p.kind !== 'person') return;
  if (!p.story) p.story = [];
  const e = { y: year(), i: icon, t: text };
  if (extra) Object.assign(e, extra);
  p.story.push(e);
  if (p.story.length > 90) p.story.splice(2, 1);
}
const findPerson = id => (id && (G.uMap.get(id) || G.graves.get(id) || G.legends.get(id) || (G.ancestry && G.ancestry.get(id)))) || null;
function fillQuirk(line, p) {
  const s = G.sMap.get(p.sid), k = G.kMap.get(p.kid);
  const friend = findPerson(p.friend), lover = findPerson(p.lover);
  const animals = Object.keys(CREATURES).filter(c => CREATURES[c].cat === 'animal');
  const ruler = k ? findPerson(k.rulerId) : null;
  return line.replace(/\{city\}/g, s ? s.name : 'the village').replace(/\{friend\}/g, friend ? friend.name : 'a stranger')
    .replace(/\{lover\}/g, lover ? lover.name : 'someone').replace(/\{animal\}/g, CREATURES[pick(animals)].n.toLowerCase())
    .replace(/\{ruler\}/g, ruler ? ruler.name : 'the chief').replace(/\{realm\}/g, k ? kName(k) : 'the wilds')
    .replace(/\{weapon\}/g, p.wpn ? p.wpn.n.toLowerCase() : 'stick');
}
function quirk(p) {
  const pools = [QUIRKS.any, QUIRKS.any];
  if (p.job === 'child') pools.push(QUIRKS.child, QUIRKS.child);
  else if (p.job === 'elder') pools.push(QUIRKS.elder, QUIRKS.elder);
  else if (QUIRKS[p.job]) pools.push(QUIRKS[p.job], QUIRKS[p.job]);
  if (p.lover && p.job !== 'child') pools.push(QUIRKS.love);
  for (const t of p.traits) if (QUIRKS.trait[t]) pools.push(QUIRKS.trait[t], QUIRKS.trait[t]);
  const k = G.kMap.get(p.kid); if (k && k.era >= 8) pools.push(QUIRKS.modern);
  const pool = pick(pools);
  let line = pick(pool);
  for (let t = 0; t < 12 && p.story && p.story.some(e => e.raw === line); t++) line = pick(pick(pools));
  if (p.story && p.story.some(e => e.raw === line)) return;
  story(p, pick(['😅', '🙃', '🤦', '😂', '🎭', '🐐']), fillQuirk(line, p));
  p.story[p.story.length - 1].raw = line;
}
// a featherweight record so family trees survive long after the full life story is forgotten
function keepAncestor(g) {
  if (!G.ancestry) G.ancestry = new Map();
  if (G.legends.has(g.id)) return;
  G.ancestry.set(g.id, { id: g.id, kind: 'person', compact: true, dead: true, name: g.name, nick: g.nick, born: g.born, diedY: g.diedY, cause: g.cause, mom: g.mom, dad: g.dad, lover: g.lover, widow: g.widow, lin: g.lin, kid: g.kid, fem: g.fem, kids: g.kids, kills: g.kills, traits: g.traits.slice(0, 4), story: [], job: g.job });
}
function bury(p) {
  G.graves.set(p.id, p);
  if (p.notable || p.fav || p.nick || p.job === 'leader' || (p.arts && p.arts.length) || p.kills >= 5) { p.notable = true; G.legends.set(p.id, p); }
  if (G.graves.size > 1500) {
    for (const [id, g] of G.graves) { if (!g.fav && !(R.sel && R.sel.id === id) && !(typeof UI !== 'undefined' && UI.tabs && UI.tabs.some(t => t.id === id))) { G.graves.delete(id); keepAncestor(g); break; } }
  }
  if (G.legends.size > 800) { for (const [id, g] of G.legends) { if (!g.fav) { G.legends.delete(id); break; } } }
}
const JOB_LINE = {
  gatherer: 'Spent their days gathering food in the wilds.', farmer: 'Took up farming.', hunter: 'Became a hunter.', fisher: 'Became a fisher.',
  woodcutter: 'Picked up an axe and became a woodcutter.', artisan: 'Took a bench in the workshop and became an artisan.', miner: 'Went to work in the mines.', builder: 'Learned to build.', warrior: 'Took up arms as a warrior.',
  scholar: 'Turned to scholarship.', priest: 'Joined the priesthood.', merchant: 'Became a merchant.', elder: 'Grew old and set down their tools.'
};

/* ---------- people ---------- */
const traitInfo = t => PTRAITS[t] || TRAITS[t];
function tmul(p, prop) {
  let m = 1;
  for (const t of p.traits) { const I = PTRAITS[t]; if (I && typeof I[prop] === 'number') m *= I[prop]; }
  return m;
}
function addTrait(p, t, force) {
  if (p.traits.indexOf(t) >= 0 || !traitInfo(t)) return false;
  if (!force) {
    const opp = (PTRAITS[t] && PTRAITS[t].opp) || PEACEFUL_OPP[t];
    p.traits = p.traits.filter(x => x !== opp && ((PTRAITS[x] && PTRAITS[x].opp) || PEACEFUL_OPP[x]) !== t);
  }
  p.traits.push(t);
  if (p.kind === 'person') recalcStats(p);
  return true;
}
function removeTrait(p, t) { p.traits = p.traits.filter(x => x !== t); if (p.kind === 'person') recalcStats(p); }
const ALL_TRAITS = () => Object.keys(PTRAITS).concat(TRAIT_KEYS);
function randomTrait() {
  const keys = ALL_TRAITS();
  for (let n = 0; n < 10; n++) { const t = pick(keys); if (t === 'unaging' || (PTRAITS[t] && PTRAITS[t].earned)) continue; if (PTRAITS[t] && PTRAITS[t].rare && chance(0.8)) continue; return t; }
  return pick(TRAIT_KEYS);
}
function linMut(p, m) { const L = G.lineages[p.lin]; const s = G.sMap.get(p.sid); return (s && s.muts.indexOf(m) >= 0) || (L && L.muts.indexOf(m) >= 0); }
function makeGear(era, armor) {
  const list = GEAR[era][armor ? 1 : 0];
  const n = pick(list);
  const q = wpick([0, 1, 2, 3, 4], [0.22, 0.5, 0.18, 0.08, 0.02]);
  return { n, era, q, ranged: !armor && RANGED.has(n) };
}
function recalcStats(p) {
  const s = G.sMap.get(p.sid), k = G.kMap.get(p.kid);
  const g = s ? s.genes : (G.lineages[p.lin] ? G.lineages[p.lin].genes : SPECIES.ashkin.genes);
  const era = k ? k.era : 0;
  const child = p.age < 13 * TPY;
  let army = 1; if (p.traits.indexOf('warlike') >= 0) army *= 1.15; if (p.traits.indexOf('cruel') >= 0) army *= 1.1; if (p.traits.indexOf('cowardly') >= 0) army *= 0.85;
  const old = p.hpMax || 0;
  p.hpMax = Math.max(4, Math.round((20 + era * 2.5) * tmul(p, 'hp') * Math.sqrt(g.str) * (child ? 0.5 : 1) * (linMut(p, 'giant') ? 1.4 : 1)));
  if (p.hp === undefined) p.hp = p.hpMax; else if (p.hpMax > old) p.hp += p.hpMax - old;
  p.hp = Math.min(p.hp, p.hpMax);
  const w = p.wpn;
  p.atk = (w ? WDMG[w.era] * QUALITY[w.q][1] : 1.6) * tmul(p, 'atk') * g.str * army * (child ? 0.3 : 1) * (linMut(p, 'horns') ? 1.2 : 1) * (1 + Math.min(10, p.kills) * 0.03);
  p.arm = (p.armr ? WARM[p.armr.era] * QUALITY[p.armr.q][1] : 0) + (linMut(p, 'chitin') ? 2 : 0);
  p.rng = (w && w.ranged ? 3.2 : 0.9) + (p.traits.indexOf('keen') >= 0 ? 0.8 : 0);
  p.spd = 0.2 * tmul(p, 'spd') * (child ? 0.85 : 1);
  let dg = 0; for (const t of p.traits) if (PTRAITS[t] && PTRAITS[t].dodge) dg += PTRAITS[t].dodge;
  p.dodge = dg;
  const lon = g.lon * (linMut(p, 'ageless') ? 2.5 : 1);
  if (!p.lifeBase) p.lifeBase = rand(46, 70);
  p.life = p.lifeBase * Math.pow(lon, 0.7) * tmul(p, 'life') * (G && G.laws ? (G.laws.lifespan || 1) : 1);
}
// Every field a villager can ever get, filled in at birth in this fixed order so that all villagers
// share one object shape. Without this, each life adds fields in a different order, V8 sees hundreds
// of shapes, and every property read in the hot loops takes the slow path (about 3x slower overall).
// Fields start as undefined, so checks like `if (p.quest)` or `p.coins || 0` behave as before.
// When you add a new person field, add it here too.
const PERSON_FIELDS = ('id px py dead hpMax hp atk arm rng spd dodge lifeBase life pers hobby likes dislikes drink mind mems mood skill coins arts '
  + 'rel know tprog pref needs said orient esteem homeEnv lastJobLine exped trip plow married weds pet foes hobbyY mentor drinkY wantJob nick '
  + 'notable widow evDone affair helped rival brawls students fleeT books migrateTo caughtPlague diedY cause lastHome nearDeath sulk crimes '
  + 'guardian plot killList firstHunt hermit exile exileFrom debt great quest berserk killedBy healer healerT immuneT reborn title fresh '
  + 'jailT jailS jailKind outlaw crafted deep z yrT').split(' ');
// generated as plain `p.field = undefined` statements: adding many fields through p[key] would push V8 into slow dictionary mode
const initPersonFields = new Function('p', PERSON_FIELDS.map(f => `p.${f} = undefined;`).join('\n'));
function spawnPerson(o) {
  const L = G.lineages[o.lin]; const lang = L ? L.base : 'ashkin';
  const age = o.age || 0;
  const p = {
    kind: 'person', lin: o.lin, kid: o.kid === undefined ? -1 : o.kid, sid: -1, x: o.x, y: o.y, tx: o.x, ty: o.y,
    fem: o.fem === undefined ? chance(0.5) : o.fem, name: genName(lang, 'person'), age: age * TPY, born: year() - age,
    job: age < 13 ? 'child' : 'gatherer', story: [], gkids: 0, st: 'idle', t: randi(0, 8), traits: [], kills: 0, kids: 0,
    mom: o.mom || 0, dad: o.dad || 0, lover: 0, friend: 0, grp: 0, cd: 0, wpn: null, armr: null, fav: false, mv: false, foe: 0, ox: 0, oy: 0
  };
  initPersonFields(p);
  p.name = personName(L, p.fem, lang);
  const parents = [G.uMap.get(p.mom), G.uMap.get(p.dad)].filter(Boolean);
  for (const par of parents) for (const t of par.traits) if (!(PTRAITS[t] && PTRAITS[t].earned) && chance(0.4 * (G.laws.inherit === undefined ? 1 : G.laws.inherit))) addTrait(p, t);
  if (chance(0.6)) addTrait(p, randomTrait());
  if (chance(0.22)) addTrait(p, randomTrait());
  makePsyche(p, parents);
  addUnit(p);
  G.everPeople = true;
  if (o.sid !== undefined && o.sid >= 0) setHome(p, o.sid);
  recalcStats(p);
  const home = G.sMap.get(p.sid);
  if (parents.length === 2) {
    p.story.push({ y: year(), i: '👶', t: `Born in ${home ? home.name : 'the wilds'} to ${who(parents[0])} and ${who(parents[1])}.` });
    for (const par of parents) for (const gid of [par.mom, par.dad]) {
      const gp = findPerson(gid);
      if (gp && !gp.dead) { gp.gkids = (gp.gkids || 0) + 1; if (gp.gkids === 1) story(gp, '👵', `Became a grandparent when ${who(p)} was born.`); else if (gp.gkids === 10) story(gp, '👨‍👩‍👧', `Welcomed a tenth grandchild, ${who(p)}. Lost count of the names.`); }
    }
  } else if (o.fresh) {
    p.fresh = true;
    p.story.push({ y: year(), i: '🌅', t: pick(['Opened their eyes in a wide, strange world, eighteen years old and knowing absolutely nothing.', 'Woke up in the grass, fully grown, with no idea what anything was. Poked a rock to see what it did.', 'Arrived in the world at eighteen. First thought: "what is all this?" Second thought: "what is a thought?"']) });
    if (p.traits.length) p.story.push({ y: year(), i: '✨', t: `Was, from the very first moment, ${p.traits.map(t => traitInfo(t).n.toLowerCase()).join(' and ')}.` });
  } else {
    p.story.push({ y: p.born, i: '🌾', t: `Born in the wilds, before anyone kept records.` });
    if (p.traits.length) p.story.push({ y: p.born, i: '✨', t: `Known to all as ${p.traits.map(t => traitInfo(t).n.toLowerCase()).join(' and ')}.` });
  }
  return p;
}
function setHome(p, sid) {
  const old = G.sMap.get(p.sid);
  if (old) { const i = old.people.indexOf(p); if (i >= 0) old.people.splice(i, 1); old.pop = old.people.length; }
  p.sid = sid;
  const s = G.sMap.get(sid);
  if (s) { s.people.push(p); s.pop = s.people.length; p.kid = s.kid; }
  else p.sid = -1;
}
function killPerson(p, cause, killer) {
  if (p.dead) return;
  const a = ageY(p);
  const dd = { dead: p.name };
  if (p.lover) { const l = G.uMap.get(p.lover); if (l && l.lover === p.id) { l.lover = 0; l.married = false; l.widow = p.id; story(l, '🕯️', `Mourned the death of their partner, ${who(p)}.`, dd); remember(l, -35, 'The house is so quiet without {dead}.'); } }
  if (p.friend) { const f = G.uMap.get(p.friend); if (f && f.friend === p.id) { f.friend = 0; story(f, '🕯️', `Lost their best friend, ${who(p)}.`, dd); remember(f, -20, 'Who will laugh at my jokes now?'); } }
  if (p.rival) { const r = G.uMap.get(p.rival); if (r && r.rival === p.id) { r.rival = 0; story(r, '😶', `Outlived their rival ${who(p)}. Felt strangely empty about it.`); remember(r, 5, 'I won. I think. Why don\'t I feel like I won?'); } }
  for (const pid of [p.mom, p.dad]) { const par = G.uMap.get(pid); if (par && a < 50) { story(par, '🕯️', `Buried their child ${who(p)}${a < 13 ? ', far too young' : ''}.`, dd); remember(par, -40, 'No parent should bury a child.'); } }
  if (p.pet) story(p, '🐾', `Left behind their ${p.pet.sp}, ${p.pet.n}, who waited by the door for weeks.`);
  // everyone who cared (or very much didn't) reacts
  const hs = G.sMap.get(p.sid);
  if (hs && hs.people.length < 400) for (const q of hs.people) {
    if (q === p || !q.rel || q.id === p.lover || q.id === p.friend || q.id === p.mom || q.id === p.dad) continue;
    const r = q.rel[p.id]; if (!r) continue;
    if (r.o > 50 || r.r > 50) { story(q, '🕯️', r.r > 50 ? `Quietly mourned ${who(p)}, whom they had loved from afar.` : `Mourned ${who(p)}, a dear friend.`, dd); remember(q, -15, `I keep expecting to see ${who(p)} around the corner.`); }
    else if (r.o < -60 && chance(0.5)) { story(q, '😏', `Did not mourn ${who(p)}. Pretended to, at the funeral.`); remember(q, 5); }
    delete q.rel[p.id];
  }
  if (p.mentor) { const m = G.uMap.get(p.mentor); if (m && m.students) m.students = m.students.filter(x => x !== p.id); }
  if (p.students) for (const sid2 of p.students) { const st = G.uMap.get(sid2); if (st && st.mentor === p.id) { st.mentor = 0; story(st, '🕯️', `Lost their teacher, ${who(p)}. Still hears their voice when they work.`, dd); } }
  if (p.affair) { const af = G.uMap.get(p.affair); if (af && af.affair === p.id) { af.affair = 0; story(af, '🕯️', `Grieved for ${who(p)} in secret. Nobody could know why.`, dd); } }
  passArtifacts(p, cause);
  if (p.notable || p.nick) { const k2 = G.kMap.get(p.kid); if (k2 && (p.nick || p.kills >= 10 || (p.arts && p.arts.length))) annal(k2, 'life', `${whoF(p)} died ${cause || ''} at age ${a}.`); }
  if (p.job === 'leader') { const k = G.kMap.get(p.kid); if (k && k.rulerId === p.id) k.rulerFell = { cause: cause || 'of old age', age: a }; }
  if (p.fav) logEvent('fav', `⭐ ${esc(p.name)} died${cause ? ' ' + cause : ''} at age ${a}.`, p.x, p.y, true);
  const home = G.sMap.get(p.sid);
  if (G.dCause && home) noteDamage(home, G.dCause, 'd');
  story(p, '🪦', `Died ${cause || 'quietly'} at age ${a}${home ? ' in ' + home.name : ''}.`);
  p.diedY = year(); p.cause = cause || 'quietly'; p.lastHome = home ? home.name : (p.lastHome || '');
  setHome(p, -1);
  killUnit(p);
  bury(p);
  G.deaths = (G.deaths || 0) + 1;
  if (killer && killer.kind === 'creature' && CREATURES[killer.type].special === 'infect' && chance(0.55)) spawnCreature('undead', p.x, p.y);
}
function hurtSettlement(s, frac, cause) {
  if (!s || !s.people.length || frac <= 0) return;
  const n = s.people.length * Math.min(1, frac);
  let k = Math.floor(n) + (chance(n % 1) ? 1 : 0);
  while (k-- > 0 && s.people.length) killPerson(pick(s.people), cause);
}
function hurtArea(x, y, r, chanceKill, cause) {
  nearUnits(x, y, r, o => {
    if (o.kind === 'person' && chance(chanceKill)) killPerson(o, cause);
    else if (o.kind === 'creature' && chance(chanceKill)) killCreature(o);
  });
}
function isAdult(p) { return p.age >= 16 * TPY; }
function equip(p, era, armor) {
  p.wpn = makeGear(era, false); if (armor) p.armr = makeGear(era, true); recalcStats(p);
  if (p.wpn.q >= 3) story(p, '⚔️', `Was handed a ${QUALITY[p.wpn.q][0].toLowerCase()} ${p.wpn.n.toLowerCase()}.`);
}
function setJob(p, job) {
  if (p.job === 'child' && job !== 'child' && p.know) inheritKnowledge(p);
  if (p.job !== job && JOB_LINE[job] && p.lastJobLine !== job) {
    const first = p.job === 'child';
    story(p, job === 'warrior' ? '🛡️' : job === 'elder' ? '🍂' : '🔨', first && job !== 'elder' ? `Came of age. ${JOB_LINE[job]}` : JOB_LINE[job]);
    p.lastJobLine = job;
  }
  p.job = job;
  const k = G.kMap.get(p.kid); const era = k ? k.era : 0;
  if (job === 'warrior') { if (!p.wpn || p.wpn.era < era || !p.armr) armFromStock(p, G.sMap.get(p.sid), k); }
  else if (job === 'hunter') { if (!p.wpn) equip(p, Math.min(era, 3), false); }
  else { if (p.wpn && !p.wpn.keep) { p.wpn = null; p.armr = null; } recalcStats(p); }
}

/* ---------- groups ---------- */
function makeGroup(type, kid, members, o) {
  const g = Object.assign({ id: G.nid++, type, kid, members: members.map(m => m.id), path: null, pi: 0, mode: 'move', t: 0 }, o || {});
  for (const m of members) { m.grp = g.id; m.st = 'grp'; m.mv = false; m.ox = rand(-0.7, 0.7); m.oy = rand(-0.6, 0.6); }
  G.groups.set(g.id, g);
  return g;
}
function groupMembers(g) {
  const out = [];
  for (const id of g.members) { const m = G.uMap.get(id); if (m && !m.dead && m.grp === g.id) out.push(m); }
  if (out.length !== g.members.length) g.members = out.map(m => m.id);
  return out;
}
function disband(g, st) {
  for (const id of g.members) { const m = G.uMap.get(id); if (m && m.grp === g.id) { m.grp = 0; m.st = st || 'idle'; m.t = 0; m.mv = false; m.foe = 0; } }
  G.groups.delete(g.id);
}
function spawnNomads(spKey, x, y, n) {
  const L = baseLineage(spKey);
  const ms = [];
  // newcomers placed by a god arrive as 18-year-olds, strangers to each other and to the world
  for (let i = 0; i < n; i++) {
    const p = spawnPerson({ lin: L.id, kid: -1, x: x + rand(-0.6, 0.6), y: y + rand(-0.6, 0.6), age: 18, fem: i % 2 === 0, fresh: true });
    ms.push(p);
  }
  return makeGroup('band', -1, ms, { lin: L.id });
}
function spawnSettlers(s, k, site) {
  const cand = s.people.filter(p => isAdult(p) && !p.grp && p.job !== 'leader' && p.job !== 'warrior');
  if (cand.length < 4) return null;
  cand.sort((a, b) => (b.traits.indexOf('wanderlust') >= 0) - (a.traits.indexOf('wanderlust') >= 0) || Math.random() - 0.5);
  const ms = cand.slice(0, randi(4, 7));
  for (const m of ms.slice()) { const l = G.uMap.get(m.lover); if (l && !ms.includes(l) && l.sid === s.id && !l.grp && l.job !== 'leader' && ms.length < 9) ms.push(l); }
  const cost = bandCost(s.lin, s.muts);
  const path = astar(idx(s.x, s.y), site, cost, 8000);
  if (!path) return null;
  for (const m of ms) { setHome(m, -1); m.kid = k.id; m.job = 'settler'; story(m, '🧭', `Left ${who(s)} with ${ms.length - 1} others to find new land.`); }
  return makeGroup('settlers', k.id, ms, { lin: s.lin, path, pi: 0, site, genes: Object.assign({}, s.genes), muts: s.muts.slice() });
}
function spawnColonyShip(s, k, site) {
  const src = coastWater(s.x, s.y, 4), dst = coastWater(site % G.W, (site / G.W) | 0, 3);
  if (src < 0 || dst < 0) return null;
  const path = astar(src, dst, sailCost, 50000);
  if (!path) return null;
  const cand = s.people.filter(p => isAdult(p) && !p.grp && p.job !== 'leader' && p.job !== 'warrior');
  if (cand.length < 4) return null;
  const ms = shuffle(cand).slice(0, randi(4, 7));
  for (const m of ms) { setHome(m, -1); m.kid = k.id; m.job = 'settler'; story(m, '⛵', `Set sail from ${who(s)} to settle a land across the sea.`); }
  const g = makeGroup('fleet', k.id, ms, { lin: s.lin, purpose: 'colony', site, genes: Object.assign({}, s.genes), muts: s.muts.slice() });
  for (const m of ms) m.st = 'aboard';
  const [x, y] = tilePos(src);
  const ship = addUnit({ kind: 'ship', purpose: 'colony', gid: g.id, kid: k.id, era: k.era, x, y, path, pi: 0 });
  g.ship = ship.id;
  return g;
}
function formSquad(k, s, t, naval) {
  const ws = s.people.filter(p => p.job === 'warrior' && !p.grp && p.hp > p.hpMax * 0.5 && isAdult(p));
  if (ws.length < 3) return null;
  const ms = ws.slice(0, Math.max(3, Math.ceil(ws.length * 0.75)));
  const ek = G.kMap.get(t.kid);
  for (const m of ms) story(m, '⚔️', `Marched from ${who(s)} to war against ${ek ? kName(ek) : 'the enemy'}.`);
  if (naval) {
    const src = coastWater(s.x, s.y, 4), dst = coastWater(t.x, t.y, 4);
    if (src < 0 || dst < 0 || G.seaId[src] !== G.seaId[dst]) return null;
    const path = astar(src, dst, sailCost, 50000);
    if (!path) return null;
    const g = makeGroup('fleet', k.id, ms, { purpose: 'invade', tsid: t.id, from: s.id, era: k.era });
    for (const m of ms) m.st = 'aboard';
    const [x, y] = tilePos(src);
    const ship = addUnit({ kind: 'ship', purpose: 'fleet', gid: g.id, kid: k.id, era: k.era, x, y, path, pi: 0 });
    g.ship = ship.id;
    return g;
  }
  const path = astar(idx(s.x, s.y), idx(t.x, t.y), walkCost, 20000);
  if (!path) return null;
  return makeGroup('squad', k.id, ms, { path, pi: 0, tsid: t.id, from: s.id, mode: 'march', era: k.era });
}
function squadCount(k) { let n = 0; for (const g of G.groups.values()) if (g.kid === k.id && (g.type === 'squad' || (g.type === 'fleet' && g.purpose === 'invade'))) n++; return n; }
function settlersOut(k) { let n = 0; for (const g of G.groups.values()) if (g.kid === k.id && (g.type === 'settlers' || (g.type === 'fleet' && g.purpose === 'colony'))) n++; return n; }

function trySettle(g, ms, tileI) {
  const L = G.lineages[g.lin]; const sp = SPECIES[L.base];
  let site = siteOK(tileI, sp) ? tileI : nearestTile(tileI % G.W, (tileI / G.W) | 0, 4, j => siteOK(j, sp));
  if (site < 0) return false;
  const x = site % G.W, y = (site / G.W) | 0;
  let k = G.kMap.get(g.kid);
  let newK = !k || !k.alive;
  if (!newK) {
    const cap = G.sMap.get(k.capital);
    const far = cap ? dist(x, y, cap.x, cap.y) : 99;
    if ((k.era <= 3 && far > 24 && chance(0.25)) || (g.overseas && chance(0.25))) newK = true;
  }
  if (newK) {
    const opts = { kopts: { tech: k ? Math.max(0, k.tech - randi(0, 2)) : 0, religion: k ? k.religion : -1 }, genes: g.genes, muts: g.muts };
    const lead = ms.slice().sort((p1, p2) => p2.age - p1.age)[0];
    if (k && k.alive) opts.kopts.origin = { how: 'splinter', from: kName(k), fromId: k.id, founder: lead ? who(lead) : null };
    else if (G.mode === 'couple' && G.kMap.size === 0 && ms.length === 2) opts.kopts.origin = { how: 'couple', founder: who(ms[0]), partner: who(ms[1]) };
    else opts.kopts.origin = { how: 'band', founder: lead ? who(lead) : null };
    if (k && k.era >= 2) opts.kopts.gov = GOV.Chiefdom;
    const s = foundSettlement(x, y, -1, g.lin, ms, opts);
    const nk = G.kMap.get(s.kid);
    if (k && k.alive) { nk.rel.set(k.id, 25); k.rel.set(nk.id, 15); logEvent('found', `Settlers from ${kSpan(k)} broke away and founded ${kSpan(nk)} at ${sName(s)}.`, x, y, false); }
    else logEvent('found', `A band of ${esc(L.name)} settled down at ${sName(s)}, founding ${kSpan(nk)}.`, x, y, G.kingdoms.length < 12);
  } else {
    const s = foundSettlement(x, y, k.id, g.lin, ms, { genes: g.genes, muts: g.muts });
    if (g.overseas) logEvent('colony', `Colonists of ${kSpan(k)} landed overseas and founded ${sName(s)}.`, x, y, false);
  }
  disband(g, 'idle');
  return true;
}
function updateGroup(g) {
  const ms = groupMembers(g);
  if (!ms.length) { G.groups.delete(g.id); if (g.ship) { const sh = G.uMap.get(g.ship); if (sh) killUnit(sh); } return; }
  g.t++;
  if (g.type === 'fleet') {
    const ship = G.uMap.get(g.ship);
    if (!ship) { for (const m of ms) killPerson(m, 'lost at sea'); G.groups.delete(g.id); return; }
    for (const m of ms) { m.x = ship.x; m.y = ship.y; }
    if (followPath(ship, 0.34 * ((g.era || 0) >= 7 ? 1.6 : 1))) {
      const tgtLand = g.purpose === 'colony' ? G.landId[g.site] : (G.sMap.get(g.tsid) ? G.landId[idx(G.sMap.get(g.tsid).x, G.sMap.get(g.tsid).y)] : -2);
      const land = nearestTile(ship.x - 0.5, ship.y - 0.5, 4, j => walkable(j) && (tgtLand < 0 || G.landId[j] === tgtLand));
      ship.gid = 0; killUnit(ship); g.ship = 0;
      if (land < 0) { for (const m of ms) killPerson(m, 'lost at sea'); G.groups.delete(g.id); return; }
      const [x, y] = tilePos(land);
      for (const m of ms) { m.x = x + rand(-0.5, 0.5); m.y = y + rand(-0.5, 0.5); m.st = 'grp'; }
      if (g.purpose === 'colony') {
        g.type = 'settlers'; g.overseas = true;
        g.path = astar(land, g.site, bandCost(g.lin, g.muts), 4000); g.pi = 0;
        if (!g.path) { g.type = 'band'; g.t = 100; }
      } else {
        const t = G.sMap.get(g.tsid);
        g.type = 'squad'; g.mode = 'march';
        g.path = t ? astar(land, idx(t.x, t.y), walkCost, 15000) : null; g.pi = 0;
        if (!g.path) g.mode = 'lost';
      }
    }
    return;
  }
  const L = ms[0];
  if (g.type === 'band' || g.type === 'settlers') {
    const cost = bandCost(g.lin, g.muts);
    if (g.path && g.pi < g.path.length) {
      if (followPathG(g, L, terrainSpeed(L, 0.16))) {
        g.path = null;
        if (g.type === 'settlers') { const here = uTile(L); if (here >= 0 && trySettle(g, ms, here)) return; g.type = 'band'; g.t = 120; }
      }
    } else {
      const here = uTile(L);
      if (here < 0) { disband(g, 'idle'); return; }
      const sp = SPECIES[G.lineages[g.lin].base];
      if (g.t > 3) {
        const sc = siteScore(Math.floor(L.x), Math.floor(L.y), sp);
        if ((sc > 16 - Math.min(12, g.t / 20) || g.t > 160) && siteOK(here, sp)) { if (trySettle(g, ms, here)) return; }
      }
      if (g.t > 700) { disband(g, 'idle'); return; }
      const a = rand(0, TAU), r = rand(3, 9);
      const tx = Math.round(L.x - 0.5 + Math.cos(a) * r), ty = Math.round(L.y - 0.5 + Math.sin(a) * r);
      if (inb(tx, ty)) { const ti = idx(tx, ty); if (cost(ti) >= 0) { g.path = astar(here, ti, cost, 1500); g.pi = 0; } }
    }
    for (let i = 1; i < ms.length; i++) { const m = ms[i]; moveToward(m, L.x + m.ox, L.y + m.oy, 0.3); }
    return;
  }
  if (g.type === 'squad') {
    const k = G.kMap.get(g.kid);
    if (!k || !k.alive || g.mode === 'lost') { disband(g, 'return'); return; }
    const t = G.sMap.get(g.tsid);
    if (!t || t.kid === g.kid || !k.wars.has(t.kid)) {
      if (!retargetSquad(g, L, k)) { disband(g, 'return'); }
      return;
    }
    if (g.mode === 'march') {
      let fighting = false;
      for (const m of ms) if (m.st === 'fight') { fighting = true; break; }
      if (!fighting) {
        const sp = terrainSpeed(L, 0.14 * (k.era >= 7 ? 1.5 : 1) * (k.era >= 8 ? 1.3 : 1));
        const done = followPathG(g, L, sp);
        for (let i = 1; i < ms.length; i++) { const m = ms[i]; if (m.st === 'grp') moveToward(m, L.x + m.ox, L.y + m.oy, sp * 1.5); }
        if (done || dist(L.x, L.y, t.x + 0.5, t.y + 0.5) < 3) {
          g.mode = 'siege'; g.t = 0;
          for (const m of ms) { m.st = 'fight'; story(m, '🏰', `Laid siege to ${who(t)}.`); }
          t.siege = 8;
        }
      }
    } else if (g.mode === 'siege') {
      t.siege = 8;
      if (g.t % 4 === 0) {
        let def = 0, att = 0;
        nearUnits(t.x + 0.5, t.y + 0.5, 5, o => { if (o.kind === 'person' && o.kid === t.kid && (o.job === 'warrior' || o.st === 'fight')) def++; });
        for (const m of ms) if (dist(m.x, m.y, t.x + 0.5, t.y + 0.5) < 2.8) att++;
        if (def === 0 && att > 0 && g.t > 8) captureSettlement(g, ms, t, k);
        else if (g.t > 240) disband(g, 'return');
      }
    }
  }
}
function retargetSquad(g, L, k) {
  let best = null, bd = 1e9; const land = G.landId[uTile(L)];
  for (const [eid] of k.wars) {
    const e = G.kMap.get(eid); if (!e) continue;
    for (const tid of e.sids) { const t = G.sMap.get(tid); if (!t || G.landId[idx(t.x, t.y)] !== land) continue; const d = dist(L.x, L.y, t.x, t.y); if (d < bd && d < 50) { bd = d; best = t; } }
  }
  if (!best) return false;
  const path = astar(uTile(L), idx(best.x, best.y), walkCost, 15000);
  if (!path) return false;
  g.path = path; g.pi = 0; g.tsid = best.id; g.mode = 'march'; g.t = 0;
  const ms = groupMembers(g); for (const m of ms) if (m.st === 'fight') m.st = 'grp';
  return true;
}
function captureSettlement(g, ms, t, k) {
  const old = G.kMap.get(t.kid);
  const wasCap = t.isCap;
  for (const j of t.tiles.slice(0, 30)) if (G.bOwn[j] === t.id && G.bType[j] !== BT.CENTER && chance(0.08)) destroyBuilding(j, true);
  k.stats.captured++; if (old) old.stats.lost++;
  logEvent('war', `${kSpan(k)} ${wasCap ? 'sacked the capital' : 'captured'} ${sName(t)} from ${kSpan(old)}.`, t.x, t.y, wasCap || t.tier >= 4);
  const wk = (k.warLog || []).find(w => w.enemy === (old && old.id) && !w.y1); if (wk) wk.gained++;
  if (old) { const wo = (old.warLog || []).find(w => w.enemy === k.id && !w.y1); if (wo) wo.lost++; }
  annal(k, 'capture', `Captured ${who(t)}${old ? ' from ' + kName(old) : ''}${wasCap ? ', sacking its capital' : ''}.`);
  if (old) annal(old, 'loss', `Lost ${who(t)} to ${kName(k)}${wasCap ? ' — the capital itself' : ''}.`);
  const weak = old && !old.outlaw && kPower(old) < kPower(k) * 0.5;
  transferSettlement(t, k);
  // the world judges conquest of the weak, and wiping out a realm most of all
  if (old && !old.alive && !old.outlaw) addInfamy(k, 8, `for destroying ${kName(old)}`);
  else if (weak) addInfamy(k, 3, `for preying on weaker realms like ${kName(old)}`);
  const home = G.sMap.get(g.from);
  const sameLand = home && G.landId[idx(home.x, home.y)] === G.landId[idx(t.x, t.y)];
  for (const m of ms) {
    story(m, '🚩', `Helped capture ${who(t)} for ${kName(k)}.`);
    if (!sameLand || chance(0.5)) { m.grp = 0; m.st = 'idle'; setHome(m, t.id); story(m, '🏠', `Stayed behind to settle in the conquered city of ${who(t)}.`); }
  }
  const rest = groupMembers(g);
  if (rest.length < 3 || !retargetSquad(g, rest[0], k)) disband(g, 'return');
}

/* ---------- spawners for decor & war machines ---------- */
function spawnBomber(s, k, t) { return addUnit({ kind: 'plane', kid: k.id, era: k.era, bomber: true, x: s.x + 0.5, y: s.y + 0.5, tx: t.x + 0.5, ty: t.y + 0.5, tsid: t.id }); }
function spawnAirliner(k) {
  if (G.units.length > 7000) return;
  const a = G.sMap.get(pick(k.sids));
  let pool = k.sids;
  if (k.trade.size && chance(0.4)) { const o = G.kMap.get(pick([...k.trade])); if (o && o.sids.length) pool = o.sids; }
  const b = G.sMap.get(pick(pool));
  if (!a || !b || a === b || dist(a.x, a.y, b.x, b.y) < 15) return;
  addUnit({ kind: 'plane', kid: k.id, era: k.era, bomber: false, x: a.x + 0.5, y: a.y + 0.5, tx: b.x + 0.5, ty: b.y + 0.5 });
}
function launchNuke(src, k, tgt) {
  const ek = G.kMap.get(tgt.kid);
  G.stats.nukes++;
  addInfamy(k, 40, 'for using atomic weapons');
  logEvent('war', `☢️ ${kSpan(k)} launched an atomic weapon at ${sName(tgt)}${ek ? ' of ' + kSpan(ek) : ''}!`, tgt.x, tgt.y, true);
  const d = dist(src.x, src.y, tgt.x, tgt.y);
  return addUnit({ kind: 'missile', kid: k.id, x: src.x + 0.5, y: src.y + 0.5, x0: src.x + 0.5, y0: src.y + 0.5, x1: tgt.x + 0.5, y1: tgt.y + 0.5, t: 0, dur: Math.round(10 + d / 6) });
}
function spawnTrade(k) {
  if ((k.tradeOut || 0) >= Math.min(4, 1 + k.trade.size) || G.units.length > 7000) return;
  const o = G.kMap.get(pick([...k.trade])); if (!o || !o.alive) return;
  let best = null, bd = 1e9;
  for (const a of k.sids) for (const b of o.sids) {
    const A = G.sMap.get(a), B = G.sMap.get(b); if (!A || !B) continue;
    const d = dist(A.x, A.y, B.x, B.y); if (d < bd) { bd = d; best = [A, B]; }
  }
  if (!best) return;
  const [A, B] = best;
  if (G.landId[idx(A.x, A.y)] === G.landId[idx(B.x, B.y)] && bd < 70) {
    const path = astar(idx(A.x, A.y), idx(B.x, B.y), walkCost, 9000);
    if (!path) return;
    k.tradeOut = (k.tradeOut || 0) + 1;
    loadCargo(addUnit({ kind: 'caravan', kid: k.id, era: k.era, x: A.x + 0.5, y: A.y + 0.5, path, pi: 0, to: o.id, from: A.id, dest: B.id, cargo: null, cargoN: 0 }), A, B);
  } else if (A.coastal && B.coastal && hasTech(k, 'Sailing')) {
    const src = coastWater(A.x, A.y, 4), dst = coastWater(B.x, B.y, 4);
    if (src < 0 || dst < 0 || G.seaId[src] !== G.seaId[dst]) return;
    const path = astar(src, dst, sailCost, 40000); if (!path) return;
    k.tradeOut = (k.tradeOut || 0) + 1;
    const [x, y] = tilePos(src);
    loadCargo(addUnit({ kind: 'ship', purpose: 'trade', kid: k.id, era: k.era, x, y, path, pi: 0, to: o.id, from: A.id, dest: B.id, cargo: null, cargoN: 0 }), A, B);
  }
}
function spawnRocket(cap, k) { G.sats = Math.min(60, (G.sats || 0) + 1); if (typeof fxRocket === 'function') fxRocket(cap.x + 0.5, cap.y + 0.5, k.era); }
function spawnMonster(type, x, y, natural) {
  const M = MONSTERS[type];
  const u = addUnit({ kind: 'monster', type, name: pick(M.names), hp: M.hp, hpMax: M.hp, x, y, tx: x, ty: y, t: 0, cool: 0, life: TPY * randi(20, 45), tsid: -1 });
  if (natural) {
    const what = { dragon: 'A dragon awoke in the mountains', kraken: 'A kraken rose from the abyss', wyrm: 'A sandwyrm surfaced in the desert', ufo: 'A strange craft descended from the stars', titan: 'A stone titan tore itself free of the earth' }[type];
    logEvent('monster', `${what}: <b>${esc(u.name)}</b>.`, x, y, true);
  }
  return u;
}
function spawnTornado(x, y) { const a = rand(0, TAU); return addUnit({ kind: 'tornado', x, y, vx: Math.cos(a) * 0.25, vy: Math.sin(a) * 0.25, life: randi(50, 110) }); }

/* ---------- creatures ---------- */
function spawnCreature(type, x, y) {
  const C = CREATURES[type]; if (!C) return null;
  return addUnit({ kind: 'creature', type, hp: C.hp, hpMax: C.hp, x, y, tx: x, ty: y, wait: randi(0, 10), hunger: randi(0, 20), cd: 0, foe: 0, life: TPY * randi(9, 22), spawnT: randi(0, 40), traits: [] });
}
function killCreature(u, by) {
  if (u.dead) return;
  const C = CREATURES[u.type];
  if (C.special === 'rebirth' && !u.reborn) {
    fxSparkle(u.x, u.y, '255,170,60'); burst(u.x, u.y, 20, { t: 'fire', v0: 0.5, v1: 2, up: 1, l0: 0.4, l1: 0.9, s0: 0.1, s1: 0.3 });
    u.hp = u.hpMax; u.reborn = true;
    logEvent('monster', `The ${C.n} rose again from its own ashes.`, u.x, u.y, false);
    return;
  }
  killUnit(u);
  if (C.cat === 'spawner' || C.cat === 'terra' || C.cat === 'magic') logEvent('monster', `The ${C.n} was destroyed${by ? ' by ' + by : ''}.`, u.x, u.y, false);
}
function seedWildlife(n) {
  const types = Object.keys(CREATURES).filter(k => CREATURES[k].cat === 'animal' || (CREATURES[k].cat === 'insect' && k !== 'locusts'));
  for (let t = 0; t < n * 4 && n > 0; t++) {
    const p = randomLand(); if (p < 0) break;
    const opts = types.filter(k => { const C = CREATURES[k]; return !C.bA || C.bA[G.tile[p]]; });
    if (!opts.length) continue;
    const type = pick(opts);
    const [x, y] = tilePos(p);
    const c = CREATURES[type].diet === 'hunt' ? 2 : 3;
    for (let i = 0; i < c; i++) spawnCreature(type, x + rand(-1, 1), y + rand(-1, 1));
    n -= c;
  }
}
function creatureOK(C, i) {
  if (i < 0) return false;
  if (C.fly) return true;
  if (!walkable(i)) return false;
  return true;
}
function preyOK(C, o) {
  if (o.kind === 'person') return C.prey === 'people' || C.prey === 'any';
  if (o.kind === 'creature') {
    const O = CREATURES[o.type];
    if (O.diet !== 'graze' || O.cat === 'magic') return false;
    if (C.prey === 'tiny') return O.size < 0.35;
    if (C.prey === 'small') return O.size < 0.6;
    if (C.prey === 'any') return true;
  }
  return false;
}
function updCreature(u) {
  const C = CREATURES[u.type];
  u.hunger++;
  if (u.cd > 0) u.cd--;
  if (u.age > u.life && C.cat !== 'spawner' && C.cat !== 'terra' && C.cat !== 'magic' && C.cat !== 'undead') { killUnit(u); return; }
  if (C.cat === 'undead' && u.age > TPY * 40) { killUnit(u); return; }
  // spawners
  if (C.cat === 'spawner') {
    if (++u.spawnT > 70) {
      u.spawnT = 0;
      let n = 0; nearUnits(u.x, u.y, 8, o => { if (o.kind === 'creature' && o.type === C.spawns) n++; });
      if (n < 7) { spawnCreature(C.spawns, u.x + rand(-1, 1), u.y + rand(-1, 1)); if (C.glow) fxSparkle(u.x, u.y, C.glow); }
    }
    return;
  }
  // hunting
  if (C.diet === 'hunt' && !u.foe && (u.hunger > 18 || C.prey === 'people') && u.age % 4 === 0) {
    let best = null, bd = 64;
    nearUnits(u.x, u.y, 8, (o, d2) => { if (o !== u && d2 < bd && preyOK(C, o) && !(o.kind === 'person' && C.prey === 'any' && u.hunger < 40)) { bd = d2; best = o; } });
    if (best) u.foe = best.id;
  }
  if (u.foe) {
    const f = G.uMap.get(u.foe);
    if (!f || f.dead) { u.foe = 0; }
    else {
      const d = Math.hypot(f.x - u.x, f.y - u.y);
      if (d > 12) u.foe = 0;
      else if (d > 0.7) moveToward(u, f.x, f.y, C.spd * 1.4);
      else if (u.cd <= 0) {
        u.cd = 5;
        if (f.kind === 'person') damagePerson(f, C.atk * rand(0.8, 1.2), u);
        else if (f.kind === 'creature') damageCreature(f, C.atk * rand(0.8, 1.2), u);
        if (f.dead) { u.hunger = 0; u.foe = 0; u.wait = 10; }
      }
      return;
    }
  }
  // specials
  const here = uTile(u);
  if (C.special && here >= 0 && u.age % 6 === 0) creatureSpecial(u, C, here);
  // wander
  if (u.wait > 0) { u.wait--; return; }
  if (C.spd <= 0) return;
  if (moveToward(u, u.tx, u.ty, C.spd)) {
    u.wait = randi(3, 18);
    for (let t = 0; t < 4; t++) {
      const nx = clamp(u.x + rand(-5, 5), 1, G.W - 1), ny = clamp(u.y + rand(-5, 5), 1, G.H - 1);
      const ni = idx(Math.floor(nx), Math.floor(ny));
      if (creatureOK(C, ni) && (!C.bA || C.fly || C.bA[G.tile[ni]] || chance(0.15))) { u.tx = nx; u.ty = ny; break; }
    }
  } else {
    const ni = uTile(u);
    if (!creatureOK(C, ni)) { u.x = u.px; u.y = u.py; u.tx = u.x; u.ty = u.y; }
  }
}
function creatureSpecial(u, C, i) {
  switch (C.special) {
    case 'pollinate': if (chance(0.15) && !isWaterT(G.tile[i])) { G.moist[i] = Math.min(1, G.moist[i] + 0.04); if (chance(0.2)) rederiveRect(i % G.W - 1, ((i / G.W) | 0) - 1, i % G.W + 1, ((i / G.W) | 0) + 1); } break;
    case 'devour': if (G.farm[i]) { G.farm[i] = 0; markDirtyTile(i); const s = G.sMap.get(G.ownS[i]); if (s) s.foodS = Math.max(0, s.foodS - 3); } break;
    case 'terra': {
      const x = Math.floor(u.x), y = Math.floor(u.y);
      if (C.terra === 'BURN') { forBrush(x, y, 1, j => { if (chance(0.3)) { ignite(j, true); } }); }
      else if (C.terra === 'RAISE') { if (chance(0.5)) sculpt(x, y, 1, 0.01); }
      else if (chance(0.6)) paintBiome(x, y, 1, C.terra);
      break;
    }
    case 'storm': if (chance(0.08)) { const lx = u.x + rand(-6, 6), ly = u.y + rand(-6, 6); applyPower('lightning', lx, ly, 'down', 1); } break;
    case 'heal': nearUnits(u.x, u.y, 2.5, o => { if (o.kind === 'person' && o.hp < o.hpMax) o.hp = Math.min(o.hpMax, o.hp + 3); }); break;
    case 'split': break;
  }
}
function damageCreature(u, dmg, by) {
  if (u.dead) return;
  u.hp -= dmg;
  const C = CREATURES[u.type];
  if (C.special === 'split' && u.hp > 6 && u.hp < u.hpMax * 0.6 && !u.split && chance(0.5)) {
    u.split = true;
    const c = spawnCreature(u.type, u.x + rand(-0.5, 0.5), u.y + rand(-0.5, 0.5));
    if (c) { c.hpMax = Math.max(8, u.hpMax * 0.6); c.hp = c.hpMax; c.split = true; }
  }
  if (by && by.kind === 'person' && !u.foe && C.diet !== 'none') u.foe = by.id;
  if (u.hp <= 0) {
    if (by && by.kind === 'person') {
      by.kills++;
      if (by.job === 'hunter') { const s = G.sMap.get(by.sid); if (s) s.foodS += 6; if (!by.firstHunt) { by.firstHunt = true; story(by, '🏹', `Brought home their first ${C.n.toLowerCase()}.`); } }
      if (C.cat !== 'animal' && C.cat !== 'insect') story(by, '🗡️', `Slew a ${C.n.toLowerCase()}.`);
    }
    killCreature(u, by && by.kind === 'person' ? esc(by.name) : '');
  }
}
function creatureYear() {
  const counts = {};
  const list = [];
  for (const u of G.units) if (u.kind === 'creature' && !u.dead) { counts[u.type] = (counts[u.type] || 0) + 1; list.push(u); }
  if (!G.cbirths) G.cbirths = {};
  if (!G.evolved) G.evolved = {};
  let total = list.length;
  for (const u of list) {
    const C = CREATURES[u.type];
    if (C.cat === 'spawner' || C.cat === 'terra' || C.cat === 'undead' || C.cat === 'hostile' || u.type === 'phoenix' || u.type === 'stormbird' || u.type === 'slime') continue;
    if ((counts[u.type] || 0) >= C.cap || total > 1400) continue;
    const i = uTile(u); if (i < 0) continue;
    if (C.bA && !C.fly && !C.bA[G.tile[i]]) continue;
    if (G.ownS[i] >= 0 && C.diet === 'graze' && chance(0.6)) continue;
    if (!chance(C.diet === 'hunt' ? 0.18 : 0.28)) continue;
    G.cbirths[u.type] = (G.cbirths[u.type] || 0) + 1;
    let type = u.type;
    if (C.evo && G.laws.evolution) {
      if (!G.evolved[u.type] && G.cbirths[u.type] * G.laws.evoSpeed > 300) {
        G.evolved[u.type] = true; type = C.evo;
        logEvent('evo', `Evolution! The first <b>${CREATURES[C.evo].n}</b> was born from a line of ${C.n}s.`, u.x, u.y, true);
      } else if (G.evolved[u.type] && chance(0.15)) type = C.evo;
    }
    spawnCreature(type, u.x + rand(-0.5, 0.5), u.y + rand(-0.5, 0.5));
    counts[type] = (counts[type] || 0) + 1; total++;
  }
}

/* ---------- combat ---------- */
function isEnemy(a, b) {
  if (a === b || b.dead || b.st === 'aboard') return false;
  if (b.kind === 'monster') { if (a.kind !== 'person') return false; if (b.type === 'kraken' || !walkable(uTile(b) < 0 ? 0 : uTile(b))) return a.rng > 2 && Math.hypot(a.x - b.x, a.y - b.y) < a.rng + 0.5; return a.job === 'warrior' || a.st === 'fight'; }
  if (b.kind === 'creature') {
    const C = CREATURES[b.type];
    if (a.kind !== 'person') return false;
    if (C.cat === 'undead' || C.cat === 'hostile' || C.cat === 'spawner') return true;
    if (C.diet === 'hunt' && (C.prey === 'any' || C.prey === 'people')) return a.job === 'warrior' || a.job === 'hunter';
    return false;
  }
  if (b.kind === 'person' && a.kind === 'person') {
    if (a.berserk > 0 || (b.berserk > 0 && (a.job === 'warrior' || a.st === 'fight'))) return true;
    if (a.kid < 0 || b.kid < 0 || a.kid === b.kid) return false;
    const k = G.kMap.get(a.kid);
    return !!(k && k.wars.has(b.kid));
  }
  return false;
}
function nearestEnemy(u, r) {
  let best = null, bd = r * r;
  nearUnits(u.x, u.y, r, (o, d2) => { if (d2 < bd && isEnemy(u, o)) { bd = d2; best = o; } });
  return best;
}
function damagePerson(p, dmg, by) {
  if (p.dead) return;
  if (p.dodge > 0 && chance(p.dodge)) return;
  if (by && by.kind === 'creature' && knows(p, 'beast:' + by.type)) dmg *= 0.75;   // they've learned how this beast fights
  dmg = Math.max(1, dmg * (1 - Math.min(0.15, Math.max(0, -p.dodge))) - p.arm);
  p.hp -= dmg;
  if (p.hp <= 0) {
    let cause;
    if (by && by.kind === 'person') {
      recordKill(by, p);
      cause = `at the hands of ${who(by)}`;
    } else {
      const cn = by && by.kind === 'creature' ? CREATURES[by.type].n.toLowerCase() : '';
      cause = by ? (by.kind === 'creature' ? 'killed by ' + (/^[aeiou]/.test(cn) ? 'an ' : 'a ') + cn : 'killed by ' + (by.name || 'a monster')) : 'of wounds';
    }
    killPerson(p, cause, by);
    return;
  }
  if (p.hp < p.hpMax * 0.2 && !p.nearDeath && by) {
    p.nearDeath = true;
    const src = by.kind === 'person' ? who(by) : by.kind === 'creature' ? 'a ' + CREATURES[by.type].n.toLowerCase() : (by.name || 'a monster');
    story(p, '🩹', `Barely survived a wound from ${src}.`);
    if (by.kind === 'person') { if (!p.foes) p.foes = []; if (p.foes.indexOf(by.id) < 0) p.foes.push(by.id); remember(p, -12, `${who(by)} nearly killed me. I will remember that face.`); }
    else if (by.kind === 'creature') learn(p, 'beast:' + by.type, `Learned the hard way how ${aAn(CREATURES[by.type].n.toLowerCase())} fights. Will not make that mistake twice.`);
  }
  if (p.kind === 'person' && p.st !== 'fight' && p.st !== 'aboard' && by) {
    if (p.job === 'warrior' || p.grp || p.traits.indexOf('brave') >= 0 || chance(0.3)) { p.st = 'fight'; p.foe = by.id; }
    else { p.st = 'flee'; p.fleeT = 20; }
  }
}
// every killing between villagers lands in both life stories, noting whether it was kin, tribe or enemy
function recordKill(by, p, how) {
  const hw = how ? ' ' + how : '';
  by.kills++; if (by.kills % 5 === 0) recalcStats(by);
  const pk = G.kMap.get(p.kid), bk = G.kMap.get(by.kid);
  const same = by.kid >= 0 && by.kid === p.kid;
  const kin = related(by, p) || by.lover === p.id;
  const where = pk ? kName(pk) : 'the wilds';
  if (!by.killList) by.killList = [];
  by.killList.push(p.id); if (by.killList.length > 60) by.killList.shift();
  p.killedBy = by.id;
  if (kin) {
    story(by, '🩸', `Killed ${who(p)}, their own ${by.lover === p.id ? 'partner' : p.mom === by.id || p.dad === by.id ? 'child' : by.mom === p.id || by.dad === p.id ? 'parent' : 'sibling'}${hw}. Something inside them broke.`);
    remember(by, -60, 'What have I done?'); nickname(by, 'traitor', true);
  } else if (same) {
    story(by, '🩸', `Killed ${who(p)}, a fellow member of ${where}${hw ? ',' + hw : ''}${by.berserk > 0 ? ' while out of their mind with rage' : ''}.`);
    remember(by, -25, `${who(p)}... we grew up on the same streets.`);
  } else if (by.kills <= 12 || p.notable || p.job === 'leader' || p.nick || (p.kills || 0) >= 5) {
    story(by, by.kills === 1 ? '🗡️' : '⚔️', `${by.kills === 1 ? 'Slew their first foe' : 'Slew'} ${whoF(p)} of ${where}${p.job === 'leader' ? ', their ruler' : (p.kills || 0) >= 5 ? ', a seasoned killer' : ''}.`);
  }
  if (by.kills === 10 || by.kills === 25 || by.kills === 50 || by.kills === 100) story(by, '🏅', `Has now slain ${by.kills} foes. Songs are being written.`);
  if (by.fav && by.kills % 10 === 0) logEvent('fav', `⭐ ${who(by)} has slain ${by.kills} foes.`, by.x, by.y, false);
  story(p, '💀', kin ? `Was killed by ${who(by)}, their own flesh and blood${hw}.` : same ? `Was killed by ${who(by)}, one of their own people${hw}${by.berserk > 0 ? ', who had gone berserk' : ''}.` : `Was cut down by ${whoF(by)} of ${bk ? kName(bk) : 'the wilds'}${hw}.`);
  // the dead are not forgotten by those who loved them
  for (const id of [p.lover, p.friend, p.mom, p.dad]) {
    const q = G.uMap.get(id); if (!q || q === by || q.dead) continue;
    if (!q.foes) q.foes = []; if (q.foes.indexOf(by.id) < 0) q.foes.push(by.id);
    if (q.foes.length > 8) q.foes.shift();
    story(q, '🔥', `Swore vengeance on ${who(by)} for killing ${who(p)}.`);
  }
  if (!same && bk) gainSkill(by, 'warrior', 2);
}
function attack(a, b) {
  if (b.kind === 'person') damagePerson(b, a.atk * rand(0.8, 1.2) * (a.atk > 0 ? 1 : 0), a);
  else if (b.kind === 'creature') {
    const m = a.kind === 'person' ? (a.traits.indexOf('tracker') >= 0 ? 1.3 : 1) * (knows(a, 'beast:' + b.type) ? 1.2 : 1) : 1;
    damageCreature(b, a.atk * rand(0.8, 1.2) * m, a);
    if (b.dead && a.kind === 'person') learn(a, 'beast:' + b.type, `Learned how to bring down ${aAn(CREATURES[b.type].n.toLowerCase())}.`);
  }
  else if (b.kind === 'monster') { const k = G.kMap.get(a.kid); damageMonster(b, a.atk * (b.type === 'ufo' && (!k || k.era < 9) ? 0.15 : 1), a.name ? esc(a.name) : ''); if (b.dead) { a.kills++; story(a, '🐉', `Landed the killing blow on the ${MONSTERS[b.type].n.toLowerCase()} ${who(b)}. Will never stop talking about it.`); addTrait(a, 'brave'); } }
  if (a.rng > 2 && Math.random() < 0.6) fxShot(a.x, a.y - 0.2, b.x, b.y - 0.2, a.wpn ? a.wpn.era : 0);
  else if (Math.random() < 0.15) fxClash((a.x + b.x) / 2, (a.y + b.y) / 2, a.wpn ? a.wpn.era : 0);
}
function fightTick(u, r) {
  let e = u.foe ? G.uMap.get(u.foe) : null;
  if (!e || e.dead || e.st === 'aboard' || (u.age % 5 === 0)) { const n = nearestEnemy(u, r); if (n) e = n; else if (e && (e.dead || Math.hypot(e.x - u.x, e.y - u.y) > r)) e = null; }
  u.foe = e ? e.id : 0;
  if (!e) return false;
  const d = Math.hypot(e.x - u.x, e.y - u.y);
  // never wade into the sea after a foe: land-bound fighters only strike what they can reach from shore
  const ei = uTile(e);
  if (d > u.rng && ei >= 0 && !walkable(ei) && u.st !== 'aboard') { u.foe = 0; return false; }
  if (d > u.rng) { moveToward(u, e.x, e.y, u.spd * 1.15); const ui = uTile(u); if (ui >= 0 && !walkable(ui)) { u.x = u.px; u.y = u.py; } }
  else if (u.cd <= 0) { attack(u, e); u.cd = u.rng > 2 ? 5 : 4; }
  return true;
}

/* ---------- person behaviour ---------- */
function goTo(u, x, y, st) { u.tx = x; u.ty = y; u.mv = true; u.st = st; }
function homeSpot(s) {
  if (!s) return null;
  const lim = Math.min(s.tiles.length, 30 + s.tier * 14);   // homes spread across the whole town, not just the square
  for (let t = 0; t < 4 && lim; t++) { const i = s.tiles[randi(0, lim - 1)]; if (G.bOwn[i] === s.id) return tilePos(i); }
  return [s.x + 0.5 + rand(-1, 1), s.y + 0.5 + rand(-1, 1)];
}
function workSpot(u, s, k) {
  const lim = s.tiles.length;
  const near = Math.min(lim, 30 + s.tier * 10);
  let i = -1;
  switch (u.job) {
    case 'farmer':
      if (hasTech(k, 'Agriculture')) {
        i = findTileFor(s, j => G.farm[j] && !G.bType[j], lim);
        const ft = 3 + s.tier * 3;
        if ((i < 0 || (s.farms < ft && chance(0.4)))) {
          const j = findTileFor(s, j2 => !G.farm[j2] && !G.bType[j2] && !G.scar[j2] && (G.tile[j2] === T.GRASS || G.tile[j2] === T.SAVANNA || (k.era >= 3 && G.tile[j2] === T.FOREST) || (k.era >= 5 && (G.tile[j2] === T.HILLS || G.tile[j2] === T.TAIGA || G.tile[j2] === T.JUNGLE)) || (k.era >= 7 && (G.tile[j2] === T.TUNDRA || G.tile[j2] === T.SWAMP))), near);
          if (j >= 0) { i = j; u.plow = true; }
        }
      }
      break;
    case 'fisher': i = findTileFor(s, j => G.bType[j] === BT.DOCK || seaAdjacent(j), lim); break;
    case 'woodcutter': i = findTileFor(s, j => (G.timber ? G.timber[j] > 20 : BIOMES[G.tile[j]].tree) && !G.bType[j], lim); break;
    case 'miner': i = findTileFor(s, j => G.bType[j] === BT.MINE || isHillTile(j), lim); break;
    case 'scholar': case 'merchant': case 'leader': i = idx(s.x, s.y); break;
    case 'priest': i = findTileFor(s, j => G.bType[j] === BT.TEMPLE && G.bOwn[j] === s.id, near); if (i < 0) i = idx(s.x, s.y); break;
    case 'builder': if (s.plan) i = s.plan.i; break;
    case 'warrior': i = lim ? s.tiles[randi(Math.floor(lim * 0.5), lim - 1)] : -1; break;
  }
  if (i < 0 && lim) i = s.tiles[randi(0, near - 1)];
  return i;
}
function produce(u, s, k) {
  const dur = clamp((G.tick - (u.trip || G.tick)) / TPY, 0.1, 2);
  u.trip = G.tick;
  const fresh = FIRST_JOB[u.job] && !knows(u, 'job:' + u.job);
  const em = (1 + k.era * 0.14) * skillMult(u) * traitJobMult(u) * (u.mood < -45 ? 0.7 : u.mood > 40 ? 1.1 : 1) * (fresh ? 0.6 : 1) * toolBonus(s);
  if (fresh) jobLesson(u);
  gainSkill(u, u.job, dur);
  prefer(u, u.job, 0.04 * (u.mood > 20 ? 2 : u.mood < -30 ? -1 : 1) + (traitJobMult(u) > 1 ? 0.05 : 0));
  const i = uTile(u);
  switch (u.job) {
    case 'farmer':
      if (u.plow && i >= 0 && !G.farm[i] && !G.bType[i] && !isWaterT(G.tile[i])) { if (G.timber && G.timber[i]) { s.wood += G.timber[i] / 25; clearForest(i); } G.farm[i] = 1; s.farms++; markDirtyTile(i); }
      s.foodS += dur * 8.5 * em * (i >= 0 && G.farm[i] ? 1.5 : 0.8) * (s.blightT > 0 ? 0.5 : 1); break;
    case 'gatherer': s.foodS += dur * 6 * em * clamp(i >= 0 ? BIOMES[G.tile[i]].food + (G.river[i] ? 0.4 : 0) : 0.5, 0.4, 1.4); s.wood += dur * 0.4; s.stone += dur * 0.25; break;
    case 'hunter': s.foodS += dur * 6.5 * em; break;
    case 'fisher': s.foodS += dur * 7.5 * em * (hasTech(k, 'Sailing') ? 1.3 : 1) * (linMut(u, 'gills') ? 1.6 : 1); break;
    case 'woodcutter': s.wood += harvestWood(u, s, i, dur * 2.2 * em); break;
    case 'miner':
      if (u.z < 0) { underWork(u, s, k, dur * em); break; }
      s.stone += dur * 1.6 * em * (i >= 0 && isRockyT(G.tile[i]) ? 1 : 0.35); mineDeposit(u, s, k, i, dur * em); break;
    case 'artisan': craft(u, s, k, dur * em); break;
    case 'scholar': k.sci = (k.sci || 0) + dur * 1.6 * (u.traits.indexOf('bright') >= 0 ? 1.5 : u.traits.indexOf('dull') >= 0 ? 0.6 : 1) * s.genes.int; break;
    case 'priest': s.faith = (s.faith || 0) + dur; break;
    case 'merchant': s.gold += dur * (1 + k.trade.size * 0.5); break;
    case 'builder':
      if (s.plan && i >= 0 && Math.abs(i - s.plan.i) < 2 * G.W) buildPlan(s, k);
      else s.wood += dur * 0.5;
      break;
  }
  u.plow = false;
}
function updPerson(u) {
  if (u.cd > 0) u.cd--;
  if (u.st === 'aboard') return;
  if (u.jailT) { u.st = 'jail'; return; }
  // anything but a working shift brings a miner back up the shaft
  if (u.z < 0 && u.st !== 'work') { const hs = G.sMap.get(u.sid); if (hs) ascend(u, hs); else { u.z = 0; u.deep = false; } }
  if (u.age % 12 === 0) strandedCheck(u);
  if (u.berserk > 0 && u.st !== 'fight' && u.berserk > 1) u.st = 'fight';
  if (u.berserk > 0 && --u.berserk <= 0) { u.berserk = 0; u.st = 'idle'; story(u, '😮‍💨', 'Came to their senses, surrounded by broken furniture. Apologized to everyone.'); remember(u, -10, 'What happened? Why is everyone staring? Why am I holding a goose?'); }
  // a personal quest to slay a monster
  if (u.quest && !u.grp) {
    const m = G.uMap.get(u.quest);
    if (!m || m.dead) { u.quest = 0; story(u, '🏠', 'Came home from the hunt with a story nobody quite believed.'); }
    else if (u.st !== 'fight') {
      if (Math.hypot(m.x - u.x, m.y - u.y) < 3) { u.st = 'fight'; u.foe = m.id; }
      else { moveToward(u, m.x, m.y, terrainSpeed(u, u.spd)); return; }
    }
  }
  // moving to a new home (migrants, defectors)
  if (u.migrateTo && !u.grp && u.st !== 'fight') {
    const d = G.sMap.get(u.migrateTo);
    if (!d) u.migrateTo = 0;
    else if (dist(u.x, u.y, d.x + 0.5, d.y + 0.5) < 2.5) { u.migrateTo = 0; setHome(u, d.id); u.st = 'idle'; recalcStats(u); story(u, '🏠', `Settled into a new life in ${who(d)}.`); }
    else { moveToward(u, d.x + 0.5, d.y + 0.5, terrainSpeed(u, u.spd)); return; }
  }
  // regeneration & healing
  if (u.hp < u.hpMax && u.age % 6 === 0) u.hp = Math.min(u.hpMax, u.hp + (u.traits.indexOf('mending') >= 0 ? 3 : 0.5));
  if (u.st === 'fight') {
    if (!fightTick(u, 8)) {
      const g = u.grp ? G.groups.get(u.grp) : null;
      if (g && g.mode === 'siege') { const t = G.sMap.get(g.tsid); if (t) moveToward(u, t.x + 0.5 + u.ox, t.y + 0.5 + u.oy, u.spd); }
      else if (g) u.st = 'grp';
      else { u.st = 'idle'; u.t = 2; }
    }
    return;
  }
  if (u.st === 'grp') {
    if (u.age % 3 === 0) {
      const g = G.groups.get(u.grp);
      if (g && g.type === 'squad') { const e = nearestEnemy(u, 3.5); if (e) { u.st = 'fight'; u.foe = e.id; } }
      else if (!g) { u.grp = 0; u.st = 'idle'; }
    }
    return;
  }
  const s = G.sMap.get(u.sid);
  if (u.st === 'flee') {
    if (--u.fleeT <= 0) u.st = 'idle';
    else if (s) moveToward(u, s.x + 0.5 + u.ox, s.y + 0.5 + u.oy, u.spd * 1.2);
    return;
  }
  if (u.st === 'return') {
    if (!s) { u.st = 'idle'; return; }
    if (moveToward(u, s.x + 0.5 + rand(-0.3, 0.3), s.y + 0.5, terrainSpeed(u, u.spd))) u.st = 'idle';
    return;
  }
  if (!s) { homeless(u); return; }
  // defend home
  if (s.alarm > 0 && u.age % 3 === 0) {
    const fighter = u.job === 'warrior' || u.job === 'leader' && u.traits.indexOf('cowardly') < 0 || u.traits.indexOf('brave') >= 0 || (s.militia && isAdult(u) && chance(0.4));
    if (fighter) {
      // the town's alarm already found the nearest threat; scanning a crowded town for every defender is costly
      const th = s.threat ? G.uMap.get(s.threat) : null;
      const e = th && !th.dead && (th.x - u.x) ** 2 + (th.y - u.y) ** 2 < 81 && isEnemy(u, th) ? th : (u.age + u.id) % 12 === 0 ? nearestEnemy(u, 9) : null;
      if (e) { u.st = 'fight'; u.foe = e.id; u.mv = false; return; }
    }
    else if (dist(u.x, u.y, s.x + 0.5, s.y + 0.5) > 1.5 && (s.threat && G.uMap.get(s.threat) && dist(u.x, u.y, G.uMap.get(s.threat).x, G.uMap.get(s.threat).y) < 5)) { u.st = 'flee'; u.fleeT = 15; u.ox = rand(-0.8, 0.8); u.oy = rand(-0.8, 0.8); return; }
  }
  if (u.mv) {
    if (moveToward(u, u.tx, u.ty, terrainSpeed(u, u.spd))) {
      u.mv = false;
      // home from work: rest indoors for a while, which keeps the streets from swarming
      if (u.st === 'back') { u.st = 'home'; u.t = randi(8, 18); }
    }
    else {
      const i = uTile(u);
      if (i >= 0 && !walkable(i) && !(u.job === 'fisher' && G.tile[i] === T.SHALLOW)) { u.x = u.px; u.y = u.py; u.mv = false; u.st = 'idle'; }
      return;
    }
  }
  if (u.t > 0) { u.t--; return; }
  const k = G.kMap.get(s.kid); if (!k) return;
  if (u.sulk > 0 && u.job !== 'child') { goTo(u, s.x + 0.5 + rand(-1.5, 1.5), s.y + 0.5 + rand(-1.5, 1.5), 'stroll'); u.t = randi(8, 20); return; }
  if (u.st === 'go') { u.st = 'work'; u.t = randi(5, 12); if (u.deep) descend(u, s); return; }
  if (u.st === 'work') { produce(u, s, k); if (u.z < 0) ascend(u, s); const h = homeSpot(s); goTo(u, h[0] + rand(-0.3, 0.3), h[1] + rand(-0.3, 0.3), 'back'); return; }
  if (u.st === 'hunt') {
    const f = G.uMap.get(u.foe);
    if (!f || f.dead) { u.st = 'idle'; u.foe = 0; return; }
    if (Math.hypot(f.x - u.x, f.y - u.y) > u.rng) { moveToward(u, f.x, f.y, u.spd); return; }
    if (u.cd <= 0) { attack(u, f); u.cd = 4; }
    if (f.dead) { u.st = 'idle'; u.foe = 0; u.trip = G.tick - 24; produce(u, s, k); }
    return;
  }
  // choose a new task
  switch (u.job) {
    case 'child': case 'elder': case 'leader': {
      // half the time they're indoors: playing, napping, ruling from a comfortable chair
      if (chance(0.55)) { const h = homeSpot(s); goTo(u, h[0], h[1], 'back'); return; }
      const r = u.job === 'child' ? 3 : 2;
      goTo(u, s.x + 0.5 + rand(-r, r), s.y + 0.5 + rand(-r, r), 'stroll'); u.t = randi(3, 10);
      if (u.job === 'leader' && chance(0.2)) { u.trip = G.tick - 6; }
      return;
    }
    case 'hunter': {
      let best = null, bd = 100;
      nearUnits(u.x, u.y, 10, (o, d2) => { if (o.kind === 'creature' && CREATURES[o.type].diet === 'graze' && CREATURES[o.type].cat !== 'magic' && d2 < bd) { bd = d2; best = o; } });
      if (best) { u.st = 'hunt'; u.foe = best.id; u.trip = G.tick; return; }
      break;
    }
  }
  const i = workSpot(u, s, k);
  if (i < 0) { u.t = randi(4, 10); return; }
  const [x, y] = tilePos(i);
  // output is measured from the end of the last shift, so resting at home doesn't cost the village food
  if (!u.trip || G.tick - u.trip > TPY) u.trip = G.tick;
  goTo(u, x + rand(-0.3, 0.3), y + rand(-0.3, 0.3), 'go');
  if (u.job === 'warrior') u.st = 'go';
}
function homeless(u) {
  if (u.age % 12 !== (u.id % 12)) { if (u.mv && moveToward(u, u.tx, u.ty, terrainSpeed(u, u.spd))) u.mv = false; return; }
  if (u.hermit) { const ni = nearestTile(u.x + rand(-4, 4), u.y + rand(-4, 4), 3, j => walkable(j) && G.ownS[j] < 0); if (ni >= 0) { const [x, y] = tilePos(ni); goTo(u, x, y, 'wander'); } return; }
  // look for a home: own realm first, then any village of the same stock
  let best = null, bd = 60 * 60;
  const land = G.landId[uTile(u)];
  for (const s of G.settlements) {
    if (G.landId[idx(s.x, s.y)] !== land) continue;
    const d = (s.x - u.x) ** 2 + (s.y - u.y) ** 2;
    const own = u.kid >= 0 && s.kid === u.kid;
    if (u.exile && u.exileFrom === s.kid) continue;
    if ((own || d < 30 * 30) && d < bd && s.pop < s.housing + 2) { bd = d * (own ? 0.3 : 1); best = s; }
  }
  if (best) {
    if (dist(u.x, u.y, best.x, best.y) < 3) {
      const before = u.kid;
      setHome(u, best.id); u.st = 'idle'; recalcStats(u);
      story(u, '🏠', before >= 0 && before !== best.kid ? `Arrived in ${who(best)} as a refugee and made a new home.` : `Settled in ${who(best)}.`);
      return;
    }
    goTo(u, best.x + 0.5, best.y + 0.5, 'migrate');
    return;
  }
  goTo(u, clamp(u.x + rand(-5, 5), 1, G.W - 1), clamp(u.y + rand(-5, 5), 1, G.H - 1), 'wander');
}
function settlementAlarm(s) {
  let threat = null, best = 1e9, persons = false;
  const r = Math.max(5, (s.radius || 3) + 2);
  nearUnits(s.x + 0.5, s.y + 0.5, r, (o, d2) => {
    let hostile = false;
    if (o.kind === 'monster') hostile = true;
    else if (o.kind === 'creature') { const C = CREATURES[o.type]; hostile = C.cat === 'undead' || C.cat === 'hostile' || (C.diet === 'hunt' && C.prey === 'any'); }
    else if (o.kind === 'person' && o.berserk > 0) hostile = true;
    else if (o.kind === 'person' && o.kid >= 0 && o.kid !== s.kid) { const k = G.kMap.get(s.kid); hostile = !!(k && k.wars.has(o.kid)); if (hostile) persons = true; }
    if (hostile && d2 < best) { best = d2; threat = o; }
  });
  if (threat) {
    s.alarm = 8; s.threat = threat.id;
    let warriors = 0; for (const p of s.people) if (p.job === 'warrior' && !p.grp) warriors++;
    s.militia = persons && warriors < 3;
  } else if (s.alarm > 0) s.alarm -= 4;
}

/* ---------- the tick ---------- */
function updateUnits() {
  if (G.tick % 2 === 0 || !GRID) buildGrid();
  if (G.tick % 4 === 0) for (const s of G.settlements) settlementAlarm(s);
  const n = G.units.length;
  for (let i = 0; i < n; i++) {
    const u = G.units[i];
    if (u.dead) continue;
    u.px = u.x; u.py = u.y; u.age++;
    switch (u.kind) {
      case 'person': updPerson(u); break;
      case 'creature': updCreature(u); break;
      case 'ship': updShip(u); break;
      case 'caravan': updCaravan(u); break;
      case 'plane': updPlane(u); break;
      case 'missile': updMissile(u); break;
      case 'monster': updMonster(u); break;
      case 'tornado': updTornado(u); break;
    }
  }
  for (const g of [...G.groups.values()]) updateGroup(g);
  let any = false;
  for (const u of G.units) if (u.dead) { any = true; break; }
  if (any) G.units = G.units.filter(u => !u.dead);
}
function updShip(u) {
  if (u.purpose === 'war') { updWarship(u); return; }
  if (u.purpose === 'trade') {
    if (followPath(u, 0.34 * (u.era >= 7 ? 1.6 : 1))) { if (u.fed ? fedArrive(u) : (tradeArrive(u), false)) return; killUnit(u); }
  }
  // fleets & colony ships are moved by their group
}
function tradeArrive(u) {
  if (u.home) { unloadCargo(u); return; }
  const k = G.kMap.get(u.kid), o = G.kMap.get(u.to);
  if (k) k.sci = (k.sci || 0) + 4 + k.era;
  if (o) o.sci = (o.sci || 0) + 4 + o.era;
  const A = G.sMap.get(u.from), B = G.sMap.get(u.dest);
  if (A) A.gold += 3; if (B) B.gold += 3;
  unloadCargo(u);
}
// the Federation's caravans are merchant convoys, faster than a realm's own
function updCaravan(u) { if (followPath(u, terrainSpeed(u, u.fed ? 0.4 : 0.22))) { if (u.fed ? fedArrive(u) : (tradeArrive(u), false)) return; killUnit(u); } }
function updPlane(u) {
  const sp = u.era >= 10 ? 1.4 : 0.9;
  if (moveToward(u, u.tx, u.ty, sp)) {
    if (u.bomber) {
      const t = G.sMap.get(u.tsid);
      if (t) {
        const ek = G.kMap.get(t.kid);
        if (ek && ek.era >= 8 && chance(0.25)) { fxExplosion(u.x, u.y, 0.6); killUnit(u); return; }
        for (let b = 0; b < 3; b++) {
          const j = pick(t.tiles.slice(0, 30)); if (j === undefined) continue;
          const [x, y] = tilePos(j);
          fxExplosion(x, y, 0.8);
          hurtArea(x, y, 1.5, 0.5, 'in a bombing raid');
          if (G.bOwn[j] === t.id && G.bType[j] !== BT.CENTER && chance(0.5)) destroyBuilding(j, true);
          if (chance(0.3)) ignite(j);
        }
      }
    }
    killUnit(u);
  }
}
function updMissile(u) {
  u.t++;
  const f = u.t / u.dur;
  u.x = lerp(u.x0, u.x1, f); u.y = lerp(u.y0, u.y1, f);
  if (u.t >= u.dur) { killUnit(u); nukeAt(u.x1, u.y1, u.kid); }
}
function updTornado(u) {
  u.life--;
  if (u.life <= 0) { killUnit(u); return; }
  u.vx += rand(-0.06, 0.06); u.vy += rand(-0.06, 0.06);
  const sp = Math.hypot(u.vx, u.vy); if (sp > 0.32) { u.vx *= 0.32 / sp; u.vy *= 0.32 / sp; }
  u.x = clamp(u.x + u.vx, 1, G.W - 1); u.y = clamp(u.y + u.vy, 1, G.H - 1);
  const i = uTile(u); if (i < 0) return;
  if (isSeaT(G.tile[i])) u.life -= 3;
  forBrush(u.x - 0.5, u.y - 0.5, 1, j => { if (G.bType[j] && G.bType[j] !== BT.RUIN && chance(0.12)) destroyBuilding(j, false); });
  hurtArea(u.x, u.y, 1, 0.15, 'in a tornado');
}

/* ---------- monsters ---------- */
function nearestSettlement(x, y, maxD, pred) {
  let best = null, bd = maxD * maxD;
  for (const s of G.settlements) { if (pred && !pred(s)) continue; const d = (s.x + 0.5 - x) ** 2 + (s.y + 0.5 - y) ** 2; if (d < bd) { bd = d; best = s; } }
  return best;
}
function damageMonster(u, dmg, by) {
  if (u.dead) return;
  u.hp -= dmg;
  if (u.hp <= 0) {
    killUnit(u);
    fxExplosion(u.x, u.y, 1.2);
    monsterSlain(u, by);
    logEvent('monster', `The ${MONSTERS[u.type].n.toLowerCase()} <b>${esc(u.name)}</b> was slain${by ? ' by ' + by : ''}.`, u.x, u.y, true);
  }
}
function updMonster(u) {
  const M = MONSTERS[u.type];
  u.t++; u.life--;
  if (u.cool > 0) u.cool--;
  if (u.life <= 0) {
    if (u.type === 'ufo') logEvent('monster', `The strange craft departed as suddenly as it came.`, u.x, u.y, false);
    killUnit(u); return;
  }
  const near = nearestSettlement(u.x, u.y, 3.2);
  const spd = M.speed;
  if (u.type === 'kraken') {
    if (Math.hypot(u.tx - u.x, u.ty - u.y) < 0.3 || u.t % 60 === 0) {
      const tgt = nearestSettlement(u.x, u.y, 30, s => s.coastal);
      let w = -1;
      if (tgt && chance(0.6)) w = coastWater(tgt.x, tgt.y, 3);
      if (w < 0) w = nearestTile(u.x + rand(-10, 10), u.y + rand(-10, 10), 4, j => navigable(j) && G.tile[j] !== T.SHALLOW);
      if (w >= 0) { const [x, y] = tilePos(w); u.tx = x; u.ty = y; }
    }
    const nx = u.x + Math.sign(u.tx - u.x) * Math.min(spd, Math.abs(u.tx - u.x)), ny = u.y + Math.sign(u.ty - u.y) * Math.min(spd, Math.abs(u.ty - u.y));
    const ni = idx(clamp(Math.floor(nx), 0, G.W - 1), clamp(Math.floor(ny), 0, G.H - 1));
    if (navigable(ni)) { u.x = nx; u.y = ny; } else { u.tx = u.x; u.ty = u.y; }
    if (u.t % 4 === 0) for (const o of G.units) {
      if (o.dead || o === u || o.kind !== 'ship') continue;
      if (Math.abs(o.x - u.x) < 1.8 && Math.abs(o.y - u.y) < 1.8 && chance(0.3)) { fxSplash(o.x, o.y); killUnit(o); }
    }
    if (near && u.cool <= 0) {
      u.cool = 8;
      const nk = G.kMap.get(near.kid); if (nk) launchWarship(near, nk, u);
      hurtArea(near.x + 0.5, near.y + 0.5, 3, 0.2, 'to the kraken');
      const j = near.tiles.find(t => G.bOwn[t] === near.id && G.bType[t] === BT.DOCK);
      if (j !== undefined) destroyBuilding(j, false);
      fxSplash(near.x + 0.5, near.y + 0.5);
    }
    return;
  }
  if (u.t % 40 === 1 || !G.sMap.get(u.tsid)) {
    const range = u.type === 'titan' ? 40 : 55;
    const tgt = nearestSettlement(u.x, u.y, range);
    if (tgt && chance(0.75)) { u.tsid = tgt.id; u.tx = tgt.x + 0.5 + rand(-1.5, 1.5); u.ty = tgt.y + 0.5 + rand(-1.5, 1.5); }
    else { u.tsid = -1; u.tx = clamp(u.x + rand(-20, 20), 2, G.W - 2); u.ty = clamp(u.y + rand(-14, 14), 2, G.H - 2); }
  }
  if (M.fly) moveToward(u, u.tx, u.ty, spd);
  else {
    const nx = u.x + Math.sign(u.tx - u.x) * Math.min(spd, Math.abs(u.tx - u.x)), ny = u.y + Math.sign(u.ty - u.y) * Math.min(spd, Math.abs(u.ty - u.y));
    const ni = idx(clamp(Math.floor(nx), 0, G.W - 1), clamp(Math.floor(ny), 0, G.H - 1));
    if (walkable(ni) || u.type === 'titan' && G.tile[ni] === T.SHALLOW) { u.x = nx; u.y = ny; } else { u.tx = u.x + rand(-5, 5); u.ty = u.y + rand(-5, 5); }
  }
  if (u.type === 'titan') {
    forBrush(u.x - 0.5, u.y - 0.5, 1, j => { if (G.bType[j] && G.bType[j] !== BT.RUIN && chance(0.08)) destroyBuilding(j, false); });
    if (u.t % 3 === 0) hurtArea(u.x, u.y, 1.2, 0.3, 'beneath the titan');
    if (u.t % 10 === 0) fxDust(u.x, u.y + 0.6);
  }
  if (u.type === 'wyrm') {
    const here = uTile(u);
    if (here >= 0 && G.bType[here] && G.bType[here] !== BT.RUIN && chance(0.3)) destroyBuilding(here, false);
    if (u.t % 3 === 0) hurtArea(u.x, u.y, 1.2, 0.25, 'swallowed by the sandwyrm');
  }
  if (near && u.cool <= 0 && dist(u.x, u.y, near.x + 0.5, near.y + 0.5) < 3.2) {
    if (u.type === 'dragon') {
      u.cool = 6;
      for (let b = 0; b < 3; b++) { const j = pick(near.tiles.slice(0, 25)); if (j !== undefined) ignite(j, true); }
      hurtArea(near.x + 0.5, near.y + 0.5, 2.5, 0.12, 'in dragonfire');
      fxBreath(u.x, u.y, near.x + 0.5, near.y + 0.5);
    } else if (u.type === 'ufo') {
      u.cool = 9;
      const j = pick(near.tiles.slice(0, 25));
      if (j !== undefined) { if (G.bOwn[j] === near.id && G.bType[j] !== BT.CENTER) destroyBuilding(j, true); const [x, y] = tilePos(j); fxLaser(u.x, u.y, x, y); }
      let taken = null; nearUnits(near.x + 0.5, near.y + 0.5, 4, o => { if (o.kind === 'person') { taken = o; return false; } });
      if (taken) { fxAbduct(taken.x, taken.y, u.x, u.y); killPerson(taken, 'abducted by visitors'); }
    } else { u.cool = 5; }
  }
}
