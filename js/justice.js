'use strict';
/* ============================================================
   YAN BOX — crime & justice: how much crime each town has, who
   gets caught (and who gets blamed instead), courts that work
   differently under each kind of government, prisons, cold cases
   that come back to light, and outlaws who band together.
   ============================================================ */

/* ---------- courts ---------- */
// each government judges its people in its own way
const COURTS = {
  elders: { n: 'Council of elders', d: 'Blood prices, ordeals and exile, by custom older than anyone remembers.' },
  crown: { n: 'Royal justice', d: 'The ruler hears every case personally, and their temper and their friendships decide it.' },
  temple: { n: 'Holy court', d: 'Sinners do penance in the temple. The worst are handed to the gods.' },
  jury: { n: 'Trial by jury', d: 'Evidence and a jury of neighbors. The rich can sometimes buy a verdict.' },
  machine: { n: 'Correction', d: 'Offenders are corrected. They come back calmer. Much calmer.' },
};
const COURT_OF = {
  Tribe: 'elders', Chiefdom: 'elders', Horde: 'elders', 'Outlaw Band': 'elders',
  Kingdom: 'crown', Empire: 'crown', 'Crowned Republic': 'crown', Junta: 'crown', Imperium: 'crown',
  Theocracy: 'temple',
  Republic: 'jury', Federation: 'jury', 'Merchant Republic': 'jury', Consortium: 'jury', 'Green Commune': 'jury', 'Planetary Union': 'jury', 'Stellar Concord': 'jury',
  Technocracy: 'machine', Collective: 'machine', Ascendancy: 'machine', Dominion: 'machine', Hive: 'machine',
};
function courtOf(k) { return (k && COURT_OF[GOVS[k.gov].n]) || 'crown'; }
const CRIME_WEIGHT = { theft: 1, fraud: 1, 'artifact theft': 1.5, arson: 2, murder: 3 };
const HARSH = { lenient: 0.5, normal: 1, harsh: 1.8 };
const hasJail = s => s && s.tier >= 2 && law('prisons', true);

/* ---------- how much crime a town has ---------- */
// warriors who aren't away at war keep the peace
function guardCover(s) {
  let adults = 0, guards = 0;
  for (const p of s.people) { if (!isAdult(p)) continue; adults++; if (p.job === 'warrior' && !p.grp) guards++; }
  return adults ? clamp(guards / adults * 6, 0, 1) : 0;
}
// how unevenly coins are spread: 0 when everyone is about as poor as everyone else
function wealthGap(s) {
  const c = []; for (const p of s.people) if (isAdult(p)) c.push(p.coins || 0);
  if (c.length < 4) return 0;
  c.sort((a, b) => a - b);
  const top = c[Math.floor(c.length * 0.9)], mid = c[c.length >> 1];
  return clamp((top - mid) / (top + 20), 0, 1);
}
// chance a crime in this town is noticed and pinned on the right person
function catchChance(p, s, k) {
  const cap = G.uMap.get(s.captain);
  let c = 0.18 + guardCover(s) * 0.3 + (cap && !cap.dead ? 0.06 : 0) + (k && hasTech(k, 'Law') ? 0.08 : 0) + (k && k.era >= 8 ? 0.1 : 0);
  if (k && rulerTraits(k).includes('paranoid')) c += 0.2;
  if (p.traits.includes('lucky')) c -= 0.15;
  if (p.traits.includes('silver')) c -= 0.08;
  return clamp(c, 0.05, 0.9);
}
// how often villagers here turn to crime, as a multiplier on their yearly temptation
function crimeMult(s) { return 0.5 + (s.crime === undefined ? 0.15 : s.crime) * 1.5; }

