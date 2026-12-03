'use strict';
/* ============================================================
   YAN BOX — minds: how villagers relate, learn, help and change.
   A web of relationships (friends, crushes, lovers, rivals, enemies),
   self-esteem and respect, needs that neighbors help with,
   lessons learned from experience, mentors who teach skills and
   traits, and traits that grow from what a villager actually does.
   ============================================================ */

const law = (k, d) => (G.laws[k] === undefined ? d : G.laws[k]);

/* ---------- where a villager lives shapes what they love ---------- */
const ENV_OF_BIOME = { DEEP: 'sea', OCEAN: 'sea', SHALLOW: 'sea', SAND: 'coast', GRASS: 'plains', SAVANNA: 'plains', FOREST: 'forest', TAIGA: 'forest', JUNGLE: 'jungle', DESERT: 'desert', TUNDRA: 'snow', SNOW: 'snow', ICE: 'snow', SWAMP: 'swamp', HILLS: 'mountain', MOUNTAIN: 'mountain', PEAK: 'mountain' };
const ENV_LIKES = {
  sea: ['the sound of waves', 'fresh fish', 'salty air', 'deep water', 'watching the tide'], coast: ['warm sand', 'collecting shells', 'sea breezes'],
  forest: ['the smell of pine', 'mushrooms', 'birdsong', 'tall old trees', 'mossy logs'], jungle: ['parrots', 'giant leaves', 'warm rain', 'strange fruit'],
  mountain: ['mountains', 'thin cold air', 'echoes', 'a view from the top', 'shiny rocks'], desert: ['the midday heat', 'cactus fruit', 'cool shade', 'desert stars'],
  snow: ['fresh snow', 'warm fires', 'fur hats', 'hot soup'], swamp: ['mud', 'frog songs', 'morning mist'], plains: ['wide open skies', 'tall grass', 'sunrises', 'wildflowers'],
  river: ['the sound of the river', 'skipping stones']
};
const ENV_WORDS = {
  sea: /\b(sea|ocean|waves?|tide|boat|ship|salty|fish(ing)?)\b/i, forest: /\b(forest|woods|pine|trees?|moss)\b/i, mountain: /\b(mountains?|cliffs?|peaks?|echo(es)?)\b/i,
  desert: /\b(desert|dunes?|cactus|sand)\b/i, snow: /\b(snow|ice|frozen|fur hats?)\b/i, swamp: /\b(swamp|bog|marsh|frog)\b/i, jungle: /\b(jungle|parrots?)\b/i
};
function envAt(x, y, r) {
  const out = new Set();
  const cx = Math.floor(x), cy = Math.floor(y);
  for (let dy = -r; dy <= r; dy += 2) for (let dx = -r; dx <= r; dx += 2) {
    const tx = cx + dx, ty = cy + dy; if (!inb(tx, ty)) continue;
    const i = idx(tx, ty); const e = ENV_OF_BIOME[BIOMES[G.tile[i]].k]; if (e) out.add(e);
    if (G.river[i]) out.add('river');
  }
  if (out.has('coast')) out.add('sea');
  return out;
}
function envOf(p) {
  const s = G.sMap.get(p.sid);
  if (s) { if (!s.env || s.envY !== year()) { s.env = envAt(s.x, s.y, 6); s.envY = year(); } return s.env; }
  return envAt(p.x, p.y, 5);
}
// does a line talk about scenery this villager has never lived near?
function envOK(line, env) {
  for (const e in ENV_WORDS) if (ENV_WORDS[e].test(line) && !env.has(e) && !(e === 'sea' && env.has('river') && /fish/i.test(line))) return false;
  return true;
}
function envLike(env) {
  const opts = [];
  for (const e of env) if (ENV_LIKES[e]) opts.push(...ENV_LIKES[e]);
  return opts.length ? pick(opts) : null;
}
// pick likes that make sense for where a villager grew up
function settleTastes(p) {
  const env = envAt(p.x, p.y, 5);
  p.homeEnv = [...env];
  const generic = LIKES.filter(l => envOK(l, new Set()));
  if (chance(0.45)) { const el = envLike(env); if (el) p.likes = el; }
  if (!envOK(p.likes, env)) p.likes = pick(generic);
  if (!envOK(p.dislikes, env) || p.dislikes === p.likes) do { p.dislikes = pick(generic); } while (p.dislikes === p.likes);
  if (p.drink === 'cactus wine' && !env.has('desert')) p.drink = pick(['ale', 'mead', 'fermented berries']);
  if (p.drink === 'swamp tea' && !env.has('swamp')) p.drink = pick(['ale', 'mead', 'goat milk']);
  if (p.drink === 'pine liquor' && !env.has('forest')) p.drink = pick(['ale', 'mead', 'goat milk']);
}

