'use strict';
/* ============================================================
   YAN BOX — relations between realms: what each realm believes
   peace means (its creed), its reputation, pacts, alliances,
   tribute, shared threats and coalitions against aggressors.
   ============================================================ */

// What a realm believes world peace means. It comes from its government and its ruler.
//   war: how readily it goes to war at all
//   bully: how readily it attacks a realm less than half its strength
//   condemn: how much it holds aggression against the aggressor
//   tribute: how often it demands tribute from a weak realm instead of attacking it
//   peace: how quickly it makes peace once at war
const CREEDS = {
  live: { n: 'Live and let live', d: 'Leaves others alone, and stands up for the weak.', war: 0.6, bully: 0.25, condemn: 1.3, tribute: 0.4, peace: 1.6 },
  order: { n: 'Peace through order', d: 'Believes one strong realm should keep the rest in line. Takes tribute sooner than lives.', war: 1, bully: 0.7, condemn: 0.8, tribute: 0.75, peace: 1 },
  faith: { n: 'Peace among the faithful', d: 'At peace with its own faith, and ready for holy war against the rest.', war: 0.8, bully: 0.6, condemn: 1, tribute: 0.4, peace: 1 },
  might: { n: 'Might makes right', d: 'Sees no wrong in taking whatever it can.', war: 1.3, bully: 0.6, condemn: 0.3, tribute: 0.5, peace: 0.8 },
};
const GOV_CREED = {
  Tribe: 'live', Chiefdom: 'order', Kingdom: 'order', Empire: 'order', Theocracy: 'faith', Republic: 'live', Federation: 'live',
  Technocracy: 'live', Collective: 'order', Ascendancy: 'live', Horde: 'might', Dominion: 'might', 'Crowned Republic': 'live',
  'Merchant Republic': 'live', Junta: 'might', Consortium: 'order', 'Green Commune': 'live', 'Planetary Union': 'live', Imperium: 'order', 'Outlaw Band': 'might',
};
const repOn = () => law('reputation', true);
function creedOf(k) {
  if (k.outlaw) return 'might';
  const g = GOVS[k.gov];
  let c = GOV_CREED[g.n] || 'order';
  const tr = rulerTraits(k);
  if (tr.includes('peaceful') && c !== 'faith') c = 'live';
  else if ((tr.includes('warlike') || tr.includes('mad')) && !g.elect) c = 'might';
  return c;
}

/* ---------- reputation ---------- */
// Infamy (0-100) is how the world sees a realm's aggression: attacking the weak, breaking its word,
// atomic weapons. It fades slowly. Every realm holds it against the aggressor, some more than others.
function addInfamy(k, n, why) {
  if (!repOn() || !k || !k.alive || k.outlaw) return;
  const was = k.infamy;
  k.infamy = clamp(k.infamy + n, 0, 100);
  if (was < 50 && k.infamy >= 50 && year() - (k.infamyY || -99) > 30) {
    k.infamyY = year();
    annal(k, 'war', `Became feared and distrusted across the world ${why}.`);
    logEvent('war', `${kSpan(k)} is now feared and distrusted across the world ${why}.`, k.cx, k.cy, k.pop > 150);
  }
}
const repName = k => k.infamy >= 70 ? 'Reviled' : k.infamy >= 45 ? 'Feared' : k.infamy >= 20 ? 'Distrusted' : 'Honourable';
// a declaration of war is judged by the world: attacking a much weaker realm, or one you swore not to attack
function judgeWar(a, b, refused) {
  // outlaws are fair game: rooting out a bandit den that raids your towns is no crime
  if (a.outlaw || b.outlaw) return;
  const r = kPower(b) / Math.max(1, kPower(a));
  if (a.pacts.has(b.id)) addInfamy(a, 30, `for breaking its pact with ${kName(b)}`);
  if (b.liege === a.id) addInfamy(a, 15, `for attacking its own tributary, ${kName(b)}`);
  if (r < 0.5) addInfamy(a, (10 + (0.5 - r) * 40) * (refused ? 0.5 : 1), `for preying on weaker realms like ${kName(b)}`);
}