function crimeYear(s, k) {
  if (!law('crime', true)) { s.crime = 0; return; }
  const size = clamp(Math.log(Math.max(1, s.pop)) / Math.log(220), 0, 1);
  const target = clamp(0.04 + (1 - s.happy) * 0.28 + wealthGap(s) * 0.25 + (s.hungry ? 0.2 : 0) + size * 0.1 + (s.unsolved || 0) * 0.02 - guardCover(s) * 0.3, 0, 1)
    * law('crimeRate', 1);
  s.crime = lerp(s.crime === undefined ? 0.15 : s.crime, clamp(target, 0, 1), 0.35);
  if (s.unsolved) s.unsolved = Math.max(0, s.unsolved - 0.5);
  coldCases(s, k);
}

/* ---------- crimes that go unsolved ---------- */
// someone has to be blamed: the stranger, the ex-convict, the victim's rival, the one nobody likes
function scapegoat(s, culprit, victim) {
  let best = null, bs = -1;
  for (const o of s.people) {
    if (o === culprit || o === victim || !isAdult(o) || o.grp || o.jailT || o.job === 'leader') continue;
    let sc = rand(0, 20) + (o.crimes || 0) * 15 + (o.fresh || o.lastHome ? 10 : 0) + (100 - respectOf(o)) * 0.3;
    if (victim && victim.rival === o.id) sc += 25;
    if (victim && opinion(victim, o) < -30) sc += 15;
    if (sc > bs) { bs = sc; best = o; }
  }
  return best;
}
function unsolvedCrime(culprit, crime, s, k, victim) {
  s.unsolved = (s.unsolved || 0) + 1;
  if (!s.cases) s.cases = [];
  const c = { y: year(), crime, culprit: culprit.id, victim: victim ? victim.id : 0, framed: 0 };
  // the machine courts never guess; everyone else sometimes does, mostly when the crime is serious
  if (courtOf(k) !== 'machine' && chance((CRIME_WEIGHT[crime] || 1) >= 2 ? 0.3 : 0.07)) {
    const sus = scapegoat(s, culprit, victim);
    if (sus) {
      story(sus, '🫵', `Was accused of ${crime}${victim ? ` against ${who(victim)}` : ''}. Swore they had nothing to do with it.`);
      remember(sus, -20, 'I did not do it. Nobody believes me. I barely believe me.');
      const v = judge(sus, crime, s, k, { innocent: true });
      if (v !== 'acquitted' && v !== 'pardoned') {
        c.framed = sus.id;
        story(culprit, '🤐', `Watched ${who(sus)} take the blame for their ${crime}. Said nothing.`);
        remember(culprit, -6, 'It should have been me. I am glad it was not me.');
      }
    }
  }
  s.cases.push(c);
  if (s.cases.length > 8) s.cases.shift();
}
// the truth has a way of coming out
function coldCases(s, k) {
  if (!s.cases || !s.cases.length) return;
  for (const c of s.cases.slice()) {
    if (year() - c.y > 40) { s.cases.splice(s.cases.indexOf(c), 1); continue; }
    const real = G.uMap.get(c.culprit);
    if (!real || real.dead) { if (!c.framed) s.cases.splice(s.cases.indexOf(c), 1); continue; }
    const p = 0.04 + (courtOf(k) === 'jury' ? 0.05 : 0) + (hasTech(k, 'Law') ? 0.03 : 0) + (real.pers && real.pers.loyalty > 0.7 ? 0.04 : 0);
    if (!chance(p)) continue;
    s.cases.splice(s.cases.indexOf(c), 1);
    const framed = c.framed ? findPerson(c.framed) : null;
    if (framed) {
      const free = framed.jailT > 0;
      if (free) release(framed, false);
      story(framed, '🕊️', `Was cleared of the ${c.crime} they never committed, ${year() - c.y} years too late.${framed.dead ? '' : ' Asked for an apology. Got a basket of turnips.'}`);
      if (!framed.dead) { remember(framed, 25, 'Innocent. I said so. I said so for years.'); esteem(framed, 15); framed.crimes = Math.max(0, (framed.crimes || 0) - 1); }
      logEvent('crime', `The truth came out in ${sName(s)}: ${who(real)} had committed the ${c.crime} that ${who(framed)} was punished for.`, s.x, s.y, true);
      annal(k, 'crime', `${who(framed)} was cleared of a ${c.crime} after ${year() - c.y} years. The real culprit was ${who(real)}.`);
      s.happy = clamp(s.happy - 0.05, 0, 1);
    } else {
      story(real, '🔎', `Was finally found out for a ${c.crime} committed ${year() - c.y} years ago.`);
    }
    judge(real, c.crime, s, k, { late: true });
  }
}

