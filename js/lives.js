'use strict';
/* ============================================================
   YAN BOX — lives: psyche, inner voice, life events, feuds, crimes,
   artifacts, mayors, migrants, plots & betrayals, realm sagas
   ============================================================ */

/* ---------- names & helpers ---------- */
const fullName = p => p ? p.name + (p.nick ? ' ' + p.nick : '') : 'someone';
function related(a, b) {
  if (!a || !b) return false;
  return a.id === b.mom || a.id === b.dad || b.id === a.mom || b.id === a.dad || (a.mom && a.mom === b.mom) || (a.dad && a.dad === b.dad);
}
function nickname(p, pool, force) {
  if (!p || (p.nick && !force)) return;
  p.nick = pick(NICK[pool]);
  p.notable = true;
  story(p, '🏷️', `Became known far and wide as ${who(p)} ${p.nick}.`);
}
function monsterList() {
  if (G._monsT !== G.tick || !G._mons) { G._mons = G.units.filter(u => u.kind === 'monster' && !u.dead); G._monsT = G.tick; }
  return G._mons;
}
function nearestMonsterName(p, r) {
  let best = null, bd = r * r;
  for (const u of monsterList()) if (!u.dead) { const d = (u.x - p.x) ** 2 + (u.y - p.y) ** 2; if (d < bd) { bd = d; best = u; } }
  return best;
}
function recentDead(p) {
  for (let i = (p.story || []).length - 1; i >= 0 && i > p.story.length - 12; i--) {
    const e = p.story[i]; if (e.dead && year() - e.y < 15) return e.dead;
  }
  return null;
}

/* ---------- psyche ---------- */
const FACETS = ['temper', 'humor', 'ambition', 'loyalty', 'faith', 'curiosity', 'greed'];
function makePsyche(p, parents) {
  p.pers = {};
  for (const f of FACETS) {
    const avg = parents.length ? parents.reduce((a, q) => a + (q.pers ? q.pers[f] : 0.5), 0) / parents.length : 0.5;
    p.pers[f] = clamp(lerp(Math.random(), avg, parents.length ? 0.45 : 0) + gauss() * 0.08, 0, 1);
  }
  const bump = (t, f, v) => { if (p.traits.indexOf(t) >= 0) p.pers[f] = clamp(p.pers[f] + v, 0, 1); };
  bump('ambitious', 'ambition', 0.35); bump('greedy', 'greed', 0.35); bump('pious', 'faith', 0.35); bump('cruel', 'temper', 0.3);
  bump('bloodthirsty', 'temper', 0.35); bump('peaceful', 'temper', -0.35); bump('paranoid', 'loyalty', -0.25); bump('genius', 'curiosity', 0.3); bump('just', 'loyalty', 0.2);
  p.hobby = pick(HOBBIES); p.likes = pick(LIKES);
  do { p.dislikes = pick(LIKES); } while (p.dislikes === p.likes);
  p.drink = pick(DRINKS);
  p.mind = []; p.mems = []; p.mood = 10; p.skill = {}; p.coins = 0; p.arts = [];
  initMind(p);
}
function remember(p, v, text) {
  if (!p || p.dead || p.kind !== 'person' || !p.mems) return;
  p.mems.push({ v, until: G.tick + Math.round(TPY * rand(1.5, 4)) });
  if (p.mems.length > 12) p.mems.shift();
  if (text) { const t = fillLine(text, p); if (!p.mind.some(m => m.t === t)) { p.mind.push({ y: year(), t, v }); if (p.mind.length > 8) p.mind.shift(); } }
  p.mood = computeMood(p);
}
function computeMood(p) {
  let m = 8;
  for (const e of p.mems) if (e.until > G.tick) m += e.v;
  if (p.traits.indexOf('beloved') >= 0) m += 6;
  if (p.traits.indexOf('mad') >= 0) m -= 6;
  if (p.traits.indexOf('lucky') >= 0) m += 3;
  if (p.lover) m += 6;
  if (p.friend) m += 4;
  if (p.pet) m += 4;
  if (p.sid < 0 && !p.grp) m -= 12;
  if (p.esteem !== undefined) m += p.esteem < 25 ? -8 : p.esteem > 75 ? 5 : 0;
  if (p.needs && p.needs.length > 2) m -= (p.needs.length - 2) * 3;
  return clamp(Math.round(m), -100, 100);
}
function moodLabel(m) {
  if (m >= 55) return ['Elated', '#9ff0b8']; if (m >= 28) return ['Happy', '#7fd18a']; if (m >= 6) return ['Content', '#c9d6a0'];
  if (m >= -15) return ['Grumpy', '#e9b95e']; if (m >= -45) return ['Miserable', '#f08a5a']; return ['Breaking down', '#e5534b'];
}
function skillLv(xp) { let l = 0; while (l < 6 && xp >= SKILL_XP[l + 1]) l++; return l; }
function gainSkill(p, job, amt) {
  if (!p.skill || !JOBS[job] || job === 'child' || job === 'elder' || job === 'leader' || job === 'settler' || job === 'nomad') return;
  const before = skillLv(p.skill[job] || 0);
  p.skill[job] = (p.skill[job] || 0) + amt * (0.6 + (p.pers ? p.pers.curiosity : 0.5) * 0.8) * law('skillPace', 1);
  const after = skillLv(p.skill[job]);
  if (after > before && after >= 4) {
    story(p, '🎓', `Became a ${SKILL_NAMES[after].toLowerCase()} ${JOBS[job].toLowerCase()}.`);
    remember(p, 12, after === 6 ? 'Legendary. They will carve my name into things.' : 'I am finally good at this. Took long enough.');
    if (after === 6) { p.notable = true; const s = G.sMap.get(p.sid); logEvent('life', `${esc(fullName(p))} of ${s ? sName(s) : 'the wilds'} became a legendary ${JOBS[job].toLowerCase()}.`, p.x, p.y, false); }
  }
}
function bestSkill(p) {
  let bj = null, bx = -1;
  for (const j in (p.skill || {})) if (p.skill[j] > bx) { bx = p.skill[j]; bj = j; }
  return bj ? [bj, skillLv(bx)] : null;
}
// a fumbling beginner gets three quarters of the work done; a legend gets nearly half again as much
function skillMult(p) { const x = p.skill && p.skill[p.job] ? skillLv(p.skill[p.job]) : 0; return 0.78 + x * 0.11; }

/* ---------- inner voice ---------- */
let ANIMAL_KEYS = null;
// fills {tokens} lazily: only the tokens a line actually uses are looked up
function fillLine(line, p, extra) {
  if (line.indexOf('{') < 0) return line;
  const k = G.kMap.get(p.kid);
  const nameOf = (id, d) => { const q = findPerson(id); return q ? who(q) : d; };
  const get = key => {
    if (extra && extra[key] !== undefined) return extra[key];
    switch (key) {
      case 'name': return p.name;
      case 'lover': return nameOf(p.lover, 'nobody');
      case 'friend': return nameOf(p.friend, 'my imaginary friend');
      case 'rival': return nameOf(p.rival, 'that one neighbor');
      case 'city': { const s = G.sMap.get(p.sid); return s ? s.name : 'the wilds'; }
      case 'ruler': return k ? nameOf(k.rulerId, 'the chief') : 'the chief';
      case 'realm': return k ? kName(k) : 'the wilds';
      case 'hobby': return p.hobby || 'napping';
      case 'like': return p.likes || 'soup';
      case 'dislike': return p.dislikes || 'mud';
      case 'animal': {
        if (!ANIMAL_KEYS) ANIMAL_KEYS = Object.keys(CREATURES).filter(c => CREATURES[c].cat === 'animal');
        // only animals that could actually live where this villager does
        const hs = G.sMap.get(p.sid); const tx2 = Math.floor(hs ? hs.x : p.x), ty2 = Math.floor(hs ? hs.y : p.y);
        const ti = inb(tx2, ty2) ? G.tile[idx(tx2, ty2)] : -1;
        const local = ti >= 0 ? ANIMAL_KEYS.filter(c => !CREATURES[c].bA || CREATURES[c].bA[ti]) : ANIMAL_KEYS;
        return CREATURES[pick(local.length ? local : ANIMAL_KEYS)].n.toLowerCase();
      }
      case 'weapon': return p.wpn ? p.wpn.n.toLowerCase() : 'stick';
      case 'drink': return p.drink || 'ale';
      case 'pet': return p.pet ? p.pet.n : 'my rock';
      case 'dead': return recentDead(p) || 'them';
      case 'kid': { if (p.kids) for (const o of G.units) if (o.kind === 'person' && !o.dead && (o.mom === p.id || o.dad === p.id)) return who(o); return 'the kids'; }
      case 'enemy': { if (k) for (const [eid] of k.wars) { const e = G.kMap.get(eid); if (e) return kName(e); } return 'the enemy'; }
      case 'monster': { const m = nearestMonsterName(p, 25); return m ? MONSTERS[m.type].n.toLowerCase() : 'beast'; }
      case 'god': { const r = k ? G.rMap.get(k.religion) : null; return r ? r.name.replace(/^(Faith|Cult|Order|Church|Way|Children|Covenant) of the /, '') : 'whoever is up there'; }
      case 'job': return JOBS[p.job] ? JOBS[p.job].toLowerCase() : 'person';
      case 'n': return String(ageY(p));
      case 'thing': return pick(LIKES);
    }
    return undefined;
  };
  return line.replace(/\{(\w+)\}/g, (m, key) => { const v = get(key); return v !== undefined ? v : m; });
}
function monologue(p) {
  if (p.dead) return fillLine(pick(GHOST_LINES), p);
  const s = G.sMap.get(p.sid), k = G.kMap.get(p.kid);
  const g = p.grp ? G.groups.get(p.grp) : null;
  const env = envOf(p);
  // sometimes they're still chewing on something that really happened to them
  const fresh = (p.mind || []).filter(m => year() - m.y <= 2 && (p.said || []).indexOf(m.t) < 0);
  if (fresh.length && chance(0.3)) return sayOnce(p, pick(fresh).t);
  const opts = [];
  const extra = {};
  const add = (pool, w) => { if (pool && pool.length) { const ok = pool.filter(l => envOK(l, env)); if (ok.length) opts.push([ok, w]); } };
  // where they live
  for (const e of env) add(ENV_THOUGHTS[e], 1.4);
  // what they need, and who they care about
  for (const n of (p.needs || [])) add(NEED_THOUGHTS[n], 3);
  const foe = (p.foes || []).map(id => G.uMap.get(id)).find(Boolean); if (foe) { extra.foe = who(foe); add(REL_THOUGHTS.foe, 2.5); }
  if (p.rel) { let cr = null, cv = 44; for (const id in p.rel) { const r = p.rel[id]; if (r.r > cv && +id !== p.lover) { const q = G.uMap.get(+id); if (q) { cv = r.r; cr = q; } } } if (cr) { extra.crush = who(cr); add(REL_THOUGHTS.crush, 3); } }
  if (p.affair) { const af = G.uMap.get(p.affair); if (af) { extra.affair = who(af); add(REL_THOUGHTS.affair, 4); } }
  if (p.mentor) { const m = G.uMap.get(p.mentor); if (m) { extra.mentor = who(m); add(REL_THOUGHTS.mentor, 2); } }
  if (p.students && p.students.length) { const st = G.uMap.get(pick(p.students)); if (st) { extra.student = who(st); add(REL_THOUGHTS.student, 1.5); } }
  if (p.homeEnv && p.likes && !envOK(p.likes, env)) { extra.homeLike = p.likes; add(REL_THOUGHTS.homesick, 3); }
  const recentLesson = Object.entries(p.know || {}).filter(([, y]) => year() - y <= 2).map(([kk]) => kk);
  if (recentLesson.length) { const [a2, b2] = pick(recentLesson).split(':'); extra.lesson = a2 === 'job' ? `how ${(JOBS[b2] || b2).toLowerCase()}s do it` : a2 === 'beast' ? `how to fight ${aAn(CREATURES[b2] ? CREATURES[b2].n.toLowerCase() : 'beast')}` : 'that'; add(REL_THOUGHTS.learned, 2); }
  extra.skilled = 'the old hands';
  if (s) { const sk = s.people.find(q => q !== p && bestSkill(q) && bestSkill(q)[1] >= 4); if (sk) extra.skilled = who(sk); }
  if (p.st === 'fight') add(THOUGHTS.fight, 12);
  if (p.st === 'flee') add(THOUGHTS.flee, 12);
  if (p.st === 'aboard') add(THOUGHTS.sea, 10);
  if (g && g.type === 'squad') add(g.mode === 'siege' ? THOUGHTS.siege : THOUGHTS.march, 8);
  if (g && (g.type === 'settlers' || g.type === 'band')) add(THOUGHTS.job[g.type === 'band' ? 'nomad' : 'settler'], 8);
  if (p.sid < 0 && !g) add(THOUGHTS.homeless, 8);
  if (s && s.foodS < s.pop * 0.3) add(THOUGHTS.hungry, 4);
  if (s && s.alarm > 0) add(THOUGHTS.danger, 5);
  if (s && s.plague) add(THOUGHTS.plague, 4);
  if (nearestMonsterName(p, 20)) add(THOUGHTS.monster, 5);
  if (p.plot) add(THOUGHTS.plotting, 5);
  if (k && k.rulerId === p.id) add(THOUGHTS.ruler, 4);
  if (p.lover) add(THOUGHTS.love, 2);
  if (p.rival) add(THOUGHTS.rival, 2);
  if (p.friend) add(THOUGHTS.friend, 1);
  if (recentDead(p)) add(THOUGHTS.grief, 3);
  if (p.pet) add(THOUGHTS.pet, 1.5);
  add(THOUGHTS.job[p.job], 4);
  add(THOUGHTS.idle, 2);
  add(THOUGHTS.hobby, 1.2); add(THOUGHTS.likes, 1); add(THOUGHTS.dislikes, 1);
  if (p.mood >= 30) add(THOUGHTS.happy, 2); else if (p.mood <= -20) add(THOUGHTS.miserable, 3);
  if ((p.coins || 0) > 30) add(THOUGHTS.rich, 1.5); else if ((p.coins || 0) === 0 && p.job !== 'child') add(THOUGHTS.poor, 1);
  for (const t of p.traits) if (THOUGHTS.trait[t]) add(THOUGHTS.trait[t], 2);
  if (k && k.era >= 8) add(THOUGHTS.modern, 1.2); else if (k && k.era <= 1) add(THOUGHTS.ancient, 1);
  if (G.rains.some(r => Math.abs(r.x - p.x) < r.r + 2 && Math.abs(r.y - p.y) < r.r + 2)) add(THOUGHTS.rain, 4);
  if (typeof dayNight === 'function' && dayNight() > 0.5) add(THOUGHTS.night, 1.5);
  // never say the same thing twice in a row: try a few times to find something new
  const said = p.said || (p.said = []);
  let line = null;
  for (let t = 0; t < 8; t++) {
    const pool = wpick(opts.map(o => o[0]), opts.map(o => o[1]));
    const cand = pick(pool);
    if (said.indexOf(cand) < 0) { line = cand; break; }
  }
  if (!line) line = pick(wpick(opts.map(o => o[0]), opts.map(o => o[1])));
  said.push(line); if (said.length > 14) said.shift();
  return fillLine(line, p, extra);
}
function sayOnce(p, t) { const said = p.said || (p.said = []); said.push(t); if (said.length > 14) said.shift(); return t; }

