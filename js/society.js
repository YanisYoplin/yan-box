'use strict';
/* ============================================================
   YAN BOX — society: the world's news, disasters remembered,
   knowledge lost and regained, elections and monarchs, gold and
   money, books and scribes, inventions, and legends.
   ============================================================ */

/* ---------- the news board ---------- */
const NEWS_HEAD = {
  war: 'War', peace: 'Peace', plot: 'Intrigue', rebel: 'Uprising', fall: 'A realm falls', found: 'New realm', era: 'A new age', wonder: 'Wonder raised',
  great: 'A great figure', ascend: 'Ascension', plague: 'Epidemic', disaster: 'Disaster', monster: 'Monster', omen: 'Omen', ruler: 'The throne', evo: 'Evolution',
  crime: 'Crime', art: 'Masterpiece', god: 'Act of god', life: 'Lives', elect: 'Election', gold: 'Gold', invent: 'Invention', legend: 'A legend passes', famine: 'Famine', book: 'Books'
};
const NEWS_ALWAYS = new Set(['war', 'plot', 'fall', 'plague', 'disaster', 'monster', 'rebel', 'ascend', 'wonder', 'omen', 'elect', 'gold', 'invent', 'legend', 'famine', 'book']);
function toNews(e, major) {
  if (!major && !NEWS_ALWAYS.has(e.cat)) return;
  if (!G.news) G.news = [];
  const last = G.news[G.news.length - 1];
  if (last && last.html === e.html) return;
  // the presses only have so much ink: a few minor stories of each kind per year
  let same = 0; for (let i = G.news.length - 1; i >= 0 && G.news[i].y === e.y; i--) if (G.news[i].cat === e.cat) same++;
  if (same >= (major ? 6 : 3)) return;
  G.news.push({ y: e.y, cat: e.cat, head: NEWS_HEAD[e.cat] || 'News', html: e.html, x: e.x, y2: e.y2, sev: major ? 2 : 1 });
  if (G.news.length > 1500) G.news.splice(0, 300);
}
function addNews(cat, head, html, x, y, sev) {
  if (!G.news) G.news = [];
  G.news.push({ y: year(), cat, head, html, x: x === undefined ? -1 : x, y2: y === undefined ? -1 : y, sev: sev || 2, long: true });
  if (G.news.length > 1500) G.news.splice(0, 300);
}

