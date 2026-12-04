'use strict';
/* ============================================================
   YAN BOX — interface, part two: hand-drawn life-story symbols,
   the World Herald, the ancestry tree, the trait picker,
   selecting many villagers at once, and legend biographies.
   ============================================================ */

/* ---------- hand-drawn symbols for life stories ---------- */
const GLYPH = {
  birth: 'M8 14V8.5M8 8.5C8 5.5 5.5 4 3 4c0 2.5 2 4.5 5 4.5ZM8 8.5c0-3 2.5-4.5 5-4.5 0 2.5-2 4.5-5 4.5Z',
  love: 'M8 13.5S2.5 10 2.5 6.3A2.8 2.8 0 0 1 8 5a2.8 2.8 0 0 1 5.5 1.3C13.5 10 8 13.5 8 13.5Z',
  heartbreak: 'M8 13.5S2.5 10 2.5 6.3A2.8 2.8 0 0 1 8 5a2.8 2.8 0 0 1 5.5 1.3C13.5 10 8 13.5 8 13.5ZM8 5 7 8l2 1.5-1 3',
  death: 'M4.5 14V6.5a3.5 3.5 0 0 1 7 0V14ZM3 14h10M8 6.2v4M6.5 7.6h3',
  blade: 'M3 13 11.5 4.5 13 3l-.2 1.8L4.3 13.3ZM2.5 11l2.5 2.5M3.8 12.2 2.5 13.5',
  war: 'M8 2.5 13 4.5v3.8c0 3-2.2 4.8-5 5.7-2.8-.9-5-2.7-5-5.7V4.5ZM8 5v6M5.8 7.5h4.4',
  work: 'M2.8 13.2 8.6 7.4M7.2 4.6 9.6 2.2l4.2 4.2-2.4 2.4ZM7.2 4.6l4.2 4.2',
  learn: 'M8 2.5a4 4 0 0 0-2.3 7.3V11h4.6V9.8A4 4 0 0 0 8 2.5ZM6.2 13.5h3.6',
  book: 'M2.5 3.5h4.5a1 1 0 0 1 1 1V13a1.5 1.5 0 0 0-1.5-1.5h-4ZM13.5 3.5H9a1 1 0 0 0-1 1V13a1.5 1.5 0 0 1 1.5-1.5h4Z',
  home: 'M2.5 7.5 8 3l5.5 4.5M4 6.5V13h8V6.5M6.8 13V9.8h2.4V13',
  crown: 'M2.5 12h11l-1-7L10 8 8 4 6 8 3.5 5ZM2.5 13.8h11',
  coin: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 1 0 0-11ZM9.6 6.2H7.4a1.1 1.1 0 0 0 0 2.2h1.2a1.1 1.1 0 0 1 0 2.2H6.4M8 4.8v1.4M8 10.6v1.2',
  nature: 'M3 13C3 7 7 3 13 3c0 6-4 10-10 10ZM3 13l6-6',
  disaster: 'M8 14c-2.8 0-4.5-1.8-4.5-4.2C3.5 6.5 7 5.5 7 2c2 1.2 5.5 3.8 5.5 7.8 0 2.4-1.7 4.2-4.5 4.2ZM8 14c-1.2 0-2-.8-2-2 0-1.5 1.5-2 1.6-3.6 1 .6 2.4 1.7 2.4 3.6 0 1.2-.8 2-2 2Z',
  sick: 'M8 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7ZM8 1.8v2.7M8 11.5v2.7M1.8 8h2.7M11.5 8h2.7M3.6 3.6l1.9 1.9M10.5 10.5l1.9 1.9M12.4 3.6l-1.9 1.9M5.5 10.5l-1.9 1.9',
  faith: 'M10.5 2.5a5.5 5.5 0 1 0 3 9.5A4.5 4.5 0 0 1 10.5 2.5Z',
  joy: 'M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5ZM8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4',
  friends: 'M6 5a3 3 0 1 0 0 6 3 3 0 1 0 0-6ZM10 5a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z',
  anger: 'M3 4.5 6 7M13 4.5 10 7M5 12c1.8-1.6 4.2-1.6 6 0M8 1.5v2',
  travel: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 1 0 0-11ZM10.5 5.5 9 9 5.5 10.5 7 7Z',
  law: 'M8 2.5v11M5 13.5h6M3 5h10M3 5 1.5 9h3ZM13 5l-1.5 4h3Z',
  star: 'M8 2l1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3 4.3 13.3l.8-4.1L2 6.3l4.2-.5Z',
  child: 'M8 2.5 12.5 7 8 11.5 3.5 7ZM8 11.5c-.5 1.2.5 1.6 0 2.8',
  secret: 'M2 8s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4ZM8 6.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 1 0 0-3.2ZM2.5 13.5l11-11',
  drink: 'M4 3h8l-1 10.5H5ZM4.4 6.5h7.2',
  beast: 'M5 6a1.2 1.2 0 1 0 0 .1M11 6a1.2 1.2 0 1 0 0 .1M3.2 9a1.1 1.1 0 1 0 0 .1M12.8 9a1.1 1.1 0 1 0 0 .1M8 8.5c-2 0-3.4 1.8-3.4 3.2 0 1.2 1.6 1.4 3.4 1.4s3.4-.2 3.4-1.4c0-1.4-1.4-3.2-3.4-3.2Z',
  misc: 'M8 3.5a4.5 4.5 0 1 0 4.5 4.5M8 8m-1.4 0a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0'
};
const EMO_GLYPH = {};
const glyphCats = {
  birth: '👶🌅🌾🌱', love: '💞💍😳💌💘🥰', heartbreak: '💔💭', death: '🪦🕯️💀✝', blade: '🗡️🩸⚔️🥊🔪', war: '🛡️🏳️🚩⛓️🦸',
  work: '🔨🛠️⚒️🏹', learn: '💡🎓🧑‍🏫🦉🧭🔀📈', book: '📖📜', home: '🏠🏡🛖🏕️🏘️', crown: '👑🎖️🙈', coin: '🪙💰🎲🫳',
  nature: '🌿🌲🌧️🐾', disaster: '🔥🏚️☄️🌊🌋🌪️🕳️🥣🦗🍂☢️', sick: '🤒🦠🩹🌫️', faith: '🙏🌙👻📿😇😈👁️', joy: '🎉🎨🌤️💪🎂🧘🏆🌟✨',
  friends: '🤝🫂🤲', anger: '😤😠😡💢🖤🔥😒', travel: '🚶🧳⛵⚓', law: '⚖️🚨', star: '⭐🏺🏷️🐉', child: '🧒👵👨‍👩‍👧👴', secret: '🤫🤐📣🗝️🕯️👂🌑🌙📦⏳🐍',
  drink: '🍺', work2: '', misc: '😅🙃🤦😂🎭🐐😏😶😮‍💨'
};
for (const g in glyphCats) for (const ch of Array.from(new Intl.Segmenter ? [...new Intl.Segmenter().segment(glyphCats[g])].map(x => x.segment) : glyphCats[g])) if (!EMO_GLYPH[ch]) EMO_GLYPH[ch] = g;
EMO_GLYPH['🔥'] = 'disaster';
Object.assign(EMO_GLYPH, { '🏗️': 'work', '⛏️': 'work', '✅': 'coin', '📈': 'coin', '📉': 'coin', '😜': 'joy', '💬': 'friends', '❓': 'faith', '🐟': 'nature', '📚': 'book', '🌱': 'birth', '🧒': 'child', '🎭': 'joy', '🗳️': 'crown', '📰': 'secret', '🚧': 'law', '🦸': 'war', '⚓': 'travel', '💡': 'learn', '🪙': 'coin', '🌫️': 'sick', '🔄': 'learn' });
function sym(icon) {
  const g = EMO_GLYPH[icon] || 'misc';
  return `<svg class="gl gl-${g}" viewBox="0 0 16 16" aria-hidden="true"><path d="${GLYPH[g]}"/></svg>`;
}