/* ---------- thoughts tied to a villager's real surroundings, people and needs ---------- */
const ENV_THOUGHTS = {
  sea: ['The sea looks calm today. That is exactly when it gets you.', 'Smells like salt and fish out here. Like home.', 'One day I will sail out past the horizon. One day. Not today. Today I have chores.'],
  forest: ['The trees are whispering again. Probably about me.', 'Found a mushroom the size of my head. Did not eat it. Growth.', 'Something rustled in the woods. I am choosing to believe it was a rabbit.'],
  mountain: ['My legs hurt from climbing. My legs always hurt. This is the mountain life.', 'Yelled at the cliffs. The cliffs yelled back. We are even.', 'The air up here is thin, but so are my excuses.'],
  desert: ['Hot. Hot. Hot. Is there a word bigger than hot?', 'Shook sand out of my boots. More sand fell in. The cycle continues.', 'The stars out here are so bright I can read by them. I cannot read.'],
  snow: ['My nose froze. My other nose froze. Wait, I only have one nose.', 'Snow again. Pretty for an hour, then just cold.', 'If I stand very close to the fire, I can almost feel my toes.'],
  swamp: ['The frogs are louder than my thoughts tonight.', 'Stepped in something in the bog. It stepped back.', 'Everything here is damp. My bread is damp. My feelings are damp.'],
  jungle: ['A parrot called me a rude word. I think. I hope it was a parrot.', 'It rained, then it rained harder, then it rained sideways.', 'Something in the trees has been watching me for an hour.'],
  plains: ['You can see a storm coming from three days away out here.', 'Nothing but grass and sky. I love it. I am also very bored.', 'Chased the wind across the field. Lost. The wind always wins.'],
  river: ['The river keeps going past. Never stops to say hello.', 'Skipped a stone seven times. Nobody saw. It counts.']
};
const NEED_THOUGHTS = {
  food: ['My stomach has started making speeches.', 'If somebody doesn\'t organize a hunt soon, I\'m eating the chief\'s boots.'],
  healing: ['Everything hurts and nobody here knows a single useful herb.', 'This wound is not getting better by me glaring at it.'],
  company: ['I talked to a rock today. The rock was a good listener. That is the problem.', 'Everyone has someone. I have... a spoon.'],
  weapon: ['A warrior with no proper weapon is just a person shouting.', 'If someone could make me a decent blade I\'d stop poking things with sticks.'],
  coins: ['My coin purse is just a sad little bag.', 'If I had ten coins I\'d have nine more than now.'],
  revenge: ['{foe} will answer for what they did. I am patient. I am a patient storm.', 'Every night I dream of {foe} stepping on a rake. Then worse.'],
  learning: ['I want to be good at something. Anything. Someone teach me something.', 'Watching {skilled} work makes me want to learn. Or cry. Learn, probably.'],
  home: ['Sleeping on someone else\'s floor again. Their floor is lumpy.', 'A roof. Just a small roof. Is that so much to ask?'],
  respect: ['Nobody listens when I talk. I could be on fire and they\'d say "later".', 'One day they will all see what I can do. One day.'],
  purpose: ['I hate this work. Every day I hate it a little more.', 'There must be more to life than {job} work.']
};
const REL_THOUGHTS = {
  crush: ['{crush} laughed at my joke today. My terrible joke. This means something.', 'Should I tell {crush} how I feel? No. Yes. No.', 'Walked past {crush}\'s house three times today. Purely by accident.'],
  affair: ['If anyone finds out about me and {affair}... they won\'t. Right? Right.', 'Lying is exhausting. Especially to {lover}.'],
  mentor: ['{mentor} says I\'m improving. {mentor} also says that to the goats.', 'One day I\'ll be as good as {mentor}. Maybe better. Don\'t tell {mentor}.'],
  student: ['{student} is learning so fast. Too fast. Am I being replaced?', 'Taught {student} everything I know. Took about a week.'],
  foe: ['I saw {foe} in the market today. I bought nothing and stared.', '{foe} still breathes. That is a problem I think about a lot.'],
  homesick: ['I miss {homeLike}. You can\'t get {homeLike} around here.', 'Some nights I dream of {homeLike}. Then I wake up here.'],
  learned: ['I only just learned {lesson}. How did I live before?', 'Did you know about {lesson}? I do now. I\'ve told everyone. Twice.']
};

/* ---------- the newborn mind ---------- */
function initMind(p) {
  p.rel = {}; p.know = {}; p.tprog = {}; p.pref = {}; p.needs = []; p.said = [];
  const r = Math.random();
  p.orient = r < 0.86 ? 's' : r < 0.93 ? 'g' : 'b';
  p.esteem = clamp(50 + (p.traits.includes('charismatic') ? 15 : 0) + (p.traits.includes('beloved') ? 10 : 0) - (p.traits.includes('cowardly') ? 10 : 0) - (p.traits.includes('unlucky') ? 8 : 0) + randi(-15, 15), 5, 95);
  settleTastes(p);
}
function respectOf(p) {
  const s = G.sMap.get(p.sid), k = G.kMap.get(p.kid);
  const bs = bestSkill(p);
  let r = 20 + (bs ? bs[1] * 7 : 0) + Math.min(20, (p.kills || 0) * 2) + Math.min(15, (p.coins || 0) / 8) + (p.arts ? p.arts.length * 10 : 0) + (p.great ? 30 : 0);
  if (k && k.rulerId === p.id) r += 30; if (s && (s.mayor === p.id || s.captain === p.id)) r += 18;
  r += Math.min(20, ageY(p) / 4) - (p.crimes || 0) * 12;
  for (const t of p.traits) if (PTRAITS[t] && PTRAITS[t].earned) r += 4;
  return clamp(Math.round(r), 0, 100);
}
function esteem(p, d) { if (p.esteem === undefined) p.esteem = 50; p.esteem = clamp(p.esteem + d, 0, 100); }

/* ---------- relationships ---------- */
const REL_CAP = 16;
function bond(p, q, dO, dF, dR) {
  if (!p.rel) p.rel = {};
  let r = p.rel[q.id];
  if (!r) {
    r = p.rel[q.id] = { o: 0, f: 0, r: 0 };
    const ks = Object.keys(p.rel);
    if (ks.length > REL_CAP) {
      let worst = null, ws = 1e9;
      for (const id of ks) { const n = +id; if (n === q.id || n === p.lover || n === p.friend || n === p.rival || n === p.mentor || n === p.affair) continue; const x = p.rel[id]; const sc = Math.abs(x.o) + x.f + x.r; if (sc < ws) { ws = sc; worst = id; } }
      if (worst) delete p.rel[worst];
    }
  }
  r.o = clamp(r.o + (dO || 0), -100, 100); r.f = clamp(r.f + (dF || 0), 0, 100); if (dR) r.r = clamp(r.r + dR, 0, 100);
  return r;
}
const opinion = (p, q) => (p.rel && q && p.rel[q.id] ? p.rel[q.id].o : 0);
function compat(a, b) {
  if (!a.pers || !b.pers) return 0;
  let c = 0;
  c += (0.5 - Math.abs(a.pers.humor - b.pers.humor)) * 0.8;
  c += (0.5 - Math.abs(a.pers.faith - b.pers.faith)) * 0.6;
  c += (0.5 - Math.abs(a.pers.curiosity - b.pers.curiosity)) * 0.4;
  c -= (a.pers.temper + b.pers.temper - 1) * 0.5;
  if (a.hobby === b.hobby) c += 0.5;
  if (a.likes === b.likes) c += 0.3;
  if (a.likes === b.dislikes || b.likes === a.dislikes) c -= 0.35;
  if (a.drink === b.drink) c += 0.15;
  if (a.job === b.job) c += 0.15;
  const bt = b.traits;
  if (bt.includes('charismatic') || bt.includes('silver')) c += 0.35;
  if (bt.includes('kind')) c += 0.3;
  if (bt.includes('cruel')) c -= 0.4;
  if (bt.includes('mad')) c -= 0.2;
  if (bt.includes('greedy') && a.pers.greed < 0.4) c -= 0.2;
  if (a.lin !== b.lin) c -= 0.12;
  if (a.foes && a.foes.indexOf(b.id) >= 0) c -= 1.5;
  return c;
}
function attracted(a, b) {
  if (!isAdult(a) || !isAdult(b) || related(a, b) || a.job === 'child' || b.job === 'child') return false;
  if (!law('anyLove', true) && a.fem === b.fem) return false;
  const o = a.orient || 's';
  if (o === 's' && a.fem === b.fem) return false;
  if (o === 'g' && a.fem !== b.fem) return false;
  return Math.abs(ageY(a) - ageY(b)) <= 18;
}
const relLabel = (p, id) => {
  const r = p.rel && p.rel[id]; if (!r) return null;
  if (p.lover === id) return p.married ? 'Spouse' : 'Partner';
  if (p.affair === id) return 'Secret lover';
  if (p.friend === id) return 'Best friend';
  if (p.mentor === id) return 'Mentor';
  if (p.students && p.students.indexOf(id) >= 0) return 'Student';
  if (p.foes && p.foes.indexOf(id) >= 0) return 'Sworn enemy';
  if (p.rival === id) return 'Rival';
  if (r.r >= 40) return 'Crush';
  if (r.o >= 50) return 'Friend';
  if (r.o >= 20) return 'Friendly';
  if (r.o <= -60) return 'Enemy';
  if (r.o <= -25) return 'Dislikes';
  return r.f > 40 ? 'Acquaintance' : 'Stranger';
};