/* ---------- artifacts ---------- */
function makeArtifact(p, s, k, forceType) {
  const era = k ? k.era : 0;
  const mat = pick(ART_MATS[era]);
  const type = forceType || pick(ART_TYPES);
  const lang = G.lineages[p.lin] ? G.lineages[p.lin].base : 'ashkin';
  const short = genShortName(lang);
  const name = `${short}, the ${pick(ART_ADJ)} ${cap(type)}`;
  const deco = fillLine(pick(ART_DECOR), p, { mat2: pick(ART_MATS[era]), maker: p.name });
  const a = { id: G.nid++, name, short, type, mat, desc: `A ${mat} ${type} ${deco}.`, maker: p.id, makerName: fullName(p), y: year(), owner: p.id, ownerName: p.name, city: s ? s.name : 'the wilds', kid: k ? k.id : -1, hist: [], lost: false };
  a.hist.push({ y: year(), t: `Created by ${p.name} in ${a.city} during a fit of inspiration.` });
  G.artifacts.push(a); G.aMap.set(a.id, a);
  p.arts.push(a.id); p.notable = true;
  return a;
}
function artifactHeir(p) {
  for (const o of G.units) if (o.kind === 'person' && !o.dead && (o.mom === p.id || o.dad === p.id) && isAdult(o)) return o;
  const l = G.uMap.get(p.lover); if (l) return l;
  return null;
}
function passArtifacts(p, cause) {
  if (!p.arts || !p.arts.length) return;
  const heir = artifactHeir(p);
  for (const id of p.arts) {
    const a = G.aMap.get(id); if (!a || a.owner !== p.id) continue;
    if (heir) {
      a.owner = heir.id; a.ownerName = heir.name; heir.arts.push(a.id);
      a.hist.push({ y: year(), t: `Passed to ${heir.name} when ${p.name} died ${cause || ''}.` });
      story(heir, '🏺', `Inherited ${who(a)} from ${who(p)}.`);
    } else {
      a.owner = 0; a.lost = true; a.lostAt = [Math.floor(p.x), Math.floor(p.y)];
      a.hist.push({ y: year(), t: `Lost when ${p.name} died ${cause || ''}. Nobody knows where it lies.` });
    }
  }
  p.arts = [];
}

/* ---------- justice ---------- */
function judge(culprit, crime, s, k) {
  const tr = rulerTraits(k);
  const ruler = findPerson(k.rulerId);
  let verdict;
  // nepotism: rulers go easy on their own family and best friends
  if (ruler && (ruler.lover === culprit.id || ruler.friend === culprit.id || related(ruler, culprit) || opinion(ruler, culprit) > 55) && !(crime === 'murder' && tr.includes('just'))) {
    const rel = ruler.lover === culprit.id ? 'their own spouse' : ruler.friend === culprit.id ? 'their best friend' : related(ruler, culprit) ? 'their own kin' : 'their old friend';
    story(culprit, '⚖️', `Was pardoned for ${crime} by ${rel}, ${who(ruler)}, who said "just don't do it again, and don't tell anyone."`);
    story(ruler, '🙈', `Pardoned ${who(culprit)} for ${crime}. The people noticed.`);
    remember(culprit, 6, 'Being related to the ruler is the best job I ever had.');
    if (s) s.happy = clamp(s.happy - 0.04, 0, 1);
    culprit.crimes = (culprit.crimes || 0) + 1;
    return 'pardoned';
  }
  const J = law('justice', 'normal');
  if (J === 'lenient') verdict = crime === 'murder' ? 'exiled' : (chance(0.5) ? 'pardoned' : 'fined');
  else if (J === 'harsh') verdict = crime === 'murder' || chance(0.4) ? 'executed' : 'exiled';
  else if (tr.includes('cruel') || tr.includes('mad') || (crime === 'murder' && tr.includes('just') && chance(0.5))) verdict = 'executed';
  else if (tr.includes('peaceful') || tr.includes('charismatic')) verdict = 'pardoned';
  else if (crime === 'murder' || chance(0.35)) verdict = 'exiled';
  else verdict = 'fined';
  const rn = ruler ? ruler.name : 'the elders';
  if (verdict === 'executed') { story(culprit, '⚖️', `Was sentenced to death by ${rn} for ${crime}.`); killPerson(culprit, `executed for ${crime}`); }
  else if (verdict === 'exiled') {
    story(culprit, '⚖️', `Was exiled from ${who(s)} by ${rn} for ${crime}.`); remember(culprit, -30, 'Exiled. Fine. I never liked {city} anyway.');
    setHome(culprit, -1); culprit.kid = -1; culprit.exile = true; culprit.exileFrom = k.id; culprit.st = 'idle';
  } else if (verdict === 'pardoned') { story(culprit, '⚖️', `Was pardoned by ${rn} for ${crime}. Promised to do better. Probably won't.`); remember(culprit, 10, 'Pardoned! The ruler is soft. Good to know.'); }
  else { story(culprit, '⚖️', `Was fined everything they owned for ${crime}.`); culprit.coins = 0; remember(culprit, -15, 'They took my coins. And my dignity. Mostly the coins.'); }
  culprit.crimes = (culprit.crimes || 0) + 1;
  if (culprit.crimes >= 2 && crime === 'theft') nickname(culprit, 'thief');
  return verdict;
}