/* ---------- the courts ---------- */
// opts.innocent: they didn't do it (only the court doesn't know that)
function judge(culprit, crime, s, k, opts) {
  const v = courtCase(culprit, crime, s, k, opts || {});
  const t = G.stats.verdicts || (G.stats.verdicts = {});
  t[v] = (t[v] || 0) + 1;
  if (opts && opts.innocent && v !== 'acquitted' && v !== 'pardoned') t.wrongful = (t.wrongful || 0) + 1;
  return v;
}
function courtCase(culprit, crime, s, k, opts) {
  if (!culprit || culprit.dead) return 'none';
  const court = courtOf(k);
  const ruler = findPerson(k.rulerId);
  const tr = rulerTraits(k);
  const sev = CRIME_WEIGHT[crime] || 1;
  const J = HARSH[law('justice', 'normal')] || 1;
  const rn = ruler && !ruler.dead ? who(ruler) : 'the elders';
  const record = v => { if (!opts.innocent || (v !== 'acquitted' && v !== 'pardoned')) culprit.crimes = (culprit.crimes || 0) + (v === 'acquitted' ? 0 : 1); };

  // friends of power: rulers who hear cases themselves go easy on their own
  if ((court === 'crown' || court === 'elders') && ruler && (ruler.lover === culprit.id || ruler.friend === culprit.id || related(ruler, culprit) || opinion(ruler, culprit) > 55) && !(crime === 'murder' && tr.includes('just'))) {
    const rel = ruler.lover === culprit.id ? 'their own spouse' : ruler.friend === culprit.id ? 'their best friend' : related(ruler, culprit) ? 'their own kin' : 'their old friend';
    story(culprit, '⚖️', `Was pardoned for ${crime} by ${rel}, ${who(ruler)}, who said "just don't do it again, and don't tell anyone."`);
    story(ruler, '🙈', `Pardoned ${who(culprit)} for ${crime}. The people noticed.`);
    remember(culprit, 6, 'Being related to the ruler is the best job I ever had.');
    if (s) s.happy = clamp(s.happy - 0.04, 0, 1);
    record('pardoned');
    return 'pardoned';
  }

  let v;
  if (court === 'elders') {
    // custom: pay the family, survive the ordeal, or leave
    if (crime !== 'murder' && (culprit.coins || 0) >= 8 && chance(0.6 / J)) v = 'restitution';
    else if (chance(0.3)) v = chance(0.45 + (culprit.traits.includes('lucky') ? 0.25 : 0) + (opts.innocent ? 0.1 : 0)) ? 'ordeal-passed' : (sev >= 3 && J >= 1 ? 'executed' : 'exiled');
    else v = sev >= 3 && J >= 1.5 ? 'executed' : chance(0.3 * sev * J) ? 'exiled' : 'fined';
  } else if (court === 'crown') {
    if (tr.includes('cruel') || tr.includes('mad') || (crime === 'murder' && tr.includes('just') && chance(0.5))) v = sev >= 2 || J >= 1.5 ? 'executed' : 'jailed';
    else if ((tr.includes('peaceful') || tr.includes('charismatic')) && J <= 1 && (culprit.crimes || 0) < 2) v = 'pardoned';
    else if (J <= 0.5) v = sev >= 3 ? 'exiled' : chance(0.5) ? 'pardoned' : 'fined';
    else if (sev >= 3) v = J >= 1.5 ? 'executed' : hasJail(s) && chance(0.6) ? 'jailed' : 'exiled';
    else v = hasJail(s) && chance(0.4) ? 'jailed' : chance(0.35 * J) ? 'exiled' : 'fined';
  } else if (court === 'temple') {
    if (sev >= 3 && J >= 1) v = chance(0.4 * J) ? 'executed' : 'penance';
    else v = chance(0.7) ? 'penance' : 'fined';
  } else if (court === 'jury') {
    // rich defendants sometimes buy their way out
    const purse = culprit.coins || 0;
    if (purse >= 40 && chance(0.25 + (k.gov === GOV['Merchant Republic'] || k.gov === GOV.Consortium ? 0.2 : 0))) v = 'bribed';
    else if (chance(opts.innocent ? 0.5 : 0.12)) v = 'acquitted';
    else if (sev >= 3) v = J >= 1.8 && chance(0.4) ? 'executed' : hasJail(s) ? 'jailed' : 'exiled';
    else v = hasJail(s) && chance(0.5 * J) ? 'jailed' : 'fined';
  } else v = 'reeducated';

  switch (v) {
    case 'executed':
      story(culprit, '⚖️', `Was sentenced to death by ${court === 'temple' ? 'the holy court' : court === 'elders' ? 'the elders' : rn} for ${crime}.`);
      if (opts.innocent) logEvent('crime', `${who(culprit)} was executed in ${sName(s)} for ${crime}, still swearing they were innocent.`, s.x, s.y, false);
      record(v); killPerson(culprit, `executed for ${crime}`);
      return v;
    case 'exiled':
      story(culprit, '⚖️', `Was exiled from ${who(s)} by ${court === 'elders' ? 'the elders' : rn} for ${crime}.`); remember(culprit, -30, 'Exiled. Fine. I never liked {city} anyway.');
      record(v); banish(culprit, k);
      return v;
    case 'jailed': {
      const yrs = Math.max(1, Math.round(sev * rand(2, 5) * J));
      record(v); imprison(culprit, s, yrs, `for ${crime}`);
      return v;
    }
    case 'penance': {
      const yrs = Math.max(1, Math.round(sev * rand(1, 3) * J));
      story(culprit, '🕯️', `Was sentenced to ${yrs} year${yrs > 1 ? 's' : ''} of penance in the temple of ${who(s)} for ${crime}.`);
      record(v); imprison(culprit, s, yrs, `doing penance for ${crime}`, 'penance');
      return v;
    }
    case 'reeducated': {
      const yrs = Math.max(1, Math.round(sev * rand(0.5, 1.5)));
      story(culprit, '🔧', `Was taken for correction after ${crime}.`);
      record(v); imprison(culprit, s, yrs, `in correction for ${crime}`, 'correction');
      return v;
    }
    case 'restitution': {
      const n = Math.min(culprit.coins, randi(8, 30));
      culprit.coins -= n;
      story(culprit, '⚖️', `Paid a blood price of ${n} coins to settle the matter of the ${crime}, as custom demands.`);
      remember(culprit, -8, 'Expensive lesson. The elders did not even say thank you.');
      record(v); return v;
    }
    case 'ordeal-passed':
      story(culprit, '🔥', `Was put to the ordeal for ${crime}: ${pick(['carried a hot stone nine paces', 'swam the cold river at night', 'spent a night alone on the barrow hill'])}. Survived, and was declared innocent.`);
      remember(culprit, 12, 'The spirits say I am innocent. The spirits are very wise.');
      return 'acquitted';
    case 'bribed': {
      const n = Math.min(culprit.coins, randi(25, 60));
      culprit.coins -= n;
      story(culprit, '💰', `Was found not guilty of ${crime}. ${n} coins had changed hands the night before.`);
      if (chance(0.3)) logEvent('crime', `A jury in ${sName(s)} acquitted ${who(culprit)} of ${crime}. Rumors of bribery spread fast.`, s.x, s.y, false);
      if (s) s.happy = clamp(s.happy - 0.03, 0, 1);
      return v;
    }
    case 'acquitted':
      story(culprit, '⚖️', `Stood trial for ${crime} and was acquitted by a jury of their neighbors.`);
      remember(culprit, 15, 'Twelve people looked at me and said: not guilty. Best day of my life.');
      return v;
    case 'pardoned':
      story(culprit, '⚖️', `Was pardoned by ${rn} for ${crime}. Promised to do better. Probably won't.`); remember(culprit, 10, 'Pardoned! The ruler is soft. Good to know.');
      record(v); return v;
    default:
      story(culprit, '⚖️', `Was fined everything they owned for ${crime}.`); culprit.coins = 0; remember(culprit, -15, 'They took my coins. And my dignity. Mostly the coins.');
      record('fined');
      if (culprit.crimes >= 2 && crime === 'theft') nickname(culprit, 'thief');
      return 'fined';
  }
}
function banish(p, k) {
  if (p.jailT) release(p, false);
  setHome(p, -1); p.kid = -1; p.exile = true; p.exileFrom = k ? k.id : -1; p.st = 'idle';
}