/* ---------- threats ---------- */
// A realm fears a much stronger neighbour that is distrusted or bent on conquest, and of course its enemies.
// Two realms that fear the same realm warm to each other and ally far more readily.
function findThreats(k) {
  const t = k.threats || (k.threats = new Set());
  t.clear();
  for (const [id] of k.wars) t.add(id);
  for (const o of G.kingdoms) {
    if (o === k || !o.alive || k.allies.has(o.id) || k.liege === o.id || !inContact(k, o)) continue;
    if (o.pw > k.pw * 1.6 && (o.infamy >= 20 || (o.creed === 'might' && o.wars.size))) t.add(o.id);
  }
}
function sharedThreat(a, b) {
  if (!a.threats || !b.threats) return null;
  for (const id of a.threats) if (id !== b.id && b.threats.has(id)) { const t = G.kMap.get(id); if (t && t.alive) return t; }
  return null;
}
function alliesPower(k) {
  let p = 0;
  for (const id of k.allies) { const o = G.kMap.get(id); if (o && o.alive) p += o.pw || 0; }
  const L = G.kMap.get(k.liege); if (L && L.alive) p += L.pw || 0;
  return p;
}

/* ---------- what one realm thinks of another ---------- */
// The opinion a realm drifts towards. With parts, it also lists the reasons, for the relations view.
function relTarget(a, b, gain, parts) {
  let o = 0;
  const add = (v, label) => { o += v; if (parts && Math.abs(v) >= 1) parts.push([label, Math.round(v)]); };
  add(a.sp === b.sp ? 15 : -4, a.sp === b.sp ? 'Same people' : 'A different people');
  if (a.religion >= 0 && a.religion === b.religion) add(15, 'Same faith');
  else if (a.religion >= 0 && b.religion >= 0) add(a.gov === GOV.Theocracy ? -22 : -6, 'Another faith');
  if (G.borders.has(pairKey(a.id, b.id))) add(-9, 'Border tension');
  if (a.allies.has(b.id)) add(30, 'Allies');
  if (a.pacts.has(b.id)) add(8, 'Pact of peace');
  if (a.trade.has(b.id)) add(15, 'Trading partners');
  add(Math.min(10, gain * 0.3), 'Has what we lack');
  if (a.wars.has(b.id)) add(-60, 'At war');
  const acap = G.sMap.get(a.capital);
  const agg = acap ? acap.genes.agg : 1;
  add(traitAdd(a, 'diplo') - (agg - 1) * 22, "The ruler's temper");
  if (G.omen && G.omen.opinion) add(G.omen.opinion, 'An omen');
  if (GOVS[a.gov].elect && GOVS[b.gov].elect) add(12, 'Both elect their rulers');
  if (a.gov === GOV.Dominion || b.gov === GOV.Dominion) add(-30, 'Machine rule');
  if (acap && hasMut(acap, 'psychic')) add(10, 'Psychic bond');
  add(-(a.grudge.get(b.id) || 0), 'Old grudges');
  if (repOn()) {
    add(-b.infamy * 0.45 * CREEDS[a.creed].condemn, `Its reputation (${repName(b).toLowerCase()})`);
    if (a.creed === b.creed) add(6, 'A shared creed');
    else if ((a.creed === 'live' && b.creed === 'might') || (a.creed === 'might' && b.creed === 'live')) add(-8, 'Opposed creeds');
    const t = sharedThreat(a, b); if (t) add(18, `Both fear ${kName(t)}`);
  }
  if (b.liege === a.id) add(10, 'Pays us tribute');
  if (a.liege === b.id) add(-6, 'We pay it tribute');
  return o;
}