/* ---------- power and category icons drawn in the game's own style ---------- */
Object.assign(GLYPH, {
  up: 'M2 13.5h12M4 13.5 8 5l4 8.5M8 2.5v2.5M6.5 4 8 2.5 9.5 4', down: 'M2 4.5h12M4 4.5 8 13l4-8.5M8 15.5', wave: 'M1.5 9c1.5-2 3-2 4.3 0s2.8 2 4.3 0 2.8-2 4.4 0M1.5 12.5c1.5-2 3-2 4.3 0s2.8 2 4.3 0 2.8-2 4.4 0M5 5.5c1-1.3 2-1.3 3 0',
  cloud: 'M4.5 9.5a2.5 2.5 0 0 1 .3-5 3.5 3.5 0 0 1 6.6 1A2 2 0 0 1 11.5 9.5ZM5 11.5l-.8 2M8 11.5l-.8 2M11 11.5l-.8 2', sun: 'M8 5a3 3 0 1 0 0 6 3 3 0 1 0 0-6ZM8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6 13 13M13 3l-1.4 1.4M4.4 11.6 3 13',
  snow: 'M8 1.5v13M2.4 4.7l11.2 6.6M13.6 4.7 2.4 11.3M6.5 2.5 8 4l1.5-1.5M6.5 13.5 8 12l1.5 1.5', thermo: 'M8 2.5a1.5 1.5 0 0 0-1.5 1.5v6a3 3 0 1 0 3 0V4A1.5 1.5 0 0 0 8 2.5ZM8 7v5',
  bolt: 'M9 1.5 3.5 9H8l-1 5.5L12.5 7H8Z', swirl: 'M3 4.5h10M4 7h8M5.5 9.5h5M6.5 12h3M7.5 14.5h1', meteor: 'M10 6a3 3 0 1 0 0 6 3 3 0 1 0 0-6ZM8 7 2 1.5M7 9.5 1.5 6M9.5 6 6 1',
  crack: 'M2 13 6 9l-1-2 4-3 1 3 4-5M2 3h3M11 14h3', volcano: 'M1.5 14 6 6h4l4.5 8ZM6 6l1-1.5h2L10 6M8 3c-.5-1 0-1.5.5-2M6.5 3.5c-1-.5-1.2-1.3-1-2', radiation: 'M8 7a1 1 0 1 0 0 2 1 1 0 1 0 0-2ZM8 7 6.5 2.5a5.5 5.5 0 0 1 3 0ZM9.2 8.8l4 2.5a5.5 5.5 0 0 1-1.5 2.6ZM6.8 8.8l-2.3 4.9A5.5 5.5 0 0 1 3 11.3Z',
  cross: 'M6 2h4v4h4v4h-4v4H6v-4H2V6h4Z', lens: 'M6.5 2.5a4 4 0 1 0 0 8 4 4 0 1 0 0-8ZM9.5 9.5l4.5 4.5', eraser: 'M2.5 11 9 4.5l4 4L8.5 13H4.5ZM6 13h8', fist: 'M4.5 7V4.5a1 1 0 0 1 2 0V6M6.5 6V3.5a1 1 0 0 1 2 0V6M8.5 6V4a1 1 0 0 1 2 0v3M10.5 7V5.5a1 1 0 0 1 2 0v4a4.5 4.5 0 0 1-4.5 4.5h-.5a4 4 0 0 1-4-4V8.5a1 1 0 0 1 2 0',
  skull: 'M8 2a5 5 0 0 0-5 5c0 2 1 3 2 3.5V13h6v-2.5c1-.5 2-1.5 2-3.5a5 5 0 0 0-5-5ZM6 7.5a1 1 0 1 0 0 .1M10 7.5a1 1 0 1 0 0 .1M7 13v-1.5M9 13v-1.5', wheat: 'M8 14.5V5M8 5c-1.5-.5-2-2-2-3 1.5.5 2 1.5 2 3Zm0 0c1.5-.5 2-2 2-3-1.5.5-2 1.5-2 3ZM8 8.5c-1.5-.5-2.5-2-2.5-3 1.5.5 2.5 1.5 2.5 3Zm0 0c1.5-.5 2.5-2 2.5-3-1.5.5-2.5 1.5-2.5 3ZM8 12c-1.5-.5-2.5-2-2.5-3 1.5.5 2.5 1.5 2.5 3Zm0 0c1.5-.5 2.5-2 2.5-3-1.5.5-2.5 1.5-2.5 3Z',
  globe: 'M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2ZM2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12', hand: 'M3 9.5V7a1 1 0 0 1 2 0v2M5 8V3.5a1 1 0 0 1 2 0V8M7 7.5V3a1 1 0 0 1 2 0v4.5M9 7.5V4a1 1 0 0 1 2 0v6a4 4 0 0 1-4 4h-.5A3.5 3.5 0 0 1 3 10.5Z',
  pin: 'M8 14.5S3.5 10 3.5 6.5a4.5 4.5 0 0 1 9 0C12.5 10 8 14.5 8 14.5ZM8 5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3Z', castle: 'M2.5 14V5.5h2V7h2V5.5h3V7h2V5.5h2V14ZM6.5 14v-3h3v3',
});
const POWER_GLYPH = {
  raise: 'up', lower: 'down', river: 'wave', seed: 'globe', rain: 'cloud', bloom: 'nature', drought: 'sun', freeze: 'snow', heat: 'thermo', fire: 'disaster', lightning: 'bolt', tornado: 'swirl',
  meteor: 'meteor', starfall: 'star', quake: 'crack', volcano: 'volcano', tsunami: 'wave', plague: 'sick', nuke: 'radiation', well: 'misc', bless: 'sun', curse: 'skull', heal: 'cross',
  inspire: 'learn', uplift: 'up', hero: 'star', golden: 'joy', prophet: 'faith', discord: 'blade', harmony: 'friends', madness: 'misc', rebel: 'fist', cure: 'cross', ascend: 'star',
  cupid: 'love', wisdom: 'book', harvest: 'wheat', brotherhood: 'friends', strife: 'anger', muse: 'star', champion: 'war', secrets: 'secret', locust: 'beast', flood: 'wave', firestorm: 'disaster',
  blight: 'nature', famine: 'drink', sinkhole: 'misc', amnesia: 'sick', inspect: 'lens', erase: 'eraser', m_undead: 'skull'
};
const CAT_GLYPH = { terrain: 'up', peoples: 'friends', animals: 'beast', beasts: 'skull', nature: 'cloud', disaster: 'meteor', divine: 'star', tools: 'lens' };
const glyphSVG = g => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${GLYPH[g] || GLYPH.misc}"/></svg>`;
const ICON_CACHE = new Map();
function canvasIcon(key, draw) {
  if (ICON_CACHE.has(key)) return ICON_CACHE.get(key);
  let url = '';
  try { const c = document.createElement('canvas'); c.width = 40; c.height = 40; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; draw(x); url = c.toDataURL(); } catch (e) { url = ''; }
  ICON_CACHE.set(key, url);
  return url;
}
function powerIcon(p) {
  const id = p.id;
  let url = '';
  if (id.startsWith('c_')) {
    const k = id.slice(2), C = CREATURES[k];
    url = canvasIcon(id, x => {
      // a pale disc behind the beast so it reads against the dark wood
      x.fillStyle = 'rgba(243,230,204,0.22)'; x.beginPath(); x.arc(20, 21, 18, 0, TAU); x.fill();
      const z = 44 / Math.max(0.25, C.size * 1.2);
      drawCreature(x, { type: k, x: 0, y: 0, px: 0, py: 0, tx: 1, ty: 0, id: 3, hp: 1, hpMax: 1, t: 0 }, 20, C.fly ? 22 : 31, Math.min(z, 120), false);
    });
  } else if (id.startsWith('sp_')) {
    const k = id.slice(3), sp = SPECIES[k];
    url = canvasIcon(id, x => { const spr = personSprite3(JOB_CLOTH.gatherer, sp.color, sp.color, '', HAIR[(k.length * 3) % HAIR.length], 0, 1, k.length % 2, 'basket'); x.drawImage(spr, 5, 2, 30, 37.5); });
  } else if (id.startsWith('p_') && p.sw) {
    url = canvasIcon(id, x => { const [r, g, b] = p.sw; for (let yy = 0; yy < 10; yy++) for (let xx = 0; xx < 10; xx++) { const n = ((xx * 7 + yy * 13) % 5 - 2) * 9; x.fillStyle = `rgb(${clamp(r + n, 0, 255)},${clamp(g + n, 0, 255)},${clamp(b + n, 0, 255)})`; x.fillRect(xx * 4, yy * 4, 4, 4); } x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 2; x.strokeRect(1, 1, 38, 38); });
  } else if (id.startsWith('m_') && id !== 'm_undead') {
    const type = id.slice(2);
    url = canvasIcon(id, x => { drawMonster(x, { type, x: 0, y: 0, hp: 1, hpMax: 1, t: 0, name: '', life: 1 }, 20, type === 'dragon' || type === 'ufo' ? 34 : 36, type === 'titan' ? 9 : 11); });
  }
  if (url) return `<img src="${url}" alt="">`;
  return glyphSVG(POWER_GLYPH[id] || 'misc');
}