// one conversation, argument, laugh or flirtation between two villagers
function interact(a, b, s) {
  if (!a.pers || !b.pers) return;
  const pace = law('socialPace', 1);
  const c = compat(a, b);
  const ra = bond(a, b, 0, 5 * pace), rb = bond(b, a, 0, 5 * pace);
  let d = (c * 6 + rand(-4, 4)) * pace;
  if (a.mood < -30) d -= 2;
  if (b.traits.includes('silver')) d *= 1.4;
  if (a.lover === b.id) d += a.affair ? -2 : 3;   // a shared life mostly builds warmth (unless someone is sneaking around)
  let what = 'chat';
  if (a.pers.temper > 0.65 && b.pers.temper > 0.55 && chance(0.22)) { what = 'argue'; d -= 14; }
  else if (b.pers.humor > 0.7 && chance(0.25)) { what = 'laugh'; d += 5; }
  ra.o = clamp(ra.o + d, -100, 100); rb.o = clamp(rb.o + d * (0.7 + b.pers.loyalty * 0.4), -100, 100);
  if (what === 'argue') { esteem(a, -2); if (chance(0.15)) { const topic = pick(['whose turn it was to fetch water', 'the correct way to cook a turnip', 'a borrowed axe', 'whether ' + (b.pet ? b.pet.n : 'goats') + ' can count', 'the weather', 'a debt nobody remembers']); story(a, '💢', `Had a loud argument with ${who(b)} about ${topic}.`); remember(a, -6, `${who(b)} is wrong about ${topic}. Completely wrong.`); } }
  if (what === 'laugh' && a.mood < 0) { remember(a, 8, `${who(b)} made me laugh so hard I forgot I was sad.`); esteem(a, 2); }
  // romance
  if (law('romance', true) && ra.o > 15 && attracted(a, b) && attracted(b, a)) {
    const lv = (c + 1.3) * 7 * pace * (a.traits.includes('beloved') || b.traits.includes('beloved') ? 1.8 : 1);
    if (lv > 0) { ra.r = clamp(ra.r + lv, 0, 100); rb.r = clamp(rb.r + lv * 0.8, 0, 100); }
  }
  // the people we like rub off on us
  if (ra.o > 45 && chance(0.14 * pace)) influence(b, a, s);
  if (rb.o > 45 && chance(0.08 * pace)) influence(a, b, s);
  // teaching
  if (law('teaching', true) && ra.o > 10 && chance(0.25)) teach(b, a, s);
  // asking for help
  if (a.needs && a.needs.length && chance(0.45)) askHelp(a, b, s);
  bondMilestones(a, b, ra, rb, s);
  bondMilestones(b, a, rb, ra, s);
}
function bondMilestones(a, b, ra, rb, s) {
  // best friends
  if (ra.o >= 55 && ra.f >= 25 && rb.o >= 40 && a.friend !== b.id && a.lover !== b.id) {
    const cur = G.uMap.get(a.friend);
    if (!cur || opinion(a, cur) + 20 < ra.o) {
      if (cur && cur.friend === a.id) { story(cur, '😒', `Was replaced as ${who(a)}'s best friend by ${who(b)}. Is fine. Totally fine.`); esteem(cur, -6); cur.friend = 0; }
      a.friend = b.id;
      story(a, '🤝', `Became best friends with ${who(b)}${a.hobby === b.hobby ? `, bonding over ${a.hobby}` : a.job === b.job ? ' while working side by side' : ''}.`);
      remember(a, 15, `${who(b)} gets me. Finally, someone who gets me.`);
      if (!b.friend) { b.friend = a.id; story(b, '🤝', `Became best friends with ${who(a)}.`); }
      esteem(a, 4);
    }
  }
  // crushes
  if (ra.r >= 45 && !ra.crush && a.lover !== b.id) {
    ra.crush = 1;
    const cur = G.uMap.get(a.lover);
    if (cur && opinion(a, cur) > 20 && !chance(0.12)) return;
    story(a, '😳', `Developed a crush on ${who(b)}.`);
    remember(a, 8, `${who(b)} said hello to me today. HELLO. To ME.`);
  }
  // falling in love
  if (ra.r >= 65 && rb.r >= 50 && a.lover !== b.id && b.lover !== a.id) {
    const myLover = G.uMap.get(a.lover), theirLover = G.uMap.get(b.lover);
    if (!myLover && !theirLover) {
      a.lover = b.id; b.lover = a.id; a.widow = a.widow || 0;
      const how = pick(['under the old tree by the well', 'at the harvest dance', 'after a long argument that turned into something else', `over a shared love of ${a.likes}`, 'while hiding from the rain', 'when neither of them could stop laughing']);
      story(a, '💞', `Fell in love with ${who(b)} ${how}.`); story(b, '💞', `Fell in love with ${who(a)} ${how}.`);
      remember(a, 25, `${who(b)}. Even their name sounds nice. Ugh, I'm doomed.`); remember(b, 25, `I think ${who(a)} likes me. Or has something in their eye.`);
      esteem(a, 8); esteem(b, 8);
    } else if (law('infidelity', true) && (myLover || theirLover) && !a.affair && !b.affair && ra.r >= 75) {
      // infidelity: low self-worth, a cold marriage or a lack of respect pushes someone to stray
      const pr = myLover || theirLover;
      const p = myLover ? a : b;
      const cold = opinion(p, pr) < 0, low = (p.esteem || 50) < 30, greedy = p.pers.greed > 0.75, disrespect = respectOf(pr) < 20;
      if ((cold || low || greedy || disrespect) && chance((0.1 + (low ? 0.12 : 0) + (cold ? 0.15 : 0)) * law('infidelityRate', 1))) {
        const o = p === a ? b : a;
        p.affair = o.id; o.affair = p.id;
        const why = low ? 'desperate to feel wanted' : cold ? `after years of cold silence from ${who(pr)}` : disrespect ? `having lost all respect for ${who(pr)}` : 'because they wanted what they could not have';
        story(p, '🤫', `Began a secret affair with ${who(o)}, ${why}.`); story(o, '🤫', `Began a secret affair with ${who(p)}, who is ${p.married ? 'married' : 'spoken for'}.`);
        remember(p, 10, 'Nobody can know. Nobody. Act normal.');
      } else if (!ra.pined && !myLover && chance(0.5)) { ra.pined = 1; story(a, '💭', `Pined for ${who(b)}, who was ${theirLover ? 'already taken' : 'not free'}.`); remember(a, -10, `${who(b)} will never be mine. I'll just stare from a distance. Normally.`); esteem(a, -5); }
    }
  }
  // rivals and enemies
  if (ra.o <= -45 && a.rival !== b.id && a.lover !== b.id) {
    if (!a.rival || opinion(a, G.uMap.get(a.rival)) > ra.o) {
      a.rival = b.id;
      story(a, '😤', `Started a bitter feud with ${who(b)}, who ${fillLine(pick(RIVAL_REASONS), b)}.`);
      remember(a, -10, `${who(b)} will pay for what they did. Probably in turnips.`);
    }
  }
  if (ra.o <= -80 && !ra.hate) { ra.hate = 1; story(a, '🖤', `Came to truly hate ${who(b)}.`); }
  // making peace
  if (a.rival === b.id && ra.o > -5) {
    a.rival = 0;
    story(a, '🕊️', `Made peace with ${who(b)} over a jug of ${a.drink}. Neither remembers why they were fighting.`);
    remember(a, 8, `Turns out ${who(b)} is all right. Don't tell them I said that.`);
  }
}
// one villager changing another's mood, habits or outlook
function influence(b, a, s) {
  const opts = [];
  if (a.mood < -10 && (b.pers.humor > 0.55 || b.traits.includes('kind'))) opts.push(['cheer', 3]);
  if (a.hobby !== b.hobby && year() - (a.hobbyY || -99) > 12) opts.push(['hobby', 0.4]);
  if (a.drink !== b.drink && year() - (a.drinkY || -99) > 12) opts.push(['drink', 0.3]);
  if (b.pers.faith > 0.75 && a.pers.faith < 0.45) opts.push(['faith', 1]);
  if (b.pers.greed > 0.7 && a.pers.greed < 0.6 && (a.esteem || 50) < 45) opts.push(['greed', 1]);
  if (b.pers.temper < 0.25 && a.pers.temper > 0.6) opts.push(['calm', 1]);
  if (b.pers.temper > 0.75 && a.pers.temper < 0.6) opts.push(['anger', 0.6]);
  if (b.pers.ambition > 0.75 && a.pers.ambition < 0.5) opts.push(['ambition', 0.8]);
  if (b.job !== a.job && b.job !== 'leader' && b.job !== 'elder' && b.job !== 'child' && JOBS[b.job] && !a.wantJob && prefOf(a, a.job) < 1) opts.push(['job', 0.3]);
  if ((a.esteem || 50) < 35) opts.push(['esteem', 1.5]);
  if (!opts.length) return;
  const w = wpick(opts.map(o => o[0]), opts.map(o => o[1]));
  switch (w) {
    case 'cheer': remember(a, 14, `${who(b)} cheered me up. I didn't even want to be cheered up.`); if (chance(0.3)) story(a, '🌤️', `Was pulled out of a dark mood by ${who(b)}.`); break;
    case 'hobby': story(a, '🎨', `Got into ${b.hobby} because of ${who(b)}. Gave up ${a.hobby}.`); a.hobby = b.hobby; a.hobbyY = year(); break;
    case 'drink': a.drink = b.drink; a.drinkY = year(); if (chance(0.4)) story(a, '🍺', `Switched to drinking ${b.drink}, just like ${who(b)}.`); break;
    case 'faith': a.pers.faith = clamp(a.pers.faith + 0.25, 0, 1); story(a, '🙏', `Was talked into going to the temple by ${who(b)}. Kept going.`); break;
    case 'greed': a.pers.greed = clamp(a.pers.greed + 0.2, 0, 1); story(a, '🪙', `Fell in with ${who(b)} and started counting other people's coins.`); break;
    case 'calm': a.pers.temper = clamp(a.pers.temper - 0.2, 0, 1); story(a, '🧘', `Learned to count to ten before shouting, thanks to ${who(b)}.`); break;
    case 'anger': a.pers.temper = clamp(a.pers.temper + 0.15, 0, 1); if (chance(0.5)) story(a, '😠', `Picked up ${who(b)}'s short fuse.`); break;
    case 'ambition': a.pers.ambition = clamp(a.pers.ambition + 0.2, 0, 1); story(a, '📈', `Caught ambition from ${who(b)} like a cold.`); break;
    case 'job': a.wantJob = b.job; story(a, '🔀', `${who(b)} convinced them to try life as a ${JOBS[b.job].toLowerCase()}.`); break;
    case 'esteem': esteem(a, 12); remember(a, 10, `${who(b)} says I'm worth something. Maybe I am.`); if (chance(0.4)) story(a, '💪', `Found some self-confidence, thanks to ${who(b)}.`); break;
  }
}