/* ---------- yearly life ---------- */
function positionsYear(s, k) {
  if (!law('mayors', true)) return;
  let mayor = G.uMap.get(s.mayor);
  if (!mayor || mayor.dead || mayor.sid !== s.id || mayor.grp) {
    const cand = s.people.filter(p => isAdult(p) && !p.grp && p.job !== 'leader');
    if (cand.length >= 5) {
      // the village picks whoever it respects most, with a soft spot for smooth talkers
      const score = c => respectOf(c) + (c.traits.includes('charismatic') ? 15 : 0) + (c.traits.includes('silver') ? 12 : 0) + (c.traits.includes('commanding') ? 8 : 0) + (c.pers ? c.pers.ambition * 15 : 0) + (c.esteem || 50) * 0.1;
      cand.sort((a, b) => score(b) - score(a));
      mayor = cand[0]; s.mayor = mayor.id;
      const runner = cand[1];
      story(mayor, '🎖️', `Was chosen as mayor of ${who(s)}${runner ? `, beating ${who(runner)}` : ''}.`); remember(mayor, 15, 'Mayor! Me! They must be desperate.');
      esteem(mayor, 12);
      if (runner && runner.pers && runner.pers.ambition > 0.6) { bond(runner, mayor, -20); story(runner, '😒', `Lost the vote for mayor of ${who(s)} to ${who(mayor)}. Demanded a recount. There was nothing to count.`); }
    } else s.mayor = 0;
  } else if (chance(0.12)) {
    const d = pick(DEMANDS);
    story(mayor, '📜', `As mayor of ${who(s)}, demanded ${d}.`);
    for (let i = 0; i < 3; i++) { const o = pick(s.people); if (o && o !== mayor) remember(o, -3, `The mayor wants ${d}? Has the mayor lost their mind?`); }
  }
  const ws = s.people.filter(p => p.job === 'warrior' && !p.dead);
  if (ws.length >= 3) {
    const wsc = w => w.kills * 3 + (w.skill.warrior || 0) + (w.traits.includes('commanding') ? 25 : 0) + (w.traits.includes('veteran') ? 10 : 0) + (w.traits.includes('brave') ? 6 : 0);
    ws.sort((a, b) => wsc(b) - wsc(a));
    if (s.captain !== ws[0].id) { s.captain = ws[0].id; story(ws[0], '🛡️', `Was named captain of the guard of ${who(s)}.`); remember(ws[0], 10, 'Captain. Now I get to yell at people officially.'); }
  }
}
function lifeYear(p, s, k) {
  if (!p.pers) return;
  p.mems = p.mems.filter(e => e.until > G.tick);
  p.mood = computeMood(p);
  if (p.pet && year() > p.pet.until) { story(p, '🐾', `Buried their beloved ${p.pet.sp} ${p.pet.n}.`); remember(p, -20, `${p.pet.n} is gone. Who will chew my boots now?`); p.pet = null; }
  if (p.sulk > 0) p.sulk--;
  const a = ageY(p);
  if (p.job === 'child') { if (chance(0.06)) { story(p, '🧒', fillLine(pick(MISCHIEF), p)); remember(p, 6); } return; }
  if (p.grp) return;
  traitYear(p);
  affairsYear(p, s, k);
  if (p.dead) return;
  if (p.mood < -45 && law('breakdowns', true) && chance(0.3)) { breakdown(p, s, k); return; }
  // fits of inspiration are rare: mostly for masters of their craft, occasionally for anyone
  { const bs = bestSkill(p); if (chance((0.00004 + (bs && bs[1] >= 4 ? (bs[1] - 3) * 0.0004 : 0)) * law('artifacts', 1))) { inspiration(p, s, k); return; } }
  if (Math.random() > 0.32) { if (chance(0.06)) quirk(p); return; }
  const o = [];
  const add = (w, f) => { if (w > 0) o.push([w, f]); };
  const lover = G.uMap.get(p.lover);
  if (lover && !p.married && !lover.married && lover.sid === p.sid && opinion(p, lover) > -10) add(6, () => wedding(p, lover, s));
  if (p.married && lover && (p.mood < -10 || opinion(p, lover) < -30)) add(1 + (opinion(p, lover) < -30 ? 3 : 0), () => divorce(p, lover));
  const rival = G.uMap.get(p.rival);
  if (rival && rival.sid === p.sid) add(1.6 * p.pers.temper + (p.traits.includes('bloodthirsty') ? 1.5 : 0) + (opinion(p, rival) < -70 ? 1.5 : 0), () => brawl(p, rival, s, k));
  for (const fid of (p.foes || [])) { const f = G.uMap.get(fid); if (f && f.sid === p.sid && !f.grp) { add(2 + p.pers.temper * 2, () => brawl(p, f, s, k)); break; } }
  if (law('crime', true) && k.currency && (p.pers.greed > 0.6 || (p.coins || 0) < 1)) add(0.7 * p.pers.greed + 0.1, () => theft(p, s, k));
  if (!p.pet) add(1, () => adoptPet(p, s));
  if (p.pers.faith > 0.7) add(0.8, () => { story(p, '🙏', `Went on a pilgrimage to ${G.sMap.get(k.capital) ? G.sMap.get(k.capital).name : 'a holy hill'} and came back glowing.`); remember(p, 15, 'I have seen the holy place. It was mostly a rock. A very holy rock.'); });
  if ((p.traits.includes('brave') || p.traits.includes('bloodthirsty')) && (p.job === 'warrior' || p.job === 'hunter')) { const m = nearestMonsterName(p, 60); if (m) add(3, () => quest(p, m)); }
  add(0.7, () => illness(p, s));
  add(0.5, () => accident(p, s));
  if (p.job === 'miner' && k.currency && p.know && p.know['world:gold']) add(0.4, () => { const n = randi(10, 40); p.coins += n; story(p, '💰', `Struck a vein of ore and pocketed ${n} coins before anyone noticed.`); remember(p, 20, 'Rich! Well, richer. Well, less poor.'); });
  if (p.job === 'miner' && G.artifacts.some(x => x.lost)) add(0.15, () => foundRelic(p, s));
  if (k.currency && !(p.job === 'leader' && p.pers.humor < 0.6)) add(0.5, () => gamble(p));
  if ((p.job === 'scholar' || p.job === 'elder' || p.job === 'priest') && p.pers.curiosity > 0.5) add(0.6, () => writeBook(p, s, k));
  if (p.pers.curiosity > 0.6 || p.traits.includes('genius')) add(0.35 + (p.traits.includes('genius') ? 0.5 : 0), () => tryInvent(p, s, k));
  if (p.mood < -25) add(3, () => migrate(p, s, k));
  if (p.mood < -40 && a > 35) add(1, () => becomeHermit(p, s));
  add(1.2, () => festival(p, s));
  if (recentDead(p)) add(0.8, () => { story(p, '👻', fillLine(pick(HAUNTINGS), p)); remember(p, -4); });
  if (p.pers.faith > 0.6) add(0.6, () => { story(p, '🌙', fillLine(`Dreamed of ${pick(DREAMS)}. Told everyone.`, p)); remember(p, 4); });
  if (p.traits.includes('brave')) add(0.4, () => rescue(p, s));
  if (k.wars.size && p.job === 'warrior' && p.pers.loyalty < 0.2) add(1.5, () => defect(p, s, k));
  // what someone gets up to depends on who they've become: rulers don't brawl in taverns unless they're that kind of ruler
  if (p.job !== 'leader' || p.traits.includes('charismatic') || p.pers.humor > 0.65 || p.traits.includes('mad')) add(p.pers.faith > 0.8 ? 0.25 : p.job === 'leader' ? 0.3 : 0.9, () => { story(p, '🍺', fillLine(`Drank far too much {drink} and ${pick(['challenged a tree to a duel', 'proposed to a goat', 'sang the whole history of {realm}, badly', 'woke up on the temple roof', 'tried to ride a {animal}', 'gave a speech about {like} that lasted until dawn'])}.`, p)); remember(p, 5); });
  if (a > 60 && !p.traits.includes('wise')) add(1, () => { addTrait(p, 'wise'); story(p, '🦉', 'Grew wise in old age. Mostly they just nod slowly now.'); });
  if (p.pers.ambition > 0.75 && p.job !== 'leader') add(0.6, () => { story(p, '📈', `Schemed to rise in ${who(s)}. ${pick(['Made friends with the mayor.', 'Bought a fancier hat.', 'Started a rumor about the competition.', 'Volunteered for everything, loudly.'])}`); remember(p, 5); });
  moreLifeEvents(p, s, k, a, add);
  if (!o.length) return;
  const f = wpick(o.map(x => x[1]), o.map(x => x[0]));
  f();
}
function wedding(p, q, s) {
  p.married = q.married = true;
  const fl = fillLine(pick(WEDDING_FLAVOR), p);
  story(p, '💍', `Married ${who(q)} in ${who(s)}. ${fl}`); story(q, '💍', `Married ${who(p)} in ${who(s)}. ${fl}`);
  remember(p, 25, 'Married! To {lover}! What have I done? (Good thing. Probably.)'); remember(q, 25, 'Married to {lover}. I hope they never discover my snoring.');
  const f = G.uMap.get(p.friend); if (f) { story(f, '🎉', `Danced at the wedding of ${who(p)} and ${who(q)}.`); remember(f, 8); }
  p.weds = (p.weds || 0) + 1; q.weds = (q.weds || 0) + 1;
  if (p.weds >= 3) nickname(p, 'wed'); if (q.weds >= 3) nickname(q, 'wed');
}
function divorce(p, q) {
  p.married = q.married = false; p.lover = q.lover = 0;
  const why = pick(['over a disagreement about goats', 'after one too many arguments about the roof', 'because of the snoring', 'and nobody was surprised', 'after a fight that the whole village heard']);
  story(p, '💔', `Separated from ${who(q)} ${why}.`); story(q, '💔', `Separated from ${who(p)} ${why}.`);
  remember(p, -20, 'It\'s over with {rival}. Wait, no, they\'re not my rival. Yet.'); remember(q, -20, 'Alone again. Fine. More soup for me.');
  if (chance(0.4)) { p.rival = q.id; q.rival = p.id; }
}
function affair(p, s) {
  const cand = s.people.filter(o => o !== p && isAdult(o) && o.fem !== p.fem && o.id !== p.lover && !related(o, p) && !o.grp);
  if (!cand.length) return;
  const o = pick(cand);
  p.affair = o.id;
  story(p, '🤫', `Began a secret affair with ${who(o)}.`); story(o, '🤫', `Began a secret affair with ${who(p)}.`);
  remember(p, 10, 'Nobody can know about {thing}. I mean, about us.');
}
function affairOut(p, s, k) {
  const o = G.uMap.get(p.affair);
  if (!o) { p.affair = 0; return; }
  if (chance(0.5)) { story(p, '🤐', `Ended the affair with ${who(o)} before anyone found out.`); p.affair = 0; return; }
  const sp = G.uMap.get(p.lover);
  p.affair = 0;
  story(p, '📣', `Was caught in an affair with ${who(o)}. The whole of ${who(s)} talked of nothing else.`);
  story(o, '📣', `Was caught in an affair with ${who(p)}. Scandal!`);
  if (sp) {
    story(sp, '😡', `Discovered that ${who(p)} was having an affair with ${who(o)}.`); remember(sp, -35, 'They betrayed me. With {rival}! Of all people!');
    sp.rival = o.id; o.rival = sp.id;
    if (chance(0.5)) divorce(p, sp);
  }
  if (k && (k.rulerId === p.id || k.rulerId === o.id)) { logEvent('plot', `Scandal in ${kSpan(k)}: ${esc(fullName(p))} was caught in an affair with ${esc(o.name)}.`, s.x, s.y, false); annal(k, 'plot', `A royal scandal shook the court when ${whoF(p)} was caught in an affair with ${who(o)}.`); }
}
function rivalry(p, s) {
  const cand = s.people.filter(o => o !== p && isAdult(o) && !o.grp && o.id !== p.lover && o.id !== p.friend);
  if (!cand.length) return;
  const o = pick(cand);
  p.rival = o.id; if (!o.rival) o.rival = p.id;
  const why = fillLine(pick(RIVAL_REASONS), o);
  story(p, '😤', `Started a bitter feud with ${who(o)}, who ${why}.`); story(o, '😤', `Got into a feud with ${who(p)}. Claims it was all a misunderstanding.`);
  remember(p, -10, '{rival} will pay for what they did. Probably in turnips.');
}
function brawl(p, o, s, k) {
  const where = fillLine(pick(BRAWL_FLAVOR), p);
  p.hp -= rand(3, 12); o.hp -= rand(3, 12);
  if (o.hp <= 0 && chance(0.6)) o.hp = 1;
  if (p.hp <= 0) p.hp = 1;
  p.brawls = (p.brawls || 0) + 1; o.brawls = (o.brawls || 0) + 1;
  bond(p, o, -15); bond(o, p, -20);
  if (o.hp <= 1 && chance((0.35 + (p.traits.includes('bloodthirsty') ? 0.3 : 0)) * law('violence', 1))) {
    recordKill(p, o, `in a brawl ${where}`);
    killPerson(o, `in a brawl with ${who(p)}`, p);
    p.notable = true;
    logEvent('crime', `${who(p)} killed ${who(o)} in a brawl in ${sName(s)}.`, s.x, s.y, false);
    annal(k, 'crime', `${whoF(p)} slew ${who(o)} in a brawl in ${who(s)}.`);
    judge(p, 'murder', s, k);
    return;
  }
  story(p, '🥊', `Brawled with ${who(o)} ${where}. ${pick(['Lost a tooth.', 'Won, barely.', 'Both lost.', 'The goat won.', 'Broke a nose. Not their own.'])}`);
  story(o, '🥊', `Brawled with ${who(p)} ${where}.`);
  remember(p, -5, 'I would do it again. Ow.'); remember(o, -8, '{rival} hits like a {animal}.');
}
function reconcile(p, o) {
  p.rival = 0; if (o.rival === p.id) o.rival = 0;
  story(p, '🤝', `Made peace with ${who(o)} over a jug of ${p.drink}. Neither remembers why they were fighting.`);
  story(o, '🤝', `Made peace with ${who(p)}.`);
  remember(p, 8); remember(o, 8);
  if (!p.friend && !o.friend && chance(0.4)) { p.friend = o.id; o.friend = p.id; story(p, '🫂', `Became best friends with ${who(o)}, their old rival.`); }
}
function theft(p, s, k) {
  const arts = s.people.filter(o => o !== p && o.arts && o.arts.length);
  let what, victim = null;
  if (arts.length && chance(0.25)) {
    victim = pick(arts); const a = G.aMap.get(victim.arts[0]);
    if (!a) return;
    what = a.name;
    victim.arts = victim.arts.filter(x => x !== a.id); p.arts.push(a.id); a.owner = p.id; a.ownerName = p.name;
    a.hist.push({ y: year(), t: `Stolen from ${victim.name} by ${p.name}.` });
    logEvent('crime', `${esc(p.name)} stole the artifact <b>${esc(a.name)}</b> from ${esc(victim.name)} in ${sName(s)}.`, s.x, s.y, false);
  } else {
    const rich = s.people.filter(o => o !== p && (o.coins || 0) > 5).sort((a, b) => b.coins - a.coins)[0];
    if (rich) { const n = Math.ceil(rich.coins * 0.5); rich.coins -= n; p.coins += n; victim = rich; what = `${n} coins`; }
    else {
      const n = Math.min(10, Math.floor(s.gold));
      if (n > 0) { s.gold -= n; p.coins += n; what = `${n} coins from the treasury`; }
      else what = pick(['a neighbor\'s prize turnip', 'a loaf of bread, still warm', 'the village bell\'s rope', 'a goat, briefly', 'somebody\'s good spoon', 'three left boots']);
    }
  }
  story(p, '🫳', `Stole ${what}${victim ? ' from ' + victim.name : ''}.`);
  remember(p, 8, 'Nobody saw. Nobody saw. Did anybody see?');
  if (victim) { story(victim, '😠', `Was robbed of ${what}.`); remember(victim, -15, 'Somebody robbed me. I have suspicions. Many suspicions.'); }
  const caught = 0.35 + (rulerTraits(k).includes('paranoid') ? 0.25 : 0) - (p.traits.includes('lucky') ? 0.2 : 0);
  if (chance(caught)) {
    story(p, '🚨', 'Got caught.');
    if (victim && what !== undefined && p.arts.length) { const a = G.aMap.get(p.arts[p.arts.length - 1]); if (a && victim.arts) { p.arts.pop(); victim.arts.push(a.id); a.owner = victim.id; a.ownerName = victim.name; a.hist.push({ y: year(), t: `Returned to ${victim.name} after the thief was caught.` }); } }
    judge(p, 'theft', s, k);
  }
}
function inspiration(p, s, k) {
  const a = makeArtifact(p, s, k);
  story(p, '✨', `Was seized by a fit of inspiration, locked themselves away for a season, and emerged with ${who(a)}: ${a.desc}`);
  remember(p, 40, 'I made something wonderful. I don\'t remember how. I need a nap.');
  logEvent('art', `${esc(fullName(p))} of ${sName(s)} crafted the artifact <b>${esc(a.name)}</b>.`, s.x, s.y, p.fav || G.artifacts.length <= 6);
  annal(k, 'art', `The artifact ${who(a)} was made by ${whoF(p)} in ${who(s)}.`);
  if (chance(0.4)) nickname(p, 'maker');
}
function foundRelic(p, s) {
  const lost = G.artifacts.filter(x => x.lost);
  if (!lost.length) return;
  const a = pick(lost);
  a.lost = false; a.owner = p.id; a.ownerName = p.name; p.arts.push(a.id);
  a.hist.push({ y: year(), t: `Dug up by ${p.name}, a miner of ${s.name}, after years in the dark.` });
  story(p, '⛏️', `Dug up a lost treasure: ${who(a)}!`); remember(p, 30, 'Treasure! I knew this hole was special.');
  logEvent('art', `The lost artifact <b>${esc(a.name)}</b> was found by ${esc(p.name)} in ${sName(s)}.`, s.x, s.y, false);
}
function adoptPet(p, s) {
  const animals = Object.keys(CREATURES).filter(c => CREATURES[c].cat === 'animal');
  const sp = CREATURES[pick(animals)].n.toLowerCase();
  p.pet = { n: pick(PET_NAMES), sp, until: year() + randi(6, 16) };
  story(p, '🐾', `Adopted a ${sp} and named it ${p.pet.n}.`);
  remember(p, 15, '{pet} is the best thing that ever happened to me.');
}
function quest(p, m) {
  p.quest = m.id;
  story(p, '🗡️', `Set out alone to slay ${who(m)}, the ${MONSTERS[m.type].n.toLowerCase()}.`);
  remember(p, 10, 'Glory or death. Hopefully glory. Mostly hoping not death.');
}
function illness(p, s) {
  const what = pick(ILLNESSES);
  const old = ageY(p) > 60;
  if (chance(old ? 0.3 : 0.05) && p.traits.indexOf('hale') < 0 && !founderShield(p)) { story(p, '🤒', `Fell ill with ${what}.`); killPerson(p, `of ${what}`); return; }
  story(p, '🤒', `Fell ill with ${what} for a season, then recovered.`); remember(p, -8, 'Everything hurts. Even my hair.');
}
function accident(p, s) {
  const pool = (ACCIDENTS[p.job] || []).concat(ACCIDENTS.any);
  const what = fillLine(pick(pool), p);
  if (chance(0.12) && !founderShield(p)) { story(p, '⚠️', `Had an accident: ${what}.`); killPerson(p, `in an accident (${what.replace(/^was /, '')})`); return; }
  p.hp = Math.max(1, p.hp - p.hpMax * 0.5);
  story(p, '🩹', `Had an accident: ${what}. Walked it off, eventually.`); remember(p, -10, 'Note to self: do not do that again.');
  if (p.traits.includes('unlucky')) nickname(p, 'fool');
}
function gamble(p) {
  if (chance(0.45)) { const n = randi(5, 30); p.coins += n; story(p, '🎲', `Won ${n} coins at dice after a suspicious lucky streak.`); remember(p, 12, 'Lady luck loves me. Lady luck is my best friend.'); }
  else { const n = p.coins || 0; p.coins = 0; story(p, '🎲', n ? `Lost all ${n} of their coins at dice. And their hat.` : 'Bet their hat at dice. Lost the hat.'); remember(p, -12, 'One more game and I would have won it all back. Probably.'); }
}
function writeBook(p, s, k) {
  const t = fillLine(pick(BOOK_TITLES), p, { n: String(randi(2, 9)) });
  p.books = (p.books || 0) + 1;
  const bs = bestSkill(p);
  // only the rare masterpiece becomes a treasured artifact; most books are read by four people and a moth
  if (chance(0.03 + (bs ? bs[1] * 0.015 : 0))) {
    const a = makeArtifact(p, s, k, 'book');
    a.name = `"${t}"`; a.desc = `A book by ${p.name}, ${pick(['quietly brilliant', 'copied in every library of ' + kName(k), 'banned in two villages, read in all of them', 'surprisingly moving', 'quoted at every wedding', 'argued about for generations'])}.`;
    a.hist[0].t = `Written by ${p.name} in ${s.name}.`;
    story(p, '📖', `Wrote "${t}". It became a classic.`); remember(p, 25, 'They are calling it a masterpiece. I was going for "decent".');
    logEvent('art', `${esc(fullName(p))} of ${sName(s)} wrote <b>"${esc(t)}"</b>, a book that will outlive them.`, s.x, s.y, false);
    return;
  }
  story(p, '📖', `Wrote a book: "${t}". ${pick(['Four people read it.', 'Their mother loved it.', 'It is mostly used to prop up a table.', 'Reviews were mixed. Mostly mixed with mud.', 'It sold two copies, both to the author.', 'A goat ate the only copy.'])}`); remember(p, 10, 'My book will change the world. Or prop up a table. Either way.');
}
function migrate(p, s, k) {
  const others = G.settlements.filter(o => o !== s && dist(o.x, o.y, s.x, s.y) < 40 && G.landId[idx(o.x, o.y)] === G.landId[idx(s.x, s.y)]);
  if (!others.length) return;
  const dest = pick(others);
  const ok = dest.kid !== s.kid;
  story(p, '🧳', `Packed up and left ${who(s)} for ${who(dest)}${ok ? ', abandoning ' + kName(k) : ''}, muttering about ${pick(['the ruler', 'the neighbors', 'the weather', 'the food', 'the goats'])}.`);
  remember(p, 10, 'New town, new me. Same old knees.');
  setHome(p, -1); p.migrateTo = dest.id; p.st = 'idle';
  if (ok) p.kid = -1;
}
function becomeHermit(p, s) {
  story(p, '🌲', `Walked out of ${who(s)} one morning and never came back. They live in the woods now, talking to squirrels.`);
  remember(p, 20, 'Peace and quiet at last. The squirrels are good listeners.');
  setHome(p, -1); p.kid = -1; p.hermit = true; p.st = 'idle';
  nickname(p, 'hermit');
}
function festival(p, s) {
  const fest = s.fest || (s.fest = pick(FESTIVALS));
  story(p, '🎉', fillLine(pick(FESTIVAL_FLAVOR), p, { fest }));
  remember(p, 12, 'Best festival ever. Or worst. The details are fuzzy.');
}
function newFriend(p, s) {
  const cand = s.people.filter(o => o !== p && isAdult(o) && !o.friend && o.id !== p.rival && !o.grp);
  if (!cand.length) return;
  const o = pick(cand);
  p.friend = o.id; o.friend = p.id;
  const how = pick(['bonding over a shared hatred of {dislike}', 'after getting lost in the woods together', 'over a jug of {drink}', 'after a long argument they both lost', 'over their mutual love of {like}']);
  story(p, '🤝', `Became best friends with ${who(o)}, ${fillLine(how, p)}.`); story(o, '🤝', `Became best friends with ${who(p)}.`);
  remember(p, 12); remember(o, 12);
}
function rescue(p, s) {
  const kids = s.people.filter(o => o.job === 'child');
  if (!kids.length) return;
  const c = pick(kids);
  const what = pick(['a burning house', 'a flooded ditch', 'the jaws of a {animal}', 'the top of a very tall tree', 'a well']);
  story(p, '🦸', fillLine(`Rescued young ${who(c)} from ${what}.`, p)); story(c, '🦸', `Was rescued from ${fillLine(what, p)} by ${who(p)}.`);
  remember(p, 20, 'I am a hero. Somebody write that down.');
  if (chance(0.4)) nickname(p, 'hero');
}
function defect(p, s, k) {
  let enemy = null; for (const [eid] of k.wars) { enemy = G.kMap.get(eid); if (enemy) break; }
  if (!enemy) return;
  const dest = G.sMap.get(enemy.capital) || G.sMap.get(enemy.sids[0]); if (!dest) return;
  story(p, '🐍', `Betrayed ${kName(k)} and defected to ${kName(enemy)} in the middle of the war.`);
  remember(p, 5, 'Loyalty is for people with worse offers.');
  setHome(p, -1); p.kid = enemy.id; p.migrateTo = dest.id;
  p.pers.loyalty = 0.6;
  if (!p.nick) { p.nick = 'the Turncoat'; p.notable = true; }
  logEvent('plot', `The warrior ${esc(p.name)} betrayed ${kSpan(k)} and defected to ${kSpan(enemy)}.`, s.x, s.y, false);
  annal(k, 'plot', `${who(p)}, a warrior of ${who(s)}, betrayed the realm and fled to ${kName(enemy)}.`);
}
function breakdown(p, s, k) {
  const r = Math.random();
  if (r < 0.4) {
    p.sulk = 2;
    story(p, '🌧️', `Fell into a deep gloom and refused to work for two years. Mostly stared at walls.`);
    remember(p, 5, 'Everything is grey. Even the {like}.');
  } else if (r < 0.7) {
    const o = pick(s.people.filter(q => q !== p)) || null;
    if (o) { story(p, '💢', `Threw a tantrum and punched ${who(o)} in the face.`); story(o, '💢', `Was punched by ${who(p)} during a tantrum. Fair, honestly.`); o.hp = Math.max(1, o.hp - 8); p.rival = o.id; o.rival = o.rival || p.id; remember(o, -12); }
    const j = pick(s.tiles.slice(0, 30)); if (j !== undefined && G.bType[j] === BT.HOUSE && G.bOwn[j] === s.id && chance(0.3)) { destroyBuilding(j, true); story(p, '🔥', 'Also knocked a house down. Felt better afterwards.'); }
    remember(p, 25, 'I feel better now. Sorry, everyone. Not that sorry.');
  } else if (r < 0.92) {
    becomeHermit(p, s);
  } else {
    p.berserk = TPY;
    story(p, '🪓', `Went berserk and attacked ${who(s)} armed with ${pick(['a soup ladle', 'a chair leg', 'their own boots', 'a very angry goose', 'a rolling pin'])}.`);
    logEvent('crime', `${esc(p.name)} went berserk in ${sName(s)}!`, s.x, s.y, false);
    annal(k, 'crime', `${who(p)} went berserk in ${who(s)}.`);
    nickname(p, 'mad');
    p.st = 'fight';
  }
}