/* ---------- disasters leave their mark ---------- */
// every catastrophe tags the damage it does, so towns can remember what happened to them
function withCause(name, cause) {
  const f = window[name]; if (typeof f !== 'function' || f.__cause) return;
  const w = function (...a) { const prev = G.dCause, pm = G.dMonster; G.dCause = cause; if (cause === 'monster') G.dMonster = a[0]; try { return f.apply(this, a); } finally { G.dCause = prev; G.dMonster = pm; } };
  w.__cause = cause; window[name] = w;
}
function installCauses() {
  withCause('earthquake', 'quake'); withCause('impactMeteor', 'meteor'); withCause('nukeAt', 'atomic'); withCause('tsunamiStep', 'flood');
  withCause('wellStep', 'rift'); withCause('eruptVolcano', 'volcano'); withCause('updateLava', 'volcano'); withCause('updateFires', 'fire');
  withCause('updMonster', 'monster'); withCause('updTornado', 'tornado');
  // where villagers go to work: their trade's building, a gold vein, or out past the borders
  const baseWS = window.workSpot;
  window.workSpot = function (u, s, k) {
    u.exped = -1;
    if (law('expeditions', true) && EXPED[u.job] && chance(u.job === 'hunter' ? 0.4 : 0.22)) {
      const j = expeditionSpot(u, s, k);
      if (j >= 0) {
        u.exped = j;
        if (chance(0.04)) story(u, '🧭', `Went ${pick(['three days', 'a week', 'a long way'])} past the borders of ${who(s)} for ${u.job === 'hunter' ? 'game' : u.job === 'miner' ? 'ore' : u.job === 'woodcutter' ? 'good timber' : 'food'}.`);
        return j;
      }
    }
    if (u.job === 'miner' && G.vein) { const j = findTileFor(s, t => G.vein[t] > 0, s.tiles.length); if (j >= 0 && chance(0.7)) return j; }
    const b = WORK_BLD[u.job];
    if (b && b !== BT.MINE && b !== BT.LUMBER && b !== BT.TEMPLE) { const j = bldTile(s, b); if (j >= 0 && chance(0.75)) return j; }
    if (u.job === 'scholar' || u.job === 'merchant') { const j = outskirtTile(s, t => G.bOwn[t] === s.id); if (j >= 0) return j; }
    return baseWS(u, s, k);
  };
  const baseP = window.produce;
  window.produce = function (u, s, k) {
    const i = uTile(u);
    const f0 = s.foodS, w0 = s.wood, st0 = s.stone;
    baseP(u, s, k);
    const ib = u.job === 'farmer' || u.job === 'gatherer' ? inventionBonus(k, 'farm') : u.job === 'fisher' ? inventionBonus(k, 'fish') : 1;
    if (ib > 1) s.foodS += Math.max(0, s.foodS - f0) * (ib - 1);
    if (u.exped >= 0 && i >= 0 && Math.abs((i % G.W) - (u.exped % G.W)) + Math.abs(((i / G.W) | 0) - ((u.exped / G.W) | 0)) < 3) {
      // the wilds are richer than the fields at home
      s.foodS += Math.max(0, s.foodS - f0) * 0.45; s.wood += Math.max(0, s.wood - w0) * 0.45; s.stone += Math.max(0, s.stone - st0) * 0.45;
      trespass(u, s, k, i);
      u.exped = -1;
    }
    if (u.job === 'miner' && i >= 0 && G.vein && G.vein[i]) {
      const g = G.vein[i] * 0.9 * skillMult(u) * law('gold', true);
      s.gold += g;
      if (!s.goldFound) { s.goldFound = year(); story(u, '✨', `Dug something soft, yellow and shiny out of the mountain. Nobody knew what it was for yet.`); learn(u, 'world:gold', null); }
      if (k.currency && chance(0.25)) u.coins = (u.coins || 0) + 1;
    }
  };
}
function noteDamage(s, kind, what) {
  if (!s || !kind) return;
  if (!s.dmg) s.dmg = {};
  const d = s.dmg[kind] || (s.dmg[kind] = { b: 0, d: 0 });
  d[what]++;
  if (kind === 'monster' && G.dMonster) d.m = G.dMonster.name + '|' + G.dMonster.type;
}
const DISASTER_WORDS = {
  quake: { n: 'the great earthquake', i: '🏚️', life: ['Lived through the earthquake that cracked {city} open.', 'Dug their neighbors out of the rubble after the earthquake.', 'Still flinches whenever a cart rumbles past, ever since the earthquake.'] },
  meteor: { n: 'the falling star', i: '☄️', life: ['Watched a star fall on {city}. Has not trusted the sky since.', 'Survived the night the sky caught fire over {city}.'] },
  atomic: { n: 'the atomic fire', i: '☢️', life: ['Survived the atomic fire. Does not talk about it.'] },
  flood: { n: 'the great wave', i: '🌊', life: ['Clung to a rooftop as the great wave swept through {city}.', 'Lost everything they owned to the water, except a single soggy boot.'] },
  volcano: { n: 'the eruption', i: '🌋', life: ['Fled the ash and fire when the mountain woke above {city}.', 'Spent a year sweeping ash out of the house after the eruption.'] },
  fire: { n: 'the great fire', i: '🔥', life: ['Formed a bucket line through the night as {city} burned.', 'Lost their home in the great fire of {city}.', 'Still smells smoke in their dreams, since the fire.'] },
  monster: { n: 'the monster attack', i: '🐉', life: ['Hid in a cellar while {monster} tore through {city}.', 'Saw {monster} up close. Wishes they had not.'] },
  tornado: { n: 'the whirlwind', i: '🌪️', life: ['Watched the whirlwind carry away half of {city}. And a cow.', 'Rebuilt their roof after the whirlwind. Twice.'] },
  rift: { n: 'the tear in the world', i: '🕳️', life: ['Felt the ground pull towards the tear in the world. Held on to a tree.'] },
  famine: { n: 'the famine', i: '🥣', life: ['Went hungry through the famine in {city}. Ate things they will not name.', 'Shared their last bread during the famine. Never forgot who did not.'] },
  plague: { n: 'the plague', i: '🦠', life: ['Nursed the dying through the plague in {city}.', 'Buried too many friends during the plague.'] },
  locust: { n: 'the locust swarm', i: '🦗', life: ['Watched locusts strip the fields of {city} to the dirt.'] },
  blight: { n: 'the blight', i: '🍂', life: ['Pulled up rotten crop after rotten crop during the blight.'] },
  amnesia: { n: 'the fog of forgetting', i: '🌫️', life: ['Woke from the strange fog not remembering how to do their own job.'] },
};
// a town that suffered: annals, news, life stories and, if the damage was great, lost knowledge
function disasterStruck(s, k, kind, built, dead, extra) {
  const W = DISASTER_WORDS[kind]; if (!W || !s || !k) return;
  const mon = extra && extra.monster;
  const nm = kind === 'monster' && mon ? mon : W.n;
  const sev = clamp((built || 0) / Math.max(4, s.nb || 4) + (dead || 0) / Math.max(5, s.pop + (dead || 0)), 0, 1);
  const tally = `${built ? `${built} building${built > 1 ? 's' : ''} destroyed` : ''}${built && dead ? ', ' : ''}${dead ? `${dead} ${dead > 1 ? 'lives' : 'life'} lost` : ''}`;
  const text = `${cap(nm)} struck ${who(s)}${tally ? ` (${tally})` : ''}.`;
  annal(k, 'disaster', text);
  if (sev > 0.08 || dead >= 3) addNews('disaster', `${cap(nm)} in ${s.name}`, `${tx2(text)}${dead >= 5 ? ' The town will remember this year.' : ''}`, s.x, s.y, sev > 0.3 ? 3 : 2);
  const ppl = s.people.slice(0, 80);
  for (const p of ppl) if (chance(0.35 + sev)) { story(p, W.i, fillLine(pick(W.life), p, { monster: mon || 'the beast' })); remember(p, -12 - Math.round(sev * 20), `I can't stop thinking about ${nm}.`); }
  // heroes of the day
  if (dead || built > 2) {
    const brave = shuffle(s.people.filter(p => isAdult(p) && !p.grp && (p.traits.includes('brave') || p.traits.includes('kind') || p.traits.includes('healer') || chance(0.05)))).slice(0, 2);
    for (const h of brave) { story(h, '🦸', `${pick(['Pulled three neighbors from the ruins', 'Carried children to safety', 'Kept the frightened together and calm', 'Went back in for an old man nobody else remembered'])} during ${nm} in ${who(s)}.`); growTrait(h, 'brave', 0.2, `after ${nm}`); bond(h, pick(s.people), 0); for (const q of shuffle(s.people.slice()).slice(0, 6)) bond(q, h, 15, 5); h.notable = true; }
  }
  if (sev > 0.18 && law('setbacks', true) && ['quake', 'meteor', 'atomic', 'flood', 'volcano', 'fire', 'rift', 'amnesia', 'tornado'].includes(kind)) loseLore(s, k, sev, nm);
  s.happy = clamp(s.happy - sev * 0.3, 0, 1);
}
const tx2 = t => t;   // news bodies keep their tokens; the news panel turns them into links
// knowledge that lived in a town's people, workshops and books can be lost
function loseLore(s, k, sev, nm) {
  if (!s.lostLore) s.lostLore = [];
  let forgot = 0;
  for (const p of s.people) {
    if (!p.know || !chance(sev * 0.9)) continue;
    const ks = Object.keys(p.know); if (!ks.length) continue;
    const key = pick(ks); delete p.know[key]; forgot++;
    if (s.lostLore.indexOf(key) < 0) s.lostLore.push(key);
    for (const j in (p.skill || {})) p.skill[j] *= 1 - sev * 0.4;
    if (chance(0.3)) story(p, '🌫️', `Lost much of what they knew when ${nm} destroyed the workshops and records of ${who(s)}. Will have to learn it all again.`);
  }
  if (s.lostLore.length > 30) s.lostLore.splice(0, s.lostLore.length - 30);
  const books = (G.books || []).filter(b => b.city === s.id && !b.lost);
  let burned = 0;
  for (const b of books) if (chance(sev)) { b.lost = true; b.hist.push({ y: year(), t: `Every copy in ${s.name} was lost in ${nm}.` }); burned++; }
  const before = k.rp || 0;
  k.rp = (k.rp || 0) * (1 - sev);
  if (forgot || burned || before > 5) {
    annal(k, 'dark', `${cap(nm)} cost ${who(s)} dearly: ${listJoin([forgot ? `${forgot} villager${forgot > 1 ? 's' : ''} lost skills and lessons` : null, burned ? `${burned} book${burned > 1 ? 's' : ''} burned or washed away` : null, before > 5 ? 'years of research were lost' : null].filter(Boolean))}.`);
    addNews('disaster', `Knowledge lost in ${s.name}`, `${cap(nm)} destroyed workshops and records in ${who(s)}. ${forgot} villagers must relearn their crafts${burned ? `, and ${burned} book${burned > 1 ? 's' : ''} will never be read again` : ''}.`, s.x, s.y, 2);
  }
}
// relearning what was lost: slowly, by doing, or all at once by a gift from the gods
function restoreLore(s, p) {
  if (!s.lostLore || !s.lostLore.length || !p.know) return;
  for (const key of s.lostLore) if (!p.know[key]) p.know[key] = year();
}
function relearnYear(s) {
  if (!s.lostLore || !s.lostLore.length) return;
  for (const p of s.people) if (p.know && chance(0.12)) {
    const key = pick(s.lostLore);
    if (!p.know[key]) { p.know[key] = year(); if (chance(0.25)) story(p, '💡', 'Relearned something the town had forgotten, by trial, error and a little crying.'); }
  }
  if (chance(0.1)) s.lostLore.shift();
}
// yearly: turn the damage a town took into history
function disasterYear(s, k) {
  relearnYear(s);
  if (!s.dmg) return;
  for (const kind in s.dmg) {
    const d = s.dmg[kind];
    if (d.b >= 2 || d.d >= 2) disasterStruck(s, k, kind, d.b, d.d, kind === 'monster' && d.m ? { monster: `the ${MONSTERS[d.m.split('|')[1]] ? MONSTERS[d.m.split('|')[1]].n.toLowerCase() : 'monster'} ${d.m.split('|')[0]}` } : null);
  }
  s.dmg = null;
}
// god-sent or natural misfortune aimed at one town
function townDisaster(s, k, kind, byGod) {
  let built = 0, dead = 0;
  const kill = (frac, cause) => { const n = Math.max(0, Math.round(s.people.length * frac)); for (let i = 0; i < n && s.people.length; i++) { killPerson(pick(s.people), cause); dead++; } };
  const wreck = (frac, burn) => { for (const j of s.tiles.slice()) if (G.bOwn[j] === s.id && G.bType[j] !== BT.CENTER && chance(frac)) { G.dCause = kind; destroyBuilding(j, burn); G.dCause = null; built++; } };
  switch (kind) {
    case 'locust': for (const j of s.tiles) if (G.farm[j]) { G.farm[j] = 0; s.farms = Math.max(0, s.farms - 1); markDirtyTile(j); } s.foodS *= 0.2; s.hungry = 1; break;
    case 'flood': wreck(0.22, false); kill(0.06, 'drowned in the great flood'); s.foodS *= 0.4; break;
    case 'firestorm': for (const j of s.tiles.slice(0, 40)) if (chance(0.5)) ignite(j, true); wreck(0.15, true); kill(0.04, 'in the firestorm'); kind = 'fire'; break;
    case 'blight': s.blightT = TPY * 10; s.foodS *= 0.6; break;
    case 'famine': s.foodS = 0; s.hungry = 2; kind = 'famine'; break;
    case 'amnesia': for (const p of s.people) { if (p.know) for (const key of Object.keys(p.know)) if (chance(0.7)) { delete p.know[key]; if (!s.lostLore) s.lostLore = []; if (s.lostLore.indexOf(key) < 0) s.lostLore.push(key); } for (const j in (p.skill || {})) p.skill[j] *= 0.4; } break;
  }
  disasterStruck(s, k, kind, built + (kind === 'amnesia' ? 6 : 0), dead);
  if (byGod) godLog(`${cap(DISASTER_WORDS[kind] ? DISASTER_WORDS[kind].n : kind)} fell upon ${sName(s)} by divine will.`, s.x, s.y);
}
function newsDisaster(s, kind, text) { const k = G.kMap.get(s.kid); if (k) annal(k, 'disaster', text); addNews('disaster', cap(kind), text, s.x, s.y, 2); }