/* ---------- learning from experience ---------- */
// villagers start out knowing nothing; every lesson is learned (or taught) and changes what they can do
const LESSON_ICON = { job: '🔨', beast: '🐺', life: '🌱', world: '🌍', war: '⚔️', craft: '🛠️' };
function learn(p, key, line) {
  if (!p || p.kind !== 'person' || p.dead || law('learning', true) === false) return false;
  if (!p.know) p.know = {};
  if (p.know[key]) return false;
  p.know[key] = year();
  if (line) { story(p, '💡', line); remember(p, 4, pick(['Learned something today. My head hurts.', 'I know a new thing! I must tell everyone.', 'So THAT\'s how that works.'])); }
  return true;
}
const knows = (p, key) => !!(p.know && p.know[key]);
const FIRST_JOB = {
  gatherer: ['Figured out which berries do not kill you. Mostly.', 'Discovered that roots can be eaten. Ate a lot of the wrong ones first.'],
  farmer: ['Worked out that seeds go IN the ground, not on top of it.', 'Learned to farm by watching what grew where they dropped their lunch.'],
  hunter: ['Learned to hunt by chasing animals until one got tired. Usually it was them.', 'Figured out that sneaking works better than yelling.'],
  fisher: ['Learned that fish live in the water. Big day.', 'Caught their first fish by falling on it.'],
  woodcutter: ['Worked out which end of the axe goes into the tree.', 'Felled their first tree. In the wrong direction.'],
  miner: ['Discovered that rocks have more rocks inside them.', 'Learned to mine by hitting the mountain until it gave up a little.'],
  artisan: ['Made their first tool. It broke the first time they used it. Made a second one.', 'Learned that a chisel works better when you hit the other end.'],
  builder: ['Figured out that walls work better when they are standing up.', 'Built their first wall. It mostly stayed up.'],
  warrior: ['Learned to fight by getting hit a lot.', 'Discovered that shields are for blocking, not for sitting on.'],
  scholar: ['Realized that marks on bark can hold an idea. Mind blown.', 'Learned to count past ten without using toes.'],
  priest: ['Learned the old prayers. Made up a few new ones.', 'Discovered that people listen harder when you speak slowly and wear a hat.'],
  merchant: ['Learned that people will pay for things. Even bad things.', 'Discovered haggling. Never looked back.']
};
function jobLesson(p) {
  if (!FIRST_JOB[p.job]) return;
  learn(p, 'job:' + p.job, pick(FIRST_JOB[p.job]));
}
// lessons passed from parents when a child comes of age
function inheritKnowledge(p) {
  for (const id of [p.mom, p.dad]) {
    const par = findPerson(id); if (!par || !par.know) continue;
    for (const k in par.know) if (!p.know[k] && chance(0.55)) p.know[k] = year();
  }
}
// villagers learn which work suits them and drift towards it
function prefer(p, job, d) { if (!p.pref) p.pref = {}; p.pref[job] = clamp((p.pref[job] || 0) + d, -5, 10); }
const prefOf = (p, job) => (p.pref && p.pref[job]) || 0;