/* ---------- prison ---------- */
function imprison(p, s, years, why, kind) {
  if (!hasJail(s) && !kind) { banish(p, G.kMap.get(s.kid)); return; }
  p.jailT = years; p.jailS = s.id; p.jailKind = kind || 'jail';
  if (p.grp) { const g = G.groups.get(p.grp); if (g) g.members = g.members.filter(id => id !== p.id); p.grp = 0; }
  p.st = 'jail'; p.mv = false; p.x = s.x + 0.5; p.y = s.y + 0.5;
  if (!kind) story(p, '⛓️', `Was locked up in the gaol of ${who(s)} for ${years} year${years > 1 ? 's' : ''}, ${why}.`);
  remember(p, -25, kind === 'correction' ? 'They are very polite here. That is the worst part.' : 'Four walls. One window. Too much time to think.');
}
function release(p, served) {
  const kind = p.jailKind;
  p.jailT = 0; p.jailS = 0; p.jailKind = undefined; p.st = 'idle';
  if (p.dead || !served) return;
  // some come out better; some come out worse
  const reform = kind === 'correction' ? 0.9 : kind === 'penance' ? 0.6 : 0.4 + (p.pers ? p.pers.loyalty * 0.3 : 0);
  if (kind === 'correction') {
    for (const t of ['bloodthirsty', 'cruel', 'greedy', 'paranoid']) if (p.traits.includes(t)) removeTrait(p, t);
    if (p.pers) { p.pers.temper *= 0.5; p.pers.greed *= 0.5; }
    story(p, '🙂', pick(['Came back from correction smiling at everyone. Nobody is sure they like it.', 'Was released from correction, polite, punctual and strangely quiet.']));
  } else if (chance(reform)) {
    if (p.pers) p.pers.greed = Math.max(0, p.pers.greed - 0.25);
    story(p, '🌱', kind === 'penance' ? 'Finished their penance and walked out of the temple a gentler person.' : 'Walked out of the gaol determined to live honestly.');
    remember(p, 15, 'A free life. An honest one, this time.');
  } else {
    if (p.pers) { p.pers.greed = Math.min(1, p.pers.greed + 0.15); p.pers.temper = Math.min(1, p.pers.temper + 0.1); }
    story(p, '😈', 'Came out of the gaol harder than they went in, and with new friends who knew a few tricks.');
    remember(p, -10, 'Prison taught me plenty. None of it was honesty.');
    if ((p.crimes || 0) >= 2) nickname(p, 'thief');
  }
}
// called instead of the normal yearly life while someone is locked up
function prisonYear(p, s, k) {
  const js = G.sMap.get(p.jailS);
  if (!js) { story(p, '🏚️', 'Walked out of a gaol whose town no longer existed.'); release(p, false); return; }
  if (--p.jailT <= 0) { release(p, true); return; }
  // escapes, mostly when the guards are few or the town is in trouble
  const esc = (0.01 + (1 - guardCover(js)) * 0.015 + (js.siege ? 0.15 : 0)) * (p.jailKind === 'jail' ? 1 : 0.3);
  if (chance(esc)) {
    story(p, '🏃', pick(['Escaped from the gaol through a tunnel dug with a spoon.', 'Slipped out of the gaol while the guard was asleep.', 'Walked out of the gaol in a borrowed hat. Nobody stopped them.']));
    if (chance(0.35) || p.notable) logEvent('crime', `${who(p)} escaped from the gaol of ${sName(js)}.`, js.x, js.y, false);
    banish(p, G.kMap.get(js.kid));
    p.outlaw = true;
    return;
  }
  if (chance(0.15)) story(p, '⛓️', pick(['Counted the stones in the wall again. Still 412.', 'Taught a rat to sit. The guards were not impressed.', 'Wrote a long letter to nobody in particular.', 'Shared a cell, and eventually a friendship, with an old thief.']));
}