/* ---------- great monster fights are remembered ---------- */
function monsterSlain(u, by) {
  const near = [];
  nearUnits(u.x, u.y, 7, o => { if (o.kind === 'person' && !o.dead) near.push(o); });
  const M = MONSTERS[u.type];
  const slayer = near.slice().sort((a, b) => b.kills - a.kills)[0];
  for (const p of near.slice(0, 25)) { story(p, '🐉', `Fought in the battle against the ${M.n.toLowerCase()} ${u.name}${p === slayer ? ' and struck the final blow' : ''}. ${pick(['Lived to tell of it.', 'Has the scars to prove it.', 'Tells the story differently every time.'])}`); growTrait(p, 'brave', 0.15, `after facing ${u.name}`); remember(p, 20, `We killed ${u.name}. WE killed it!`); }
  if (slayer && !slayer.nick) nickname(slayer, 'monster');
  const s = nearestSettlement(u.x, u.y, 12);
  const k = s ? G.kMap.get(s.kid) : null;
  const text = `The ${M.n.toLowerCase()} ${u.name} was slain${slayer ? ` by ${whoF(slayer)}` : by ? ' by ' + plain(by) : ''}${near.length > 2 ? `, with ${near.length} villagers fighting at their side` : ''}${s ? ` near ${who(s)}` : ''}.`;
  if (k) annal(k, 'great', text);
  addNews('monster', `${u.name} is dead`, text, u.x, u.y, 3);
}