/* ---------- a reason to go to war ---------- */
// Dislike alone rarely starts a war: a realm wants a cause. Returns the cause, or null.
function casusBelli(a, b, gain) {
  if (b.outlaw) return `to root out the outlaws of ${b.base}`;
  if (a.religion >= 0 && b.religion >= 0 && a.religion !== b.religion && (a.creed === 'faith' || a.gov === GOV.Theocracy)) return 'in a holy war';
  // every peace leaves a grudge on both sides (makePeace); only a deep one is a reason for war
  if ((a.grudge.get(b.id) || 0) > 30) return 'to avenge old wrongs';
  if (a.warLog.some(w => w.enemy === b.id && w.lost > 0 && year() - w.y1 < 80)) return 'to win back its lost lands';
  if (G.borders.has(pairKey(a.id, b.id))) return 'over the border lands';
  if (gain > 12 && !a.trade.has(b.id) && a.ledger && b.ledger) {
    let best = null, bv = 0;
    for (const key of TRADE_KEYS) { const v = a.ledger.need[key] * Math.min(b.ledger.spare[key], 30) * PRICE[key]; if (v > bv) { bv = v; best = key; } }
    if (best) return `to seize its ${GOOD_NAMES[best].toLowerCase()}`;
  }
  if (a.creed === 'might') return pick(CASUS);
  return null;
}

/* ---------- tribute ---------- */
// A strong realm may demand tribute from a weak one instead of attacking it. The weak realm pays
// every year and keeps its freedom; its liege leaves it alone and defends it.
function demandTribute(a, b, why) {
  const tr = rulerTraits(b);
  const r = (b.pw + alliesPower(b)) / Math.max(1, a.pw);
  let p = r < 0.2 ? 0.85 : r < 0.45 ? 0.7 : 0.15;
  if (tr.includes('warlike') || tr.includes('mad')) p *= 0.4;
  if (tr.includes('peaceful') || tr.includes('cowardly')) p *= 1.3;
  if (b.creed === 'might') p *= 0.5;
  if (chance(p)) {
    b.liege = a.id; b.tribY = year(); b.tribPaid = 0;
    a.rel.set(b.id, clamp((a.rel.get(b.id) || 0) + 25, -100, 100));
    annal(a, 'peace', `Made ${kName(b)} its tributary without a fight.`);
    annal(b, 'peace', `Agreed to pay tribute to ${kName(a)} rather than face its armies.`);
    logEvent('peace', `${kSpan(b)} agreed to pay tribute to ${kSpan(a)} rather than face its armies.`, b.cx, b.cy, false);
  } else {
    logEvent('war', `${kSpan(b)} refused to pay tribute to ${kSpan(a)}.`, b.cx, b.cy, false);
    declareWar(a, b, `after ${kSpan(b)} refused to pay it tribute`, false, true);
  }
}
function tributeYear(k) {
  const L = G.kMap.get(k.liege);
  if (!L || !L.alive || L.wars.has(k.id)) { k.liege = -1; return; }
  // what it pays: a share of its gold once it has money, a share of its food before that
  let paid = 0;
  if (k.currency && L.currency) {
    const t = Math.max(0, k.treasury || 0) * 0.2; k.treasury -= t; paid += t;
    for (const id of k.sids) { const s = G.sMap.get(id); if (s && s.gold > 0) { const g = s.gold * 0.1; s.gold -= g; paid += g; } }
    L.treasury = (L.treasury || 0) + paid;
  } else {
    const cap = G.sMap.get(L.capital);
    for (const id of k.sids) { const s = G.sMap.get(id); if (s && s.foodS > 0) { const f = s.foodS * 0.08; s.foodS -= f; paid += f; } }
    if (cap) cap.foodS += paid;
  }
  k.tribPaid += paid;
  // breaking free: when it grows strong, when its liege is busy elsewhere, or when it can't stand it any more
  let p = k.pw > L.pw * 0.8 ? 0.15 : (L.weary > 0.5 || L.wars.size >= 2) ? 0.06 : 0.01;
  if ((k.rel.get(L.id) || 0) < -50) p += 0.04;
  if (chance(p)) {
    k.liege = -1;
    L.rel.set(k.id, clamp((L.rel.get(k.id) || 0) - 30, -100, 100));
    annal(k, 'rebel', `Stopped paying tribute to ${kName(L)} after ${year() - k.tribY} years.`);
    annal(L, 'loss', `${kName(k)} stopped paying it tribute.`);
    logEvent('rebel', `${kSpan(k)} stopped paying tribute to ${kSpan(L)}.`, k.cx, k.cy, false);
    if (L.creed !== 'live' && G.laws.wars && chance(0.5)) declareWar(L, k, 'to bring its former tributary back to heel');
    return;
  }
  // after a lifetime of tribute, a tributary of the same people may simply join its liege
  if (year() - k.tribY > 50 && k.sp === L.sp && (k.rel.get(L.id) || 0) > 30 && k.sids.length <= 3 && chance(0.01)) annex(L, k);
}