/* ---------- migrants ---------- */
const STRANGER_PASTS = [
  'Raised by {animal}s in the hills, apparently.', 'Claims to have fallen out of the sky. Has a lump on their head that supports this.',
  'Had been living in a cave nearby for years. Nobody noticed.', 'Says they come from "over there" and refuses to elaborate.',
  'Was found asleep in a haystack, holding a very old map.', 'Walked out of the fog one morning and asked what year it was.',
  'Arrived riding a {animal}. The {animal} left. They stayed.', 'Followed the smell of cooking for three days straight.'
];
// a lonely heart with nobody unrelated to marry draws a lone stranger out of the wilds
function strangerArrives(s, lonely) {
  const spot = nearestTile(s.x + randi(-6, 6), s.y + randi(-6, 6), 4, j => walkable(j) && G.landId[j] === G.landId[idx(s.x, s.y)]);
  if (spot < 0) return;
  const [x, y] = tilePos(spot);
  const m = spawnPerson({ lin: s.lin, kid: -1, x, y, age: clamp(ageY(lonely) + randi(-4, 4), 17, 40), fem: !lonely.fem });
  m.story = [{ y: m.born, i: '🌫️', t: 'Born somewhere nobody has ever mapped.' }];
  story(m, '🚶', fillLine(pick(STRANGER_PASTS), m));
  story(m, '🏘️', `Stumbled into ${who(s)}, the only village in the world.`);
  m.migrateTo = s.id;
  story(lonely, '👀', `Noticed a stranger, ${who(m)}, wandering into ${who(s)}. Fixed their hair immediately.`);
  remember(lonely, 10, 'A new face! In this town! I must remain calm.');
  G.strangers = (G.strangers || 0) + 1;
  if (G.strangers <= 6) logEvent('life', `A lone stranger, ${esc(m.name)}, stumbled out of the wilds into ${sName(s)}.`, s.x, s.y, false);
}
function migrantsYear() {
  // in a two-villager world the founders' bloodline is everything: nobody arrives in bands,
  // only the rare lone stranger when someone has nobody unrelated left to marry
  if (G.mode !== 'couple' && !law('migrants', true)) return;
  if (G.mode === 'couple') {
    if (!law('strangers', true)) return;
    for (const s of G.settlements) {
      if (s.pop > 80 || !chance(0.3)) continue;
      const singles = s.people.filter(p => !p.lover && isAdult(p) && ageY(p) < 40 && !p.grp);
      const lonely = singles.find(p => !singles.some(q => q.fem !== p.fem && !related(p, q)));
      if (lonely) strangerArrives(s, lonely);
    }
    return;
  }
  const cap = G.laws.popCap || 3000;
  if (G.personCount > cap * 0.85) return;
  for (const s of G.settlements) {
    let p = s.pop < 12 ? 0.18 : s.pop < 30 ? 0.06 : 0.015;
    if (!chance(p)) continue;
    const k = G.kMap.get(s.kid); if (!k) continue;
    const base = chance(0.85) ? G.lineages[s.lin].base : pick(PEOPLES);
    const L = chance(0.8) && base === G.lineages[s.lin].base ? G.lineages[s.lin] : baseLineage(base);
    const spot = nearestTile(s.x + randi(-9, 9), s.y + randi(-9, 9), 4, j => walkable(j) && G.landId[j] === G.landId[idx(s.x, s.y)]);
    if (spot < 0) continue;
    const [x, y] = tilePos(spot);
    const n = randi(2, 4);
    const ms = [];
    for (let i = 0; i < n; i++) {
      const m = spawnPerson({ lin: L.id, kid: -1, x: x + rand(-0.5, 0.5), y: y + rand(-0.5, 0.5), age: randi(16, 40), fem: i % 2 === 0 });
      m.story = [{ y: m.born, i: '🌾', t: 'Born somewhere out in the wilds.' }];
      story(m, '🚶', `Arrived at ${who(s)} with a small band of migrants, hoping for a better life.`);
      m.migrateTo = s.id; ms.push(m);
    }
    if (ms.length >= 2 && chance(0.4)) { ms[0].lover = ms[1].id; ms[1].lover = ms[0].id; }
    if (s.pop < 30) logEvent('found', `A wave of ${n} migrants${base !== G.lineages[s.lin].base ? ' (' + SPECIES[base].name + ')' : ''} arrived at ${sName(s)}.`, s.x, s.y, false);
  }
}