/* ---------- warships against sea monsters (villagers can't walk on water) ---------- */
function launchWarship(s, k, m) {
  if (s.warshipT && G.tick < s.warshipT) return;
  if (!s.cnt[BT.DOCK] || k.era < 1) return;
  const w = coastWater(s.x, s.y, 4); if (w < 0) return;
  const crew = s.people.filter(p => isAdult(p) && !p.grp && (p.job === 'warrior' || p.job === 'fisher')).slice(0, 4);
  if (crew.length < 2) return;
  s.warshipT = G.tick + TPY * 2;
  const [x, y] = tilePos(w);
  const ship = addUnit({ kind: 'ship', purpose: 'war', kid: k.id, era: k.era, x, y, tx: x, ty: y, hp: 40 + k.era * 15, hpMax: 40 + k.era * 15, foe: m.id, home: s.id, crew: crew.map(p => p.id), cd: 0, life: TPY * 3 });
  for (const p of crew) { story(p, '⛵', `Sailed out of ${who(s)} on a warship to fight ${m.name}, the ${MONSTERS[m.type].n.toLowerCase()}.`); remember(p, 6, 'Big sea. Big monster. Small boat. Great plan.'); }
  logEvent('monster', `${sName(s)} launched a warship against ${esc(m.name)}.`, x, y, false);
  return ship;
}
function updWarship(u) {
  u.life--;
  const m = G.uMap.get(u.foe);
  if (!m || m.dead || u.life <= 0) {
    const s = G.sMap.get(u.home);
    if (m && m.dead) for (const id of u.crew) { const p = G.uMap.get(id); if (p) { story(p, '⚓', `Came home from the sea, victorious.`); growTrait(p, 'brave', 0.15, 'after battling a sea monster'); } }
    if (s) { const w = coastWater(s.x, s.y, 4); if (w >= 0) { const [x, y] = tilePos(w); if (Math.hypot(x - u.x, y - u.y) > 1) { moveToward(u, x, y, 0.3); return; } } }
    killUnit(u); return;
  }
  const d = Math.hypot(m.x - u.x, m.y - u.y);
  if (d > 2.2) {
    const nx = u.x + (m.x - u.x) / d * 0.3, ny = u.y + (m.y - u.y) / d * 0.3;
    const ni = idx(clamp(Math.floor(nx), 0, G.W - 1), clamp(Math.floor(ny), 0, G.H - 1));
    if (navigable(ni)) { u.x = nx; u.y = ny; } else { u.x += rand(-0.3, 0.3); u.y += rand(-0.3, 0.3); const ci = uTile(u); if (ci < 0 || !navigable(ci)) { u.x = u.px; u.y = u.py; } }
  } else if (u.cd-- <= 0) {
    u.cd = 6;
    fxShot(u.x, u.y - 0.2, m.x, m.y - 0.2, u.era);
    damageMonster(m, 30 + u.era * 12, `the warship crew of ${(G.sMap.get(u.home) || { name: 'a coastal town' }).name}`);
  }
}
/* ---------- monarchs: every reign has its own character ---------- */
const REIGN_STYLES = {
  generous: { n: 'Generous', d: 'Shares the treasury with the poor. The people love them.', happy: 0.06, tax: 0.08, share: 'poor' },
  builder: { n: 'Builder', d: 'Pours taxes into roads, homes and monuments.', happy: 0.02, tax: 0.12, share: 'build' },
  scholar: { n: 'Learned', d: 'Funds schools and scribes. Knowledge flourishes.', happy: 0.02, tax: 0.1, share: 'learn' },
  warlord: { n: 'Warlord', d: 'Arms every able body. Neighbors grow nervous.', happy: -0.02, tax: 0.14, share: 'army' },
  greedy: { n: 'Greedy', d: 'Taxes heavily and fills the pockets of the court. The rich get richer.', happy: -0.08, tax: 0.3, share: 'court' },
  feaster: { n: 'Merry', d: 'Throws endless feasts. Fun for everyone, ruinous for the treasury.', happy: 0.05, tax: 0.12, share: 'feast' },
  pious: { n: 'Pious', d: 'Builds temples and leads prayers. The faithful rejoice.', happy: 0.02, tax: 0.1, share: 'faith' },
  paranoid: { n: 'Suspicious', d: 'Spies everywhere. Plots are found early, and so are innocent people.', happy: -0.04, tax: 0.12, share: 'spies' },
  lazy: { n: 'Idle', d: 'Mostly naps. The realm runs itself, more or less.', happy: 0, tax: 0.05, share: 'none' },
  just: { n: 'Just', d: 'Settles disputes fairly and keeps the courts honest.', happy: 0.05, tax: 0.1, share: 'poor' },
};
function makeReign(k, p) {
  const t = p.traits;
  const w = [];
  const add = (s, n) => w.push([s, n]);
  add('lazy', 1); add('builder', 1 + (t.includes('builder') ? 6 : 0) + (t.includes('crafter') ? 3 : 0));
  add('generous', 1 + (t.includes('kind') ? 5 : 0) + (p.pers ? (1 - p.pers.greed) * 2 : 0));
  add('greedy', 0.5 + (t.includes('greedy') ? 7 : 0) + (p.pers ? p.pers.greed * 3 : 0));
  add('scholar', 0.5 + (t.includes('wise') || t.includes('genius') || t.includes('learned') ? 6 : 0));
  add('warlord', 0.5 + (t.includes('warlike') || t.includes('bloodthirsty') || t.includes('veteran') ? 6 : 0));
  add('feaster', 0.5 + (p.pers && p.pers.humor > 0.7 ? 4 : 0) + (t.includes('charismatic') ? 2 : 0));
  add('pious', 0.5 + (t.includes('pious') ? 6 : 0));
  add('paranoid', 0.3 + (t.includes('paranoid') ? 7 : 0));
  add('just', 0.5 + (t.includes('just') ? 7 : 0));
  const style = wpick(w.map(x => x[0]), w.map(x => x[1]));
  k.reign = { style, y: year(), court: [], decrees: 0 };
  if (k.treasury === undefined) k.treasury = 0;
  // the new ruler's inner circle: family and closest friends
  const court = [];
  for (const id of [p.lover, p.friend, p.mom, p.dad]) { const q = G.uMap.get(id); if (q && !q.dead) court.push(q.id); }
  for (const s2 of (G.sMap.get(k.capital) || { people: [] }).people) if (court.length < 6 && (s2.mom === p.id || s2.dad === p.id || (p.rel && p.rel[s2.id] && p.rel[s2.id].o > 50))) court.push(s2.id);
  k.reign.court = [...new Set(court)];
  story(p, '👑', `Began a reign that people would call ${REIGN_STYLES[style].n.toLowerCase()}.`);
}
const KING_DECREES = {
  generous: ['opened the royal granaries to every hungry family', 'paid off the debts of every widow in the realm', 'gave every newborn a silver spoon. Literally.'],
  builder: ['ordered a new road built through the hills', 'commissioned a bridge nobody asked for, which everyone now uses', 'decreed that every town must have a proper well'],
  scholar: ['founded a school for children of every class', 'paid scribes to copy every book in the realm', 'invited the cleverest minds to court for a year of arguing'],
  warlord: ['ordered every adult to drill with a spear on rest days', 'melted the church bells into spearheads', 'held a parade of soldiers that lasted three days'],
  greedy: ['raised the bread tax, again', 'built a golden bathtub with the harvest money', 'gave the best farmland to members of the court', 'taxed windows. Then doors. Then sneezing.'],
  feaster: ['threw a feast that lasted a fortnight', 'declared a new holiday for no reason at all', 'held a drinking contest and won it, possibly by cheating'],
  pious: ['built a temple on the highest hill', 'declared a year of fasting and prayer', 'had the realm\'s founding blessed in a three-day ceremony'],
  paranoid: ['had the palace guards replaced, twice', 'banned whispering in the capital', 'ordered spies into every tavern'],
  lazy: ['decreed that nothing should be decreed for a while', 'slept through an entire council meeting', 'appointed a goat as royal advisor. The goat did fine.'],
  just: ['heard the complaints of the poor in person every new moon', 'freed every prisoner held without trial', 'wrote down the laws so anyone could read them'],
};
// every year a ruler collects, spends and decrees; greedy courts get rich while the people don't
function reignYear(k, p) {
  if (!k.reign) makeReign(k, p);
  const R2 = REIGN_STYLES[k.reign.style] || REIGN_STYLES.lazy;
  const gap = law('wealthGap', 1);
  const towns = k.sids.map(id => G.sMap.get(id)).filter(Boolean);
  let taken = 0;
  const currency = !!k.currency;
  for (const s of towns) {
    s.happy = clamp(s.happy + R2.happy * 0.2, 0, 1);
    if (!currency) continue;
    const tax = R2.tax * (k.reign.style === 'greedy' ? gap : 1);
    for (const v of s.people) if (v.coins > 0 && v.id !== p.id && k.reign.court.indexOf(v.id) < 0) { const t = Math.floor(v.coins * tax); v.coins -= t; taken += t; }
  }
  k.treasury = (k.treasury || 0) + taken;
  // where the money goes
  const cap = G.sMap.get(k.capital);
  if (currency && k.treasury > 10) {
    const spend = Math.floor(k.treasury * 0.6);
    k.treasury -= spend;
    switch (R2.share) {
      case 'court': { const court = [p.id].concat(k.reign.court).map(id => G.uMap.get(id)).filter(Boolean); for (const c of court) c.coins = (c.coins || 0) + Math.floor(spend / court.length); break; }
      case 'poor': { const poor = [].concat(...towns.map(s => s.people)).filter(v => (v.coins || 0) < 5).slice(0, 60); for (const v of poor) { v.coins = (v.coins || 0) + Math.max(1, Math.floor(spend / Math.max(1, poor.length))); if (chance(0.05)) remember(v, 10, `${who(p)} gave us money. A ruler who gives money! Mark the calendar.`); } break; }
      case 'build': if (cap) { cap.wood += spend * 0.5; cap.stone += spend * 0.5; } break;
      case 'learn': k.sci = (k.sci || 0) + spend * 0.8; break;
      case 'army': for (const s of towns) for (const v of s.people) if (v.job === 'warrior' && chance(0.2)) gainSkill(v, 'warrior', 0.5); break;
      case 'feast': for (const s of towns) s.happy = clamp(s.happy + 0.04, 0, 1); break;
      case 'faith': for (const s of towns) s.faith = (s.faith || 0) + spend * 0.2; break;
      default: p.coins = (p.coins || 0) + Math.floor(spend * 0.3); k.treasury += spend - Math.floor(spend * 0.3);
    }
  }
  // the court grows fat under greedy rulers
  if (k.reign.style === 'greedy') for (const id of k.reign.court) { const c = G.uMap.get(id); if (c && chance(0.15)) { story(c, '🪙', `Grew rich at court while ${who(p)} taxed the realm.`); } }
  // royal decrees, memorable ones
  if (chance(0.18)) {
    const d = pick(KING_DECREES[k.reign.style] || KING_DECREES.lazy);
    k.reign.decrees++;
    story(p, '📜', `As ruler, ${d}.`);
    annal(k, 'ruler', `${whoF(p)} ${d}.`);
    if (k.pop > 60 && chance(0.4)) addNews('ruler', 'Royal decree', `${rk(k)}: ${whoF(p)} ${d}.`, k.cx, k.cy, 1);
    for (const s of towns.slice(0, 3)) for (const v of s.people.slice(0, 20)) if (chance(0.1)) remember(v, k.reign.style === 'greedy' || k.reign.style === 'paranoid' ? -8 : 6, k.reign.style === 'greedy' ? `${who(p)} ${d}. Of course they did.` : `Did you hear? ${who(p)} ${d}.`);
  }
  // how the people feel about it
  if (k.reign.style === 'greedy' && chance(0.12 * gap)) for (const s of towns) for (const v of s.people) if (chance(0.15)) bond(v, p, -12);
  if ((k.reign.style === 'generous' || k.reign.style === 'just') && chance(0.12)) for (const s of towns) for (const v of s.people) if (chance(0.15)) bond(v, p, 10);
}
function wealthGini(k) {
  const c = []; for (const id of k.sids) { const s = G.sMap.get(id); if (s) for (const v of s.people) if (isAdult(v)) c.push(v.coins || 0); }
  if (c.length < 4) return null;
  c.sort((a, b) => b - a);
  const tot = c.reduce((a, b) => a + b, 0) || 1;
  const top = c.slice(0, Math.max(1, Math.ceil(c.length * 0.1))).reduce((a, b) => a + b, 0);
  return Math.round(top / tot * 100);
}