/* ---------- the World Herald ---------- */
UI.newsF = UI.newsF || 'all';
const NEWS_GROUPS = { all: 'All news', big: 'Front page', war: 'War & intrigue', disaster: 'Disasters', society: 'Society', science: 'Discovery' };
const NEWS_OF = { war: ['war', 'peace', 'plot', 'rebel', 'fall', 'ruler', 'elect', 'found'], disaster: ['disaster', 'plague', 'famine', 'monster', 'omen'], society: ['crime', 'life', 'legend', 'gold', 'god', 'great'], science: ['era', 'invent', 'book', 'art', 'wonder', 'ascend', 'evo'] };
function newsTools() { return `<div class="ctabs">${Object.entries(NEWS_GROUPS).map(([k, n]) => `<button data-nf="${k}" class="${UI.newsF === k ? 'on' : ''}">${n}</button>`).join('')}</div>`; }
function renderNews() {
  const all = (G.news || []).slice().reverse();
  const f = UI.newsF;
  const list = all.filter(n => f === 'all' || (f === 'big' ? n.sev >= 2 : (NEWS_OF[f] || []).includes(n.cat))).slice(0, 250);
  if (!list.length) return '<p class="empty">The presses are quiet. Nothing worth printing has happened yet.</p>';
  const lead = list.find(n => n.sev >= 3 && year() - n.y < 30) || list[0];
  const rest = list.filter(n => n !== lead);
  const byYear = {};
  for (const n of rest) (byYear[n.y] = byYear[n.y] || []).push(n);
  const item = n => `<article class="nitem sev${n.sev}" data-x="${n.x}" data-y="${n.y2}"><div class="nhead">${esc(n.head)}</div><div class="nbody">${linkify(n.html)}</div></article>`;
  return `<div class="herald">
    <div class="mast"><span>The World Herald</span><small>Year ${year().toLocaleString('en-US')} · ${fmtNum(G.worldPop)} souls · ${G.kingdoms.length} realms</small></div>
    <article class="nlead" data-x="${lead.x}" data-y="${lead.y2}"><div class="nkick">${esc(lead.head)} · Year ${lead.y}</div><div class="nbody">${linkify(lead.html)}</div></article>
    ${Object.keys(byYear).sort((a, b) => b - a).map(y => `<div class="nyear"><div class="ny">Year ${(+y).toLocaleString('en-US')}</div><div class="ncols">${byYear[y].map(item).join('')}</div></div>`).join('')}
  </div>`;
}

