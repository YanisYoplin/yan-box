'use strict';
/* ============================================================
   YAN BOX — stories: the wider range of things that happen in a life.
   Heartbreak, kindness, triumph, revenge, hope, faith and folly,
   each tied to who a villager actually is, what they do, and who
   they love or hate. Many happen only once in a lifetime.
   ============================================================ */
const once = (p, id) => { if (!p.evDone) p.evDone = []; if (p.evDone.indexOf(id) >= 0) return false; p.evDone.push(id); if (p.evDone.length > 40) p.evDone.shift(); return true; };
const did = (p, id) => !!(p.evDone && p.evDone.indexOf(id) >= 0);
const kidsOf = p => { const out = []; const s = G.sMap.get(p.sid); if (s) for (const o of s.people) if (o.mom === p.id || o.dad === p.id) out.push(o); return out; };
const traitHas = (p, ...t) => t.some(x => p.traits.indexOf(x) >= 0);

const LIFE_EVENTS = [
  // ---------- heartbreak ----------
  { w: (p, s) => kidsOf(p).some(c => c.job === 'child') ? 0.12 : 0, run(p, s) {
      const c = pick(kidsOf(p).filter(c => c.job === 'child')); if (!c) return;
      if (chance(0.5)) { story(p, '💔', `Sat up for three nights with ${who(c)}, burning with fever. On the fourth morning, ${who(c)} asked for porridge.`); story(c, '🤒', `Nearly died of a fever. Woke to find ${who(p)} asleep in a chair beside the bed.`); remember(p, 15, `${who(c)} is going to be fine. I'm going to be fine. Everyone is fine.`); bond(c, p, 25, 10); }
      else { story(p, '💔', `Lost ${who(c)} to a winter fever. Kept their little shoes by the door for years.`); remember(p, -60, `The shoes are still by the door. I can't move them.`); killPerson(c, 'of a winter fever'); esteem(p, -10); }
    } },
  { w: p => findPerson(p.mom) && !findPerson(p.mom).dead && ageY(findPerson(p.mom)) > 68 ? 0.4 : 0, run(p) {
      const m = G.uMap.get(p.mom); if (!m || !once(p, 'momforgets')) return;
      story(p, '💔', `${who(m)} looked at them one morning and asked who they were. They answered gently, every day after that.`);
      story(m, '🌫️', `Began to forget things. Faces first, then names. Remembered every song from their youth.`);
      remember(p, -25, `${who(m)} called me by my father's name today. I didn't correct them.`);
      growTrait(p, 'kind', 0.15, 'from caring for a parent who no longer knew them');
    } },
  { w: p => p.friend && G.uMap.get(p.friend) && opinion(G.uMap.get(p.friend), p) < 0 ? 0.5 : 0, run(p, s) {
      const f = G.uMap.get(p.friend); if (!f) return;
      story(p, '💔', `Found out that ${who(f)}, their best friend, had been mocking them behind their back for years.`); story(f, '😶', `Was caught mocking ${who(p)} behind their back. Did not apologize well.`);
      p.friend = 0; bond(p, f, -60); esteem(p, -15); remember(p, -35, `${who(f)}. Of all people. ${who(f)}.`);
    } },
  { w: (p) => { if (p.lover || p.married || ageY(p) < 20) return 0; const c = p.rel && Object.keys(p.rel).find(id => p.rel[id].r > 55); return c ? 0.6 : 0; }, run(p) {
      const id = Object.keys(p.rel).find(id => p.rel[id].r > 55); const q = G.uMap.get(+id); if (!q || !once(p, 'confess' + q.id)) return;
      if (q.lover || opinion(q, p) < 30) { story(p, '💔', `Finally confessed their feelings to ${who(q)}, who ${q.lover ? 'gently reminded them of ' + who(G.uMap.get(q.lover) || { name: 'someone else' }) : 'did not feel the same'}. Walked home the long way.`); remember(p, -30, `I said it out loud. To ${who(q)}. Why did I say it out loud?`); esteem(p, -12); p.rel[q.id].r = 20; }
      else { p.lover = q.id; q.lover = p.id; story(p, '💞', `Finally confessed their feelings to ${who(q)}, hands shaking. ${who(q)} laughed, and said "what took you so long?"`); story(q, '💞', `${who(p)} finally confessed. About time.`); remember(p, 30, 'They said yes. THEY SAID YES.'); esteem(p, 10); }
    } },
  { w: (p, s, k) => k.wars.size && p.lover && G.uMap.get(p.lover) && G.uMap.get(p.lover).job === 'warrior' ? 0.35 : 0, run(p) {
      const l = G.uMap.get(p.lover); if (!l) return;
      story(p, '🕯️', `Waited at the gate every evening for ${who(l)} to come home from the war. ${pick(['Knitted a scarf so long it became a blanket.', 'Wrote letters that could not be sent.', 'Kept their side of the bed cold on purpose, for luck.'])}`);
      remember(p, -15, `Please come home. Please come home. Please come home.`);
    } },
  { w: p => p.pet ? 0.08 : 0, run(p) { if (!p.pet) return; story(p, '💔', `${p.pet.n} wandered off one stormy night and never came back. They left the door open for a month.`); remember(p, -25, `${p.pet.n} might still come back. You never know.`); p.pet = null; } },
  // ---------- wholesome ----------
  { w: p => kidsOf(p).some(c => c.job === 'child' && ageY(c) >= 6) ? 0.3 : 0, run(p) {
      const c = pick(kidsOf(p).filter(c => c.job === 'child' && ageY(c) >= 6)); if (!c) return;
      const what = p.job === 'fisher' ? 'to fish, and lost three hooks and a hat in the process' : p.job === 'hunter' ? 'to track rabbits. They tracked mostly mud' : p.job === 'farmer' ? 'to plant beans. The beans came up in the shape of a face' : p.job === 'builder' ? 'to build a tiny house. It was crooked. It was perfect' : p.job === 'scholar' ? 'to write their name. They wrote it on every wall' : `to ${p.hobby}`;
      story(p, '🧒', `Taught ${who(c)} ${what}.`); story(c, '🧒', `Was taught ${what.split('.')[0]} by ${who(p)}.`);
      bond(c, p, 20, 10); bond(p, c, 20, 10); remember(p, 15, `${who(c)} is going to be better at this than me. Good.`);
      if (c.know && p.know) for (const key of Object.keys(p.know)) if (chance(0.3)) c.know[key] = year();
    } },
  { w: p => p.gkids > 0 && ageY(p) > 55 ? 0.6 : 0, run(p, s) {
      const gk = s.people.filter(c => c.job === 'child' && [c.mom, c.dad].some(id => { const par = findPerson(id); return par && (par.mom === p.id || par.dad === p.id); }));
      if (!gk.length) return; const c = pick(gk);
      story(p, '👵', `Told ${who(c)} the story of ${pick(['how the village was founded', 'the year the river froze', 'how they met their first love', 'the night they outran a bear', 'the great turnip war'])}. It grew a little more exciting with every telling.`);
      story(c, '👂', `Listened to ${who(p)} tell the old stories until they fell asleep.`); bond(c, p, 20, 15); remember(p, 12, 'They actually listened. Kids these days. Wonderful kids these days.');
    } },
  { w: p => traitHas(p, 'kind') || p.pers.loyalty > 0.7 ? 0.5 : 0.1, run(p, s) {
      const o = pick(s.people.filter(o => o !== p && isAdult(o) && o.mood < -15)); if (!o) return;
      const act = pick(['left a basket of bread on their doorstep without a word', 'fixed their leaking roof while they were away', 'sat with them all night when they could not sleep', 'took their children for a day so they could rest', 'wrote them a letter listing everything good about them']);
      story(p, '🤲', `Noticed ${who(o)} was struggling and ${act}.`); story(o, '🤲', `Someone ${act.replace(/their/g, 'my').replace(/them/g, 'me')}. Found out later it was ${who(p)}.`);
      bond(o, p, 25, 10); remember(o, 20, `${who(p)} did that for me. Nobody does things for me.`); growTrait(p, 'kind', 0.1);
    } },
  { w: p => p.sid >= 0 && chance(0.3) ? 0.3 : 0, run(p, s) {
      if (!once(p, 'strayanimal')) return;
      story(p, '🐾', fillLine(`Found a half-drowned {animal} kit by the river and nursed it back to health. It now follows them everywhere and ruins everything.`, p));
      remember(p, 15, 'I have a new best friend. It bites. I love it.');
    } },
  { w: (p, s) => p.id === (s.people.find(q => q.helped >= 3) || {}).id ? 0.4 : 0, run(p, s) {
      if (!once(p, 'surprise')) return;
      story(p, '🎉', `Came home to find half of ${who(s)} crammed into their house for a surprise party, to thank them for everything. Cried into the cake.`);
      remember(p, 40, 'They threw me a party. Me! I am going to cry again.'); esteem(p, 15);
      for (const q of s.people.slice(0, 15)) bond(q, p, 6);
    } },
  { w: p => p.sibLost ? 0 : 0.05, run(p, s) {
      const sib = G.units.find(o => o.kind === 'person' && !o.dead && o !== p && o.sid !== p.sid && ((p.mom && o.mom === p.mom) || (p.dad && o.dad === p.dad)));
      if (!sib || !once(p, 'reunion' + sib.id)) return;
      story(p, '🫂', `Was reunited with ${who(sib)}, their sibling, after years apart. They talked until dawn and argued about who was the favorite.`);
      story(sib, '🫂', `Traveled to see ${who(p)} after many years. Some things hadn't changed. The arguing, for instance.`);
      bond(p, sib, 30, 30); bond(sib, p, 30, 30); remember(p, 25, `${who(sib)} is just as annoying as I remember. I missed it.`);
    } },
  { w: (p, s) => s.people.some(c => c.job === 'child') && (traitHas(p, 'brave') || p.pers.loyalty > 0.6) && !did(p, 'rescue') ? 0.05 : 0, run(p, s) {
      const c = pick(s.people.filter(c => c.job === 'child')); if (!c || !once(p, 'rescue')) return;
      story(p, '🦸', `Dove into the ${envOf(p).has('sea') ? 'sea' : envOf(p).has('river') ? 'river' : 'well'} to pull out ${who(c)}, who had fallen in. Both lived. Both were soaked.`);
      story(c, '🦸', `Was saved from drowning by ${who(p)}. Will never forget it.`); bond(c, p, 50, 20); growTrait(p, 'brave', 0.2, 'after saving a drowning child'); p.notable = true; esteem(p, 15);
    } },
  // ---------- satisfying ----------
  { w: p => (p.debt && p.coins >= p.debt.n) ? 1 : 0, run(p) { const c = findPerson(p.debt.to); if (!c) { p.debt = null; return; } p.coins -= p.debt.n; c.coins = (c.coins || 0) + p.debt.n; story(p, '✅', `Paid back every last coin owed to ${who(c)}, with a small cake as interest.`); bond(c, p, 20); esteem(p, 8); p.debt = null; } },
  { w: p => p.rival && G.uMap.get(p.rival) && bestSkill(p) && bestSkill(p)[1] >= 3 ? 0.5 : 0, run(p, s) {
      const r = G.uMap.get(p.rival); if (!r) return;
      const contest = pick(['the harvest fair', 'the spring games', 'the great bake-off', 'the town\'s strongest-arm contest', 'the archery match', 'the singing contest']);
      if (chance(0.55)) { story(p, '🏆', `Beat ${who(r)} at ${contest}, in front of everyone. Did not gloat. Much.`); story(r, '😤', `Lost to ${who(p)} at ${contest}. Demanded a rematch. Lost the rematch.`); esteem(p, 12); esteem(r, -8); bond(r, p, -10); }
      else { story(p, '😤', `Lost to ${who(r)} at ${contest}. Swore it was the wind.`); story(r, '🏆', `Beat their rival ${who(p)} at ${contest}.`); esteem(p, -6); esteem(r, 8); }
    } },
  { w: p => ageY(p) > 35 && bestSkill(p) && bestSkill(p)[1] >= 4 && !did(p, 'opus') ? 0.25 : 0, run(p, s) {
      if (!once(p, 'opus')) return;
      const job = bestSkill(p)[0];
      const work = { builder: 'a bridge that would stand for three hundred years', woodcutter: 'a boat with their own hands, plank by plank', farmer: 'an orchard that would feed their grandchildren', fisher: 'a map of every fishing spot for a day\'s sail', miner: 'a tunnel straight through the hill to the next valley', hunter: 'a trail through the wilds that hunters still use', scholar: 'a calendar more accurate than anyone thought possible', priest: 'a shrine on the hill where everyone goes to be quiet', merchant: 'a trading house with branches in three towns', warrior: 'a training ground where every recruit learns their way' }[job] || 'a home that would outlast them';
      story(p, '🏗️', `After years of work, finished ${work}. Stood looking at it for a long time.`); remember(p, 40, 'It\'s done. I did it. It\'s really done.'); esteem(p, 20); p.notable = true;
    } },
  { w: p => p.esteem < 30 && p.mentor ? 0.4 : 0, run(p) { const m = G.uMap.get(p.mentor); if (!m) return; story(p, '🎓', `Did something so well that ${who(m)}, their teacher, said "I have nothing left to teach you." Had to sit down.`); story(m, '🎓', `Told ${who(p)} they had nothing left to teach them. Was proud enough to burst.`); esteem(p, 25); p.mentor = 0; } },
  // ---------- revenge ----------
  { w: p => p.foes && p.foes.some(id => G.uMap.get(id)) && p.pers.temper > 0.5 ? 0.6 : 0, run(p, s, k) {
      const f = (p.foes || []).map(id => G.uMap.get(id)).find(Boolean); if (!f) return;
      const near = f.sid === p.sid;
      const plan = pick(near ? ['salted their field in the dead of night', 'spread a rumor that they cheat at dice', 'put a dead fish in their roof', 'challenged them to a duel at dawn'] : ['traveled for days to find them', 'paid a stranger to follow them', 'swore an oath on their family\'s graves']);
      story(p, '🔥', `Took a step toward revenge on ${who(f)}: ${plan}.`);
      if (/duel/.test(plan)) {
        if (p.atk * rand(0.5, 1.5) > f.atk * rand(0.5, 1.5)) { story(p, '⚔️', `Won the duel against ${who(f)}. Let them live, but they will never forget it.`); story(f, '⚔️', `Lost a duel to ${who(p)} at dawn. Was spared, humiliated.`); esteem(f, -20); p.foes = p.foes.filter(x => x !== f.id); remember(p, 25, 'It is finished. I thought I would feel better. I mostly do.'); }
        else { story(p, '⚔️', `Lost the duel against ${who(f)}. Lost their pride with it.`); esteem(p, -20); p.hp = Math.max(1, p.hp - p.hpMax * 0.5); }
      } else bond(f, p, -20);
    } },
  { w: p => p.foes && p.foes.some(id => G.uMap.get(id) && G.uMap.get(id).sid === p.sid) && p.pers.temper > 0.75 && law('crime', true) ? 0.25 : 0, run(p, s, k) {
      const f = p.foes.map(id => G.uMap.get(id)).find(x => x && x.sid === p.sid); if (!f) return;
      if (chance(0.4)) { story(p, '🩸', `Waited in the dark for ${who(f)} and took their revenge.`); recordKill(p, f, 'for vengeance'); killPerson(f, `murdered by ${who(p)} for revenge`, p); if (chance(catchChance(p, s, k) + 0.15)) judge(p, 'murder', s, k); else unsolvedCrime(p, 'murder', s, k, f); annal(k, 'crime', `${whoF(p)} murdered ${who(f)} in revenge.`); }
      else { story(p, '🗡️', `Crept up on ${who(f)} to take revenge, and could not do it. Went home and wept.`); growTrait(p, 'peaceful', 0.2, 'after choosing mercy'); p.foes = p.foes.filter(x => x !== f.id); }
    } },
  { w: p => p.rival && G.uMap.get(p.rival) && G.uMap.get(p.rival).sid === p.sid && traitHas(p, 'greedy', 'cruel') && law('crime', true) ? 0.3 : 0, run(p, s, k) {
      const r = G.uMap.get(p.rival); if (!r) return;
      story(p, '🫳', `Framed ${who(r)} for a theft they did not commit.`);
      if (chance(0.5)) { story(r, '⚖️', `Was accused of theft. They had been framed by ${who(p)}.`); const v = judge(r, 'theft', s, k, { innocent: true }); if (v !== 'acquitted' && v !== 'pardoned') { if (!s.cases) s.cases = []; s.cases.push({ y: year(), crime: 'theft', culprit: p.id, victim: 0, framed: r.id }); } }
      else { story(p, '🚨', `The frame-up fell apart, and everyone found out.`); judge(p, 'fraud', s, k); esteem(p, -15); }
    } },
  // ---------- hope ----------
  { w: (p, s) => s.lostLore && s.lostLore.length ? 0.4 : 0, run(p, s) { story(p, '🌱', `Helped rebuild ${who(s)} after the disaster, stone by stone. Planted a tree in the ashes.`); remember(p, 15, 'We\'re still here. That counts for something.'); for (const q of s.people.slice(0, 6)) bond(q, p, 5); } },
  { w: (p) => p.widow && !p.lover && ageY(p) < 60 ? 0.3 : 0, run(p) { const w = findPerson(p.widow); story(p, '🌅', `Visited ${who(w)}'s grave and told them, finally, that they were ready to live again.`); remember(p, 15, 'I think they would want me to be happy. They were always bossy like that.'); esteem(p, 10); } },
  { w: (p, s) => s.hungry === 0 && s.lastHungry && year() - s.lastHungry < 3 ? 0.4 : 0, run(p, s) { story(p, '🌾', `Brought in the first good harvest after the hungry years. Ate until they could not move.`); remember(p, 20, 'Full. Completely full. I forgot what that felt like.'); } },
  { w: p => p.pers.curiosity > 0.6 && ageY(p) < 40 ? 0.15 : 0, run(p, s) {
      if (!once(p, 'horizon')) return;
      story(p, '🧭', `Climbed the tallest hill near ${who(s)} and saw, far away, lands nobody had walked. Decided one day they would go.`);
      remember(p, 15, 'There is so much out there. So much!'); if (p.traits.indexOf('wanderlust') < 0) growTrait(p, 'swift', 0.1);
    } },
  // ---------- faith & the uncanny ----------
  { w: p => p.pers.faith > 0.7 ? 0.35 : 0, run(p, s) { story(p, '🙏', `Built a small shrine at the edge of ${who(s)}. People started leaving flowers. Then turnips. Then coins.`); for (const q of s.people.slice(0, 8)) if (q.pers && q.pers.faith > 0.4) bond(q, p, 6); } },
  { w: p => p.pers.faith < 0.25 && p.pers.curiosity > 0.6 ? 0.2 : 0, run(p, s) { const pr = s.people.find(q => q.job === 'priest'); story(p, '❓', `Asked ${pr ? who(pr) : 'the priests'} a question about the gods that nobody could answer. Was not invited back.`); if (pr) bond(pr, p, -15); } },
  { w: (p, s) => s.relic || (G.ruins && G.ruins.length) ? 0.1 : 0, run(p, s) { if (!once(p, 'ruins')) return; story(p, '🏚️', `Explored the ruins near ${who(s)} and found ${pick(['a carved face with their own nose', 'a child\'s toy, very old', 'a wall covered in names nobody remembers', 'a staircase that led nowhere', 'a cup still sitting on a table, as if someone had just left'])}. Didn't sleep well for a week.`); learn(p, 'world:ruins', null); } },
  // ---------- ambition & mischief ----------
  { w: p => p.pers.ambition > 0.7 && p.pers.greed > 0.5 && p.job === 'merchant' ? 0.5 : 0, run(p, s, k) {
      if (!k.currency) return;
      if (chance(0.5)) { const n = randi(20, 80); p.coins += n; story(p, '📈', `Cornered the market on ${pick(['salt', 'candles', 'goat cheese', 'nails', 'umbrellas', 'pickles'])} and made ${n} ${k.currency.coin}.`); esteem(p, 10); }
      else { const lost = p.coins || 0; p.coins = 0; story(p, '📉', `Bet everything on a shipment of ${pick(['silk', 'spices', 'live parrots', 'enchanted rocks', 'second-hand boots'])}. The ship sank. Lost all ${lost} coins.`); esteem(p, -15); remember(p, -25, 'Everything. I lost everything. Over parrots.'); }
    } },
  { w: p => p.pers.humor > 0.75 && ageY(p) < 45 ? 0.4 : 0, run(p, s) {
      const t = pick(s.people.filter(o => o !== p && isAdult(o))); if (!t) return;
      const prank = pick(['moved their whole woodpile one inch to the left every night for a month', 'convinced them their cow could predict the weather', 'replaced their hat with a slightly larger hat, every week', 'taught their parrot to say their name in a spooky voice', 'hid a chicken in their bed']);
      story(p, '😜', `Pranked ${who(t)}: ${prank}.`);
      if (t.pers && t.pers.humor > 0.5) { story(t, '😂', `Was pranked by ${who(p)} and laughed so hard they fell over.`); bond(t, p, 12); } else { story(t, '😠', `Was pranked by ${who(p)}. Did not find it funny.`); bond(t, p, -15); }
    } },
  { w: p => p.job === 'child' ? 0 : 0.1, run(p, s) {
      const topic = pick(['whether the moon is a hole in the sky', 'the proper way to boil an egg', 'whose turn it was to feed the goat', 'if fish can feel embarrassed', 'the best word']);
      const o = pick(s.people.filter(o => o !== p && isAdult(o))); if (!o) return;
      story(p, '💬', `Spent an entire evening arguing with ${who(o)} about ${topic}. Neither won. Both enjoyed it.`); bond(p, o, 6, 8); bond(o, p, 6, 8);
    } },
  // ---------- rulers ----------
  { w: p => p.job === 'leader' ? 0.6 : 0, run(p, s, k) {
      const plaintiffs = shuffle(s.people.filter(o => isAdult(o) && o !== p)).slice(0, 2); if (plaintiffs.length < 2) return;
      const [a, b] = plaintiffs;
      const matter = pick(['a goat that wandered into the wrong field', 'a fence that moved in the night', 'a wedding gift that was re-gifted', 'a well both families claim', 'an insult about someone\'s mother\'s soup']);
      const fair = traitHas(p, 'just') || (p.pers.loyalty > 0.5 && !traitHas(p, 'greedy', 'cruel'));
      const winner = fair ? (respectOf(a) > respectOf(b) ? a : b) : (opinion(p, a) > opinion(p, b) ? a : b);
      const loser = winner === a ? b : a;
      story(p, '⚖️', `Held court over ${matter} between ${who(a)} and ${who(b)}. Ruled for ${who(winner)}${fair ? ', and most agreed it was fair' : ', which surprised nobody who knew they were friends'}.`);
      bond(loser, p, fair ? -5 : -20); bond(winner, p, 10); if (fair) growTrait(p, 'just', 0.08, 'from years of judging fairly');
    } },
  { w: p => p.job === 'leader' && (traitHas(p, 'charismatic', 'kind') || p.pers.humor > 0.6) ? 0.4 : 0, run(p, s) { story(p, '🎉', `Threw a feast for all of ${who(s)}, and served the first plate to the poorest family in town.`); for (const q of s.people.slice(0, 30)) { bond(q, p, 6); } s.happy = clamp(s.happy + 0.05, 0, 1); } },
  { w: p => p.job === 'leader' && (traitHas(p, 'just', 'kind') || p.pers.curiosity > 0.6) ? 0.2 : 0, run(p, s) { if (!once(p, 'incognito')) return; story(p, '🎭', `Disguised themselves as a beggar and walked through ${who(s)} for a week to learn what people really thought of them. Learned a lot. Some of it hurt.`); remember(p, -5, 'They call me "the old turnip" when I\'m not around. Fair, honestly.'); growTrait(p, 'wise', 0.15, 'after living among their people in disguise'); } },
  { w: p => p.job === 'leader' && traitHas(p, 'paranoid') ? 0.5 : 0, run(p, s) { const v = pick(s.people.filter(o => isAdult(o) && o !== p)); if (!v) return; story(p, '👁️', `Became convinced ${who(v)} was plotting against them. Had them watched day and night. They were not plotting. They were knitting.`); bond(v, p, -25); } },
  { w: p => p.job === 'leader' && traitHas(p, 'greedy') ? 0.5 : 0, run(p, s, k) { story(p, '👑', `Built a ${pick(['golden bathtub', 'second palace for summer', 'statue of themselves, twice life size', 'private garden with a moat'])} while ${who(s)} went without.`); for (const q of s.people.slice(0, 30)) bond(q, p, -8); s.happy = clamp(s.happy - 0.04, 0, 1); } },
  // ---------- work and craft ----------
  { w: p => p.job === 'warrior' ? 0.15 : 0, run(p, s) { const o = pick(s.people.filter(q => q !== p && q.job === 'warrior')); if (!o) return; const win = p.atk + rand(-2, 2) > o.atk + rand(-2, 2); story(p, '🛡️', `Sparred with ${who(o)} at the training ground${win ? ' and won' : ' and got knocked flat'}.`); gainSkill(p, 'warrior', 1); bond(p, o, 4, 6); bond(o, p, 4, 6); } },
  { w: p => p.job === 'priest' ? 0.5 : 0, run(p, s) { const couple = s.people.find(q => q.lover && !q.married && G.uMap.get(q.lover) && isAdult(q)); story(p, '📿', couple ? `Married ${who(couple)} and ${who(G.uMap.get(couple.lover))}. Cried more than the couple did.` : `Gave a sermon about ${pick(['patience', 'kindness to goats', 'the end of the world (again)', 'forgiveness', 'not stealing from the temple'])}. ${pick(['Three people stayed awake.', 'It was surprisingly good.', 'A dog howled through the whole thing.'])}`); } },
  { w: p => p.job === 'scholar' ? 0.4 : 0, run(p, s) { const o = pick(s.people.filter(q => q !== p && q.job === 'scholar')); story(p, '📚', o ? `Argued with ${who(o)} for a month about ${pick(['the shape of the world', 'whether numbers are real', 'where the river begins', 'why cats exist'])}. They were both wrong.` : `Discovered ${pick(['that the moon changes on a schedule', 'a new kind of beetle', 'how far away the horizon is', 'that clouds are just very tall fog'])}.`); gainSkill(p, 'scholar', 1); } },
  { w: p => p.job === 'farmer' || p.job === 'gatherer' ? 0.3 : 0, run(p, s) { story(p, '🌾', `Grew a ${pick(['pumpkin the size of a cart', 'carrot shaped exactly like the ruler', 'turnip that won first prize', 'melon so sweet people lined up to taste it'])}. Talked about it for years.`); esteem(p, 6); } },
  { w: p => p.job === 'fisher' ? 0.3 : 0, run(p) { story(p, '🐟', `Caught ${pick(['a fish bigger than their boat', 'a fish with a ring in its belly', 'nothing for nine days, then everything on the tenth', 'an old boot full of coins'])}.`); if (chance(0.3) && G.kMap.get(p.kid) && G.kMap.get(p.kid).currency) p.coins += randi(3, 12); } },
  { w: p => p.job === 'miner' ? 0.25 : 0, run(p) { if (chance(0.3) && !traitHas(p, 'lucky')) { story(p, '⛏️', `Was trapped by a cave-in for two days. Dug themselves out with a spoon.`); growTrait(p, 'tough', 0.25, 'after surviving a cave-in'); remember(p, -15, 'Dark. So dark. Never again. Back to work tomorrow.'); } else story(p, '⛏️', `Found a cave full of glittering crystals deep in the mine. Kept the location secret.`); } },
  // ---------- elders ----------
  { w: p => ageY(p) > 65 ? 0.5 : 0, run(p, s) { const young = s.people.filter(o => isAdult(o) && ageY(o) < 30); if (!young.length) return; const o = pick(young); story(p, '🦉', `Gave ${who(o)} advice they didn't ask for: "${pick(['Never trust a goat that won\'t look you in the eye.', 'Marry someone who laughs at your worst jokes.', 'Plant trees you will never sit under.', 'Always keep one coin in your shoe.', 'Apologize first. It drives people mad.'])}"`); story(o, '🦉', `Got unasked-for advice from ${who(p)}. Annoyingly, it was good advice.`); bond(o, p, 8, 6); } },
  { w: p => ageY(p) > 70 && !did(p, 'lastwish') ? 0.4 : 0, run(p, s) { if (!once(p, 'lastwish')) return; story(p, '🌅', `Asked to be carried up the hill one last time to watch the sun set over ${who(s)}. Said it had been a good life, mostly, apart from the goats.`); remember(p, 25, 'A good life. A really good life.'); } },
];
// the extra life events join the year's weighted choices
function moreLifeEvents(p, s, k, a, add) {
  for (const ev of LIFE_EVENTS) {
    let w = 0;
    try { w = ev.w(p, s, k); } catch (e) { w = 0; }
    if (w > 0) add(w, () => ev.run(p, s, k));
  }
}