/* ---------- elections: campaigns, persuasion and the occasional live goat ---------- */
const CAMPAIGN_ANTICS = [
  { t: 'promised a goat in every home', w: v => 1 }, { t: 'kissed every baby in the market, then several goats by mistake', w: v => 0.8 },
  { t: 'gave a speech so long that two voters got married during it', w: v => 1 }, { t: 'challenged {rival} to a public turnip-throwing duel', w: v => 1.2 },
  { t: 'claimed to have been endorsed by a passing dragon', w: v => 0.9 }, { t: 'handed out free {drink} at every crossroads', w: v => 1.1 },
  { t: 'spread a rumor that {rival} is three raccoons in a long coat', w: v => 1 }, { t: 'promised to abolish Mondays', w: v => 0.9 },
  { t: 'won a staring contest with a bull in front of a huge crowd', w: v => 1 }, { t: 'staged their own assassination attempt. It went slightly too well', w: v => 0.7 },
  { t: 'wrote a campaign song that nobody can get out of their heads', w: v => 1.1 }, { t: 'went door to door, all of them, twice', w: v => 1.2 },
  { t: 'debated {rival} in the square; it ended in a mud fight', w: v => 1 }, { t: 'paid a choir of children to follow {rival} around singing about their bad breath', w: v => 0.8 },
  { t: 'promised lower taxes, higher walls and softer bread', w: v => 1.2 }, { t: 'bribed voters with coins in sealed envelopes', w: v => 0.9, bribe: 1 },
  { t: 'rode into town on a horse painted gold', w: v => 1 }, { t: 'swore an oath on their grandmother\'s soup to never lie again', w: v => 1 },
];
function eligible(p, k) { return p && !p.dead && isAdult(p) && !p.grp && p.kid === k.id && ageY(p) < 75 && p.pers; }
function campaignYear(k, ruler) {
  if (!k.nextElection) k.nextElection = year() + randi(6, 10);
  const left = k.nextElection - year();
  // the race begins two years before the vote
  if (left <= 2 && !k.campaign) {
    const pool = [];
    for (const id of k.sids) { const s = G.sMap.get(id); if (s) for (const v of s.people) if (eligible(v, k)) pool.push(v); }
    const appeal = v => respectOf(v) + (v.traits.includes('charismatic') ? 25 : 0) + (v.traits.includes('silver') ? 20 : 0) + (v.pers.ambition * 40) + (v.esteem || 50) * 0.2;
    const cands = pool.sort((a, b) => appeal(b) - appeal(a)).slice(0, 6).filter(v => v.pers.ambition > 0.35 || v.traits.includes('charismatic'));
    const run = shuffle(cands).slice(0, randi(2, 4));
    if (eligible(ruler, k) && run.indexOf(ruler) < 0 && chance(0.7)) run.unshift(ruler);
    if (run.length < 2) { k.nextElection = year() + randi(5, 9); return; }
    k.campaign = { y: year(), cands: run.map(c => ({ id: c.id, name: c.name, mo: 0, acts: [] })) };
    for (const c of run) { story(c, '🗳️', `Announced they would run to lead ${rk(k)}${c === ruler ? ' again' : ''}.`); remember(c, 8, 'I am running. I hope I am fast.'); }
    addNews('elect', 'The race is on', `${listJoin(run.map(c => whoF(c)))} will compete to lead ${rk(k)} in Year ${k.nextElection}.`, k.cx, k.cy, 2);
    return;
  }
  if (!k.campaign) return;
  const C = k.campaign;
  C.cands = C.cands.filter(c => eligible(G.uMap.get(c.id), k));
  if (C.cands.length < 2) { k.campaign = null; k.nextElection = year() + randi(4, 8); return; }
  // campaign antics: some dignified, most not
  for (const c of C.cands) {
    const p = G.uMap.get(c.id);
    const rival = G.uMap.get(pick(C.cands.filter(x => x !== c)).id);
    for (let n = 0; n < (p.pers.ambition > 0.7 ? 2 : 1); n++) {
      if (!c.used) c.used = [];
      const a = wpick(CAMPAIGN_ANTICS, CAMPAIGN_ANTICS.map(x => c.used.includes(x.t) ? 0.0001 : x.w(p) * (x.bribe ? p.pers.greed * 2 : 1)));
      c.used.push(a.t);
      const line = fillLine(a.t, p, { rival: who(rival) });
      const persuade = (p.traits.includes('silver') ? 1.5 : 1) * (p.traits.includes('charismatic') ? 1.4 : 1) * (0.6 + p.pers.humor * 0.6) * rand(0.5, 1.5);
      c.mo += persuade * (a.bribe ? 1.4 : 1);
      c.acts.push(line);
      story(p, '📣', `On the campaign trail, ${line}.`);
      if (a.bribe && chance(0.35)) { c.mo -= 3; story(p, '📰', 'Was caught bribing voters. Denied everything. Badly.'); addNews('elect', 'Campaign scandal', `${whoF(p)} was caught bribing voters in ${rk(k)}.`, k.cx, k.cy, 2); }
      if (/{rival}|raccoons|choir|turnip|mud fight/.test(a.t) && rival) { bond(rival, p, -20); bond(p, rival, -10); }
      if (chance(0.25)) addNews('elect', 'On the campaign trail', `${whoF(p)} ${line}.`, k.cx, k.cy, 1);
    }
  }
  if (year() < k.nextElection) return;
  // election day: every voter weighs who they like, who they trust and who made them laugh
  const votes = new Map(C.cands.map(c => [c.id, 0]));
  let voters = 0;
  for (const id of k.sids) {
    const s = G.sMap.get(id); if (!s) continue;
    const ppl = s.people.length > 80 ? shuffle(s.people.slice()).slice(0, 80) : s.people;
    const scale = s.people.length / Math.max(1, ppl.length);
    for (const v of ppl) {
      if (!isAdult(v) || !v.pers) continue;
      let best = null, bs = -1e9;
      for (const c of C.cands) {
        const p = G.uMap.get(c.id); if (!p) continue;
        let sc = opinion(v, p) * 0.6 + compat(v, p) * 12 + c.mo * 4 + respectOf(p) * 0.25 + rand(-18, 18);
        if (p.id === ruler.id) sc += (s.happy - 0.5) * 40;
        if (v.lover === p.id || related(v, p)) sc += 50;
        if (v.foes && v.foes.indexOf(p.id) >= 0) sc -= 80;
        if (sc > bs) { bs = sc; best = c; }
      }
      if (best) { votes.set(best.id, votes.get(best.id) + scale); voters += scale; }
    }
  }
  const tally = C.cands.map(c => ({ c, v: Math.round(votes.get(c.id)) })).sort((a, b) => b.v - a.v);
  const win = tally[0], second = tally[1];
  const winner = G.uMap.get(win.c.id);
  const pct = Math.round(win.v / Math.max(1, voters) * 100);
  const margin = (win.v - second.v) / Math.max(1, voters);
  const how = margin > 0.35 ? 'in a landslide' : margin < 0.04 ? 'by a handful of votes' : 'comfortably';
  if (!k.elections) k.elections = [];
  k.elections.push({ y: year(), res: tally.map(t => ({ id: t.c.id, name: t.c.name, v: t.v })), acts: C.cands.map(c => ({ id: c.id, acts: c.acts.slice(-3) })) });
  if (k.elections.length > 30) k.elections.shift();
  k.campaign = null;
  if (winner && winner.id !== ruler.id) crown(k, winner, false); else if (winner) { k.nextElection = year() + randi(6, 10); story(winner, '🗳️', `Was re-elected ${how} with ${pct}% of the vote.`); }
  if (winner && winner.id !== ruler.id) story(winner, '🗳️', `Won the election ${how} with ${pct}% of the vote.`);
  for (const t of tally.slice(1)) {
    const l = G.uMap.get(t.c.id); if (!l) continue;
    const sore = l.pers.loyalty < 0.35 || l.pers.temper > 0.7;
    story(l, '🗳️', `Lost the election to ${who(winner)} with ${Math.round(t.v / Math.max(1, voters) * 100)}% of the vote. ${sore ? 'Refused to concede and demanded a recount of the goats.' : 'Conceded with a surprisingly gracious speech.'}`);
    esteem(l, -10); if (sore) { bond(l, winner, -30); remember(l, -20, `They stole that election. ${who(winner)} stole it.`); }
  }
  annal(k, 'ruler', `${whoF(winner)} won the election ${how} with ${pct}% of the vote${second ? `, defeating ${who(G.uMap.get(second.c.id) || { name: second.c.name })}` : ''}.`);
  addNews('elect', `${winner.name} wins ${how}`, `${rk(k)} has chosen ${whoF(winner)} (${pct}%) over ${listJoin(tally.slice(1).map(t => `${who(G.uMap.get(t.c.id) || { name: t.c.name })} (${Math.round(t.v / Math.max(1, voters) * 100)}%)`))}.`, k.cx, k.cy, 3);
}