/* ---------- ancestry: every family, from founders to the living (or the last of the line) ---------- */
UI.fam = UI.fam || { root: 0, sel: 0, mode: 'down', q: '' };
function childIndex() { legacyOf({ id: -1 }); return G._childIdx; }
function famRoots() {
  const roots = [];
  const seen = new Set();
  const consider = p => { if (!p || seen.has(p.id)) return; seen.add(p.id); if (!findPerson(p.mom) && !findPerson(p.dad)) roots.push(p); };
  for (const u of G.units) if (u.kind === 'person') consider(u);
  for (const u of G.graves.values()) consider(u);
  for (const u of (G.ancestry ? G.ancestry.values() : [])) consider(u);
  const ci = childIndex();
  const size = p => { const seen2 = new Set([p.id]); let f = [p.id], g = 0; while (f.length && g < 12) { const nx = []; for (const id of f) for (const c of ci.get(id) || []) if (!seen2.has(c.id)) { seen2.add(c.id); nx.push(c.id); } f = nx; g++; } return seen2.size - 1; };
  return roots.map(p => [p, size(p)]).filter(r => r[1] > 0 || !r[0].dead).sort((a, b) => b[1] - a[1]);
}
function famNode(p, depth, ci, budget) {
  if (!p || budget.n <= 0) return '';
  budget.n--;
  const kids = (ci.get(p.id) || []).slice().sort((a, b) => a.born - b.born);
  const sp = findPerson(p.lover) || findPerson(p.widow);
  const L = G.lineages[p.lin];
  const row = `<button class="fnode${p.dead ? ' gone' : ''}${UI.fam.sel === p.id ? ' on' : ''}" data-fsel="${p.id}"><i style="background:${L ? L.css : '#999'}"></i><b>${esc(p.name)}${p.nick ? ' ' + esc(p.nick) : ''}</b><small>${p.born}–${p.dead ? (p.diedY || '?') : 'now'}${p.job === 'leader' ? ' · ruler' : ''}</small>${sp ? `<span class="fsp">＋ ${esc(sp.name)}</span>` : ''}</button>`;
  if (!kids.length) return `<li>${row}</li>`;
  if (depth >= 7) return `<li>${row}<span class="note"> … ${kids.length} more generation${kids.length > 1 ? 's' : ''} below</span></li>`;
  return `<li>${row}<ul>${kids.slice(0, 24).map(c => famNode(c, depth + 1, ci, budget)).join('')}${kids.length > 24 ? `<li class="note">and ${kids.length - 24} more children</li>` : ''}</ul></li>`;
}
function famAncestors(p, depth) {
  if (!p || depth > 6) return '';
  const mom = findPerson(p.mom), dad = findPerson(p.dad);
  const L = G.lineages[p.lin];
  const row = `<button class="fnode${p.dead ? ' gone' : ''}${UI.fam.sel === p.id ? ' on' : ''}" data-fsel="${p.id}"><i style="background:${L ? L.css : '#999'}"></i><b>${esc(p.name)}</b><small>${p.born}–${p.dead ? (p.diedY || '?') : 'now'}</small></button>`;
  if (!mom && !dad) return `<li>${row}</li>`;
  return `<li>${row}<ul>${famAncestors(mom, depth + 1)}${famAncestors(dad, depth + 1)}</ul></li>`;
}
function renderFamily() {
  const roots = famRoots();
  if (!roots.length) return '<p class="empty">No families yet. Every family tree begins with the first wanderers.</p>';
  let root = findPerson(UI.fam.root);
  if (!root) { root = roots[0][0]; UI.fam.root = root.id; }
  const sel = findPerson(UI.fam.sel) || root;
  const ci = childIndex();
  const L = legacyOf(root);
  const q = UI.fam.q.toLowerCase();
  const filtered = q ? roots.filter(r => r[0].name.toLowerCase().includes(q)) : roots;
  return `<div class="fam">
    <div class="fside">
      <input type="text" id="famQ" placeholder="Find a founder…" value="${esc(UI.fam.q)}" aria-label="Search founders">
      <div class="label" style="margin:8px 0 4px">Founders of families · ${roots.length}</div>
      <div class="flist">${filtered.slice(0, 120).map(([p, n]) => `<button class="hrow${p.id === root.id ? ' on' : ''}" data-froot="${p.id}"><i class="sw" style="background:${G.lineages[p.lin] ? G.lineages[p.lin].css : '#999'}"></i><span>${p.dead ? '✝ ' : ''}${esc(p.name)}<small>${n} descendant${n === 1 ? '' : 's'}</small></span></button>`).join('')}</div>
    </div>
    <div class="ftree">
      <div class="ftop"><h2 class="h" style="margin:0">House of ${esc(root.name)}</h2>
        <div class="seg"><button data-fmode="down" class="${UI.fam.mode === 'down' ? 'on' : ''}">Descendants</button><button data-fmode="up" class="${UI.fam.mode === 'up' ? 'on' : ''}">Ancestors of selected</button></div></div>
      <p class="note">${L.total} descendant${L.total === 1 ? '' : 's'} across ${L.gens} generation${L.gens === 1 ? '' : 's'}. ${L.alive ? `${L.alive} still living.` : L.total ? '<b>This line has ended.</b>' : ''}</p>
      <ul class="tree famtree">${UI.fam.mode === 'up' ? famAncestors(sel, 0) : famNode(root, 0, ci, { n: 600 })}</ul>
    </div>
    <div class="fprof">${famProfile(sel)}</div>
  </div>`;
}
function famProfile(p) {
  if (!p) return '';
  const k = G.kMap.get(p.kid);
  return `<div class="i-eyebrow">${p.dead ? 'In memory' : 'Living'} · ${p.fem ? 'Female' : 'Male'}</div>
    <div class="i-title" style="font-size:19px">${esc(p.name)}${p.nick ? ` <span class="nick">${esc(p.nick)}</span>` : ''}</div>
    <p class="note" style="margin-top:0">${p.born}–${p.dead ? (p.diedY || '?') : 'now'}${p.dead && p.cause ? ' · died ' + tx(p.cause) : ''}${k ? ' · ' + esc(kName(k)) : ''}</p>
    ${p.compact ? '<p class="note">Little is remembered of this life beyond a name and a place in the family.</p>' : `<div class="saga"><p>${tx(legendBio(p))}</p></div>`}
    <div class="actions"><button class="act" data-fopen="${p.id}">Open full life story</button></div>`;
}