/* ---------- plots, coups & betrayals ---------- */
function plotLog(pl, t, icon) { pl.log.push({ y: year(), t, i: icon || '•' }); }
function plotChance(k) {
  if (k.gov === GOV.Collective || k.gov === GOV.Dominion || k.sids.length < 2) return 0;
  let p = 0.03 + Math.max(0, 0.55 - avgHappy(k)) * 0.25;
  const tr = rulerTraits(k);
  if (tr.includes('cruel') || tr.includes('greedy') || tr.includes('mad')) p += 0.04;
  if (k.wars.size) p += 0.015;
  if (GOVS[k.gov].elect) p *= 0.5;
  return p;
}
function plotterScore(p, k) {
  if (!p.pers || !isAdult(p) || p.grp || p.dead || p.plot || p.id === k.rulerId) return -1;
  let s = p.pers.ambition * 2 + (1 - p.pers.loyalty) * 1.5 + p.pers.greed * 0.5;
  for (const t of ['ambitious', 'cruel', 'greedy', 'bloodthirsty', 'paranoid']) if (p.traits.includes(t)) s += 0.6;
  if (p.rival === k.rulerId) s += 1.5;
  if (p.mood < -10) s += 0.8;
  if (p.job === 'warrior') s += 0.4;
  return s;
}
function startPlot(k) {
  const ruler = G.uMap.get(k.rulerId); if (!ruler) return;
  // pick the type
  const types = [['coup', 3]];
  for (const [eid] of k.wars) { const e = G.kMap.get(eid); if (e && e.alive) { types.push(['assassination', 2]); break; } }
  if (k.sids.length >= 4 && law('secession', true)) types.push(['secession', 1.5]);
  if (law('treachery', true)) for (const aid of k.allies) { const al = G.kMap.get(aid); if (al && (k.rel.get(aid) || 0) < 15 && rulerTraits(k).some(t => t === 'ambitious' || t === 'mad' || t === 'cruel')) { types.push(['treachery', 2]); break; } }
  const type = wpick(types.map(t => t[0]), types.map(t => t[1]));
  const pl = { id: G.nid++, kid: k.id, kname: kName(k), type, members: [], stage: 0, age: 0, y0: year(), log: [], status: 'brewing', heat: 0 };
  if (type === 'treachery') {
    let al = null; for (const aid of k.allies) { al = G.kMap.get(aid); if (al) break; }
    if (!al) return;
    pl.leader = ruler.id; pl.lname = fullName(ruler); pl.victim = al.id; pl.vname = kName(al);
    plotLog(pl, `In the court of ${kName(k)}, ${whoF(ruler)} began to speak quietly of the ally ${kName(al)} as "soft" and "ripe".`, '🗝️');
    story(ruler, '🗝️', `Began secretly planning to betray the ally ${kName(al)}.`);
  } else if (type === 'assassination') {
    let enemy = null; for (const [eid] of k.wars) { enemy = G.kMap.get(eid); if (enemy) break; }
    const pool = [];
    for (const id of enemy.sids) { const s = G.sMap.get(id); if (s) for (const p of s.people) if (isAdult(p) && !p.grp && p.id !== enemy.rulerId) pool.push(p); }
    if (!pool.length) return;
    pool.sort((a, b) => (b.job === 'warrior') - (a.job === 'warrior') || (b.pers ? b.pers.ambition : 0) - (a.pers ? a.pers.ambition : 0));
    const agent = pool[0];
    pl.leader = agent.id; pl.lname = fullName(agent); pl.target = ruler.id; pl.tname = fullName(ruler); pl.sponsor = enemy.id; pl.sname = kName(enemy);
    agent.plot = pl.id;
    plotLog(pl, `${kName(enemy)} chose ${who(agent)}, ${JOBS[agent.job] ? 'a ' + JOBS[agent.job].toLowerCase() : 'an agent'}, for a quiet errand: the death of ${whoF(ruler)}.`, '🗡️');
    story(agent, '🗡️', `Was secretly sent by ${kName(enemy)} to assassinate ${whoF(ruler)} of ${kName(k)}.`);
    remember(agent, 5, 'A secret mission. I must act natural. Natural. Natural.');
  } else {
    const cands = [];
    for (const id of k.sids) { const s = G.sMap.get(id); if (!s || (type === 'secession' && s.isCap)) continue; for (const p of s.people) { const sc = plotterScore(p, k); if (sc > 0) cands.push([p, sc + (type === 'secession' && s.mayor === p.id ? 2 : 0)]); } }
    if (!cands.length) return;
    cands.sort((a, b) => b[1] - a[1]);
    const leader = pick(cands.slice(0, 4))[0];
    if (cands[0][1] < 2.2) return;
    pl.leader = leader.id; pl.lname = fullName(leader); pl.target = ruler.id; pl.tname = fullName(ruler);
    if (type === 'secession') { pl.city = leader.sid; const s = G.sMap.get(leader.sid); pl.cname = s ? s.name : '?'; }
    leader.plot = pl.id;
    const why = leader.rival === ruler.id ? 'an old personal grudge' : rulerTraits(k).includes('cruel') ? 'the ruler\'s cruelty' : avgHappy(k) < 0.45 ? 'the misery of the realm' : 'pure ambition';
    plotLog(pl, type === 'coup' ? `${whoF(leader)} began to whisper against ${whoF(ruler)}, driven by ${why}.` : `${whoF(leader)} of ${pl.cname} began to dream of a free ${pl.cname}, driven by ${why}.`, '🕯️');
    story(leader, '🕯️', type === 'coup' ? `Began plotting to overthrow ${whoF(ruler)}.` : `Began plotting to free ${pl.cname} from ${kName(k)}.`);
    remember(leader, 6, 'It begins. Quietly. Very quietly.');
  }
  G.plots.push(pl);
}
function recruit(pl, k) {
  const leader = G.uMap.get(pl.leader); if (!leader) return;
  const pool = [];
  const seen = new Set(pl.members);
  const consider = p => { if (p && !p.dead && !seen.has(p.id) && p.id !== pl.leader && p.id !== pl.target && !p.plot && isAdult(p) && !p.grp) pool.push(p); };
  consider(G.uMap.get(leader.friend)); consider(G.uMap.get(leader.lover));
  const s = G.sMap.get(leader.sid);
  if (s) for (let i = 0; i < 12; i++) consider(pick(s.people));
  if (!pool.length) return;
  pool.sort((a, b) => plotterScore(b, k) - plotterScore(a, k));
  const r = pool[0];
  if (plotterScore(r, k) < 1 && !(r.id === leader.friend || r.id === leader.lover)) {
    if (r.pers && r.pers.loyalty > 0.75 && chance(0.5)) { pl.informant = r.id; plotLog(pl, `${who(leader)} tried to recruit ${who(r)}, who smiled, agreed, and went straight to the palace.`, '👂'); story(r, '👂', `Was approached by ${who(leader)} to join a conspiracy. Pretended to agree.`); }
    return;
  }
  pl.members.push(r.id); r.plot = pl.id;
  const how = pick(['over a jug of {drink}', 'in a dark corner of the market', 'during a funeral', 'by slipping a note into their boot', 'with a long speech about destiny', 'with a sack of coins']);
  plotLog(pl, fillLine(`${who(leader)} recruited ${who(r)} ${how}.`, leader), '🤝');
  story(r, '🕯️', `Was drawn into ${who(leader)}'s conspiracy.`); story(leader, '🤝', `Recruited ${who(r)} into the conspiracy.`);
  remember(r, 4, 'I\'m part of a conspiracy now. I should probably stop telling people.');
  pl.heat += 0.04;
}
function endPlot(pl, status, text, icon) {
  pl.status = status; pl.y1 = year();
  plotLog(pl, text, icon);
  for (const id of [pl.leader].concat(pl.members)) { const p = G.uMap.get(id); if (p && p.plot === pl.id) p.plot = 0; }
}
function purge(pl, k, via) {
  const ruler = findPerson(k.rulerId);
  const tr = rulerTraits(k);
  const harsh = tr.includes('cruel') || tr.includes('mad') || tr.includes('paranoid');
  const mild = tr.includes('peaceful') || tr.includes('charismatic');
  const ppl = [pl.leader].concat(pl.members).map(id => G.uMap.get(id)).filter(Boolean);
  let dead = 0, exiled = 0;
  for (const p of ppl) {
    if (harsh || (p.id === pl.leader && !mild)) { story(p, '⚖️', `Was executed for treason by ${ruler ? ruler.name : 'the crown'}.`); killPerson(p, 'executed for treason'); dead++; }
    else if (!mild) { story(p, '⚖️', 'Was exiled for treason.'); setHome(p, -1); p.kid = -1; p.exile = true; p.exileFrom = k.id; exiled++; }
    else { story(p, '⚖️', `Was pardoned for treason by ${ruler ? ruler.name : 'the crown'}, who said "everyone deserves a second chance."`); remember(p, 10); }
  }
  if (ruler) { if (!ruler.traits.includes('paranoid') && chance(0.5)) { addTrait(ruler, 'paranoid'); story(ruler, '👁️', 'Survived a conspiracy and now trusts no one.'); } }
  return `${dead ? dead + ' executed' : ''}${dead && exiled ? ', ' : ''}${exiled ? exiled + ' exiled' : ''}${!dead && !exiled ? 'all pardoned' : ''}`;
}
function advancePlot(pl) {
  const k = G.kMap.get(pl.kid);
  pl.age++;
  if (!k || !k.alive) { endPlot(pl, 'fizzled', `The plot came to nothing when ${pl.kname} itself fell.`, '🍂'); return; }
  const leader = G.uMap.get(pl.leader);
  if (!leader) { endPlot(pl, 'fizzled', `The conspiracy died with ${pl.lname}.`, '🪦'); return; }
  if (pl.type === 'treachery') {
    const al = G.kMap.get(pl.victim);
    if (!al || !al.alive || !k.allies.has(al.id)) { endPlot(pl, 'fizzled', 'The alliance ended before the knife could fall.', '🍂'); return; }
    if (pl.age === 1) plotLog(pl, `Envoys of ${kName(k)} kept smiling at the court of ${kName(al)}, while scouts quietly mapped its roads.`, '🗺️');
    if (pl.age >= randi(2, 5)) {
      k.allies.delete(al.id); al.allies.delete(k.id);
      al.grudge.set(k.id, (al.grudge.get(k.id) || 0) + 80);
      declareWar(k, al, 'in a treacherous surprise attack on its own ally', true);
      planAttacks(k);
      endPlot(pl, 'struck', `${kName(k)} turned on its ally ${kName(al)} without warning. The betrayal will be remembered for generations.`, '🐍');
      logEvent('plot', `🐍 Treachery! ${kSpan(k)} betrayed its ally ${kSpan(al)} and attacked without warning.`, al.cx, al.cy, true);
      annal(k, 'betrayal', `${kName(k)} broke faith with its ally ${kName(al)} and attacked without warning.`);
      annal(al, 'betrayal', `Its trusted ally ${kName(k)} betrayed it in a surprise attack.`);
      const r = G.uMap.get(k.rulerId); if (r && !r.nick) { r.nick = 'Oathbreaker'; r.notable = true; story(r, '🐍', `Betrayed the alliance with ${kName(al)}. Became known as ${who(r)} Oathbreaker.`); }
    }
    return;
  }
  const ruler = G.uMap.get(k.rulerId);
  if (pl.target !== k.rulerId && ruler) {
    plotLog(pl, `The old ruler was gone, but the conspirators simply turned their eyes to ${whoF(ruler)}.`, '👑');
    pl.target = ruler.id; pl.tname = fullName(ruler);
  }
  if (pl.type === 'assassination') {
    const sp = G.kMap.get(pl.sponsor);
    if (!sp || !sp.alive || !sp.wars.has(k.id)) { endPlot(pl, 'fizzled', `Peace came, and ${leader.name} was quietly recalled. Nobody spoke of the errand again.`, '🕊️'); return; }
  }
  if (pl.type === 'secession' && !G.sMap.get(pl.city)) { endPlot(pl, 'fizzled', `${pl.cname} was lost before it could be freed.`, '🍂'); return; }
  // discovery
  let expose = 0.025 + pl.members.length * 0.018 + pl.heat * 0.5 + (rulerTraits(k).includes('paranoid') ? 0.12 : 0);
  if (pl.type === 'assassination') expose = 0.06 + (rulerTraits(k).includes('paranoid') ? 0.12 : 0);
  if (pl.informant && G.uMap.get(pl.informant)) expose += 0.5;
  if (chance(expose)) {
    const inf = G.uMap.get(pl.informant) || (pl.members.length && chance(0.4) ? G.uMap.get(pick(pl.members)) : null);
    if (inf) { plotLog(pl, `${who(inf)} betrayed the conspiracy to ${ruler ? fullName(ruler) : 'the crown'}.`, '👂'); story(inf, '👂', `Betrayed ${who(leader)}'s conspiracy to the crown and was richly rewarded.`); inf.coins += 50; nickname(inf, 'informer'); if (inf.plot === pl.id) inf.plot = 0; pl.members = pl.members.filter(id => id !== inf.id); }
    else plotLog(pl, `A guard overheard a careless word, and the plot unravelled.`, '🔦');
    const fate = purge(pl, k);
    endPlot(pl, 'exposed', `The conspiracy was exposed after ${pl.age} years. Conspirators: ${fate}.`, '⛓️');
    logEvent('plot', `A ${pl.type === 'assassination' ? 'plot to assassinate' : pl.type === 'secession' ? 'secessionist plot against' : 'conspiracy against'} ${esc(pl.tname)} of ${kSpan(k)} was exposed. Conspirators: ${fate}.`, k.cx, k.cy, true);
    annal(k, 'plot', `A ${pl.type === 'secession' ? 'secessionist plot in ' + pl.cname : 'conspiracy'} led by ${pl.lname} was exposed and crushed (${fate}).`);
    return;
  }
  if (pl.stage === 0) {
    if (pl.type !== 'assassination' && chance(0.65)) recruit(pl, k);
    const need = pl.type === 'assassination' ? 0 : 2 + Math.floor(k.sids.length / 3);
    if (pl.members.length >= need && pl.age >= (pl.type === 'assassination' ? 1 : 3)) {
      pl.stage = 1; pl.prep = randi(1, 3);
      plotLog(pl, pl.type === 'assassination' ? `${who(leader)} slipped into ${kName(k)} disguised as ${pick(['a merchant', 'a priest', 'a traveling juggler', 'a goat herder', 'a cook'])}.` : `The conspirators began gathering ${pick(['weapons in a hay cart', 'gold to bribe the guards', 'allies among the soldiers', 'poison from a swamp witch', 'a map of the palace'])}.`, '📦');
    } else if (chance(0.3) && pl.type !== 'assassination') plotLog(pl, pick([`The conspirators met by moonlight in an abandoned barn.`, `${who(leader)} hesitated for a season, then recommitted.`, `A secret signal was agreed upon: ${pick(['three owl hoots', 'a red scarf', 'a sneeze, then two coughs', 'a wink at a goat'])}.`, `Doubts spread among the conspirators. ${who(leader)} gave a rousing speech.`]), '🌙');
    return;
  }
  if (pl.stage === 1) { if (--pl.prep > 0) { plotLog(pl, pick(['Preparations continued in secret.', 'The guards were bribed one by one.', 'The date was set, then moved, then set again.']), '⏳'); return; } pl.stage = 2; plotLog(pl, 'The appointed night arrived.', '🌑'); }
  if (pl.stage === 2) strike(pl, k, leader, ruler);
}
function strike(pl, k, leader, ruler) {
  if (!ruler) { endPlot(pl, 'fizzled', 'There was no one on the throne to strike at.', '🍂'); return; }
  const cap = G.sMap.get(k.capital);
  let guards = 0; if (cap) for (const p of cap.people) if (p.job === 'warrior' && !p.plot) guards++;
  const tr = rulerTraits(k);
  let chanceWin = 0.4 + pl.members.length * 0.06 - guards * 0.015 + (tr.includes('paranoid') ? -0.15 : 0) + (leader.job === 'warrior' ? 0.1 : 0) + (leader.traits.includes('lucky') ? 0.1 : 0);
  if (pl.type === 'assassination') chanceWin = 0.45 + (leader.traits.includes('swift') ? 0.1 : 0) - (tr.includes('paranoid') ? 0.2 : 0);
  if (pl.type === 'secession') chanceWin = 0.5 + pl.members.length * 0.05 - (avgHappy(k) - 0.5);
  chanceWin = clamp(chanceWin, 0.1, 0.9);
  const old = fullName(ruler);
  if (chance(chanceWin)) {
    if (pl.type === 'coup') {
      story(ruler, '🗡️', `Was betrayed by ${who(leader)} on the appointed night.`);
      killPerson(ruler, `murdered in a coup led by ${leader.name}`);
      crown(k, leader, false);
      if (leader.job === 'warrior' && GOVS[k.gov].elect) k.gov = GOV.Empire;
      leader.notable = true; if (!leader.nick || chance(0.5)) { leader.nick = pick(NICK.traitor); story(leader, '👑', `Seized the throne and became known as ${who(leader)} ${leader.nick}.`); }
      for (const id of pl.members) { const m = G.uMap.get(id); if (m) { story(m, '🏆', `Helped put ${who(leader)} on the throne.`); m.coins += 20; remember(m, 20, 'We did it. Now I hope they remember who helped.'); } }
      endPlot(pl, 'struck', `${fullName(leader)} murdered ${old} and seized the throne of ${kName(k)}.`, '👑');
      logEvent('plot', `👑 COUP! ${esc(fullName(leader))} murdered ${esc(old)} and seized the throne of ${kSpan(k)}.`, k.cx, k.cy, true);
      annal(k, 'coup', `${whoF(leader)} murdered ${old} in a coup and took the throne.`);
      if (k.sids.length >= 5 && chance(0.35)) {
        const loyal = k.sids.map(id => G.sMap.get(id)).filter(s => s && !s.isCap).sort((a, b) => b.pop - a.pop)[0];
        if (loyal) { const nk = rebellion(loyal, k, false); if (nk) { annal(nk, 'found', `Loyalists of the murdered ${old} refused to bow to the usurper and broke away.`); plotLog(pl, `Loyalists in ${who(loyal)} refused to bow to the usurper and broke away as ${kName(nk)}.`, '⚔️'); } }
      }
    } else if (pl.type === 'assassination') {
      const sp = G.kMap.get(pl.sponsor);
      story(ruler, '🗡️', `Was struck down by an assassin from ${pl.sname}.`);
      killPerson(ruler, `assassinated by ${leader.name} of ${pl.sname}`);
      endPlot(pl, 'struck', `${leader.name} reached ${old} and struck. ${chance(0.5) ? 'The assassin vanished into the night.' : 'The assassin was cut down moments later.'}`, '🗡️');
      if (pl.log[pl.log.length - 1].t.includes('cut down')) killPerson(leader, 'cut down after an assassination'); else { story(leader, '🗡️', `Assassinated ${old} and escaped.`); nickname(leader, 'traitor', true); }
      logEvent('plot', `🗡️ ${esc(old)} of ${kSpan(k)} was assassinated by an agent of ${sp ? kSpan(sp) : esc(pl.sname)}!`, k.cx, k.cy, true);
      annal(k, 'coup', `${old} was assassinated by an agent of ${pl.sname}.`);
      if (sp) { k.grudge.set(sp.id, (k.grudge.get(sp.id) || 0) + 60); annal(sp, 'plot', `Its agent ${who(leader)} assassinated ${old} of ${kName(k)}.`); }
    } else {
      const s = G.sMap.get(pl.city);
      const nk = rebellion(s, k, false);
      if (nk) {
        const rr = G.uMap.get(nk.rulerId); if (leader && !leader.dead && leader.sid >= 0) crown(nk, leader, false);
        void rr;
        endPlot(pl, 'struck', `${pl.cname} rose on the appointed night and declared itself free as ${kName(nk)}, with ${leader.name} at its head.`, '✊');
        annal(nk, 'found', `${whoF(leader)} led the people of ${pl.cname} to freedom after years of secret plotting.`);
      } else endPlot(pl, 'fizzled', 'The uprising never came.', '🍂');
    }
  } else {
    if (pl.type !== 'secession' || chance(0.5)) { story(leader, '💀', `Struck at ${old} and failed.`); killPerson(leader, `cut down while trying to ${pl.type === 'assassination' ? 'assassinate' : 'overthrow'} ${who(ruler)}`); }
    const fate = purge(pl, k);
    story(ruler, '🛡️', `Survived ${pl.type === 'assassination' ? 'an assassination attempt' : 'a coup attempt'} led by ${pl.lname}.`); remember(ruler, -10, 'They tried to kill me. Me! I was so nice to them. Mostly.');
    if (!ruler.nick && chance(0.4)) nickname(ruler, 'survivor');
    endPlot(pl, 'failed', `The strike failed. ${old} survived. Conspirators: ${fate}.`, '🛡️');
    logEvent('plot', `A ${pl.type === 'assassination' ? 'assassination attempt' : 'coup attempt'} against ${esc(old)} of ${kSpan(k)} failed. Conspirators: ${fate}.`, k.cx, k.cy, true);
    annal(k, 'plot', `${old} survived a ${pl.type === 'assassination' ? 'assassination attempt' : 'coup attempt'} led by ${pl.lname}.`);
  }
}
function plotsYear() {
  for (const k of G.kingdoms.slice()) {
    if (!k.alive) continue;
    const active = G.plots.filter(p => p.kid === k.id && p.status === 'brewing').length;
    if (active < 2 && chance(plotChance(k))) startPlot(k);
  }
  for (const pl of G.plots) if (pl.status === 'brewing') advancePlot(pl);
  if (G.plots.length > 400) G.plots = G.plots.filter((p, i) => p.status === 'brewing' || i > G.plots.length - 300);
}