/* ---------- outlaws ---------- */
// exiles and escaped prisoners drift together, and enough of them found a hideout of their own
const OUTLAW_NAMES = ['Red Hand', 'Black Boot', 'Broken Wheel', 'Crooked Mile', 'Grey Hood', 'Nine Knives', 'Muddy Crown', 'Last Lantern', 'Hollow Oak', 'Moonless'];
function outlawYear() {
  if (!law('crime', true) || !law('outlaws', true)) return;
  if (year() - (G.lastHideout || -99) < 12) return;
  const outs = G.units.filter(u => u.kind === 'person' && !u.dead && u.sid < 0 && !u.grp && (u.exile || u.outlaw) && isAdult(u) && u.pers);
  if (outs.length < 3) return;
  for (const a of shuffle(outs)) {
    const band = outs.filter(o => (o.x - a.x) ** 2 + (o.y - a.y) ** 2 < 14 * 14 && G.landId[uTile(o)] === G.landId[uTile(a)]);
    if (band.length < 3) continue;
    const i = nearestTile(a.x, a.y, 10, j => buildable(j) && G.ownS[j] < 0 && G.bType[j] === BT.NONE && (G.tile[j] === T.FOREST || G.tile[j] === T.HILLS || G.tile[j] === T.TAIGA || G.tile[j] === T.JUNGLE || G.tile[j] === T.SWAMP));
    if (i < 0) continue;
    const from = G.kMap.get(a.exileFrom);
    const gov = GOV['Outlaw Band'];
    const s = foundSettlement(i % G.W, (i / G.W) | 0, -1, a.lin, band.slice(0, 12), { kopts: { gov, tech: from ? Math.max(0, from.tech - 3) : 0, base: pick(OUTLAW_NAMES), origin: { how: 'outlaws' } } });
    const k = G.kMap.get(s.kid);
    k.outlaw = true;
    for (const m of band.slice(0, 12)) { m.exile = false; m.outlaw = true; m.kid = k.id; story(m, '🏴', `Threw in their lot with the outlaws of ${who(s)}.`); }
    G.lastHideout = year();
    logEvent('crime', `Exiles and runaways founded an outlaw hideout, ${sName(s)}, and named themselves ${kSpan(k)}.`, s.x, s.y, true);
    // they hate the realm that cast them out, and raid its towns (outlawRaids) until they are strong enough for open war
    if (from && from.alive) { k.foe = from.id; k.grudge.set(from.id, 40); k.rel.set(from.id, -80); }
    return;
  }
}

// one line of justice numbers for tools/sim-check.js
function simCheckJustice() {
  let jailed = 0, out = 0, cr = 0, n = 0;
  for (const u of G.units) if (u.kind === 'person' && !u.dead) { if (u.jailT) jailed++; if (u.outlaw) out++; }
  for (const s of G.settlements) { cr += s.crime || 0; n++; }
  const v = G.stats.verdicts || {};
  return `  crime ${n ? (cr / n).toFixed(2) : '-'} jailed ${jailed} outlaws ${out} hideouts ${G.kingdoms.filter(k => k.outlaw).length} verdicts ${Object.entries(v).map(([a, b]) => a + ':' + b).join(',')}`;
}