/* ---------- gold: veins in the mountains, and the day it became money ---------- */
function ensureVeins() {
  if (G.vein && G.vein.length === G.W * G.H) return;
  G.vein = new Uint8Array(G.W * G.H);
  for (let i = 0; i < G.vein.length; i++) {
    const t = G.tile[i];
    if ((t === T.MOUNTAIN || t === T.HILLS || t === T.PEAK) && chance(t === T.HILLS ? 0.006 : 0.012)) {
      const x0 = i % G.W, y0 = (i / G.W) | 0;
      for (let n = randi(2, 6), x = x0, y = y0; n > 0; n--) {
        if (inb(x, y)) { const j = idx(x, y); if (G.tile[j] === T.MOUNTAIN || G.tile[j] === T.HILLS || G.tile[j] === T.PEAK) G.vein[j] = randi(1, 3); }
        x += randi(-1, 1); y += randi(-1, 1);
      }
    }
  }
}
const COIN_NAMES = ['suns', 'marks', 'crowns', 'shells', 'pips', 'nuggets', 'glints', 'ducks', 'roundies', 'chips', 'bits', 'moons'];
const GOLD_REASONS = [
  'a toddler refused to give up a shiny nugget, and the elders argued about it for a week until they agreed it was worth something',
  'the chief\'s spouse wore a nugget as a necklace, and suddenly everyone wanted one',
  'a drunk traded a lump of it for a goat, and the goat\'s owner would not stop bragging about the deal',
  'the priests declared it was crumbs fallen from the sun',
  'it was the only thing the floods could not wash away or rot',
  'it was too soft to make tools from, so it had to be good for something else',
  'a scribe needed something to count with that nobody could eat',
  'two families settled a blood feud by trading it instead of punches',
  'a wandering trickster swore it was magic. It was not, but by then it was too late',
  'someone noticed it never rusted, even in the swamp',
  'a hungry hunter traded a nugget for a whole roasted boar, and everyone saw it happen',
  'the children made it into prizes for games, and the adults got jealous',
  'a fortune teller announced that whoever held the most of it would be happiest. People believed her.',
];
function currencyYear(k) {
  if (k.currency || !law('gold', true)) return;
  let gold = 0; for (const id of k.sids) { const s = G.sMap.get(id); if (s) gold += s.gold; }
  // currency also spreads to trade partners who already use it
  let teacher = null; for (const tid of k.trade) { const o = G.kMap.get(tid); if (o && o.currency) { teacher = o; break; } }
  if (gold < 12 && !(teacher && chance(0.25))) return;
  const s = G.sMap.get(k.capital);
  const finder = s ? (s.people.find(p => p.job === 'miner') || s.people.find(isAdult)) : null;
  const coin = teacher && chance(0.6) ? teacher.currency.coin : pick(COIN_NAMES);
  const why = teacher ? `traders from ${rk(teacher)} kept asking to be paid in it, and refusing turnips` : pick(GOLD_REASONS.filter(r => !(G.goldReasons || []).includes(r))) || pick(GOLD_REASONS);
  if (!G.goldReasons) G.goldReasons = []; G.goldReasons.push(why);
  k.currency = { y: year(), why, coin, by: finder ? finder.id : 0 };
  const text = `${rk(k)} decided that gold had value because ${why}. They called their coins "${coin}".`;
  annal(k, 'gold', text);
  addNews('gold', 'Gold becomes money', text, k.cx, k.cy, 3);
  if (finder) { story(finder, '🪙', `Was there the day ${kName(k)} decided gold was money, because ${why}.`); finder.notable = true; }
  // first wages: the treasury pays everyone a little to get things going
  for (const id of k.sids) { const t = G.sMap.get(id); if (t) for (const p of t.people) if (isAdult(p)) p.coins = (p.coins || 0) + randi(1, 4); }
}
// wages from the town's gold, once money exists
function wagesYear(s, k) {
  if (!k.currency || s.gold < 1) return;
  const workers = s.people.filter(p => isAdult(p) && p.job !== 'child' && !p.grp);
  if (!workers.length) return;
  const pay = Math.min(s.gold * 0.5, workers.length * 3);
  s.gold -= pay;
  const each = pay / workers.length;
  for (const p of workers) p.coins = (p.coins || 0) + Math.floor(each * (0.5 + skillMult(p) * 0.6) + (chance(each % 1) ? 1 : 0));
}

/* ---------- workplaces and expeditions beyond the borders ---------- */
const WORK_BLD = { warrior: BT.BARRACKS, scholar: BT.SCHOOL, merchant: BT.MARKET, builder: BT.WORKSHOP, woodcutter: BT.LUMBER, miner: BT.MINE, priest: BT.TEMPLE };
const EXPED = { hunter: 1, woodcutter: 1, miner: 1, gatherer: 1 };
function bldTile(s, type) {
  if (!s.cnt[type]) return -1;
  for (let t = 0; t < 8; t++) { const i = s.tiles[randi(0, s.tiles.length - 1)]; if (G.bType[i] === type && G.bOwn[i] === s.id) return i; }
  for (const i of s.tiles) if (G.bType[i] === type && G.bOwn[i] === s.id) return i;
  return -1;
}
function expeditionSpot(u, s, k) {
  const want = u.job === 'woodcutter' ? (j => BIOMES[G.tile[j]].tree) : u.job === 'miner' ? (j => G.vein && G.vein[j] || G.tile[j] === T.HILLS) : u.job === 'hunter' ? (j => walkable(j) && (G.tile[j] === T.GRASS || G.tile[j] === T.SAVANNA || G.tile[j] === T.FOREST || G.tile[j] === T.TAIGA)) : (j => walkable(j) && BIOMES[G.tile[j]].food > 0.7);
  const r0 = (s.radius || 3) + 2, r1 = r0 + 9;
  const land = G.landId[idx(s.x, s.y)];
  for (let t = 0; t < 14; t++) {
    const a = rand(0, TAU), d = rand(r0, r1);
    const x = Math.floor(s.x + Math.cos(a) * d), y = Math.floor(s.y + Math.sin(a) * d);
    if (!inb(x, y)) continue;
    const j = idx(x, y);
    if (G.landId[j] !== land || !walkable(j) || !want(j)) continue;
    const own = G.ownS[j] >= 0 ? G.sMap.get(G.ownS[j]) : null;
    if (own && own.kid === k.id) continue;
    return j;
  }
  return -1;
}
// a work trip into land another realm owns (or wants) can start a quarrel
function trespass(u, s, k, j) {
  const own = G.ownS[j] >= 0 ? G.sMap.get(G.ownS[j]) : null;
  const what = u.job === 'miner' ? (G.vein && G.vein[j] ? 'gold vein' : 'quarry') : u.job === 'woodcutter' ? 'forest' : u.job === 'hunter' ? 'hunting grounds' : 'foraging grounds';
  if (!own || !law('borderWars', true)) {
    if (!k.claims) k.claims = {};
    const key = (j / 64) | 0; k.claims[key] = (k.claims[key] || 0) + 1;
    // two realms working the same wild land
    for (const o of G.kingdoms) if (o !== k && o.claims && o.claims[key] >= 3 && k.claims[key] === 3 && law('borderWars', true)) {
      k.grudge.set(o.id, (k.grudge.get(o.id) || 0) + 12); o.grudge.set(k.id, (o.grudge.get(k.id) || 0) + 12);
      annal(k, 'war', `Quarreled with ${rk(o)} over the ${what} beyond the border.`); annal(o, 'war', `Quarreled with ${rk(k)} over the ${what} beyond the border.`);
      addNews('war', 'Border dispute', `${rk(k)} and ${rk(o)} both claim the same ${what}. Tempers are rising.`, j % G.W, (j / G.W) | 0, 2);
    }
    return;
  }
  const ok = G.kMap.get(own.kid); if (!ok || ok === k) return;
  ok.grudge.set(k.id, (ok.grudge.get(k.id) || 0) + 3);
  if (chance(0.15)) {
    story(u, '🚧', `Was caught taking from the ${what} of ${who(own)} in ${rk(ok)}.`);
    annal(ok, 'war', `Folk from ${rk(k)} were caught poaching from the ${what} near ${who(own)}.`);
    const guard = own.people.find(p => p.job === 'warrior' && !p.grp);
    if (guard && chance(0.4)) { story(guard, '🛡️', `Chased ${who(u)} of ${rk(k)} off the ${what} near ${who(own)}.`); damagePerson(u, guard.atk * 2, guard); }
    if (chance(0.25)) addNews('war', 'Poachers!', `Workers from ${rk(k)} were caught on the ${what} of ${rk(ok)}.`, own.x, own.y, 1);
  }
}