/* ---------- traits that grow from a life's work ---------- */
// yearly progress from doing the work; a dedicated villager earns a trait in roughly 15-25 years (less with a mentor)
const TRAIT_GROWTH = {
  farmer: [['greenthumb', 0.05]], gatherer: [['greenthumb', 0.035], ['swift', 0.02]], hunter: [['tracker', 0.055], ['keen', 0.03]], fisher: [['tracker', 0.045]],
  woodcutter: [['strong', 0.04], ['crafter', 0.03]], miner: [['strong', 0.04], ['tough', 0.03]], builder: [['crafter', 0.055]], artisan: [['crafter', 0.07]], warrior: [['strong', 0.03], ['commanding', 0.015]],
  scholar: [['learned', 0.055], ['bright', 0.015]], priest: [['healer', 0.04], ['pious', 0.04]], merchant: [['silver', 0.05]], elder: [['wise', 0.07]], leader: [['commanding', 0.07], ['silver', 0.035]]
};
const TEACHABLE = new Set(['greenthumb', 'tracker', 'crafter', 'healer', 'learned', 'silver', 'keen', 'brave', 'wise', 'pious', 'veteran', 'swift', 'strong', 'commanding', 'kind', 'just', 'tough']);
const GROWTH_WHY = {
  job: { greenthumb: 'from years with their hands in the soil', tracker: 'from a thousand patient hours on the trail', crafter: 'after years of hard, careful work', strong: 'from years of hauling and hacking', tough: 'after a lifetime of bruises', keen: 'from years of watching for movement', learned: 'from endless study', healer: 'from tending the sick', pious: 'from a lifetime of prayer', silver: 'from years of haggling', wise: 'from long years of watching the world', commanding: 'from years of giving orders', swift: 'from years of running after food', bright: 'from all that thinking' },
};
function growTrait(p, t, amt, why) {
  if (!p || p.dead || !traitInfo(t) || p.traits.indexOf(t) >= 0) return false;
  if (!p.tprog) p.tprog = {};
  const pace = law('traitPace', 1);
  const m = amt * pace * (p.traits.includes('bright') ? 1.35 : p.traits.includes('dull') ? 0.6 : 1) * (p.traits.includes('wise') && t !== 'wise' ? 1.15 : 1);
  p.tprog[t] = (p.tprog[t] || 0) + m;
  if (p.tprog[t] < 1) return false;
  delete p.tprog[t];
  const opp = (PTRAITS[t] && PTRAITS[t].opp) || PEACEFUL_OPP[t];
  if (opp && p.traits.includes(opp)) {
    removeTrait(p, opp);
    story(p, '🔄', `Stopped being ${traitInfo(opp).n.toLowerCase()} ${why || 'over time'}.`);
    esteem(p, 8);
    return true;
  }
  addTrait(p, t);
  story(p, '🌟', `Became ${traitInfo(t).n.toLowerCase()} ${why || (GROWTH_WHY.job[t] || 'over time')}.`);
  remember(p, 15, pick(['I feel different. Better. Possibly taller.', 'All that work finally paid off.', 'I am becoming someone. Someone good at things.']));
  esteem(p, 10);
  if (p.fav) logEvent('fav', `⭐ ${who(p)} became ${esc(traitInfo(t).n.toLowerCase())}.`, p.x, p.y, false);
  return true;
}
function traitYear(p) {
  const g = TRAIT_GROWTH[p.job];
  if (g) for (const [t, a] of g) growTrait(p, t, a * (1 + prefOf(p, p.job) * 0.04));
  // experience shapes character too
  if ((p.kills || 0) >= 3) growTrait(p, 'veteran', 0.06 * Math.min(4, p.kills / 3), 'after surviving battle after battle');
  if (p.mood < -40) growTrait(p, chance(0.5) ? 'paranoid' : 'cruel', 0.04, 'after years of misery');
  if ((p.helped || 0) >= 2) growTrait(p, 'kind', 0.05 * Math.min(4, p.helped / 2), 'from always lending a hand');
  if (p.pers && p.pers.temper > 0.8 && (p.brawls || 0) >= 2) growTrait(p, 'bloodthirsty', 0.05, 'from too many fistfights');
}
// how much a villager's traits help with their current work
function traitJobMult(p) {
  const t = p.traits;
  switch (p.job) {
    case 'farmer': case 'gatherer': return t.includes('greenthumb') ? 1.35 : 1;
    case 'hunter': case 'fisher': return t.includes('tracker') ? 1.35 : 1;
    case 'woodcutter': case 'miner': case 'builder': case 'artisan': return (t.includes('crafter') ? 1.35 : 1) * (t.includes('strong') ? 1.1 : 1);
    case 'scholar': return (t.includes('learned') ? 1.4 : 1);
    case 'merchant': return t.includes('silver') ? 1.5 : 1;
    case 'priest': return t.includes('pious') ? 1.3 : 1;
  }
  return 1;
}