/* ---------- the yearly round of diplomacy ---------- */
function diplomacy() {
  const ks = G.kingdoms;
  const omW = G.omen && G.omen.war ? G.omen.war : 1;
  const rep = repOn(), tribOn = law('tribute', true);
  for (const k of ks) if (k.alive) { realmLedger(k); k.pw = kPower(k); k.creed = creedOf(k); if (rep) k.infamy = Math.max(0, k.infamy * 0.97 - 0.3); }
  for (const k of ks) if (k.alive) findThreats(k);
  for (const k of ks.slice()) if (k.alive && k.liege >= 0) tributeYear(k);
  for (const a of ks) {
    if (!a.alive) continue;
    const acap = G.sMap.get(a.capital);
    const agg = acap ? acap.genes.agg : 1;
    const C = CREEDS[a.creed];
    for (const b of ks) {
      if (a === b || !b.alive) continue;
      if (!inContact(a, b)) continue;
      // a neighbour with what you lack is worth keeping sweet
      const gain = a.era >= 2 && b.era >= 2 ? tradeGain(a, b) : 0;
      const o = relTarget(a, b, gain, null);
      const gr = a.grudge.get(b.id) || 0; if (gr) a.grudge.set(b.id, gr * 0.95);
      let cur = a.rel.has(b.id) ? a.rel.get(b.id) : 0;
      cur += (o - cur) * 0.15 + gauss() * 4;
      cur = clamp(cur, -100, 100);
      a.rel.set(b.id, cur);
      const tr = a.truce.get(b.id) || 0;
      if (G.laws.wars && !a.wars.has(b.id) && year() > tr && cur < -20 && a.wars.size < 2 && b.liege !== a.id && a.liege !== b.id) {
        const pa = a.pw, pb = b.pw;
        // a handful of outlaws doesn't declare war on a kingdom: it raids instead, until it is strong enough
        let p = a.outlaw && pa < pb * 0.6 ? 0 : 0.07 * traitMul(a, 'war') * agg * omW * (pa > pb * 0.8 ? 1 : 0.2);
        const why = casusBelli(a, b, gain);
        if (rep) {
          p *= C.war;
          if (pb < pa * 0.5 && !b.outlaw) p *= C.bully;
          if (!why) p *= 0.15;
          if (a.pacts.has(b.id)) p *= 0.12;
          // a realm already distrusted holds back a little, unless it believes might makes right
          if (a.creed !== 'might') p *= 1 - a.infamy / 160;
          // and it thinks twice when the victim has strong friends
          if (pa < (pb + alliesPower(b)) * 0.8) p *= 0.4;
        }
        if (a.era >= 9 && b.era >= 9) p *= 0.45;
        if (a.allies.has(b.id)) p *= 0.1;
        // war would cut off a trading partner's goods; and a realm still weary from its last war waits
        if (a.trade.has(b.id)) p *= 0.4;
        p *= 1 - a.weary * 0.8;
        // nobody wants to start a war with a realm that has atomic weapons, unless they have them too
        if (b.warheads > 0 && !a.warheads) p *= 0.3;
        if (chance(p)) {
          const text = why || (b.religion !== a.religion && a.gov === GOV.Theocracy ? 'in a holy war' : pick(CASUS));
          if (tribOn && !a.outlaw && !b.outlaw && pb < pa * 0.4 && b.liege < 0 && chance(C.tribute)) demandTribute(a, b, text);
          else declareWar(a, b, text);
        }
      }
      if (a.wars.has(b.id)) continue;
      const bo = b.rel.has(a.id) ? b.rel.get(a.id) : 0;
      const threat = rep ? sharedThreat(a, b) : null;
      // alliances: easy between friends, and far easier between realms that fear the same enemy
      if (law('alliances', true)) {
        const bar = threat ? 20 : 45;
        if (!a.allies.has(b.id) && cur > bar && bo > bar && chance(threat ? 0.15 : 0.08)) {
          a.allies.add(b.id); b.allies.add(a.id);
          if (threat) logEvent('peace', `${kSpan(a)} and ${kSpan(b)} forged an alliance against the threat of ${kSpan(threat)}.`, a.cx, a.cy, false);
          else logEvent('peace', `${kSpan(a)} and ${kSpan(b)} forged an alliance.`, a.cx, a.cy, false);
          annal(a, 'peace', `Allied with ${kName(b)}${threat ? ' against ' + kName(threat) : ''}.`);
          annal(b, 'peace', `Allied with ${kName(a)}${threat ? ' against ' + kName(threat) : ''}.`);
        } else if (a.allies.has(b.id) && (cur < 5 || bo < 5)) {
          a.allies.delete(b.id); b.allies.delete(a.id); a.allyFull.delete(b.id); b.allyFull.delete(a.id);
          logEvent('peace', `The alliance between ${kSpan(a)} and ${kSpan(b)} collapsed.`, a.cx, a.cy, false);
        } else if (a.allies.has(b.id) && !a.allyFull.has(b.id) && cur > 65 && bo > 65 && chance(0.03)) {
          // close friends swear to fight each other's wars too, not just to defend each other
          a.allyFull.add(b.id); b.allyFull.add(a.id);
          logEvent('peace', `${kSpan(a)} and ${kSpan(b)} swore to stand together in every war.`, a.cx, a.cy, false);
        }
      }
      // pacts of peace: a promise not to attack each other for twenty years or so
      if (rep) {
        const until = a.pacts.get(b.id);
        if (until === undefined) {
          const pp = cur > 5 && bo > 5 ? 0.05 * (a.creed === 'live' || b.creed === 'live' ? 2 : 1) : threat && cur > -10 && bo > -10 ? 0.08 : year() < tr + 5 && cur > -30 ? 0.04 : 0;
          if (pp && !a.allies.has(b.id) && chance(pp)) {
            const y = year() + randi(20, 30);
            a.pacts.set(b.id, y); b.pacts.set(a.id, y);
            if (chance(0.4)) logEvent('peace', `${kSpan(a)} and ${kSpan(b)} signed a pact of peace.`, (a.cx + b.cx) / 2, (a.cy + b.cy) / 2, false);
          }
        } else if (year() > until) {
          if (cur > 0 && bo > 0 && chance(0.7)) { const y = year() + randi(20, 30); a.pacts.set(b.id, y); b.pacts.set(a.id, y); }
          else { a.pacts.delete(b.id); b.pacts.delete(a.id); }
        }
      }
      // realms trade when they get on, or when each has what the other lacks, even if they don't
      const bar = gain > 10 ? -15 : 5;
      if (!a.trade.has(b.id) && cur > bar && bo > bar && a.era >= 2 && b.era >= 2 && chance(0.12 + Math.min(0.25, gain * 0.01))) {
        a.trade.add(b.id); b.trade.add(a.id);
        if (gain > 10 && chance(0.5)) logEvent('peace', `${kSpan(a)} and ${kSpan(b)} opened trade, each needing what the other had.`, a.cx, a.cy, false);
      }
      else if (a.trade.has(b.id) && cur < (gain > 10 ? -40 : -20)) { a.trade.delete(b.id); b.trade.delete(a.id); }
      if (a.allies.has(b.id) && a.sp === b.sp && a.era >= 7 && b.era >= 7 && cur > 75 && bo > 75 && chance(0.012)) { unify(a, b); return; }
      if (b.sids.length <= 2 && a.sids.length >= 6 && a.sp === b.sp && bo > 20 && G.borders.has(pairKey(a.id, b.id)) && !b.wars.size && chance(0.05)) { annex(a, b); return; }
    }
    for (const [bid, w] of a.wars) {
      const b = G.kMap.get(bid);
      if (!b || !b.alive) { a.wars.delete(bid); continue; }
      if (a.id > bid && b.wars.has(a.id)) continue;
      const yrs = year() - w.start;
      let p = 0.02 + yrs * 0.012 + (a.weary + b.weary) * 0.12;
      if (a.sids.length <= 1 || b.sids.length <= 1) p += 0.1;
      p *= (traitMul(a, 'war') < 1 ? 1.8 : 1) * (traitMul(b, 'war') < 1 ? 1.8 : 1);
      if (rep) p *= Math.max(C.peace, CREEDS[b.creed].peace);
      if (yrs < 3) p = 0;
      if (chance(p)) makePeace(a, b);
    }
  }
}