/* ---------- books, scribes and what survives the copying ---------- */
const BOOK_TOPIC = {
  farmer: ['On the Patience of Seeds', 'Soil, and What It Wants', 'The Turnip Almanac'], hunter: ['Tracks and Their Meanings', 'The Quiet Step', 'Beasts I Have Known'],
  fisher: ['The Moods of Fish', 'Nets, Knots and Tides'], woodcutter: ['The Grain of Things', 'Felling Without Dying'], miner: ['What the Mountain Hides', 'Veins of Gold'],
  builder: ['Walls That Stay Up', 'The Honest Beam'], warrior: ['The Way of the Shield', 'On Not Dying in Battle'], scholar: ['Questions Worth Asking', 'A Count of Everything'],
  priest: ['Prayers for Hard Years', 'The Lights in the Sky'], merchant: ['The Fair Price', 'Coins and Their Habits'], gatherer: ['Berries Safe and Otherwise'],
  leader: ['How to Rule Without Being Murdered', 'Letters to My Heir'], elder: ['Things I Wish I Had Known', 'The Long Memory']
};
const DRIFT = [[/Patience/, 'Impatience'], [/Seeds/, 'Weeds'], [/Turnip/, 'Turban'], [/Beasts/, 'Feasts'], [/Fish/, 'Wish'], [/Nets/, 'Bets'], [/Grain/, 'Rain'], [/Dying/, 'Flying'], [/Mountain/, 'Fountain'], [/Gold/, 'Mold'], [/Walls/, 'Waltz'], [/Shield/, 'Field'], [/Questions/, 'Quests'], [/Count/, 'Countess'], [/Prayers/, 'Players'], [/Coins/, 'Loins'], [/Berries/, 'Buries'], [/Murdered/, 'Mothered'], [/Heir/, 'Hair'], [/Memory/, 'Melody'], [/Fair/, 'Fairy'], [/Tracks/, 'Snacks'], [/Soil/, 'Oil'], [/Honest/, 'Hottest']];
function writeLegacyBook(p, s, k) {
  if (!law('books', true) || k.era < 1) return;
  if (!G.books) G.books = [];
  const topic = JOBS[p.job] && BOOK_TOPIC[p.job] ? p.job : (bestSkill(p) ? bestSkill(p)[0] : 'elder');
  const title = pick(BOOK_TOPIC[topic] || BOOK_TOPIC.elder);
  // fame isn't the same as being a good teacher
  const bs = bestSkill(p);
  const quality = clamp((bs ? bs[1] / 6 : 0.2) * 0.5 + (p.traits.includes('learned') ? 0.3 : 0) + (p.traits.includes('wise') ? 0.15 : 0) + (p.traits.includes('bright') ? 0.1 : 0) - (p.traits.includes('dull') ? 0.25 : 0) + rand(-0.15, 0.15), 0.05, 1);
  const literate = k.era >= 2 && chance(0.6);
  const scribe = !literate ? (s.people.find(q => q.job === 'scholar' && q !== p) || null) : null;
  const b = { id: G.nid++, title, orig: title, author: p.id, aname: whoF(p), scribe: scribe ? scribe.id : 0, city: s.id, cname: s.name, kid: k.id, topic, quality, copies: 1 + Math.round(respectOf(p) / 25), readers: 0, y: year(), gen: 0, lost: false, hist: [] };
  b.hist.push({ y: year(), t: scribe ? `Dictated by ${whoF(p)} to the scribe ${who(scribe)} in ${s.name}.` : `Written by ${whoF(p)} in ${s.name}.` });
  G.books.push(b); if (G.books.length > 600) G.books.splice(0, 100);
  p.books = (p.books || 0) + 1;
  story(p, '📖', scribe ? `Dictated their life's knowledge to ${who(scribe)}, who wrote it down as "${title}".` : `Wrote down their life's knowledge in a book: "${title}".`);
  if (scribe) story(scribe, '📜', `Wrote down "${title}" as ${who(p)} dictated it. Their hand still aches.`);
  if (respectOf(p) > 80 || p.great) addNews('book', 'A new book', `${whoF(p)} of ${who(s)} has written "${title}".`, s.x, s.y, 1);
}
function booksYear(k) {
  if (!G.books || !law('books', true)) return;
  for (const b of G.books) {
    if (b.lost || b.kid !== k.id) continue;
    // readers learn (or are misled)
    const s = G.sMap.get(b.city) || G.sMap.get(k.capital);
    if (s && k.era >= 2) for (let n = 0; n < Math.min(4, b.copies); n++) {
      const r = pick(s.people); if (!r || !isAdult(r) || !r.pers || r.pers.curiosity < 0.35) continue;
      b.readers++;
      if (b.quality > 0.45) { if (!r.skill) r.skill = {}; r.skill[b.topic] = (r.skill[b.topic] || 0) + b.quality * 1.5; learn(r, 'job:' + b.topic, null); if (chance(0.08)) story(r, '📖', `Learned a great deal from "${b.title}" by ${b.aname}.`); }
      else if (chance(0.12)) story(r, '📖', `Read "${b.title}" by ${b.aname} and came away believing ${pick(['fish are a kind of bird', 'the moon is a very distant cheese', 'you can plant soup', 'hammers work better if you apologize to them', 'goats can read'])}. Was wrong.`);
    }
    // every generation the book is copied, or not
    if (year() - b.y - b.gen * 25 >= 25) {
      b.gen++;
      const popular = b.readers > 6 || b.copies > 3;
      b.copies = Math.max(0, b.copies + (popular ? randi(0, 3) : -randi(1, 2)));
      b.readers = 0;
      if (b.copies <= 0) { b.lost = true; b.hist.push({ y: year(), t: 'The last copy crumbled, unread. The book was forgotten.' }); annal(k, 'book', `"${b.title}" by ${b.aname} was lost; nobody had copied it in a generation.`); continue; }
      if (chance(0.35)) {
        const d = DRIFT.find(([re]) => re.test(b.title));
        if (d) { const old = b.title; b.title = b.title.replace(d[0], d[1]); b.quality = clamp(b.quality - 0.12, 0.05, 1); b.hist.push({ y: year(), t: `A careless copyist turned "${old}" into "${b.title}". Some of the advice no longer makes sense.` }); }
        else { b.quality = clamp(b.quality - 0.08, 0.05, 1); b.hist.push({ y: year(), t: 'A copyist "improved" a few passages. They were not improvements.' }); }
      } else if (popular) b.hist.push({ y: year(), t: `Copied again, ${b.gen} generation${b.gen > 1 ? 's' : ''} after it was written. ${b.copies} copies survive.` });
      // a book may travel to a trading partner and be translated
      for (const tid of k.trade) { const o = G.kMap.get(tid); if (o && popular && chance(0.2) && o.lang !== k.lang) { const cpy = Object.assign({}, b, { id: G.nid++, kid: o.id, city: o.capital, copies: 1, readers: 0, gen: 0, y: year(), title: `${b.title} (as translated in ${o.base})`, quality: clamp(b.quality - rand(0.05, 0.3), 0.05, 1), hist: [{ y: year(), t: `Translated from the writings of ${b.aname} by scholars of ${kName(o)}. Something was lost on the way.` }] }); G.books.push(cpy); annal(o, 'book', `Scholars translated "${b.orig}" by ${b.aname}, brought by traders from ${rk(k)}.`); break; } }
    }
  }
}