/* ---------- legends: why they're remembered, and their story told well ---------- */
function legendReasons(p) {
  const r = [];
  const k = G.kMap.get(p.kid);
  if (p.great) r.push(`Honored as ${p.great}`);
  if ((k && (k.rulerLog || []).some(x => x.id === p.id)) || p.job === 'leader') { const rk2 = [...G.kMap.values()].find(x => (x.rulerLog || []).some(e => e.id === p.id)); r.push(`Ruled ${rk2 ? kName(rk2) : 'a realm'}`); }
  if (G.founders && G.founders.includes(p.id)) r.push('One of the first two people in the world');
  if ((p.story || []).some(e => e.i === '🏕️')) r.push('Founded a village');
  if (p.kills >= 10) r.push(`Slew ${p.kills} foes`);
  if ((p.story || []).some(e => /killing blow|Fought in the battle against/.test(e.t))) r.push('Fought a monster and lived');
  if (p.arts && p.arts.length || G.artifacts.some(a => a.maker === p.id)) r.push('Made a legendary artifact');
  if ((p.books || 0) >= 1 && (G.books || []).some(b => b.author === p.id)) r.push('Wrote a book still read today');
  if ((G.inventions || []).some(v => v.by === p.id && v.users > 3)) r.push('Invented something people still use');
  if (p.students && p.students.length >= 2) r.push(`Taught ${p.students.length} students`);
  if (G.plots.some(pl => pl.leader === p.id && pl.status === 'struck')) r.push('Led a conspiracy that changed a realm');
  const L = legacyOf(p); if (L.total >= 20) r.push(`Ancestor of ${L.total} descendants`);
  if (p.traits.filter(t => PTRAITS[t] && PTRAITS[t].earned).length >= 2) r.push('Mastered their craft');
  if (p.nick) r.push(`Known as "${p.name} ${p.nick}"`);
  if (!r.length) r.push(p.fav ? 'Remembered by you' : 'Lived a life worth telling');
  return r;
}
// a short written biography from what actually happened in their life
function legendBio(p) {
  const st = p.story || [];
  const pickE = (re, n) => st.filter(e => re.test(e.i)).slice(0, n || 1);
  const out = [];
  const birth = st.find(e => e.i === '👶' || e.i === '🌅' || e.i === '🌾');
  out.push(`${who(p)}${p.nick ? ' ' + p.nick : ''} came into the world in Year ${p.born}${birth && /Born in ([^.]+?) to/.test(plain(birth.t)) ? ' in ' + plain(birth.t).match(/Born in ([^.]+?) to/)[1] : ''}.`);
  const tr = p.traits.slice(0, 3).map(t => traitInfo(t) ? traitInfo(t).n.toLowerCase() : t);
  if (tr.length) out.push(`They were ${listJoin(tr)}${p.pers ? `, ${p.pers.humor > 0.7 ? 'quick to laugh' : p.pers.temper > 0.7 ? 'quick to anger' : p.pers.ambition > 0.7 ? 'restlessly ambitious' : p.pers.loyalty > 0.7 ? 'loyal to a fault' : 'steady'}` : ''}.`);
  const key = [];
  const perIcon = {};
  for (const e of st) if (BIO_ICONS.has(e.i) && key.length < 8 && (perIcon[e.i] = (perIcon[e.i] || 0) + 1) <= (e.i === '⚔️' || e.i === '🗡️' ? 1 : 2)) key.push(e);
  for (const e of key) out.push(`In Year ${e.y}${e.y - p.born >= 0 ? ` (age ${e.y - p.born})` : ''}, ${lowerFirst(e.t).replace(/\.$/, '')}.`);
  if (p.kids) out.push(`They raised ${p.kids} child${p.kids > 1 ? 'ren' : ''}.`);
  const L = legacyOf(p);
  if (L.total > p.kids) out.push(`Their line grew to ${L.total} descendants${L.alive ? `, ${L.alive} of whom still live` : ''}.`);
  if (p.dead) out.push(`They died ${plain(p.cause || 'quietly')} in Year ${p.diedY}, at the age of ${ageY(p)}. ${pick(['They are still spoken of around fires.', 'Songs about them are sung slightly wrong, which is how you know they are loved.', 'Their name is carved on a stone that children climb.', 'Some say they were the best of their age. Others knew them.'])}`);
  else out.push(`They are still alive, and the story is not finished.`);
  return out.join(' ');
}
const lowerFirst = s => s && s[0] !== '@' ? s[0].toLowerCase() + s.slice(1) : s;
const BIO_ICONS = new Set(['👑', '🎖️', '💍', '🗡️', '⚔️', '🩸', '🏺', '✨', '📖', '🌟', '🐉', '🦸', '🎓', '🏕️', '⛓️', '🐍', '🗳️', '💡', '🪙', '📜', '⛵', '🏡', '💔', '🔥']);

/* ---------- the trait picker ---------- */
const TRAIT_GROUPS = [
  ['Body', ['strong', 'weak', 'tough', 'frail', 'swift', 'slowfoot', 'towering', 'small', 'hale', 'sickly', 'longlived', 'shortlived', 'fertile', 'barren', 'mending', 'ashborn', 'unaging']],
  ['Mind & spirit', ['bright', 'dull', 'genius', 'wise', 'keen', 'lucky', 'unlucky', 'brave', 'cowardly', 'pious', 'mad', 'paranoid', 'wanderlust', 'beloved', 'charismatic']],
  ['Character', ['just', 'cruel', 'greedy', 'peaceful', 'warlike', 'bloodthirsty', 'ambitious', 'builder', 'explorer']],
  ['Earned through life', ['veteran', 'greenthumb', 'tracker', 'crafter', 'healer', 'learned', 'silver', 'kind', 'commanding']],
];
UI.pick = UI.pick || null;
function openTraitPicker(ids) {
  const ppl = ids.map(id => G.uMap.get(id)).filter(p => p && !p.dead && p.kind === 'person');
  if (!ppl.length) return;
  UI.pick = { ids: ppl.map(p => p.id), on: new Set(), off: new Set() };
  renderTraitPicker();
  $('#picker').hidden = false;
}
function renderTraitPicker() {
  const P = UI.pick; if (!P) return;
  const ppl = P.ids.map(id => G.uMap.get(id)).filter(Boolean);
  const has = t => ppl.filter(p => p.traits.includes(t)).length;
  $('#pickBody').innerHTML = `<p class="note" style="margin-top:0">${ppl.length === 1 ? `Choose traits for <b>${esc(ppl[0].name)}</b>.` : `Choose traits for <b>${ppl.length} villagers</b>.`} Click to add (gold) or remove (red). Earned traits normally take a lifetime; you are a god, so you can skip the wait.</p>
    ${TRAIT_GROUPS.map(([g, ts]) => `<div class="tgroup"><h3 class="h3">${g}</h3><div class="tgrid">${ts.filter(t => traitInfo(t)).map(t => {
      const n = has(t), st = P.on.has(t) ? 'add' : P.off.has(t) ? 'rem' : n === ppl.length ? 'have' : n ? 'some' : '';
      return `<button class="trcard ${st}" data-tpick="${t}"><b>${esc(traitInfo(t).n)}</b><small>${esc(traitInfo(t).d || TRAIT_D[t] || '')}</small>${n && n < ppl.length ? `<em>${n}/${ppl.length}</em>` : ''}</button>`;
    }).join('')}</div></div>`).join('')}`;
  $('#pickApply').textContent = `Apply${P.on.size || P.off.size ? ` (${P.on.size} added, ${P.off.size} removed)` : ''}`;
}
function applyTraitPicker() {
  const P = UI.pick; if (!P) return;
  for (const id of P.ids) {
    const u = G.uMap.get(id); if (!u || u.dead) continue;
    for (const t of P.on) if (addTrait(u, t, true)) story(u, '✨', `Was touched by the gods and became ${traitInfo(t).n.toLowerCase()}.`);
    for (const t of P.off) if (u.traits.includes(t)) { removeTrait(u, t); story(u, '✨', `The gods took away their ${traitInfo(t).n.toLowerCase()} nature.`); }
    keepAlive(u);
  }
  uiNote(`Changed traits for ${P.ids.length} villager${P.ids.length > 1 ? 's' : ''}.`);
  closeTraitPicker(); renderInspector();
}
function closeTraitPicker() { UI.pick = null; $('#picker').hidden = true; }