/* ---------- when war is declared, who else joins ---------- */
// The victim's allies and liege come to its defence; the attacker's sworn allies may join the attack;
// and once a realm is feared across the world, the realms that fear it may band together against it.
function warCascade(a, b) {
  for (const cid of b.allies) {
    const c = G.kMap.get(cid);
    if (c && c.alive && !c.wars.has(a.id) && chance(b.allyFull.has(cid) || (c.threats && c.threats.has(a.id)) ? 0.85 : 0.65)) declareWar(c, a, `to honor its alliance with ${kSpan(b)}`, true);
  }
  const L = G.kMap.get(b.liege);
  if (L && L.alive && L !== a && !L.wars.has(a.id) && chance(0.8)) declareWar(L, a, `to defend its tributary, ${kSpan(b)}`, true);
  for (const cid of a.allyFull) {
    const c = G.kMap.get(cid);
    if (c && c.alive && c !== b && !c.wars.has(b.id) && !c.allies.has(b.id) && !c.pacts.has(b.id) && chance(0.5)) declareWar(c, b, `to stand by its ally ${kSpan(a)}`, true);
  }
  if (!repOn()) return;
  // a feared realm faces a coalition; and realms that believe in live and let live stand up for a friend being bullied
  if (b.outlaw) return;
  const feared = a.infamy >= 40, bully = (a.pw || 0) > (b.pw || 0) * 2;
  if (!feared && !bully) return;
  let n = 0;
  for (const c of G.kingdoms.slice()) {
    if (n >= 3) break;
    if (c === a || c === b || !c.alive || c.wars.has(a.id) || c.creed === 'might' || c.liege === a.id) continue;
    if (!c.threats || !c.threats.has(a.id) || !inContact(c, a)) continue;
    const likes = c.rel.get(b.id) || 0;
    const p = feared && likes >= 0 ? 0.3 * CREEDS[c.creed].condemn : bully && c.creed === 'live' && likes > 30 ? 0.25 : 0;
    if (p && chance(p)) { declareWar(c, a, `to stand against the aggression of ${kSpan(a)}`, true); n++; }
  }
  if (n) logEvent('war', `${n > 1 ? n + ' realms' : 'A realm'} rose against ${kSpan(a)} to defend ${kSpan(b)}.`, b.cx, b.cy, true);
}