/* ---------- mentors & students ---------- */
function teach(m, s2, s) {
  if (!m.pers || m.job === 'child' || !isAdult(m) || m.grp || s2.grp) return;
  const pace = law('teachPace', 1) * (m.traits.includes('learned') ? 2 : 1) * (m.traits.includes('wise') ? 1.3 : 1) * (s2.traits.includes('bright') ? 1.3 : s2.traits.includes('dull') ? 0.6 : 1);
  // skills: teach the craft the mentor is best at
  const bs = bestSkill(m);
  let taught = false;
  if (bs && bs[1] >= 3 && (s2.job === bs[0] || s2.job === 'child' || chance(0.25))) {
    const mine = skillLv((s2.skill && s2.skill[bs[0]]) || 0);
    if (mine < bs[1] - 1) { if (!s2.skill) s2.skill = {}; s2.skill[bs[0]] = (s2.skill[bs[0]] || 0) + 1.2 * pace; taught = true; learn(s2, 'job:' + bs[0], `${who(m)} taught them the basics of ${JOBS[bs[0]].toLowerCase()} work.`); }
  }
  // lessons
  if (m.know) { const ks = Object.keys(m.know).filter(k => !(s2.know && s2.know[k])); if (ks.length && chance(0.5)) { const k = pick(ks); if (!s2.know) s2.know = {}; s2.know[k] = year(); taught = true; } }
  // traits: a mentor passes on what they've become
  const tt = m.traits.filter(t => TEACHABLE.has(t) && s2.traits.indexOf(t) < 0);
  if (tt.length && chance(0.45)) { const t = pick(tt); if (growTrait(s2, t, 0.12 * pace, `under the guidance of ${who(m)}`)) story(m, '🎓', `Taught ${who(s2)} to be ${traitInfo(t).n.toLowerCase()}.`); taught = true; }
  if (!taught) return;
  if (!s2.mentor && bs && bs[1] >= 4 && s2.mentor !== m.id && chance(0.12)) {
    s2.mentor = m.id; if (!m.students) m.students = []; if (m.students.indexOf(s2.id) < 0) { m.students.push(s2.id); if (m.students.length > 6) m.students.shift(); }
    const lvn = SKILL_NAMES[bs[1]].toLowerCase();
    story(s2, '🎓', `Became the student of ${who(m)}, ${/^[aeiou]/.test(lvn) ? 'an' : 'a'} ${lvn} ${JOBS[bs[0]].toLowerCase()}.`);
    story(m, '🧑‍🏫', `Took ${who(s2)} on as a student.`);
    growTrait(m, 'wise', 0.08, 'from teaching the young');
  }
  bond(s2, m, 3, 2); bond(m, s2, 2, 2);
}