/* ---------- a realm's reign, purse, money and votes ---------- */
function realmEconomyHTML(k) {
  const R2 = k.reign ? REIGN_STYLES[k.reign.style] : null;
  const gini = wealthGini(k);
  const court = k.reign ? k.reign.court.map(id => G.uMap.get(id)).filter(Boolean) : [];
  const el = (k.elections || []).slice(-1)[0];
  const camp = k.campaign;
  const inv = (G.inventions || []).filter(v => v.kid === k.id && v.users > 3).sort((a, b) => b.users - a.users).slice(0, 5);
  return `<div class="sec"><h3>The reign</h3>
    ${R2 ? `<div class="rel-list" style="margin-bottom:6px"><span class="chip gold" title="${esc(R2.d)}">${esc(R2.n)} reign</span>${k.reign.decrees ? `<span class="chip dim">${k.reign.decrees} decrees</span>` : ''}</div><p class="note" style="margin:0 0 6px">${esc(R2.d)}</p>` : ''}
    <div class="kv"><div><span class="label">Money</span><b>${k.currency ? esc(cap(k.currency.coin)) : 'Not yet'}</b></div><div><span class="label">Treasury</span><b>${k.currency ? fmtNum(Math.round(k.treasury || 0)) : '—'}</b></div>
    ${gini !== null && k.currency ? `<div><span class="label">Richest tenth own</span><b>${gini}%</b></div>` : ''}${court.length ? `<div><span class="label">Court</span><b>${court.length} favorites</b></div>` : ''}</div>
    ${k.currency ? `<p class="note" style="margin:0 0 6px">Since Year ${k.currency.y}, gold has been money here, because ${tx(k.currency.why)}.</p>` : ''}
    ${court.length ? `<div class="label">The court</div><div class="plist">${court.slice(0, 5).map(personRow).join('')}</div>` : ''}
    ${camp ? `<div class="label" style="margin-top:6px">Election campaign · vote in Year ${k.nextElection}</div><div class="plist">${camp.cands.map(c => { const p = G.uMap.get(c.id); return p ? personRow(p) : ''; }).join('')}</div>${camp.cands.map(c => c.acts.slice(-1).map(a => `<p class="note" style="margin:2px 0">${tx(who(G.uMap.get(c.id) || { name: c.name }))} ${tx(a)}.</p>`).join('')).join('')}` : ''}
    ${el ? `<div class="label" style="margin-top:6px">Last election · Year ${el.y}</div>${el.res.map((r, i) => `<p class="note" style="margin:1px 0">${i === 0 ? '🏆 ' : ''}${tx(findPerson(r.id) ? who(findPerson(r.id)) : r.name)}: ${fmtNum(r.v)} votes</p>`).join('')}` : ''}
    ${tradeHTML(k)}
    ${inv.length ? `<div class="label" style="margin-top:6px">Inventions in use</div><div class="rel-list">${inv.map(v => `<span class="chip" title="${esc(plain(v.hist[0].t))}">${esc(cap(v.name))}</span>`).join('')}</div>` : ''}
  </div>`;
}

// what a realm sends abroad and brings home, and the first strikes of each metal
function tradeHTML(k) {
  const top = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([key, n]) => `${GOOD_NAMES[key] || key} <b class="mono">${fmtNum(n)}</b>`).join(' · ');
  const ex = top(k.exports), im = top(k.imports);
  // what the realm's towns are short of: what it trades for, and what it would go to war over
  const short = k.ledger ? Object.entries(k.ledger.need).filter(([, n]) => n > 0.5).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([key]) => GOOD_NAMES[key]).join(', ') : '';
  const struck = Object.entries(k.struck || {}).sort((a, b) => a[1] - b[1]).map(([key, y]) => `<span class="chip" title="First struck in Year ${y}">${DEPOSITS.find(D => D && D.k === key).n} · ${y}</span>`).join('');
  const fed = G.fed && (k.fedSold >= 1 || k.fedBought >= 1) ? `Sold <b class="mono">${fmtNum(Math.round(k.fedSold))}</b> gold of goods, bought <b class="mono">${fmtNum(Math.round(k.fedBought))}</b>` : '';
  if (!ex && !im && !struck && !short && !fed) return '';
  return `${fed ? `<div class="label" style="margin-top:6px">With the Trade Federation</div><p class="note" style="margin:1px 0">${fed}${k.embargo ? ' · now embargoed' : ''}</p>` : ''}${short ? `<div class="label" style="margin-top:6px">Short of</div><p class="note" style="margin:1px 0">${short}</p>` : ''}${ex ? `<div class="label" style="margin-top:6px">Exports</div><p class="note" style="margin:1px 0">${ex}</p>` : ''}${im ? `<div class="label" style="margin-top:6px">Imports</div><p class="note" style="margin:1px 0">${im}</p>` : ''}${struck ? `<div class="label" style="margin-top:6px">Metals mined</div><div class="rel-list">${struck}</div>` : ''}`;
}