/* ---------- inventions: most fail, a few catch on and keep improving ---------- */
const INVENTION_LINES = [
  { kind: 'farm', names: ['a pointed digging stick', 'the ox-drawn plow', 'the iron plow', 'the seed drill', 'the steam tractor', 'the auto-harvester'], bonus: 'Farms yield more' },
  { kind: 'light', names: ['a torch that burns all night', 'the oil lamp', 'the lantern', 'the gas lamp', 'the light bulb', 'glow-panels'], bonus: 'Longer working days' },
  { kind: 'water', names: ['a hollow log for carrying water', 'the clay pipe', 'the water wheel', 'the hand pump', 'indoor plumbing', 'the water purifier'], bonus: 'Fewer sicknesses' },
  { kind: 'fish', names: ['a woven fish trap', 'the casting net', 'the fishing smack', 'the trawler', 'the fish-finding sonar'], bonus: 'More fish' },
  { kind: 'heal', names: ['a moss poultice', 'the bone-setting splint', 'the apothecary\'s cabinet', 'the vaccine', 'antibiotics', 'nano-medicine'], bonus: 'Fewer deaths from illness' },
  { kind: 'fun', names: ['a ball made of a pig\'s bladder', 'carved dice', 'the board game', 'playing cards', 'the radio', 'holo-games'], bonus: 'Happier villagers' },
  { kind: 'move', names: ['a sledge', 'the wheel', 'the cart', 'the carriage', 'the bicycle', 'the automobile', 'the hover-car'], bonus: 'Faster travel and trade' },
  { kind: 'talk', names: ['smoke signals', 'drum codes', 'message pigeons', 'the printing press', 'the telegraph', 'the telephone', 'the Network'], bonus: 'Ideas spread faster' },
  { kind: 'time', names: ['a stick that casts a shadow', 'the sundial', 'the water clock', 'the pendulum clock', 'the pocket watch', 'the atomic clock'], bonus: 'Everyone is a little more punctual' },
  { kind: 'home', names: ['a better thatched roof', 'mud bricks', 'fired bricks', 'glass windows', 'central heating', 'the smart home'], bonus: 'Homes hold more people' },
];
function inventionStage(line, era) { return clamp(Math.floor(era / 2), 0, line.names.length - 1); }
function tryInvent(p, s, k) {
  if (!law('inventions', true)) { story(p, '🛠️', `Invented ${pick(INVENTIONS)}. Nobody wanted it.`); return; }
  if (!G.inventions) G.inventions = [];
  const line = pick(INVENTION_LINES);
  if (G.inventions.some(v => v.kind === line.kind && v.kid === k.id && !v.dead)) { story(p, '🛠️', `Invented ${pick(INVENTIONS)}. Nobody wanted it.`); remember(p, 4, 'Genius is never appreciated in its own time.'); return; }
  const bs = bestSkill(p);
  const appeal = clamp(0.15 + p.pers.curiosity * 0.3 + (p.traits.includes('genius') ? 0.35 : 0) + (p.traits.includes('bright') ? 0.15 : 0) + (p.traits.includes('crafter') ? 0.15 : 0) + (bs ? bs[1] * 0.03 : 0) + rand(-0.2, 0.2), 0, 1);
  const st = inventionStage(line, k.era);
  if (appeal < 0.45) { story(p, '🛠️', `Invented ${line.names[st]}, but it ${pick(['fell apart the first time anyone used it', 'caught fire', 'was laughed out of the market', 'worked only on Tuesdays'])}. Gave up.`); remember(p, -6, 'Back to the drawing board. Or the drawing rock.'); return; }
  const v = { id: G.nid++, kind: line.kind, line: INVENTION_LINES.indexOf(line), stage: st, name: line.names[st], by: p.id, byName: whoF(p), kid: k.id, sid: s.id, y: year(), appeal, users: 1, hist: [{ y: year(), t: `Invented by ${whoF(p)} in ${s.name}.` }] };
  G.inventions.push(v);
  story(p, '💡', `Invented ${v.name}. People actually liked it!`); remember(p, 25, 'They like it! They actually like it!');
  p.notable = true; growTrait(p, 'crafter', 0.15, 'from tinkering');
  addNews('invent', 'A new invention', `${whoF(p)} of ${who(s)} has invented ${v.name}.`, s.x, s.y, 2);
  annal(k, 'invent', `${whoF(p)} invented ${v.name}.`);
}
function inventionsYear(k) {
  if (!G.inventions) return;
  for (const v of G.inventions) {
    if (v.kid !== k.id || v.dead) continue;
    // popular things spread from house to house, then across borders
    if (chance(v.appeal)) v.users = Math.min(k.pop, v.users + Math.ceil(v.users * v.appeal * 0.5) + 1);
    if (v.users > 20 && !v.famous) { v.famous = true; v.hist.push({ y: year(), t: `Now used in households all over ${kName(k)}.` }); if (!v.copy) addNews('invent', 'It\'s catching on', `${cap(v.name)} is now used all over ${rk(k)}.`, k.cx, k.cy, 1); }
    for (const tid of k.trade) { const o = G.kMap.get(tid); if (o && v.users > 15 && chance(0.05) && !G.inventions.some(w => w.kid === o.id && w.kind === v.kind)) { G.inventions.push(Object.assign({}, v, { id: G.nid++, kid: o.id, users: 2, famous: false, copy: true, hist: [{ y: year(), t: `Brought from ${kName(k)} by traders.` }] })); annal(o, 'invent', `Traders brought ${v.name} from ${rk(k)}.`); } }
    // when the realm advances, someone updates the old idea for the new age
    const line = INVENTION_LINES[v.line];
    const want = inventionStage(line, k.era);
    if (want > v.stage && v.users > 6 && chance(0.4)) {
      const cap2 = G.sMap.get(k.capital);
      const imp = cap2 ? cap2.people.filter(q => isAdult(q) && (q.job === 'scholar' || q.traits.includes('crafter') || q.traits.includes('genius'))).sort((a, b) => (b.pers ? b.pers.curiosity : 0) - (a.pers ? a.pers.curiosity : 0))[0] : null;
      const old = v.name; v.stage = want; v.name = line.names[want];
      const lineage = imp && (related(imp, findPerson(v.by) || {}) || legacyOf(findPerson(v.by) || { id: -1 }).total && findPerson(v.by) && isDescendant(imp, v.by));
      v.hist.push({ y: year(), t: `${imp ? who(imp) : 'Tinkerers'}${lineage ? `, a descendant of the original inventor,` : ''} improved ${old} into ${v.name}.` });
      if (imp) { story(imp, '💡', `Improved ${old} into ${v.name}${lineage ? ', just as their ancestor would have wanted' : ''}.`); imp.notable = true; }
      addNews('invent', 'Improved for a new age', `${imp ? whoF(imp) : 'Tinkerers'} of ${rk(k)} turned ${old} into ${v.name}.`, k.cx, k.cy, 2);
    }
  }
}
function isDescendant(p, ancestorId) {
  let f = [p], g = 0;
  while (f.length && g < 8) { const nx = []; for (const q of f) for (const id of [q.mom, q.dad]) { if (id === ancestorId) return true; const a = findPerson(id); if (a) nx.push(a); } f = nx; g++; }
  return false;
}
function inventionBonus(k, kind) {
  if (!G.inventions) return 1;
  const v = G.inventions.find(x => x.kid === k.id && x.kind === kind && !x.dead && x.users > 10);
  return v ? 1 + 0.05 + v.stage * 0.03 : 1;
}

/* ---------- the town and realm each year ---------- */
function townYear(s, k) {
  wagesYear(s, k);
  if (inventionBonus(k, 'fun') > 1) s.happy = clamp(s.happy + 0.01, 0, 1);
  // influential elders and masters leave writings behind
  for (const p of s.people) if (isAdult(p) && p.pers && !p.grp && (respectOf(p) >= 55 || p.traits.includes('learned') || p.traits.includes('wise')) && ageY(p) > 35 && !(p.books >= 2) && chance(0.003 + (p.traits.includes('learned') ? 0.012 : 0) + (p.great ? 0.02 : 0))) writeLegacyBook(p, s, k);
  if (s.cnt[BT.SCHOOL]) for (const c of s.people) if (c.job === 'child' && c.know && chance(0.2)) { const t = pick(s.people.filter(q => q.know && Object.keys(q.know).length)); if (t) { const ks = Object.keys(t.know); const key = pick(ks); if (!c.know[key]) c.know[key] = year(); } }
}
function realmYear(k) { currencyYear(k); booksYear(k); inventionsYear(k); }

// pull anyone who wandered into the water back to shore
function strandedCheck(u) {
  if (u.grp || u.st === 'aboard') return;
  const i = uTile(u); if (i < 0 || walkable(i)) return;
  const j = nearestTile(u.x, u.y, 5, walkable);
  if (j >= 0) { const [x, y] = tilePos(j); u.x = x; u.y = y; u.tx = x; u.ty = y; u.mv = false; if (u.st === 'fight') { u.st = 'idle'; u.foe = 0; } }
}