/* ---------- needs, wants and helping hands ---------- */
const NEED_INFO = {
  food: ['🍞', 'Food'], healing: ['🩹', 'Healing'], company: ['🫂', 'Company'], weapon: ['🗡️', 'A weapon'], coins: ['🪙', 'Coins'],
  revenge: ['🔥', 'Revenge'], learning: ['📚', 'A teacher'], home: ['🏠', 'A home'], respect: ['👑', 'Respect'], purpose: ['🧭', 'Purpose']
};
function computeNeeds(p, s) {
  const n = [];
  if (!isAdult(p) || !p.pers) { p.needs = n; return; }
  if (s && (s.hungry || s.foodS < s.pop * 0.25)) n.push('food');
  if (p.hp < p.hpMax * 0.55) n.push('healing');
  if (!p.friend && !p.lover && (p.pers.humor > 0.3 || p.mood < 0)) n.push('company');
  if ((p.job === 'warrior' || p.job === 'hunter') && (!p.wpn || p.wpn.q <= 0)) n.push('weapon');
  const kk = G.kMap.get(p.kid);
  if (kk && kk.currency && (p.coins || 0) < 2 && p.pers.greed > 0.6) n.push('coins');
  if (p.foes && p.foes.some(id => G.uMap.get(id))) n.push('revenge');
  if (p.pers.curiosity > 0.6 && !p.mentor && (!bestSkill(p) || bestSkill(p)[1] < 3)) n.push('learning');
  if (s && s.pop > s.housing) n.push('home');
  if ((p.esteem || 50) < 25) n.push('respect');
  if (p.pref && p.pref[p.job] < -2) n.push('purpose');
  p.needs = n;
}
function willing(b, a, cost) {
  let w = 0.25 + opinion(b, a) / 120 + (b.traits.includes('kind') ? 0.35 : 0) + b.pers.loyalty * 0.15 - b.pers.greed * cost;
  if (b.traits.includes('cruel')) w -= 0.25;
  if (b.foes && b.foes.indexOf(a.id) >= 0) w = 0;
  return w;
}
function helped(a, b, text, icon) {
  story(a, icon || '🤲', text.a); story(b, icon || '🤲', text.b);
  bond(a, b, 16, 6); bond(b, a, 8, 4);
  remember(a, 12, `${who(b)} helped me. I owe them. Ugh, owing people.`);
  remember(b, 6, 'Helping feels good. Don\'t tell anyone, they\'ll all want help.');
  b.helped = (b.helped || 0) + 1;
  growTrait(b, 'kind', 0.1, 'from always lending a hand');
}
function askHelp(a, b, s) {
  if (!isAdult(b) || b.grp || !b.pers) return;
  const need = pick(a.needs);
  const k = G.kMap.get(s.kid); const era = k ? k.era : 0;
  switch (need) {
    case 'healing': {
      const heal = b.traits.includes('healer') || b.job === 'priest' || b.job === 'elder' || knows(b, 'life:herbs');
      if (!heal || chance(1 - willing(b, a, 0))) return;
      a.hp = a.hpMax; a.needs = a.needs.filter(x => x !== 'healing');
      helped(a, b, { a: `Was nursed back to health by ${who(b)}.`, b: `Nursed ${who(a)} back to health${knows(b, 'life:herbs') ? ' with herbs' : ''}.` }, '🌿');
      growTrait(b, 'healer', 0.15, 'from tending the sick');
      learn(b, 'life:herbs', 'Discovered which plants ease pain and which ones cause it.');
      return;
    }
    case 'weapon': {
      const cs = b.skill ? Math.max(b.skill.woodcutter || 0, b.skill.miner || 0, b.skill.builder || 0) : 0;
      if (!(b.traits.includes('crafter') || cs >= 5) || chance(1 - willing(b, a, 0.2))) return;
      const g = makeGear(Math.min(era, 13), false);
      g.q = clamp(skillLv(cs) >= 5 || b.traits.includes('crafter') ? randi(2, 4) : randi(1, 2), 0, 4);
      a.wpn = g; recalcStats(a); a.needs = a.needs.filter(x => x !== 'weapon');
      helped(a, b, { a: `Was given a ${QUALITY[g.q][0].toLowerCase()} ${g.n.toLowerCase()} made by ${who(b)}.`, b: `Crafted a ${QUALITY[g.q][0].toLowerCase()} ${g.n.toLowerCase()} for ${who(a)}.` }, '⚒️');
      growTrait(b, 'crafter', 0.12, 'from making things for others');
      return;
    }
    case 'coins': {
      if ((b.coins || 0) < 20 || chance(1 - willing(b, a, 0.5))) { if (chance(0.05)) { story(a, '🙄', `Asked ${who(b)} for a loan. ${who(b)} suddenly remembered somewhere else to be.`); bond(a, b, -5); } return; }
      const n = randi(5, Math.min(25, Math.floor(b.coins / 2)));
      b.coins -= n; a.coins = (a.coins || 0) + n; a.debt = { to: b.id, n, y: year() };
      story(a, '🪙', `Borrowed ${n} coins from ${who(b)}, promising to pay it back. Probably.`); story(b, '🪙', `Lent ${n} coins to ${who(a)}.`);
      bond(a, b, 8); a.needs = a.needs.filter(x => x !== 'coins');
      return;
    }
    case 'company': {
      if (opinion(b, a) < 10) return;
      const pool = s.people.filter(c => c !== a && c !== b && isAdult(c) && !c.grp && !c.lover && attracted(a, c) && attracted(c, a));
      if (pool.length && chance(0.25)) {
        const c = pool.sort((x, y) => compat(a, y) - compat(a, x))[0];
        bond(a, c, 12, 15, 12); bond(c, a, 10, 15, 10);
        story(a, '💌', `Was introduced to ${who(c)} by ${who(b)}, who would not stop winking.`);
        story(c, '💌', `Was set up with ${who(a)} by ${who(b)}.`);
        story(b, '💘', `Played matchmaker between ${who(a)} and ${who(c)}.`);
      } else { bond(a, b, 10, 10); bond(b, a, 6, 8); if (chance(0.3)) story(a, '🫂', `Spent a long evening talking with ${who(b)}. Felt less alone.`); remember(a, 8, `Talked with ${who(b)} for hours. It helped.`); }
      return;
    }
    case 'learning': {
      const bs = bestSkill(b);
      if (!bs || bs[1] < 3 || chance(1 - willing(b, a, 0))) return;
      teach(b, a, s);
      return;
    }
    case 'revenge': {
      const foe = (a.foes || []).map(id => G.uMap.get(id)).find(f => f);
      if (!foe || opinion(b, a) < 35 || b.foes && b.foes.indexOf(foe.id) >= 0) return;
      if (!b.foes) b.foes = []; b.foes.push(foe.id); if (b.foes.length > 8) b.foes.shift();
      story(a, '🔥', `Convinced ${who(b)} to help get revenge on ${who(foe)}.`); story(b, '🔥', `Swore to help ${who(a)} take revenge on ${who(foe)}.`);
      if (foe.sid === a.sid && !foe.grp && chance(0.5)) brawl(a, foe, s, k);
      else if (a.job !== 'warrior' && chance(0.5)) { a.wantJob = 'warrior'; b.wantJob = 'warrior'; }
      return;
    }
    case 'home': {
      if (!(b.job === 'builder' || b.traits.includes('crafter')) || s.wood < 6 || chance(1 - willing(b, a, 0))) return;
      s.wood -= 6; s.extraHomes = (s.extraHomes || 0) + 1;
      helped(a, b, { a: `Got a roof over their head when ${who(b)} built them a little home.`, b: `Built a little home for ${who(a)}.` }, '🛖');
      return;
    }
    case 'respect': {
      if (opinion(b, a) < 25) return;
      esteem(a, 10);
      if (chance(0.5)) story(a, '💪', `Was told by ${who(b)} that they matter. Stood a little taller afterwards.`);
      bond(a, b, 10);
      return;
    }
    case 'purpose': {
      const bs = bestSkill(b); if (!bs || bs[0] === a.job) return;
      a.wantJob = bs[0];
      story(a, '🧭', `Decided to try ${JOBS[bs[0]].toLowerCase()} work after watching ${who(b)}.`);
      return;
    }
  }
}
// the whole village pulls together when everyone shares the same need
function communityYear(s, k) {
  if (s.pop < 6 || law('cooperation', true) === false) return;
  const adults = s.people.filter(p => isAdult(p) && !p.grp && p.pers);
  if (adults.length < 4) return;
  let lead = null, best = -1;
  for (const p of adults) { const r = respectOf(p); if (r > best) { best = r; lead = p; } }
  const crew = shuffle(adults.filter(p => p !== lead)).slice(0, Math.min(8, Math.max(3, adults.length >> 2)));
  const names = crew.slice(0, 3).map(p => who(p)).join(', ');
  if (s.hungry || s.foodS < s.pop * 0.3) {
    const hunt = s.coastal && chance(0.5) ? 'fishing fleet' : chance(0.5) ? 'great hunt' : 'harvest drive';
    const gain = s.pop * (1 + crew.length * 0.1) * (lead.traits.includes('commanding') ? 1.3 : 1);
    s.foodS += gain; s.hungry = 0;
    story(lead, '📣', `Organized a ${hunt} to feed ${who(s)}, with ${names} and others.`);
    for (const p of crew) { story(p, '🤝', `Joined ${who(lead)}'s ${hunt} to keep ${who(s)} fed.`); bond(p, lead, 10, 6); gainSkill(p, hunt === 'fishing fleet' ? 'fisher' : hunt === 'great hunt' ? 'hunter' : 'gatherer', 1.5); }
    growTrait(lead, 'commanding', 0.15, 'from leading their neighbors through hard times');
    if (s.pop > 12) annal(k, 'life', `When hunger came to ${who(s)}, ${who(lead)} led a ${hunt} that kept the village alive.`);
    return;
  }
  if (s.pop > s.housing + 2 && s.wood >= 10 && chance(0.6)) {
    const n = Math.min(4, Math.ceil((s.pop - s.housing) / 3)); s.wood -= 10; s.extraHomes = (s.extraHomes || 0) + n;
    story(lead, '🔨', `Rallied ${names} to raise new homes in ${who(s)}.`);
    for (const p of crew) { bond(p, lead, 6, 4); gainSkill(p, 'builder', 1); }
    return;
  }
  if (s.alarm > 0 || (k && k.wars.size && chance(0.4))) {
    story(lead, '🛡️', `Drilled the folk of ${who(s)} with sticks and stern looks, in case the enemy comes.`);
    for (const p of crew) { gainSkill(p, 'warrior', 1); bond(p, lead, 4, 4); growTrait(p, 'brave', 0.06, 'after drilling with the village militia'); }
    s.militia = true;
    return;
  }
  if (chance(0.25)) {
    const feast = pick(['a feast', 'a barn raising', 'a river clean-up', 'a long night of storytelling', 'a contest of strength', 'a wedding for two shy neighbors']);
    story(lead, '🎉', `Brought ${who(s)} together for ${feast}.`);
    for (const p of crew) { remember(p, 10, `That was a good night. ${who(lead)} knows how to bring people together.`); for (const q of crew) if (q !== p && chance(0.3)) bond(p, q, 6, 8); }
    s.happy = clamp(s.happy + 0.04, 0, 1);
  }
}