/* ---------- outlaw raids ---------- */
// Outlaw bands raid the towns of the realm that cast them out (or any neighbour) for food, gold and goods.
function outlawRaids() {
  if (!law('outlaws', true)) return;
  for (const k of G.kingdoms) {
    if (!k.outlaw || !k.alive || !chance(0.5)) continue;
    const home = G.sMap.get(k.capital); if (!home) continue;
    const foe = G.kMap.get(k.foe);
    let tgt = null, bd = 40;
    for (const o of foe && foe.alive ? [foe] : G.kingdoms) {
      if (o === k || !o.alive) continue;
      for (const id of o.sids) { const s = G.sMap.get(id); if (!s) continue; const d = dist(s.x, s.y, home.x, home.y); if (d < bd) { bd = d; tgt = s; } }
    }
    if (!tgt) continue;
    const guards = warriorsOf(tgt), raiders = home.people.filter(p => isAdult(p)).length;
    if (guards > raiders * 1.5 && chance(0.7)) continue;
    const food = Math.max(0, tgt.foodS) * 0.1, gold = Math.max(0, tgt.gold) * 0.15;
    tgt.foodS -= food; tgt.gold -= gold; home.foodS += food; home.gold += gold;
    const what = tgt.goods.arms >= 2 ? 'arms' : tgt.goods.tools >= 2 ? 'tools' : null;
    if (what) { const n = tgt.goods[what] * 0.2; tgt.goods[what] -= n; home.goods[what] += n; }
    tgt.happy = clamp(tgt.happy - 0.03, 0, 1);
    if (chance(0.08)) logEvent('crime', `Outlaws of ${kSpan(k)} raided ${sName(tgt)}, carrying off food${gold >= 1 ? ', gold' : ''}${what ? ' and ' + what : ''}.`, tgt.x, tgt.y, false);
  }
}