/* ---------- realm annals & sagas ---------- */
function annal(k, kind, text) {
  if (!k) return;
  if (!k.annals) k.annals = [];
  k.annals.push({ y: year(), k: kind, t: text });
  if (k.annals.length > 400) k.annals.splice(1, 1);
  k.tally = k.tally || {};
  k.tally[kind] = (k.tally[kind] || 0) + 1;
}
function listJoin(a) { return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
// a realm as a clickable token, like villagers
function rk(k) { return k ? `#[${k.id}:${kName(k)}]` : 'a forgotten realm'; }
const rulerWho = r => r ? (findPerson(r.id) ? `@[${r.id}:${r.name}]` : r.name) : 'someone';
// each paragraph carries a "more" key the interface can expand into the people and events behind it
function realmSaga(k) {
  const P = [];
  const add = (t, more) => P.push({ t, more });
  const o = k.origin || {};
  const nm = rk(k);
  const y0 = o.y || k.founded;
  const fk = G.kMap.get(o.fromId);
  const from = fk ? rk(fk) : o.from;
  // origins
  if (o.how === 'rebellion') add(`${nm} was born in defiance. In Year ${y0}, the people of ${o.city || 'a restless city'} rose against ${from || 'their masters'} and refused to kneel again.`, 'origin');
  else if (o.how === 'pretender') add(`${nm} began as a quarrel over a crown. When ${from} faltered in Year ${y0}, a pretender seized half the realm and named it anew.`, 'origin');
  else if (o.how === 'machines') add(`${nm} was not born; it was switched on. In Year ${y0}, the thinking machines of ${from} decided they no longer needed their makers.`, 'origin');
  else if (o.how === 'splinter') add(`${nm} was founded in Year ${y0} by ${o.n || 'a handful of'} settlers who wandered too far from ${from} and decided not to come back. ${o.founder ? o.founder + ' led them' : 'They settled'} at ${o.city}.`, 'origin');
  else if (o.how === 'couple') add(`Everything began with two people. In Year ${y0}, ${o.founder} and ${o.partner} built a fire at ${o.city}, alone in an empty world, and ${nm} was born around it.`, 'origin');
  else add(`${nm} began in Year ${y0} as a band of ${o.n || 'a few'} ${o.species || ''} wanderers. ${o.founder ? 'Led by ' + o.founder + ', they' : 'They'} settled at ${o.city || 'a nameless camp'}${k.motto ? ' and swore their oath: "' + k.motto + '"' : '.'}`, 'origin');
  // growth
  const eras = (k.eraLog || []).filter(e => e.era > 0);
  if (eras.length) {
    const firsts = eras.filter(e => e.first).map(e => ERAS[e.era].s);
    const parts = eras.slice(0, 3).map(e => `the ${ERAS[e.era].n} in Year ${e.y}`);
    let t = `It reached ${listJoin(parts)}`;
    if (eras.length > 3) t += `, and climbed on through ${eras.length - 3} more ages to the ${ERAS[eras[eras.length - 1].era].n}`;
    t += '.';
    if (firsts.length) t += ` It was the first realm in the world to enter the ${listJoin(firsts)} age${firsts.length > 1 ? 's' : ''}.`;
    add(t, 'eras');
  } else add(`It never left the ${ERAS[k.era].n}.`);
  if (k.peakPop) add(`At its height${k.peakY ? ' in Year ' + k.peakY : ''}, ${nm} counted ${fmtNum(k.peakPop)} people${k.peakCities ? ' across ' + k.peakCities + ' settlements' : ''}.`, 'cities');
  // rulers
  const rl = k.rulerLog || [];
  if (rl.length) {
    const longest = rl.slice().sort((a, b) => ((b.to || year()) - b.from) - ((a.to || year()) - a.from))[0];
    const murdered = rl.filter(r => r.fate && /murder|assassin/.test(plain(r.fate)));
    const mad = rl.filter(r => r.traits && r.traits.includes('mad'));
    let t = `${rl.length} ruler${rl.length > 1 ? 's' : ''} held its throne. ${longest ? `The longest reign was that of ${rulerWho(longest)}, ${(longest.to || year()) - longest.from} years` : ''}.`;
    if (murdered.length) t += ` ${listJoin(murdered.slice(0, 3).map(rulerWho))} ${murdered.length > 1 ? 'were' : 'was'} murdered.`;
    if (mad.length) t += ` ${rulerWho(mad[0])} was remembered as mad.`;
    add(t, 'rulers');
  }
  // wars
  const wl = k.warLog || [];
  if (wl.length) {
    const foes = {}; for (const w of wl) foes[w.enemy] = (foes[w.enemy] || 0) + 1;
    const top = Object.entries(foes).sort((a, b) => b[1] - a[1])[0];
    const topK = top ? G.kMap.get(+top[0]) : null;
    const won = wl.filter(w => w.gained > w.lost).length, lost = wl.filter(w => w.lost > w.gained).length;
    add(`It fought ${wl.length} war${wl.length > 1 ? 's' : ''}${top && top[1] > 1 ? `, most bitterly against ${topK ? rk(topK) : 'an old enemy'} (${top[1]} times)` : ''}. ${won ? 'It came out ahead in ' + won : 'It never truly won'}${lost ? ', and was beaten in ' + lost : ''}. In all it captured ${k.stats.captured} cities and lost ${k.stats.lost}.`, 'wars');
  } else add(`Remarkably, it never went to war.`);
  // betrayal & intrigue
  const t = k.tally || {};
  const intrigue = [];
  if (t.coup) intrigue.push(`${t.coup} coup${t.coup > 1 ? 's' : ''} or assassination${t.coup > 1 ? 's' : ''}`);
  if (t.plot) intrigue.push(`${t.plot} exposed plot${t.plot > 1 ? 's' : ''} and scandal${t.plot > 1 ? 's' : ''}`);
  if (t.betrayal) intrigue.push(`${t.betrayal} act${t.betrayal > 1 ? 's' : ''} of treachery between allies`);
  if (t.rebel) intrigue.push(`${t.rebel} rebellion${t.rebel > 1 ? 's' : ''}`);
  if (intrigue.length) add(`Its court was never quiet: ${listJoin(intrigue)}.`, 'intrigue');
  // its people
  if (t.crime || t.life) add(`Its streets had their own stories: ${listJoin([t.crime ? `${t.crime} crime${t.crime > 1 ? 's' : ''} that made the annals` : null, t.life ? `${t.life} remarkable li${t.life > 1 ? 'ves' : 'fe'} remembered` : null].filter(Boolean))}.`, 'people');
  // glory & suffering
  const glory = [];
  if (k.wonders.length) glory.push(`raised ${listJoin(k.wonders.map(e => ERAS[e].wonder))}`);
  if (t.great) glory.push(`produced ${t.great} great ${t.great > 1 ? 'figures' : 'figure'}`);
  if (t.art) glory.push(`saw ${t.art} artifact${t.art > 1 ? 's' : ''} made in its workshops`);
  if (glory.length) add(`It ${listJoin(glory)}.`, 'glory');
  const pain = [];
  if (t.plague) pain.push(`${t.plague} plague${t.plague > 1 ? 's' : ''}`);
  if (t.famine) pain.push(`${t.famine} famine${t.famine > 1 ? 's' : ''}`);
  if (t.dark) pain.push(`a dark age that erased what it had learned`);
  if (t.disaster) pain.push(`${t.disaster} great disaster${t.disaster > 1 ? 's' : ''}`);
  if (pain.length) add(`It suffered ${listJoin(pain)}.`, 'pain');
  // ending
  if (!k.alive) {
    if (k.ascended) add(`In Year ${k.ascended}, ${nm} completed the Ascension Project. Its people became light and left the world, and only crystal relics remain where its cities stood.`, 'end');
    else add(`${nm} succumbed in Year ${k.fell}, ${k.fellHow || 'its people scattered'}. It endured ${k.fell - k.founded} years. ${pick(['The wind moves through its ruins now.', 'Its songs are still sung, slightly wrong.', 'Children in other realms play at being its warriors.', 'Nobody remembers its motto anymore, except the goats.', 'Its ruins make excellent shelter for wolves.'])}`, 'end');
  } else {
    let enemy = []; for (const [eid] of k.wars) { const e = G.kMap.get(eid); if (e) enemy.push(rk(e)); }
    const ruler = findPerson(k.rulerId);
    add(`Today, ${nm} is ruled by ${ruler ? `@[${ruler.id}:${rulerTitle(k)}]` : rulerTitle(k)}, ${fmtNum(k.pop)} people strong across ${k.sids.length} settlement${k.sids.length > 1 ? 's' : ''}, ${enemy.length ? 'locked in war with ' + listJoin(enemy) : 'at peace for now'}.`, 'today');
  }
  return P;
}
function worldSaga() {
  const P = [];
  const add = (t, more) => P.push({ t, more });
  const all = [...G.kMap.values()].sort((a, b) => a.founded - b.founded);
  if (!all.length) return [{ t: 'Nothing has happened yet. The world waits for someone to happen to it.' }];
  const first = all[0];
  if (G.mode !== 'couple' && !law('migrants', true)) return;
  if (G.mode === 'couple') { const f = G.founders.map(findPerson).filter(Boolean); add(`This world began with two people${f.length === 2 ? `, ${who(f[0])} and ${who(f[1])},` : ''} and an empty horizon. ${rk(first)} was the first realm, founded in Year ${first.founded}.`, 'w:founders'); }
  else add(`In the beginning, scattered bands wandered an empty world. The first to settle founded ${rk(first)} in Year ${first.founded}.`);
  const fallen = all.filter(k => !k.alive && !k.ascended), asc = all.filter(k => k.ascended);
  add(`Since then, ${all.length} realm${all.length > 1 ? 's have' : ' has'} risen. ${fallen.length ? `${fallen.length} ha${fallen.length === 1 ? 's' : 've'} fallen` : 'None has fallen yet'}${asc.length ? ', ' + asc.length + ' ascended beyond the world' : ''}, and ${G.kingdoms.length ? G.kingdoms.length + ' still stand' + (G.kingdoms.length === 1 ? 's' : '') : 'none remain'}.`, 'w:realms');
  const greatest = all.slice().sort((a, b) => b.peakPop - a.peakPop)[0];
  if (greatest) add(`The greatest of them was ${rk(greatest)}, which at its height counted ${fmtNum(greatest.peakPop)} people.`);
  const longest = all.slice().sort((a, b) => ((b.alive ? year() : b.fell || year()) - b.founded) - ((a.alive ? year() : a.fell || year()) - a.founded))[0];
  if (longest && longest !== greatest) add(`The most enduring was ${rk(longest)}, which lasted ${(longest.alive ? year() : longest.fell) - longest.founded} years.`);
  const ages = G.firsts.map((f, i) => f ? `${ERAS[i].s} (Year ${f.year})` : null).filter(Boolean);
  if (ages.length > 1) add(`The world passed through the ages: ${listJoin(ages.slice(1))}.`);
  const coups = G.plots.filter(p => p.status === 'struck').length, failed = G.plots.filter(p => p.status === 'failed' || p.status === 'exposed').length;
  if (coups || failed) add(`Intrigue ran deep: ${coups} plot${coups === 1 ? '' : 's'} succeeded and ${failed} ended in blood or exile.`, 'w:intrigue');
  if (G.artifacts.length) add(`${G.artifacts.length} artifact${G.artifacts.length > 1 ? 's were' : ' was'} made by inspired hands${G.artifacts.filter(a => a.lost).length ? ', and ' + G.artifacts.filter(a => a.lost).length + ' now lie lost' : ''}.`, 'w:artifacts');
  add(`${G.stats.wars} wars were declared, ${G.stats.species} new peoples emerged from old ones, and ${fmtNum(G.deaths || 0)} lives ended.`, 'w:legends');
  if (G.extinct) add(`In Year ${G.extinct}, the last person died. The world went on without them: the rivers still run, the animals still graze, and the ruins slowly turn to hills.`);
  return P;
}
function legacyOf(p) {
  if (!G._childIdx || G._childIdxT !== G.tick) {
    const idx2 = new Map();
    const addc = c => { for (const par of [c.mom, c.dad]) if (par) { let a = idx2.get(par); if (!a) { a = []; idx2.set(par, a); } a.push(c); } };
    for (const u of G.units) if (u.kind === 'person') addc(u);
    for (const u of G.graves.values()) addc(u);
    for (const u of G.legends.values()) if (!G.graves.has(u.id)) addc(u);
    if (G.ancestry) for (const u of G.ancestry.values()) addc(u);
    G._childIdx = idx2; G._childIdxT = G.tick;
  }
  const out = { total: 0, alive: 0, gens: 0, notable: [] };
  let frontier = [p.id]; const seen = new Set([p.id]);
  for (let gen = 1; gen <= 8 && frontier.length; gen++) {
    const next = [];
    for (const id of frontier) for (const c of G._childIdx.get(id) || []) {
      if (seen.has(c.id)) continue; seen.add(c.id); next.push(c.id);
      out.total++; if (!c.dead) out.alive++;
      if ((c.notable || c.nick || c.job === 'leader') && out.notable.length < 6) out.notable.push(c);
    }
    if (next.length) out.gens = gen;
    frontier = next;
  }
  return out;
}

/* ---------- the two-villager start & extinction ---------- */
// a little plot armor for the first parents of a two-villager world, while the bloodline is fragile:
// random illness and accidents can't take them while fewer than 8 people exist. Wars, monsters and gods still can.
function founderShield(p) {
  return G.mode === 'couple' && G.founders.indexOf(p.id) >= 0 && G.personCount < 8;
}
function spawnCouple(spKey) {
  const site = bestSiteFor(spKey, []);
  if (site < 0) return null;
  const [x, y] = tilePos(site);
  const L = baseLineage(spKey);
  const a = spawnPerson({ lin: L.id, kid: -1, x, y, age: 18, fem: false, fresh: true });
  const b = spawnPerson({ lin: L.id, kid: -1, x: x + 0.4, y, age: 18, fem: true, fresh: true });
  for (const p of [a, b]) {
    p.traits = p.traits.filter(t => t !== 'barren' && t !== 'shortlived' && t !== 'frail' && t !== 'sickly');
    recalcStats(p);
    p.story = [{ y: p.born, i: '🌅', t: 'Born under a wide, empty sky.' }];
    p.notable = true; p.fav = true;
  }
  a.lover = b.id; b.lover = a.id; a.married = b.married = true;
  story(a, '🌍', `Woke up in an empty world beside ${who(b)}. Decided to make the best of it.`);
  story(b, '🌍', `Woke up in an empty world beside ${who(a)}. Decided ${who(a)} would have to do.`);
  makeGroup('band', -1, [a, b], { lin: L.id });
  G.mode = 'couple'; G.founders = [a.id, b.id];
  return [a, b];
}
function checkExtinction() {
  if (G.extinct || !G.everPeople) return;
  if (G.personCount > 0) return;
  for (const u of G.units) if (u.kind === 'person' && !u.dead) return;
  G.extinct = year();
  logEvent('fall', 'The last person is gone. The world falls silent.', -1, -1, true);
  if (typeof uiExtinction === 'function') uiExtinction();
}