/* ---------- the yearly social whirl ---------- */
function socialYear(s, k) {
  const ppl = s.people; const n = ppl.length;
  if (n < 2) return;
  for (const p of ppl) if (p.pers) computeNeeds(p, s);
  const rounds = Math.round(6 * law('socialPace', 1));
  const any = () => ppl.length ? ppl[randi(0, ppl.length - 1)] : null;
  for (let r = 0; r < rounds; r++) {
    const tries = Math.min(ppl.length, 70);
    for (let t = 0; t < tries; t++) {
      if (ppl.length < 2) return;
      const a = ppl.length <= 70 ? ppl[t] : any();
      if (!a || !a.pers || a.grp || a.jailT || a.dead || (a.job === 'child' && chance(0.6))) continue;
      let b = null;
      // partners share a home and most evenings
      if (a.lover && chance(0.25)) { const l = G.uMap.get(a.lover); if (l && l.sid === s.id && !l.grp) b = l; }
      // spend time with people you already know, people who share your work, or whoever is nearby
      if (!b && a.rel && chance(0.55)) {
        const ids = Object.keys(a.rel);
        if (ids.length) { const id = +pick(ids); const q = G.uMap.get(id); if (q && q.sid === s.id && !q.grp) b = q; else if (!q) delete a.rel[id]; }
      }
      if (!b && chance(0.35)) { const same = any(); if (same && same.job === a.job) b = same; }
      if (!b) b = any();
      if (!b || b === a || b.grp || b.jailT || !b.pers) continue;
      if (a.job === 'child' !== (b.job === 'child') && chance(0.7)) continue;
      interact(a, b, s);
    }
  }
  communityYear(s, k);
  // paying back (or not paying back) debts
  for (const p of ppl) if (p.debt) {
    const c = findPerson(p.debt.to);
    if (!c || c.dead) { p.debt = null; continue; }
    if ((p.coins || 0) >= p.debt.n && chance(0.5 + p.pers.loyalty * 0.4)) { p.coins -= p.debt.n; c.coins = (c.coins || 0) + p.debt.n; story(p, '🤝', `Paid back the ${p.debt.n} coins they owed ${who(c)}.`); bond(c, p, 12); p.debt = null; }
    else if (year() - p.debt.y > 5) { story(c, '😠', `Gave up on ever seeing the ${p.debt.n} coins ${who(p)} owed them.`); bond(c, p, -40); p.debt = null; }
  }
}
// a few old-fashioned arranged matches keep tiny villages from dying out
function arrangedMatches(s) {
  if (!law('arranged', true)) return;
  const singles = s.people.filter(p => !p.lover && isAdult(p) && ageY(p) < 45 && !p.grp && p.pers);
  if (singles.length < 2) return;
  for (const a of singles) {
    if (a.lover || !chance(0.05)) continue;
    const b = singles.find(c => c !== a && !c.lover && attracted(a, c) && attracted(c, a) && opinion(a, c) > -20);
    if (!b) continue;
    a.lover = b.id; b.lover = a.id;
    bond(a, b, 20, 20, 40); bond(b, a, 20, 20, 40);
    const how = pick(['Their families arranged the match.', 'The village elders decided they would suit each other.', 'They were the only two left at the end of the harvest dance.']);
    story(a, '💍', `Was matched with ${who(b)}. ${how}`); story(b, '💍', `Was matched with ${who(a)}. ${how}`);
  }
}
// couples who can't have children of their own take in orphans
function adoptionYear(s) {
  if (!chance(0.25)) return;
  const orphans = s.people.filter(c => c.job === 'child' && !c.guardian && !G.uMap.get(c.mom) && !G.uMap.get(c.dad));
  if (!orphans.length) return;
  const couples = s.people.filter(p => {
    if (!p.lover || p.id > p.lover || !isAdult(p) || p.grp || ageY(p) > 55) return false;
    const l = G.uMap.get(p.lover);
    return l && l.sid === s.id && (l.fem === p.fem || p.traits.includes('barren') || l.traits.includes('barren') || (p.kids === 0 && ageY(p) > 30));
  });
  if (!couples.length) return;
  const a = pick(couples), b = G.uMap.get(a.lover), c = pick(orphans);
  c.guardian = a.id;
  story(c, '🏡', `Was taken in by ${who(a)} and ${who(b)}, and finally had a home.`);
  for (const par of [a, b]) { story(par, '🏡', `Took in ${who(c)}, an orphan, and raised them as their own.`); remember(par, 20, `${who(c)} called me "mum" today. Or "dad". Or "you". It counts.`); bond(par, c, 40, 40); bond(c, par, 40, 40); }
  growTrait(a, 'kind', 0.2, 'after opening their home to a child'); growTrait(b, 'kind', 0.2, 'after opening their home to a child');
}
// rumors, suspicion and getting caught
function affairsYear(p, s, k) {
  if (!p.affair) return;
  const o = G.uMap.get(p.affair);
  if (!o || o.dead) { p.affair = 0; return; }
  const sp = G.uMap.get(p.lover);
  if (chance(0.2)) { story(p, '🤐', `Ended the affair with ${who(o)} before anyone found out.`); p.affair = 0; if (o.affair === p.id) o.affair = 0; esteem(p, -4); return; }
  if (!chance(0.3 + (p.traits.includes('unlucky') ? 0.2 : 0))) return;
  p.affair = 0; if (o.affair === p.id) o.affair = 0;
  story(p, '📣', `Was caught in an affair with ${who(o)}. The whole of ${who(s)} talked of nothing else.`);
  story(o, '📣', `Was caught in an affair with ${who(p)}. Scandal!`);
  esteem(p, -15);
  if (sp) {
    story(sp, '😡', `Discovered that ${who(p)} was having an affair with ${who(o)}.`);
    remember(sp, -35, `${who(p)} betrayed me. With ${who(o)}! Of all people!`);
    esteem(sp, -15); bond(sp, p, -50); bond(sp, o, -70);
    sp.rival = o.id;
    if (chance(0.55)) {
      p.married = sp.married = false; p.lover = sp.lover = 0;
      story(p, '💔', `Was thrown out by ${who(sp)}.`); story(sp, '💔', `Threw ${who(p)} out of the house.`);
      if (!o.lover && chance(0.5)) { p.lover = o.id; o.lover = p.id; story(p, '💞', `Moved in with ${who(o)}, to nobody's surprise.`); }
    } else { story(sp, '🩹', `Forgave ${who(p)}. Mostly. Brings it up at dinner.`); bond(sp, p, 20); }
    if (sp.pers && sp.pers.temper > 0.7 && o.sid === sp.sid && chance(0.4)) brawl(sp, o, s, k);
  }
  if (k && (k.rulerId === p.id || k.rulerId === o.id)) { logEvent('plot', `Scandal in ${kSpan(k)}: ${who(p)} was caught in an affair with ${who(o)}.`, s.x, s.y, false); annal(k, 'plot', `A royal scandal shook the court when ${whoF(p)} was caught in an affair with ${who(o)}.`); }
}