/* ---------- for the relations view ---------- */
// every realm this realm knows, with its opinion, the treaties between them, and the reasons for the opinion
function relationsOf(k) {
  const out = [];
  for (const o of G.kingdoms) {
    if (o === k || !o.alive || !inContact(k, o)) continue;
    const gain = k.era >= 2 && o.era >= 2 && k.ledger && o.ledger ? tradeGain(k, o) : 0;
    const parts = [];
    relTarget(k, o, gain, parts);
    parts.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
    const ties = [];
    if (k.wars.has(o.id)) ties.push('war');
    if (k.allyFull.has(o.id)) ties.push('sworn');
    else if (k.allies.has(o.id)) ties.push('ally');
    if (k.pacts.has(o.id)) ties.push('pact');
    if (k.trade.has(o.id)) ties.push('trade');
    if (o.liege === k.id) ties.push('tributary');
    if (k.liege === o.id) ties.push('liege');
    if (k.threats && k.threats.has(o.id) && !k.wars.has(o.id)) ties.push('feared');
    out.push({ k: o, op: Math.round(k.rel.get(o.id) || 0), parts, ties });
  }
  out.sort((x, y) => (y.ties.length > 0) - (x.ties.length > 0) || y.op - x.op);
  return out;
}

// one line of diplomacy numbers for tools/sim-check.js
function simCheckDiplomacy() {
  let al = 0, sw = 0, pa = 0, tr = 0, inf = 0, emb = 0;
  for (const k of G.kingdoms) { al += k.allies.size; sw += k.allyFull.size; pa += k.pacts.size; if (k.liege >= 0) tr++; if (k.infamy >= 45) inf++; if (k.embargo) emb++; }
  const F = G.fed;
  return `  allies ${al / 2} sworn ${sw / 2} pacts ${pa / 2} tributaries ${tr} feared ${inf}` + (F ? `  fed purse ${Math.round(F.purse)} visits ${F.tot.visits} paid ${Math.round(F.tot.bought)} took ${Math.round(F.tot.sold)} embargoed ${emb}` : '');
}