/* ---------- selecting many villagers ---------- */
UI.multi = UI.multi || [];
function toggleMulti(u) {
  const i = UI.multi.indexOf(u.id);
  if (i >= 0) UI.multi.splice(i, 1); else UI.multi.push(u.id);
  if (R.sel && R.sel.type === 'unit' && UI.multi.indexOf(R.sel.id) < 0 && G.uMap.get(R.sel.id) && G.uMap.get(R.sel.id).kind === 'person' && UI.multi.length === 1 && R.sel.id !== u.id) UI.multi.unshift(R.sel.id);
  UI.inspHidden = false; UI.active = -1;
  renderInspector();
}
function multiHTML() {
  const ppl = UI.multi.map(id => G.uMap.get(id)).filter(p => p && !p.dead);
  UI.multi = ppl.map(p => p.id);
  if (ppl.length < 2) return '';
  const tc = {}; for (const p of ppl) for (const t of p.traits) tc[t] = (tc[t] || 0) + 1;
  return `<button class="close" data-act="mclear" aria-label="Clear selection">✕</button>
    <div class="i-eyebrow">Group selection · Ctrl-click to add or remove</div>
    <div class="i-title">${ppl.length} villagers</div>
    <div class="actions" style="margin-top:4px"><button class="act primary" data-act="mtraits">Give or remove traits…</button><button class="act" data-act="mtrack">Track all</button><button class="act" data-act="mfav">Favorite all</button><button class="act" data-act="marm">Arm all</button><button class="act" data-act="msmite">Smite all</button></div>
    ${Object.keys(tc).length ? `<div class="sec"><h3>Shared traits</h3><div class="rel-list">${Object.entries(tc).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<span class="chip ${n === ppl.length ? 'gold' : ''}">${esc(traitInfo(t) ? traitInfo(t).n : t)} ${n}/${ppl.length}</span>`).join('')}</div></div>` : ''}
    <div class="sec"><h3>Selected</h3><div class="plist">${ppl.map(personRow).join('')}</div></div>`;
}

/* ---------- history before you arrive ---------- */
const HIST_OPTS = [[0, 'None'], [250, '250 years'], [500, '500 years'], [1000, '1,000 years'], [2000, '2,000 years']];
// the kinds of event worth a line in the history panel while years fly past
const HIST_CATS = new Set(['era', 'war', 'peace', 'fall', 'rebel', 'wonder', 'ascend', 'evo', 'plague', 'disaster', 'monster', 'colony', 'faith', 'great', 'ruler']);
function startPrehistory(years) {
  beginPrehistory(years);
  UI.histStopped = false;
  $('#prehist').hidden = false;
  renderPrehist();
}
function renderPrehist() {
  const P = G.prehist; if (!P) return;
  const done = (G.tick - P.from) / (P.to - P.from);
  $('#phYear').textContent = `Year ${year().toLocaleString('en-US')} of ${(Math.floor(P.to / TPY) + 1).toLocaleString('en-US')}`;
  $('#phFill').style.width = (done * 100).toFixed(1) + '%';
  const secs = (performance.now() - P.t0) / 1000;
  const yps = secs > 0.5 ? (G.tick - P.from) / TPY / secs : 0;
  $('#phRate').textContent = yps ? `${Math.round(yps)} years a second · about ${Math.max(1, Math.round((P.to - G.tick) / TPY / yps))}s left` : '';
  const out = [];
  for (let i = G.events.length - 1; i >= 0 && out.length < 5; i--) {
    const e = G.events[i];
    if (e.major && HIST_CATS.has(e.cat)) out.push(`<li><span class="y">${e.y.toLocaleString('en-US')}</span><span>${linkify(e.html)}</span></li>`);
  }
  $('#phLog').innerHTML = out.join('') || '<li><span class="y"></span><span class="empty">The first peoples are still wandering.</span></li>';
}
// called by the main loop when the years run out, by the Stop button, or on extinction
function finishPrehistory(stopped) {
  const P = endPrehistory(); if (!P) return;
  linkNewWorld();
  $('#prehist').hidden = true;
  const yrs = Math.round((G.tick - P.from) / TPY);
  FX.shake = 0; FX.flash = 0;
  setSpeed(1);
  G.dirtyPol = true; G.dirtyRoads = true;
  renderInspector();
  if (G.kingdoms.length) uiNote(`${yrs.toLocaleString('en-US')} years of history ${stopped ? 'so far' : 'have passed'}. Open the Chronicle (C) to read what happened.`);
}
function bindPrehist() {
  $('#phStop').addEventListener('click', () => finishPrehistory(true));
}

/* ---------- the atlas of worlds ---------- */
UI.atlasForm = UI.atlasForm || { type: 'continents', size: 'medium', hist: 500, gate: true };
function worldSummary(w) {
  const g = w.G;
  let pop = 0; for (const s of g.settlements) pop += s.pop;
  const top = g.kingdoms.slice().sort((a, b) => b.pop - a.pop)[0];
  const era = g.kingdoms.reduce((m, k) => Math.max(m, k.era), 0);
  return { year: Math.floor(g.tick / TPY) + 1, pop, realms: g.kingdoms.length, top: top ? kName(top) : null, era: ERAS[era].n };
}
function renderAtlas() {
  const here = currentWorld(), F = UI.atlasForm;
  const cards = ATLAS.worlds.map(w => {
    const S = worldSummary(w), waiting = w.inbox.reduce((n, p) => n + p.people.length, 0);
    const gates = ATLAS.gates.filter(g => gateEnd(g, w.id)).length;
    return `<div class="atlas-world${w === here ? ' here' : ''}">
      <h4>${esc(w.name)}${w === here ? ' <span class="chip gold">You are here</span>' : ''}</h4>
      <div class="note">Year ${S.year.toLocaleString('en-US')} · ${S.era}</div>
      <div class="note">${w.G.extinct ? `No one is left. The last person died in Year ${w.G.extinct}.` : `${fmtNum(S.pop)} people · ${S.realms} realm${S.realms === 1 ? '' : 's'}${S.top ? ` · greatest: ${esc(S.top)}` : ''}`}</div>
      <div class="note">${gates ? `${gates} gate${gates > 1 ? 's' : ''}` : 'No gates'}${waiting ? ` · ${waiting} traveler${waiting > 1 ? 's' : ''} waiting at the gate` : ''}</div>
      ${w === here ? '' : `<div class="rel-list"><button class="act" data-atlas-visit="${w.id}"${G.prehist ? ' disabled title="Wait for this world\'s history to finish"' : ''}>Visit</button><button class="act${UI.gateTo === w.id ? ' primary' : ''}" data-atlas-target="${w.id}" title="The World Gate power opens onto this world">Gate target</button></div>`}
    </div>`;
  }).join('');
  const seg = (key, items) => `<div class="seg">${items.map(([v, n]) => `<button data-af="${key}" data-v="${v}" class="${String(F[key]) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const gates = ATLAS.gates.map(g => {
    const a = atlasWorld(g.ends[0].w), b = atlasWorld(g.ends[1].w);
    return `<li>${esc(a ? a.name : '?')} ⇄ ${esc(b ? b.name : '?')} · opened in Year ${g.y} by ${esc(g.by)} · ${g.crossed} crossed</li>`;
  }).join('');
  return `<p class="note">Every world keeps its own history, and all of them move forward together at the speed you set. Travelers who cross a gate step out on the other side within the year.</p>
    <div class="atlas-worlds">${cards}</div>
    <h3 class="h">Discover a new world</h3>
    <div class="atlas-form">
      <div class="frow"><span class="label">Shape</span>${seg('type', Object.keys(MAP_TYPES).filter(t => t !== 'blank').map(t => [t, MAP_TYPES[t].n]))}</div>
      <div class="frow"><span class="label">Size</span>${seg('size', Object.keys(SIZES).map(s => [s, SIZES[s][2]]))}</div>
      <div class="frow"><span class="label">History before you arrive</span>${seg('hist', HIST_OPTS)}</div>
      <label class="check"><input type="checkbox" data-af-gate ${F.gate ? 'checked' : ''}> Open a gate between this world and the new one</label>
      <div><button class="act primary" data-atlas-new${G.prehist ? ' disabled' : ''}>Discover world</button></div>
    </div>
    ${gates ? `<h3 class="h">Gates</h3><ul class="note">${gates}</ul>` : ''}`;
}
function atlasClick(e) {
  if (UI.modal !== 'atlas') return false;
  const v = e.target.closest('[data-atlas-visit]'); if (v) { atlasVisit(+v.dataset.atlasVisit); return true; }
  const t = e.target.closest('[data-atlas-target]'); if (t) { UI.gateTo = +t.dataset.atlasTarget; renderPanel(true); return true; }
  const f = e.target.closest('[data-af]'); if (f) { const key = f.dataset.af; UI.atlasForm[key] = key === 'hist' ? +f.dataset.v : f.dataset.v; renderPanel(true); return true; }
  const c = e.target.closest('[data-af-gate]'); if (c) { UI.atlasForm.gate = c.checked; return true; }
  if (e.target.closest('[data-atlas-new]')) { atlasDiscover(UI.atlasForm); return true; }
  return false;
}
// the world being left keeps running out of sight: it takes its camera and its effects with it
function leaveWorld() {
  const cur = currentWorld(); if (!cur) return;
  cur.cam = { x: R.cam.x, y: R.cam.y, z: R.cam.z };
  cur.fx = FX.effects; FX.effects = []; cur.grid = null;
}
// show another world: swap the state, rebuild the renderer, and let waiting travelers through
function atlasVisit(id) {
  const w = atlasWorld(id);
  if (!w || w.G === G) return;
  if (G.prehist) { uiNote("Wait for this world's history to finish first."); return; }
  const speed = G.speed, paused = G.paused;   // one speed for every world
  leaveWorld();
  G = w.G; GRID = null; G.speed = speed; G.paused = paused;
  FX.parts.length = 0; FX.effects = w.fx || []; w.fx = []; FX.shake = 0; FX.flash = 0;
  rendererNewWorld();
  if (w.cam) { R.cam.x = w.cam.x; R.cam.y = w.cam.y; R.cam.z = w.cam.z; clampCam(); }
  UI.tabs = []; UI.active = -1; R.sel = null; UI.follow = null; UI.focus = null; R.bubbles = [];
  if (UI.mono) UI.mono.clear();
  $('#toasts').innerHTML = '';
  recomputeTerritory(); renderPolitical(); renderInfra();
  const n = receiveTravelers();
  closePanel(); renderInspector();
  setSpeed(paused ? 0 : speed || 1);
  uiNote(`You are watching the world of ${w.name}.${n ? ` ${n} traveler${n > 1 ? 's' : ''} stepped out of the gate.` : ''}`);
}
function atlasDiscover(F) {
  if (G.prehist) return;
  const from = currentWorld();
  leaveWorld();
  const [W, H] = SIZES[F.size];
  newWorld({ W, H, seed: randi(1000, 999999), type: F.type, start: 'peoples', linked: true });
  const w = currentWorld();
  w.autoGateFrom = F.gate && from ? from.id : 0;
  closePanel();
  if (F.hist > 0) startPrehistory(F.hist); else linkNewWorld();
  uiNote(`A new world, ${w.name}, has been found.${F.hist > 0 ? ' Its history is being written.' : ''}`);
}
// once a discovered world has its history, the gates that were waiting for it open
function linkNewWorld() {
  const w = currentWorld(); if (!w) return;
  if (w.autoGateFrom) {
    const from = atlasWorld(w.autoGateFrom); w.autoGateFrom = 0;
    const spot = landingSpot();
    if (from && spot) openGate(spot[0], spot[1], from.id, 'the gods');
  }
  for (const o of ATLAS.worlds) {
    if (o === w || !o.G.pendingGate) continue;
    const pg = o.G.pendingGate; o.G.pendingGate = null;
    withWorld(o, () => { const k = G.kMap.get(pg.kid); openGate(pg.x, pg.y, w.id, k ? kName(k) : 'a fallen realm'); });
  }
}

/* ---------- the trade board ---------- */
// The United Trade Federation's board, which every realm can read: what distant lands want, what each
// realm is asking for, market prices, who is embargoed, and the latest deals.
function renderTradeBoard() {
  const F = G.fed;
  if (!law('federation', true)) return '<p class="note">The Trade Federation world rule is off, so no merchants come from beyond the edge of the world.</p>';
  if (!F) return '<p class="note">No merchants have come yet. The United Trade Federation arrives once a realm starts using gold as money.</p>';
  const good = key => esc(GOOD_NAMES[key] || key);
  const gp = v => v >= 10 ? v.toFixed(0) : v.toFixed(1);
  const wants = F.wants.filter(w => w.left >= 1);
  const asks = F.asks.slice().sort((a, b) => b.need - a.need);
  const emb = G.kingdoms.filter(k => k.alive && k.embargo);
  const traders = G.kingdoms.filter(k => k.alive && k.fedSold + k.fedBought >= 1).sort((a, b) => (b.fedSold + b.fedBought) - (a.fedSold + a.fedBought)).slice(0, 8);
  const priceRows = TRADE_KEYS.map(key => {
    const p = F.price[key] || PRICE[key], r = p / PRICE[key];
    return `<tr><td>${good(key)}</td><td class="mono">${gp(p)}</td><td class="note">${r > 1.25 ? 'scarce' : r < 0.8 ? 'plentiful' : ''}</td><td class="mono">${Math.floor(F.stock[key] || 0) || ''}</td></tr>`;
  }).join('');
  const dealLine = d => {
    const k = G.kMap.get(d.kid), s = G.sMap.get(d.sid);
    const list = a => a.map(([key, n]) => `${fmtNum(n)} ${good(key).toLowerCase()}`).join(', ');
    return `<li>Year ${d.y} · ${k ? kChip(k) : 'a fallen realm'}${s ? ' at ' + esc(s.name) : ''}: ${d.sold.length ? `sold ${list(d.sold)} for <b class="mono">${fmtNum(d.earned)}</b> gold` : ''}${d.sold.length && d.bought.length ? '; ' : ''}${d.bought.length ? `bought ${list(d.bought)} for <b class="mono">${fmtNum(d.spent)}</b>` : ''}</li>`;
  };
  return `<p class="note">Merchants of the United Trade Federation have come from beyond the edge of the world since Year ${F.y}. Their caravans and ships come and go, buying what realms have spare and selling what they lack, all for gold. Every realm can read this board.</p>
  <div class="kv">
    <div><span class="label">Federation purse</span><b class="mono">${fmtNum(Math.round(F.purse))} gold</b></div>
    <div><span class="label">Caravans on the road</span><b class="mono">${F.out}</b></div>
    <div><span class="label">Visits</span><b class="mono">${fmtNum(F.tot.visits)}</b></div>
    <div><span class="label">Paid to realms</span><b class="mono">${fmtNum(Math.round(F.tot.bought))}</b></div>
    <div><span class="label">Taken from realms</span><b class="mono">${fmtNum(Math.round(F.tot.sold))}</b></div>
  </div>
  <h2 class="h">Wanted from beyond the edge of the world</h2>
  ${wants.length ? `<table class="board"><tr><th>Good</th><th>Still wanted</th><th>Paying</th><th>Until</th></tr>${wants.map(w => `<tr><td>${good(w.key)}</td><td class="mono">${fmtNum(Math.floor(w.left))} of ${fmtNum(w.n)}</td><td class="mono">${gp(w.price)} each</td><td class="mono">Year ${w.until}</td></tr>`).join('')}</table>` : '<p class="note">Nothing at the moment.</p>'}
  <h2 class="h">Realms are asking for</h2>
  ${asks.length ? `<table class="board"><tr><th>Realm</th><th>Good</th><th>Short by</th></tr>${asks.slice(0, 16).map(a => { const k = G.kMap.get(a.kid); return `<tr><td>${kChip(k)}</td><td>${good(a.key)}</td><td class="mono">${fmtNum(a.n)}</td></tr>`; }).join('')}</table>` : '<p class="note">No realm is badly short of anything.</p>'}
  <h2 class="h">Market prices</h2>
  <p class="note">Gold apiece. Goods the whole world is short of cost more. The Federation pays a little under these prices and sells a little over them, and more for goods it ships in from abroad.</p>
  <table class="board"><tr><th>Good</th><th>Price</th><th></th><th>In its stores</th></tr>${priceRows}</table>
  ${emb.length ? `<h2 class="h">Embargoed</h2><p class="note">The Federation will not trade with these realms until the world's memory of their aggression fades.</p><div class="rel-list">${emb.map(kChip).join('')}</div>` : ''}
  ${traders.length ? `<h2 class="h">Its best customers</h2><table class="board"><tr><th>Realm</th><th>Sold to it</th><th>Bought from it</th></tr>${traders.map(k => `<tr><td>${kChip(k)}</td><td class="mono">${fmtNum(Math.round(k.fedSold))}</td><td class="mono">${fmtNum(Math.round(k.fedBought))}</td></tr>`).join('')}</table>` : ''}
  <h2 class="h">Latest deals</h2>
  ${F.deals.length ? `<ul class="deals">${F.deals.slice(0, 15).map(dealLine).join('')}</ul>` : '<p class="note">None yet.</p>'}`;
}
