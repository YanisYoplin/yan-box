'use strict';
/* ============================================================
   YAN BOX — interface: god bar, inspector, panels, input
   ============================================================ */
const $ = s => document.querySelector(s);
const UI = {
  cat: 'life', holding: false, lastApply: 0, pan: null, pointers: new Map(), pinch: null, space: false, spaceUsed: false,
  lastUI: 0, lastInsp: 0, modal: null, chronFilter: 'all', follow: null, focus: null, toastTimes: [], noteT: null,
  lastHover: 0, keys: new Set(), lastMini: 0, lastModal: 0, chartData: {},
  tabs: [], active: -1, inspHidden: false, chronTab: 'events', histSel: 0, plotSel: 0, lastBubble: 0, back: []
};

/* ---------- villager links inside any text ---------- */
// "@[id:Name]" tokens become clickable names that open that villager's life
function linkify(h) {
  return String(h || '')
    .replace(/@\[(\d+):([^\]]*)\]/g, (m, id, nm) => `<a class="plink" role="button" tabindex="0" data-act="unit" data-id="${id}">${nm}</a>`)
    .replace(/#\[(\d+):([^\]]*)\]/g, (m, id, nm) => { const k = G.kMap.get(+id); return `<a class="plink rlink" role="button" tabindex="0" data-act="kingdom" data-id="${id}"${k ? ` style="color:${k.css}"` : ''}>${nm}</a>`; });
}
/* ---------- sagas you can open up: every summary line expands into the people and events behind it ---------- */
UI.sagaOpen = UI.sagaOpen || {};
function sagaHTML(items, k) {
  return items.map(it => {
    const key = (k ? k.id : 'w') + ':' + it.more;
    const open = it.more && UI.sagaOpen[key];
    return `<p>${tx(it.t)}${it.more ? ` <button class="more" data-more="${esc(it.more)}" data-k="${k ? k.id : ''}" aria-expanded="${!!open}">${open ? 'hide ▾' : 'details ▸'}</button>` : ''}</p>${open ? `<div class="detail">${sagaDetail(it.more, k) || '<p class="note">Nothing more is recorded.</p>'}</div>` : ''}`;
  }).join('');
}
const annalList = (k, kinds, max) => {
  const a = (k.annals || []).filter(e => kinds.includes(e.k)).slice(-(max || 40));
  return a.length ? `<ol class="story">${a.map(e => `<li><span class="sy">${e.y}</span><span class="si">${sym(ANNAL_ICON[e.k] || '•')}</span><span class="st">${tx(e.t)}</span></li>`).join('')}</ol>` : '';
};
function realmPeople(k, fn, max) {
  const out = [];
  for (const u of G.units) if (u.kind === 'person' && !u.dead && u.kid === k.id && fn(u)) out.push(u);
  for (const u of G.legends.values()) if (u.kid === k.id && fn(u)) out.push(u);
  return out.slice(0, 400);
}
function sagaDetail(more, k) {
  if (more && more.startsWith('w:')) {
    switch (more) {
      case 'w:founders': return G.founders.map(id => personRow(findPerson(id))).join('') + (G.founders.length ? `<div class="label" style="margin-top:6px">Their living descendants</div><p class="note" style="margin:0">${legacyOf(findPerson(G.founders[0])).alive} of the ${G.personCount} people alive today.</p>` : '');
      case 'w:realms': return `<div class="plist">${[...G.kMap.values()].sort((a, b) => a.founded - b.founded).map(x => `<button class="hrow" data-hk="${x.id}"><i class="sw" style="background:${x.css}"></i><span>${x.alive ? '' : x.ascended ? '✨ ' : '✝ '}${esc(kName(x))}<small>${x.founded}–${x.alive ? 'now' : (x.fell || x.ascended)}${x.fellHow ? ' · ' + esc(x.fellHow) : ''}</small></span></button>`).join('')}</div>`;
      case 'w:intrigue': return G.plots.slice(-12).reverse().map(plotHTML).join('');
      case 'w:artifacts': return G.artifacts.slice(-8).reverse().map(a => `<div class="artrow"><b>🏺 ${esc(a.name)}</b><span class="note">${tx(a.desc)} Made by ${tx(findPerson(a.maker) ? who(findPerson(a.maker)) : a.makerName)}.</span></div>`).join('');
      case 'w:legends': { const L = [...G.legends.values()].sort((a, b) => (b.kills || 0) + (b.story || []).length * 0.3 - (a.kills || 0) - (a.story || []).length * 0.3).slice(0, 10); return `<div class="label">Some of the remembered dead</div><div class="plist">${L.map(personRow).join('')}</div>`; }
    }
    return '';
  }
  if (!k) return '';
  switch (more) {
    case 'origin': {
      const f = (k.annals || []).filter(e => e.k === 'found').slice(0, 3);
      const firsts = realmPeople(k, u => u.born <= k.founded + 1 && (u.story || []).some(e => e.i === '🏕️'), 12);
      return `${annalList(k, ['found'], 4)}${firsts.length ? `<div class="label" style="margin-top:6px">Founders</div><div class="plist">${firsts.slice(0, 10).map(personRow).join('')}</div>` : ''}` || (f.length ? '' : '');
    }
    case 'eras': return `<ol class="story">${(k.eraLog || []).filter(e => e.era > 0).map(e => `<li><span class="sy">${e.y}</span><span class="si">📜</span><span class="st">Entered the ${esc(ERAS[e.era].n)}${e.first ? ', first in the world' : ''}.</span></li>`).join('')}</ol>`;
    case 'cities': return `<div class="plist">${k.sids.map(id => G.sMap.get(id)).filter(Boolean).sort((a, b) => b.pop - a.pop).map(s => `<button class="prow" data-act="city" data-id="${s.id}"><span class="dot" style="background:${k.css}"></span><span class="pn2">${s.isCap ? '★ ' : ''}${esc(s.name)}</span><span class="pj">${TIERS[s.tier]} · ${s.pop}</span></button>`).join('')}</div>${annalList(k, ['city', 'capture', 'loss'], 15)}`;
    case 'rulers': return rulersHTML(k);
    case 'wars': {
      const heroes = realmPeople(k, u => (u.kills || 0) >= 3).sort((a, b) => b.kills - a.kills).slice(0, 8);
      return `<ol class="rulers">${(k.warLog || []).slice().reverse().map(w => { const e = G.kMap.get(w.enemy); return `<li>${e ? tx(rk(e)) : `<b>${esc(w.ename)}</b>`}<span class="note"> ${w.y0}–${w.y1 || 'now'} · ${w.attacker ? 'attacked' : 'defended'} · took ${w.gained}, lost ${w.lost}</span></li>`; }).join('')}</ol>
        ${heroes.length ? `<div class="label" style="margin-top:8px">Its deadliest fighters</div><div class="plist">${heroes.map(h => personRow(h)).join('')}</div>` : ''}${annalList(k, ['war', 'peace', 'betrayal'], 20)}`;
    }
    case 'intrigue': {
      const ps = G.plots.filter(p => p.kid === k.id || p.sponsor === k.id || p.victim === k.id);
      return (ps.length ? ps.slice().reverse().map(plotHTML).join('') : '') + annalList(k, ['coup', 'plot', 'betrayal', 'rebel'], 25);
    }
    case 'people': return annalList(k, ['crime', 'life'], 30);
    case 'glory': {
      const arts = G.artifacts.filter(a => a.kid === k.id);
      return annalList(k, ['wonder', 'great', 'art'], 25) + (arts.length ? `<div class="label" style="margin-top:6px">Artifacts made here</div>${arts.slice(-8).map(a => `<div class="artrow"><b>🏺 ${esc(a.name)}</b><span class="note">by ${tx(findPerson(a.maker) ? who(findPerson(a.maker)) : a.makerName)}${a.lost ? ' · now lost' : ''}</span></div>`).join('')}` : '');
    }
    case 'pain': return annalList(k, ['plague', 'famine', 'dark', 'disaster'], 25);
    case 'end': return annalList(k, ['fall', 'ascend', 'loss'], 10) + rulersHTML(k, 2);
    case 'today': { const r = findPerson(k.rulerId); return `${r ? `<div class="label">The ruler</div>${personRow(r)}` : ''}${sagaDetail('cities', k)}`; }
  }
  return '';
}
function plotHTML(p) {
  const st = PLOT_STATUS[p.status] || ['?', 'dim'];
  const open = UI.plotSel === p.id;
  const k = G.kMap.get(p.kid);
  const whoTxt = p.type === 'treachery' ? `${esc(plain(p.lname))} against the ally ${esc(p.vname || '?')}` : p.type === 'assassination' ? `${esc(plain(p.lname))}, agent of ${esc(p.sname || '?')}, against ${esc(plain(p.tname || '?'))}` : p.type === 'secession' ? `${esc(plain(p.lname))} to free ${esc(p.cname || '?')}` : `${esc(plain(p.lname))} against ${esc(plain(p.tname || '?'))}`;
  return `<div class="plot${open ? ' open' : ''}"><button class="phead" data-pid="${p.id}"><span class="chip ${st[1]}">${st[0]}</span><b>${PLOT_TYPE[p.type]}</b><span class="pwho">${whoTxt}</span><span class="note">${k ? esc(kName(k)) : esc(p.kname)} · ${p.y0}${p.y1 ? '–' + p.y1 : '–now'} · ${p.members.length + 1} conspirator${p.members.length ? 's' : ''}</span></button>
    ${open ? `<ol class="story">${p.log.map(e => `<li><span class="sy">${e.y}</span><span class="si">${sym(e.i)}</span><span class="st">${tx(e.t)}</span></li>`).join('')}</ol>
    <div class="rel-list" style="margin:6px 0 4px">${[p.leader].concat(p.members).concat(p.informant ? [p.informant] : []).map(id => findPerson(id)).filter(Boolean).map(personRow).join('')}</div>` : ''}</div>`;
}
const tx = t => linkify(esc(t));

/* ---------- god bar ---------- */
function buildGodBar() {
  $('#cats').innerHTML = POWER_CATS.map(c => `<button class="cat" role="tab" data-cat="${c.id}" id="cat-${c.id}"><span class="ci">${glyphSVG(CAT_GLYPH[c.id] || 'misc')}</span><span>${c.n}</span></button>`).join('');
  $('#cats').addEventListener('click', e => { const b = e.target.closest('.cat'); if (b) selectCat(b.dataset.cat); });
  $('#powers').addEventListener('click', e => { const b = e.target.closest('.pw'); if (b) selectTool(b.dataset.id); });
  $('#brush').addEventListener('input', e => setBrush(+e.target.value));
  selectCat('peoples');
  selectTool('inspect');
}
function selectCat(c) {
  UI.cat = c;
  document.querySelectorAll('.cat').forEach(b => { b.classList.toggle('on', b.dataset.cat === c); b.setAttribute('aria-selected', b.dataset.cat === c); });
  $('#powers').innerHTML = POWERS.filter(p => p.cat === c).map(p =>
    `<button class="pw${R.tool === p.id ? ' on' : ''}" data-id="${p.id}" title="${esc(p.n + ' — ' + p.d)}">${p.sw ? `<i class="sw" style="background:${rgbs(p.sw)}"></i>` : ''}<span class="pi">${powerIcon(p)}</span><span class="pn">${esc(p.n)}</span></button>`).join('');
}
function selectTool(id) {
  R.tool = id;
  const p = POWER[id];
  document.querySelectorAll('.pw').forEach(b => b.classList.toggle('on', b.dataset.id === id));
  $('#tooldesc').innerHTML = `<b>${esc(p.n)}</b>${esc(p.d)}`;
  $('#brushWrap').hidden = !p.brush;
  $('#view').style.cursor = id === 'inspect' ? 'default' : 'crosshair';
}
function setBrush(v) { R.brush = clamp(v, 1, 14); $('#brush').value = R.brush; $('#brushV').textContent = R.brush; }
function setSpeed(s) {
  if (G.prehist) return;   // history runs flat out until it finishes or is stopped
  if (s === 0) G.paused = true; else { G.paused = false; G.speed = s; }
  document.querySelectorAll('#speed button').forEach(b => b.classList.toggle('on', G.paused ? b.dataset.s === '0' : +b.dataset.s === G.speed));
}

/* ---------- toasts & notes ---------- */
function uiToast(e) {
  if (G.prehist || BG) return;   // the history panel shows the highlights instead; other worlds keep their news to themselves
  const now = performance.now();
  UI.toastTimes = UI.toastTimes.filter(t => now - t < 2500);
  const major = ['era', 'ascend', 'evo', 'wonder', 'omen', 'rebel'].includes(e.cat);
  if (UI.toastTimes.length >= 3 && !major) return;
  UI.toastTimes.push(now);
  const box = $('#toasts');
  const el = document.createElement('button');
  el.className = 'toast glass';
  el.innerHTML = `<span class="ti">${sym(EVENT_CATS[e.cat] ? EVENT_CATS[e.cat].icon : '•')}</span><span><span class="ty">YEAR ${e.y.toLocaleString('en-US')}</span>${linkify(e.html)}</span>`;
  el.addEventListener('click', ev => {
    const pl = ev.target.closest('.plink');
    if (pl) { const u = findPerson(+pl.dataset.id); if (u) { if (!u.dead) focusOn(u.x, u.y, 14); selectView({ type: 'unit', id: u.id }); } el.remove(); return; }
    if (e.x >= 0) focusOn(e.x + 0.5, e.y2 + 0.5, 14); el.remove();
  });
  box.appendChild(el);
  while (box.children.length > 3) box.removeChild(box.firstChild);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 450); }, 7000);
}
function uiNote(msg) {
  const n = $('#note'); n.textContent = msg; n.classList.add('on');
  clearTimeout(UI.noteT); UI.noteT = setTimeout(() => n.classList.remove('on'), 2600);
}
function focusOn(x, y, z) { UI.follow = null; UI.focus = { x, y, z: Math.max(R.cam.z, z || R.cam.z) }; }

/* ---------- selection & inspector ---------- */
function doInspect(wx, wy, multi) {
  const pri = { monster: 6, person: 5, creature: 4, ship: 3, caravan: 2, plane: 2, tornado: 1, missile: 0 };
  let best = null, bs = -1;
  const rr = clamp(9 / R.cam.z, 0.5, 2.5);
  for (const u of G.units) {
    if (u.dead || u.st === 'aboard' || (u.kind === 'person' && isIndoors(u)) || (R.layer === 'under' ? u.z !== -1 - R.ugLv : u.z < 0)) continue;
    const r = u.kind === 'monster' ? 1.6 : u.kind === 'creature' ? Math.max(rr, CREATURES[u.type].size) : rr;
    const fly = (u.kind === 'monster' && (u.type === 'dragon' || u.type === 'ufo')) || (u.kind === 'creature' && CREATURES[u.type].fly);
    const yOff = fly ? 1 : u.kind === 'person' || u.kind === 'creature' ? 0.3 : 0;
    const d = Math.hypot(u.x - wx, u.y - yOff - wy);
    if (d < r) { const sc = (pri[u.kind] || 0) * 10 - d * 4; if (sc > bs) { bs = sc; best = u; } }
  }
  const tx = Math.floor(wx), ty = Math.floor(wy);
  // clicking squarely on a building picks the building, unless a villager is right under the cursor
  const onBld = inb(tx, ty) && G.bType[idx(tx, ty)] && G.bType[idx(tx, ty)] !== BT.RUIN;
  if (best && onBld && best.kind === 'person' && Math.hypot(best.x - wx, best.y - 0.3 - wy) > 0.32 && !multi) best = null;
  // ctrl/cmd-click gathers several villagers into a group selection
  if (multi && best && best.kind === 'person') { toggleMulti(best); return; }
  if (best && (pri[best.kind] || 0) > 0 && R.cam.z >= 5) { selectView({ type: 'unit', id: best.id }); return; }
  let s = null;
  if (inb(tx, ty)) { const sid = G.ownS[idx(tx, ty)]; if (sid >= 0) s = G.sMap.get(sid); }
  if (!s) s = nearestSettlement(wx, wy, 2.5);
  if (s) { selectView({ type: 'settlement', id: s.id }); return; }
  if (best) { selectView({ type: 'unit', id: best.id }); return; }
  selectView(null);
}
function selectView(v, keepTrail) {
  if (!keepTrail) UI.back = [];
  UI.multi = [];
  R.sel = v;
  UI.inspHidden = false;
  const ti = v ? UI.tabs.findIndex(t => t.type === v.type && t.id === v.id) : -1;
  UI.active = ti;
  if (!v && UI.tabs.length) UI.inspHidden = true;   // clicking empty ground tucks the tabs away
  renderInspector();
}
function closeInspector() { R.sel = null; UI.follow = null; UI.active = -1; UI.inspHidden = UI.tabs.length > 0; renderInspector(); }
function geneRows(g) {
  return GENE_KEYS.map(k => `<span>${GENE_NAMES[k]}</span><div class="bar"><i style="width:${clamp(g[k] / 2.5, 0, 1) * 100}%"></i></div><span class="v">${g[k].toFixed(2)}</span>`).join('');
}
function kChip(k) { return k ? `<button class="chip btn" data-act="kingdom" data-id="${k.id}"><span class="sw" style="background:${k.css}"></span>${esc(kName(k))}</button>` : ''; }
function sparkSVG(arr) {
  if (!arr || arr.length < 2) return '<p class="note">History is still being written.</p>';
  const a = arr.slice(-80), mx = Math.max(...a, 1), n = a.length;
  const pts = a.map((v, i) => `${(i / (n - 1) * 100).toFixed(2)},${(38 - v / mx * 34).toFixed(2)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-label="Population history"><polygon points="0,40 ${pts} 100,40" fill="rgba(233,185,94,0.16)"/><polyline points="${pts}" fill="none" stroke="#e9b95e" stroke-width="1.5" vector-effect="non-scaling-stroke"/><circle cx="100" cy="${(38 - a[n - 1] / mx * 34).toFixed(2)}" r="2" fill="#e9b95e"/></svg>`;
}
// the town's stockpiles: raw materials, then what its artisans have made; short items are flagged
function storesHTML(s, k) {
  if (!s.ore) return '';
  const item = key => {
    const v = Math.floor(stockOf(s, key)), n = need(s, k, key);
    if (v < 1 && n <= 0) return '';
    const q = key === 'tools' ? s.toolQ : key === 'arms' ? s.armsQ : -1;
    return `<span class="chip${n > 0.6 ? ' low' : ''}"${q >= 0 ? ` title="Mostly ${gradeName(q).toLowerCase()}"` : ''}>${GOOD_NAMES[key]} <b>${v}</b>${q >= 0 && v >= 1 ? ` <small>${gradeName(q).toLowerCase()}</small>` : ''}${n > 0.6 ? ' <small>short</small>' : ''}</span>`;
  };
  const raw = ['wood', 'stone', ...ORE_KEYS].map(item).join('');
  const made = GOOD_KEYS.map(item).join('');
  return `<div class="sec"><h3>Stores</h3><div class="rel-list">${raw}</div>${made ? `<div class="label" style="margin-top:6px">Crafted</div><div class="rel-list">${made}</div>` : ''}</div>`;
}
function underLabel(s) {
  const rooms = [];
  for (let b = 1; b < UGB_INFO.length; b++) if (s.ugB[b]) rooms.push(s.ugB[b] > 1 ? `${s.ugB[b]} ${UGB_INFO[b].n.toLowerCase()}s` : UGB_INFO[b].n.toLowerCase());
  const st = s.ugLv[0];
  const deeper = s.ugLv.slice(1).map((d, i) => d.list.length ? `${UG_LEVELS[i + 1].n.toLowerCase()}: ${d.list.length} tunnels${d.seams.length ? `, ${d.seams.length} seam${d.seams.length > 1 ? 's' : ''}` : ''}` : '').filter(Boolean);
  return `${st.list.length} tunnels${st.seams.length ? ` · ${st.seams.length} deep seam${st.seams.length > 1 ? 's' : ''}` : ''}${rooms.length ? ' · ' + rooms.join(', ') : ''}${deeper.length ? ' · ' + deeper.join(' · ') : ''}`;
}
function crimeLabel(s) {
  const c = s.crime || 0;
  const lvl = c < 0.12 ? 'Rare' : c < 0.25 ? 'Low' : c < 0.4 ? 'Common' : 'Rampant';
  let jailed = 0; for (const p of s.people) if (p.jailT) jailed++;
  const open = s.cases ? s.cases.length : 0;
  return lvl + (jailed ? ` · ${jailed} locked up` : '') + (open ? ` · ${open} unsolved` : '');
}
function inspSettlement(s) {
  const k = G.kMap.get(s.kid); if (!k) return '';
  const L = G.lineages[s.lin], r = G.rMap.get(s.rel);
  const hc = s.happy < 0.35 ? 'var(--war)' : s.happy > 0.65 ? 'var(--peace)' : 'var(--gold)';
  return `<button class="close" data-act="close" aria-label="Close">✕</button>
  <div class="i-eyebrow">${TIERS[s.tier]}${s.isCap ? ', the capital' : ''}, founded in Year ${s.founded}</div>
  <div class="i-title">${esc(s.name)}</div>
  <div class="i-sub">${kChip(k)}
    ${s.plague ? `<span class="chip bad">🦠 ${esc(s.plague.name)}</span>` : ''}
    ${s.blessT > 0 ? '<span class="chip gold">Blessed</span>' : ''}${s.curseT > 0 ? '<span class="chip bad">Cursed</span>' : ''}
    ${s.siege > 0 ? '<span class="chip bad">Under siege</span>' : ''}${s.relic ? '<span class="chip gold">Near an ascended relic</span>' : ''}
  </div>
  <div class="kv">
    <div><span class="label">People</span><b>${s.pop} / ${s.housing} homes</b></div>
    <div><span class="label">Age</span><b>${ERAS[k.era].s}</b></div>
    <div><span class="label">Food stored</span><b>${Math.floor(s.foodS)}</b></div>
    <div><span class="label">Treasury</span><b>${Math.floor(s.gold)} gold</b></div>
    <div><span class="label">Buildings</span><b>${s.nb} · ${s.farms} fields</b></div>
    <div><span class="label">Status</span><b>${s.plan ? 'Building' : s.alarm > 0 ? 'Under attack' : 'Calm'}</b></div>
    <div style="grid-column: 1 / -1"><span class="label">Crime</span><b>${crimeLabel(s)}</b></div>
    <div><span class="label">Justice</span><b title="${esc(COURTS[courtOf(k)].d)}">${COURTS[courtOf(k)].n}</b></div>
    ${s.ugLv && s.ugLv[0].list.length > 1 ? `<div><span class="label">Below ground</span><b>${underLabel(s)}</b></div>` : ''}
  </div>
  ${storesHTML(s, k)}
  ${G.uMap.get(s.mayor) || G.uMap.get(s.captain) ? `<div class="sec"><h3>Office holders</h3>${G.uMap.get(s.mayor) ? `<div class="label">🎖️ Mayor</div>${personRow(G.uMap.get(s.mayor))}` : ''}${G.uMap.get(s.captain) ? `<div class="label">🛡️ Captain of the guard</div>${personRow(G.uMap.get(s.captain))}` : ''}</div>` : ''}
  ${residentsHTML(s, k)}
  <span class="label">Contentment ${s.happy < 0.32 ? '· revolt brewing' : ''}</span><div class="bar" style="margin-top:4px"><i style="width:${s.happy * 100}%;background:${hc}"></i></div>
  <div class="sec"><h3>People</h3><div class="rel-list">
    <span class="chip"><span class="sw" style="background:${L.css}"></span>${esc(L.name)}</span>
    ${s.muts.map(m => `<span class="chip gold" title="${esc(MUTATIONS[m].d)}">${esc(MUTATIONS[m].n)}</span>`).join('')}
    ${r ? `<span class="chip"><span class="sw" style="background:${r.css}"></span>${esc(r.name)}</span>` : '<span class="chip dim">No faith yet</span>'}
  </div></div>
  <div class="sec"><h3>Bloodline</h3><div class="genes">${geneRows(s.genes)}</div></div>
  <div class="actions">${trackBtn()}<button class="act" data-act="follow">${UI.follow && UI.follow.id === s.id ? 'Following' : 'Follow'}</button><button class="act" data-act="kingdom" data-id="${k.id}">View realm</button></div>`;
}
function rulersHTML(k, max) {
  const rl = (k.rulerLog || []).slice().reverse().slice(0, max || 99);
  if (!rl.length) return '';
  return `<ol class="rulers">${rl.map(r => { const p = findPerson(r.id); const t = esc(r.title || r.name); return `<li>${p ? `<button class="linkish" data-act="unit" data-id="${r.id}">${t}</button>` : `<b>${t}</b>`}<span class="note"> · ${r.from}–${r.to || 'now'}${r.fate ? ' · ' + tx(r.fate) : ''}</span></li>`; }).join('')}</ol>`;
}
function inspKingdom(k) {
  if (!k) return '';
  const cap = G.sMap.get(k.capital);
  const L = G.lineages[k.lin], r = G.rMap.get(k.religion);
  const r0 = k.ruler;
  const done = k.tech >= TECHS.length;
  const cost = done ? 1 : techCost(k.tech);
  const rows = [];
  for (let e = 0; e <= Math.min(MAX_ERA, k.era + 1); e++) {
    rows.push(`<div class="trow"><span class="en">${ERAS[e].s}</span><span class="tl">${ERAS[e].techs.map((t, j) => { const ti = ERA_START[e] + j; return `<span class="tc${ti < k.tech ? ' on' : ti === k.tech ? ' next' : ''}">${esc(t)}</span>`; }).join('')}</span></div>`);
  }
  const wars = [...k.wars.keys()].map(id => G.kMap.get(id)).filter(Boolean);
  const alive = k.alive;
  const plotsN = G.plots.filter(p => p.kid === k.id && p.status === 'brewing').length;
  const saga = realmSaga(k);
  return `<button class="close" data-act="close" aria-label="Close">✕</button>
  <div class="i-eyebrow">${GOVS[k.gov].n}, ${alive ? 'founded in Year ' + k.founded : (k.ascended ? 'ascended in Year ' + k.ascended : 'fell in Year ' + k.fell)}</div>
  <div class="i-title" style="color:${k.css}">${esc(kName(k))}</div>
  ${k.motto ? `<div class="motto">“${esc(k.motto)}”</div>` : ''}
  <div class="i-sub">
    <span class="chip"><span class="sw" style="background:${ERAS[k.era].col}"></span>${ERAS[k.era].n}</span>
    ${k.goldenT > 0 ? '<span class="chip gold">Golden age</span>' : ''}${k.darkT > 0 ? '<span class="chip bad">Dark age</span>' : ''}
    ${k.ascT >= 0 && alive ? `<span class="chip gold">Ascends in ${k.ascT} yrs</span>` : ''}
    ${alive && k.warheads ? `<span class="chip bad" title="Atomic weapons built and ready">☢️ ${k.warheads} warhead${k.warheads > 1 ? 's' : ''}</span>` : ''}
    ${alive && k.weary > 0.35 ? `<span class="chip bad" title="Years of war, and soldiers it could not feed or pay, have worn the realm down">War-weary</span>` : ''}
    ${alive && law('reputation', true) ? `<span class="chip" title="${esc(CREEDS[k.creed].d)}">${esc(CREEDS[k.creed].n)}</span>` : ''}
    ${alive && law('reputation', true) && k.infamy >= 20 ? `<span class="chip dim" title="How the world sees its aggression: attacking weaker realms, breaking its word, atomic weapons. It fades with the years.">${repName(k)}</span>` : ''}
    ${alive && G.kMap.get(k.liege) ? `<span class="chip dim" title="Pays a share of its gold (or food) every year, and is defended by its liege">Pays tribute to ${esc(G.kMap.get(k.liege).base)}</span>` : ''}
    ${alive && k.embargo ? `<span class="chip dim" title="The United Trade Federation will not trade with it until its reputation recovers">Embargoed</span>` : ''}
    ${alive && plotsN ? `<button class="chip bad btn" data-act="history">🕯️ ${plotsN} plot${plotsN > 1 ? 's' : ''} brewing</button>` : ''}
  </div>
  <div class="sec saga"><h3>The story so far</h3>${sagaHTML(saga, k)}</div>
  ${alive && r0 ? `<div class="sec"><h3>Ruler</h3><div style="font-size:14px">${esc(rulerTitle(k))}</div>
    <p class="note">${G.uMap.get(k.rulerId) ? 'Age ' + ageY(G.uMap.get(k.rulerId)) + ' · ' : ''}ruling since ${r0.since}${GOVS[k.gov].mon ? ' · House ' + esc(r0.dyn) : ''}</p>
    <div class="rel-list" style="margin-top:6px">${rulerTraits(k).map(t => `<span class="chip" title="${esc(TRAIT_D[t] || '')}">${TRAITS[t].n}</span>`).join('')}</div>
    ${G.uMap.get(k.rulerId) && G.uMap.get(k.rulerId).pers ? `<div class="bubble throne">👑 “${tx(liveThought(G.uMap.get(k.rulerId)))}”</div>` : ''}
    ${personRow(G.uMap.get(k.rulerId))}</div>` : ''}
  ${alive ? realmEconomyHTML(k) : ''}
  ${(k.rulerLog || []).length > 1 ? `<div class="sec"><h3>Line of rulers · ${k.rulerLog.length}</h3>${rulersHTML(k, 6)}</div>` : ''}
  <div class="kv">
    <div><span class="label">Population</span><b>${fmtNum(k.pop)}</b></div>
    <div><span class="label">Settlements</span><b>${k.sids.length}</b></div>
    <div><span class="label">Capital</span><b>${cap ? esc(cap.name) : '—'}</b></div>
    <div><span class="label">Peak</span><b>${fmtNum(k.peakPop)}</b></div>
    <div><span class="label">Courts</span><b title="${esc(COURTS[courtOf(k)].d)}">${COURTS[courtOf(k)].n}</b></div>
  </div>
  ${sparkSVG(k.hist)}
  <div class="sec"><h3>Knowledge ${done ? '· complete' : `· next: ${esc(TECHS[k.tech].n)}`}</h3>
    ${done ? '' : `<div class="bar" style="margin-bottom:8px"><i style="width:${clamp(k.rp / cost, 0, 1) * 100}%;background:var(--sci)"></i></div>`}
    <div class="techs">${rows.join('')}</div></div>
  <div class="sec"><h3>Identity</h3><div class="rel-list">
    ${L ? `<span class="chip"><span class="sw" style="background:${L.css}"></span>${esc(L.name)}</span>` : ''}
    ${r ? `<span class="chip"><span class="sw" style="background:${r.css}"></span>${esc(r.name)}</span>` : '<span class="chip dim">No state faith</span>'}
    ${k.wonders.map(e => `<span class="chip gold">${esc(ERAS[e].wonder)}</span>`).join('')}
  </div></div>
  ${alive ? realmRelationsHTML(k, wars) : ''}
  <div class="sec"><h3>Record</h3><p class="note" style="margin:0">Cities captured ${k.stats.captured} · cities lost ${k.stats.lost}</p></div>
  <div class="actions">${trackBtn()}<button class="act" data-act="history">📜 Full history</button>${cap ? `<button class="act" data-act="goto" data-x="${cap.x}" data-y="${cap.y}">Go to capital</button>` : ''}</div>`;
}
// every realm this one knows: what it thinks of each, the treaties between them, and why
const TIE = { war: ['At war', 'bad'], sworn: ['Sworn allies', 'good'], ally: ['Allies', 'good'], pact: ['Pact of peace', 'good'], trade: ['Trade', ''], tributary: ['Pays us tribute', 'dim'], liege: ['We pay it tribute', 'dim'], feared: ['Feared', 'dim'] };
function realmRelationsHTML(k, wars) {
  const rows = relationsOf(k);
  const vassals = G.kingdoms.filter(o => o.liege === k.id);
  if (!rows.length) return `<div class="sec"><h3>Relations</h3><p class="note" style="margin:0">${wars.length ? '' : 'At peace. '}It knows of no other realm yet.</p></div>`;
  const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
  return `<div class="sec"><h3>Relations · ${rows.length} known</h3>
    <p class="note" style="margin:0 0 6px">${wars.length ? `At war with ${wars.length} realm${wars.length > 1 ? 's' : ''}.` : 'At peace.'}${vassals.length ? ` ${vassals.length} realm${vassals.length > 1 ? 's pay' : ' pays'} it tribute.` : ''}</p>
    ${rows.slice(0, 12).map(r => `<div class="relrow">
      <div class="relhead">${kChip(r.k)}<span class="op mono" title="What ${esc(k.base)} thinks of ${esc(r.k.base)}, from −100 to +100">${sign(r.op)}</span>
        <span class="opbar" aria-hidden="true"><i style="left:${r.op >= 0 ? 50 : 50 + r.op / 2}%;width:${Math.abs(r.op) / 2}%"></i></span></div>
      ${r.ties.length ? `<div class="rel-list">${r.ties.map(t => `<span class="chip ${TIE[t][1]}">${TIE[t][0]}</span>`).join('')}</div>` : ''}
      ${r.parts.length ? `<div class="note relwhy">${r.parts.slice(0, 4).map(([n, v]) => `${esc(n)} ${sign(v)}`).join(' · ')}</div>` : ''}
    </div>`).join('')}
    ${rows.length > 12 ? `<p class="note" style="margin:4px 0 0">And ${rows.length - 12} more.</p>` : ''}
  </div>`;
}
function residentsHTML(s, k) {
  const jobs = {};
  for (const p of s.people) jobs[p.job] = (jobs[p.job] || 0) + 1;
  const notable = s.people.slice().sort((a, b) => (b.job === 'leader') - (a.job === 'leader') || b.fav - a.fav || b.kills - a.kills || b.age - a.age).slice(0, 8);
  return `<div class="sec"><h3>Residents</h3><div class="rel-list">${Object.entries(jobs).sort((a, b) => b[1] - a[1]).map(([j, n]) => `<span class="chip dim">${JOBS[j] || j} ${n}</span>`).join('')}</div>
  <div class="plist">${notable.map(p => personRow(p)).join('')}</div></div>`;
}
function personRow(p) {
  if (!p) return '';
  const info = p.dead ? `died ${p.diedY} · ${ageY(p)}` : `${JOBS[p.job] || p.job} · ${ageY(p)}`;
  return `<button class="prow${p.dead ? ' gone' : ''}" data-act="unit" data-id="${p.id}"><span class="dot" style="background:${G.lineages[p.lin] ? G.lineages[p.lin].css : '#999'}"></span><span class="pn2">${p.fav ? '★ ' : ''}${p.dead ? '✝ ' : ''}${esc(p.name)}</span><span class="pj">${info}</span></button>`;
}
function storyHTML(p) {
  const st = p.story || [];
  if (!st.length) return '';
  return `<div class="sec"><h3>Life story · ${st.length} moments</h3><ol class="story aged">${st.map(e => { const ag = e.y - p.born; return `<li><span class="sy">${e.y}<small>${ag >= 0 ? 'age ' + ag : ''}</small></span><span class="si">${sym(e.i)}</span><span class="st">${tx(e.t)}</span></li>`; }).join('')}</ol></div>`;
}
/* ---------- minds, personalities, legacies ---------- */
const FACET_WORDS = {
  temper: ['Calm as a pond', 'Hot-headed'], humor: ['Humorless', 'Class clown'], ambition: ['Content with little', 'Burning ambition'],
  loyalty: ['Fickle', 'Fiercely loyal'], faith: ['Skeptic', 'Devout'], curiosity: ['Incurious', 'Endlessly curious'], greed: ['Generous', 'Greedy']
};
function liveThought(p) {
  if (!UI.mono) UI.mono = new Map();
  const now = performance.now();
  const c = UI.mono.get(p.id);
  if (c && now < c.until) return c.t;
  const t = monologue(p);
  UI.mono.set(p.id, { t, until: now + 6500 });
  if (UI.mono.size > 200) UI.mono.delete(UI.mono.keys().next().value);
  return t;
}
function mindHTML(p) {
  if (!p.pers) return '';
  const [ml, mc] = moodLabel(p.mood || 0);
  const recent = (p.mind || []).slice(-4).reverse();
  return `<div class="sec mind"><h3>Mind</h3>
    <div class="bubble" aria-live="polite">“${tx(liveThought(p))}”</div>
    <div class="moodrow"><span class="label">Mood</span><div class="bar mood"><i style="width:${clamp((p.mood + 60) / 140, 0.03, 1) * 100}%;background:${mc}"></i></div><b style="color:${mc}">${ml}</b></div>
    ${recent.length ? `<ul class="thoughts">${recent.map(m => `<li class="${m.v >= 0 ? 'up' : 'down'}"><span class="sy">${m.y}</span>${tx(m.t)}</li>`).join('')}</ul>` : ''}
  </div>`;
}
function persHTML(p) {
  if (!p.pers) return '';
  const chips = [];
  for (const f of FACETS) { const v = p.pers[f]; if (v < 0.28) chips.push(FACET_WORDS[f][0]); else if (v > 0.72) chips.push(FACET_WORDS[f][1]); }
  if (!chips.length) chips.push('Thoroughly average');
  const s = G.sMap.get(p.sid);
  const roles = [];
  if (s && s.mayor === p.id) roles.push(`🎖️ Mayor of ${esc(s.name)}`);
  if (s && s.captain === p.id) roles.push(`🛡️ Captain of the guard`);
  if (p.plot) roles.push('🕯️ Secretly conspiring');
  if (p.exile) roles.push('⚖️ Exile');
  if (p.hermit) roles.push('🍄 Hermit');
  if (p.berserk > 0) roles.push('💢 Berserk!');
  if (p.sulk > 0) roles.push('😤 Sulking');
  if (p.quest) roles.push('⚔️ On a monster hunt');
  if (p.migrateTo) { const d = G.sMap.get(p.migrateTo); roles.push(`🧳 Moving to ${d ? esc(d.name) : 'somewhere new'}`); }
  return `<div class="sec"><h3>Personality</h3>
    ${roles.length ? `<div class="rel-list" style="margin-bottom:6px">${roles.map(r => `<span class="chip gold">${r.replace(/^(\S+) /, (m0, e0) => sym(e0) + ' ')}</span>`).join('')}</div>` : ''}
    <div class="rel-list">${chips.map(c => `<span class="chip">${c}</span>`).join('')}</div>
    <div class="likes">
      <div><span class="label">Hobby</span>${esc(p.hobby || '—')}</div>
      <div><span class="label">Loves</span>${esc(p.likes || '—')}</div>
      <div><span class="label">Can't stand</span>${esc(p.dislikes || '—')}</div>
      <div><span class="label">Drink</span>${esc(p.drink || '—')}</div>
      ${p.pet ? `<div><span class="label">Pet</span>🐾 ${esc(p.pet.n)} the ${esc(p.pet.sp)}</div>` : ''}
      <div><span class="label">Coins</span>🪙 ${p.coins || 0}</div>
    </div></div>`;
}
function skillsHTML(p) {
  const sk = Object.entries(p.skill || {}).filter(e => e[1] >= 1).sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (!sk.length) return '';
  return `<div class="sec"><h3>Skills</h3>${sk.map(([j, xp]) => { const l = skillLv(xp); const nx = SKILL_XP[l + 1]; const pr = nx ? (xp - SKILL_XP[l]) / (nx - SKILL_XP[l]) : 1; return `<div class="skill"><span>${esc(JOBS[j] || j)}</span><b style="color:${l >= 5 ? 'var(--gold)' : l >= 3 ? 'var(--peace)' : 'var(--ink)'}">${SKILL_NAMES[l]}</b><div class="bar"><i style="width:${pr * 100}%"></i></div></div>`; }).join('')}</div>`;
}
function artifactsHTML(p) {
  const arts = (p.arts || []).map(id => G.aMap.get(id)).filter(Boolean);
  const made = G.artifacts.filter(a => a.maker === p.id && arts.indexOf(a) < 0);
  if (!arts.length && !made.length) return '';
  const row = a => `<div class="artrow" title="${esc(plain(a.desc))}"><b>🏺 ${esc(a.name)}</b><span class="note">${tx(a.desc)}${a.owner !== p.id ? ` · ${a.lost ? 'now lost' : 'now held by ' + esc(a.ownerName)}` : ''}</span></div>`;
  return `<div class="sec"><h3>Artifacts</h3>${arts.map(row).join('')}${made.length ? `<div class="label" style="margin-top:6px">Made by their hands</div>${made.slice(0, 5).map(row).join('')}` : ''}</div>`;
}
function legacyHTML(p) {
  const L = legacyOf(p);
  if (!L.total) return p.dead ? '<div class="sec"><h3>Legacy</h3><p class="note" style="margin:0">Left no descendants. Left a story instead.</p></div>' : '';
  return `<div class="sec"><h3>Legacy</h3>
    <div class="kv"><div><span class="label">Descendants</span><b>${L.total}</b></div><div><span class="label">Still living</span><b>${L.alive}</b></div><div><span class="label">Generations</span><b>${L.gens}</b></div></div>
    ${L.notable.length ? `<div class="label">Notable descendants</div><div class="plist">${L.notable.map(personRow).join('')}</div>` : ''}</div>`;
}
function standingHTML(p) {
  if (p.esteem === undefined) return '';
  const es = p.esteem, rs = respectOf(p);
  const el = es < 25 ? 'Feels worthless' : es < 45 ? 'Unsure of themselves' : es < 70 ? 'Steady' : 'Very sure of themselves';
  const rl = rs < 20 ? 'Ignored' : rs < 40 ? 'Ordinary' : rs < 65 ? 'Respected' : 'Revered';
  const nd = (p.needs || []).filter(n => NEED_INFO[n]);
  return `<div class="sec"><h3>Standing &amp; needs</h3>
    <div class="moodrow"><span class="label">Self-esteem</span><div class="bar"><i style="width:${es}%;background:${es < 30 ? 'var(--war)' : 'var(--sci)'}"></i></div><b>${el}</b></div>
    <div class="moodrow"><span class="label">Respect</span><div class="bar"><i style="width:${rs}%;background:var(--gold)"></i></div><b>${rl}</b></div>
    ${nd.length ? `<div class="label" style="margin-top:6px">Needs right now</div><div class="rel-list">${nd.map(n => `<span class="chip">${sym(NEED_INFO[n][0])} ${NEED_INFO[n][1]}</span>`).join('')}</div>` : '<p class="note" style="margin:4px 0 0">Wants for nothing, for now.</p>'}
    ${p.debt ? `<p class="note" style="margin:6px 0 0">Owes ${p.debt.n} coins to ${tx(who(findPerson(p.debt.to)))}.</p>` : ''}
  </div>`;
}
const REL_COL = { 'Spouse': '#f08ab4', 'Partner': '#f08ab4', 'Secret lover': '#d070f0', 'Crush': '#f0a0c8', 'Best friend': '#7fd18a', 'Friend': '#7fd18a', 'Friendly': '#a9c79a', 'Mentor': '#86aaff', 'Student': '#86aaff', 'Rival': '#f08a5a', 'Dislikes': '#e9b95e', 'Enemy': '#e5534b', 'Sworn enemy': '#e5534b', 'Acquaintance': '#9ea3b3', 'Stranger': '#6c7286' };
function relationsHTML(p) {
  if (!p.rel) return '';
  const ids = Object.keys(p.rel).map(Number).filter(id => findPerson(id));
  if (!ids.length) return '';
  const imp = id => { const r = p.rel[id]; return Math.abs(r.o) + r.r * 1.5 + (id === p.lover || id === p.friend || id === p.rival || id === p.mentor ? 200 : 0); };
  ids.sort((a, b) => imp(b) - imp(a));
  return `<div class="sec"><h3>Relationships · ${ids.length}</h3><div class="rels">${ids.slice(0, 10).map(id => {
    const q = findPerson(id), r = p.rel[id], lab = relLabel(p, id) || '';
    const w = Math.abs(r.o) / 2, left = r.o >= 0 ? 50 : 50 - w;
    return `<div class="relrow"><button class="linkish" data-act="unit" data-id="${id}">${q.dead ? '✝ ' : ''}${esc(q.name)}</button><span class="rlab" style="color:${REL_COL[lab] || 'var(--muted)'}">${lab}${r.r >= 35 && lab !== 'Crush' && lab !== 'Spouse' && lab !== 'Partner' ? ' ♥' : ''}</span><div class="obar" title="Opinion ${Math.round(r.o)}"><i style="left:${left}%;width:${w}%;background:${r.o >= 0 ? 'var(--peace)' : 'var(--war)'}"></i></div></div>`;
  }).join('')}</div></div>`;
}
function growthHTML(p) {
  const tp = Object.entries(p.tprog || {}).filter(([t, v]) => v > 0.05 && traitInfo(t)).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const kn = Object.keys(p.know || {});
  const prefs = Object.entries(p.pref || {}).filter(([j]) => JOBS[j]).sort((a, b) => b[1] - a[1]);
  const love = prefs.length && prefs[0][1] > 1.5 ? prefs[0][0] : null, hate = prefs.length && prefs[prefs.length - 1][1] < -1.5 ? prefs[prefs.length - 1][0] : null;
  if (!tp.length && !kn.length && !love && !hate) return '';
  const lessonName = k => { const [a, b] = k.split(':'); return a === 'job' ? `How to work as a ${(JOBS[b] || b).toLowerCase()}` : a === 'beast' ? `Fighting ${aAn(CREATURES[b] ? CREATURES[b].n.toLowerCase() : b)}` : a === 'life' ? ({ herbs: 'Healing herbs', plague: 'Surviving plague', parent: 'Raising a child', grief: 'Grief', battle: 'Battle' }[b] || b) : a === 'war' ? 'Battle' : b; };
  return `<div class="sec"><h3>Growing &amp; learning</h3>
    ${tp.map(([t, v]) => `<div class="skill"><span>Becoming <b>${esc(traitInfo(t).n)}</b></span><span class="note" style="margin:0">${Math.round(v * 100)}%</span><div class="bar"><i style="width:${v * 100}%;background:var(--gold)"></i></div></div>`).join('')}
    ${love || hate ? `<p class="note" style="margin:4px 0 6px">${love ? `Loves working as a ${JOBS[love].toLowerCase()}.` : ''} ${hate ? `Hates ${JOBS[hate].toLowerCase()} work.` : ''}${p.wantJob ? ` Wants to try being a ${JOBS[p.wantJob].toLowerCase()}.` : ''}</p>` : p.wantJob ? `<p class="note" style="margin:4px 0 6px">Wants to try being a ${JOBS[p.wantJob].toLowerCase()}.</p>` : ''}
    ${kn.length ? `<div class="label">Has learned · ${kn.length}</div><div class="rel-list">${kn.slice(-10).map(k => `<span class="chip dim">${sym(LESSON_ICON[k.split(':')[0]] || '💡')} ${esc(lessonName(k))}</span>`).join('')}</div>` : '<p class="note" style="margin:0">Still knows nothing about anything.</p>'}
  </div>`;
}
function killsHTML(p) {
  const kl = (p.killList || []).map(id => findPerson(id)).filter(Boolean);
  const kb = p.killedBy ? findPerson(p.killedBy) : null;
  if (!kl.length && !kb) return '';
  return `<div class="sec"><h3>Blood</h3>${kb ? `<div class="label">Killed by</div>${personRow(kb)}` : ''}${kl.length ? `<div class="label">Slain by their hand · ${p.kills}</div><div class="plist">${kl.slice(-8).reverse().map(personRow).join('')}</div>` : ''}</div>`;
}
function trackBtn() {
  const v = curView();
  return `<button class="act ${isTracked(v) ? 'primary' : ''}" data-act="track">${isTracked(v) ? '📌 Tracking' : '📌 Track in a tab'}</button>`;
}
function keepAlive(u) {
  // a god's edit should never be what kills someone: give at least a few more years
  const k = G.kMap.get(u.kid); const era = k ? k.era : 0;
  const maxY = u.life * (1 + era * 0.03);
  const a = u.age / TPY;
  if (a > maxY - 2) { u.lifeBase *= (a + rand(4, 10)) / maxY; recalcStats(u); }
  if (u.hp <= 0) u.hp = 1;
}
function gearHTML(g, label) {
  if (!g) return `<div class="gear"><span class="label">${label}</span><span class="dim">None</span></div>`;
  const q = QUALITY[g.q];
  return `<div class="gear"><span class="label">${label}</span><span><b style="color:${q[2]}">${q[0]}</b> ${esc(g.n)}</span></div>`;
}
function inspPerson(u) {
  const k = G.kMap.get(u.kid), s = G.sMap.get(u.sid), L = G.lineages[u.lin];
  const rel = id => personRow(findPerson(id));
  const kids = [];
  for (const o of G.units) if (o.kind === 'person' && !o.dead && (o.mom === u.id || o.dad === u.id)) { kids.push(o); if (kids.length >= 12) break; }
  for (const o of G.graves.values()) if ((o.mom === u.id || o.dad === u.id) && kids.length < 12) kids.push(o);
  const family = `<div class="sec"><h3>Family &amp; friends</h3>
    ${u.lover ? `<div class="label">Partner</div>${rel(u.lover)}` : u.widow ? `<div class="label">Late partner</div>${rel(u.widow)}` : ''}${u.friend ? `<div class="label">Best friend</div>${rel(u.friend)}` : ''}
    ${u.mom || u.dad ? `<div class="label">Parents</div>${rel(u.mom)}${rel(u.dad)}` : ''}
    ${kids.length ? `<div class="label">Children (${u.kids})</div>${kids.map(personRow).join('')}` : ''}
    ${!u.lover && !u.widow && !u.friend && !findPerson(u.mom) && !findPerson(u.dad) && !kids.length ? '<p class="note" style="margin:0">Alone in the world.</p>' : ''}</div>`;
  const nick = u.nick ? ` <span class="nick">${esc(u.nick)}</span>` : '';
  if (u.dead) {
    return `<button class="close" data-act="close" aria-label="Close">✕</button>
    <div class="i-eyebrow">${L ? esc(L.name) : ''} · ${u.fem ? 'Female' : 'Male'} · In memory</div>
    <div class="i-title">✝ ${esc(u.name)}${nick}${u.great ? `<span style="display:block;font-size:13px;color:var(--gold)">${esc(u.great)}</span>` : ''}</div>
    <p class="note" style="margin-top:0">Year ${u.born} to ${u.diedY} · died ${tx(u.cause)} at age ${ageY(u)}${u.lastHome ? ' · ' + esc(u.lastHome) : ''}</p>
    ${u.pers ? `<div class="sec mind"><div class="bubble ghost">“${tx(liveThought(u))}”</div></div>` : ''}
    <div class="rel-list" style="margin:8px 0">${u.traits.map(t => `<span class="chip ${TRAITS[t] ? 'gold' : ''}">${esc(traitInfo(t).n)}</span>`).join('')}</div>
    <div class="kv"><div><span class="label">Kills</span><b>${u.kills}</b></div><div><span class="label">Children</span><b>${u.kids}</b></div>${u.hobby ? `<div><span class="label">Loved</span><b>${esc(u.likes)}</b></div><div><span class="label">Hobby</span><b>${esc(u.hobby)}</b></div>` : ''}</div>
    ${skillsHTML(u)}${artifactsHTML(u)}${relationsHTML(u)}${storyHTML(u)}${family}${killsHTML(u)}${legacyHTML(u)}
    <div class="actions">${trackBtn()}<button class="act ${u.fav ? 'primary' : ''}" data-act="fav">${u.fav ? '★ Remembered' : '☆ Remember'}</button></div>`;
  }
  const g = u.grp ? G.groups.get(u.grp) : null;
  const doing = u.jailT ? (u.jailKind === 'penance' ? 'Doing penance' : u.jailKind === 'correction' ? 'In correction' : 'In prison') + ` · ${u.jailT} yr${u.jailT > 1 ? 's' : ''} left` : u.outlaw && u.sid < 0 ? 'On the run' : u.st === 'fight' ? 'Fighting' : u.st === 'flee' ? 'Fleeing' : u.st === 'aboard' ? 'At sea' : g ? (g.type === 'squad' ? 'Marching to war' : g.type === 'settlers' ? 'Seeking new land' : 'Wandering') : u.st === 'work' ? 'Working' : u.st === 'go' ? 'Heading out to work' : u.st === 'back' ? 'Heading home' : u.st === 'home' ? 'Resting at home' : u.sid < 0 ? 'Homeless' : 'Idle';
  const isRuler = k && k.rulerId === u.id;
  const traitOpts = ALL_TRAITS().filter(t => u.traits.indexOf(t) < 0).sort((a, b) => traitInfo(a).n.localeCompare(traitInfo(b).n));
  return `<button class="close" data-act="close" aria-label="Close">✕</button>
  <div class="i-eyebrow">${L ? esc(L.name) : ''} · ${u.fem ? 'Female' : 'Male'} · Age ${ageY(u)} · ${isRuler ? esc(GOVS[k.gov].r[u.fem ? 1 : 0]) : (JOBS[u.job] || u.job)}</div>
  <div class="i-title">${u.fav ? '★ ' : ''}${esc(u.name)}${nick}${u.great ? `<span style="display:block;font-size:13px;color:var(--gold)">${esc(u.great)}</span>` : ''}</div>
  <div class="i-sub">${k ? kChip(k) : '<span class="chip dim">No realm</span>'}${s ? `<button class="chip btn" data-act="city" data-id="${s.id}">⌂ ${esc(s.name)}</button>` : ''}<span class="chip dim">${doing}</span></div>
  ${mindHTML(u)}
  <span class="label">Health ${Math.ceil(u.hp)} / ${u.hpMax}</span><div class="bar" style="margin:4px 0 10px"><i style="width:${clamp(u.hp / u.hpMax, 0, 1) * 100}%;background:${u.hp < u.hpMax * 0.35 ? 'var(--war)' : 'var(--peace)'}"></i></div>
  <div class="kv">
    <div><span class="label">Damage</span><b>${u.atk.toFixed(1)}</b></div>
    <div><span class="label">Armor</span><b>${u.arm.toFixed(1)}</b></div>
    <div><span class="label">Kills</span><b>${u.kills}</b></div>
    <div><span class="label">Children</span><b>${u.kids}</b></div>
  </div>
  ${persHTML(u)}${standingHTML(u)}${skillsHTML(u)}${growthHTML(u)}
  <div class="sec"><h3>Traits · ${u.traits.length}</h3><div class="rel-list">${u.traits.map(t => `<button class="chip btn ${TRAITS[t] ? 'gold' : ''}" data-act="untrait" data-t="${t}" title="${esc(traitInfo(t).d || TRAIT_D[t] || '')} · click to remove">${esc(traitInfo(t).n)} ✕</button>`).join('') || '<span class="chip dim">No traits</span>'}</div>
    <button class="act" data-act="traits" style="margin-top:8px;width:100%">Edit traits…</button></div>
  <div class="sec"><h3>Equipment</h3>${gearHTML(u.wpn, 'Weapon')}${gearHTML(u.armr, 'Armor')}</div>
  ${artifactsHTML(u)}
  ${relationsHTML(u)}
  ${storyHTML(u)}
  ${family}
  ${killsHTML(u)}
  ${legacyHTML(u)}
  <div class="actions">
    ${trackBtn()}
    <button class="act ${u.fav ? 'primary' : ''}" data-act="fav">${u.fav ? '★ Favorite' : '☆ Favorite'}</button>
    <button class="act" data-act="follow">${UI.follow && UI.follow.id === u.id ? 'Following' : 'Follow'}</button>
    ${k && !isRuler && isAdult(u) && u.sid >= 0 ? '<button class="act" data-act="crown">Crown as ruler</button>' : ''}
    <button class="act" data-act="arm">Arm as warrior</button>
    <button class="act" data-act="smite">Smite</button>
  </div>`;
}
function inspCreature(u) {
  const C = CREATURES[u.type];
  const cat = CREATURE_CATS.find(c => c.id === C.cat);
  const evo = C.evo ? CREATURES[C.evo] : null;
  return `<button class="close" data-act="close" aria-label="Close">✕</button>
  <div class="i-eyebrow">${cat ? cat.n.replace(/s$/, '') : ''} · Age ${ageY(u)}</div>
  <div class="i-title">${esc(C.n)}</div>
  <span class="label">Health ${Math.ceil(u.hp)} / ${Math.round(u.hpMax)}</span><div class="bar" style="margin:4px 0 10px"><i style="width:${clamp(u.hp / u.hpMax, 0, 1) * 100}%;background:var(--war)"></i></div>
  <div class="kv"><div><span class="label">Damage</span><b>${C.atk}</b></div><div><span class="label">Diet</span><b>${C.diet === 'hunt' ? 'Hunter' : C.diet === 'graze' ? 'Grazer' : 'None'}</b></div>
  <div><span class="label">Births of its kind</span><b>${(G.cbirths && G.cbirths[u.type]) || 0}</b></div><div><span class="label">Evolves into</span><b>${evo ? esc(evo.n) + (G.evolved && G.evolved[u.type] ? ' ✓' : '') : '—'}</b></div></div>
  <p class="note">${{ pollinate: 'Its pollen turns the land greener.', devour: 'Strips farmland bare wherever it lands.', terra: 'Reshapes the land it walks across.', storm: 'Calls lightning down around it.', heal: 'Heals people who come near.', split: 'Splits in two when wounded.', rebirth: 'Rises again from its own ashes once.', infect: 'Those it kills rise to join it.' }[C.special] || (C.cat === 'spawner' ? `Spawns ${CREATURES[C.spawns].n}s while it stands.` : C.diet === 'hunt' ? 'Hunts other creatures, and people when hungry.' : 'Wanders and breeds where the land suits it.')}</p>
  <div class="actions"><button class="act" data-act="follow">${UI.follow && UI.follow.id === u.id ? 'Following' : 'Follow'}</button><button class="act" data-act="smite">Smite</button></div>`;
}
function inspUnit(u) {
  if (u.kind === 'person') return inspPerson(u);
  if (u.kind === 'creature') return inspCreature(u);
  return inspUnitLegacy(u);
}
function inspUnitLegacy(u) {
  const k = G.kMap.get(u.kid);
  let title = '', eyebrow = '', body = '';
  switch (u.kind) {
    case 'army': case 'fleet': {
      const t = G.sMap.get(u.tsid);
      eyebrow = u.kind === 'fleet' ? 'Invasion fleet' : 'Army'; title = `${k ? esc(k.base) : ''} ${u.kind === 'fleet' ? 'Armada' : 'Host'}`;
      body = `<div class="i-sub">${kChip(k)}</div><div class="kv"><div><span class="label">Soldiers</span><b>${fmtNum(u.n)}</b></div><div><span class="label">Strength</span><b>${fmtNum(u.n * u.pw)}</b></div>
      <div><span class="label">Objective</span><b>${t ? esc(t.name) : '—'}</b></div><div><span class="label">Status</span><b>${u.state === 'siege' ? 'Besieging' : u.state === 'home' ? 'Returning' : u.fight ? 'In battle' : 'Marching'}</b></div></div>`;
      break;
    }
    case 'horde': eyebrow = 'Undead horde'; title = 'The Hungry Dead'; body = `<div class="kv"><div><span class="label">Numbers</span><b>${fmtNum(u.n)}</b></div></div><p class="note">They swell with every city they take.</p>`; break;
    case 'band': {
      const L = G.lineages[u.lin];
      eyebrow = u.kid >= 0 ? 'Settlers' : 'Wandering band'; title = `${esc(L.name)} ${u.kid >= 0 ? 'settlers' : 'wanderers'}`;
      body = `<div class="i-sub">${k ? kChip(k) : '<span class="chip dim">Free people</span>'}</div><div class="kv"><div><span class="label">People</span><b>${fmtNum(u.n)}</b></div><div><span class="label">Seeking</span><b>${u.mode === 'travel' ? 'A chosen site' : 'Good land'}</b></div></div><div class="sec"><h3>Bloodline</h3><div class="genes">${geneRows(u.genes)}</div></div>`;
      break;
    }
    case 'ship': if (u.fed) { const to = G.kMap.get(u.to); eyebrow = 'Federation merchant ship'; title = 'United Trade Federation'; body = `<p class="note">${u.leg ? 'Sailing back beyond the edge of the world' : 'Coming to trade'}${to ? ' with ' : ''}</p>${to ? `<div class="i-sub">${kChip(to)}</div>` : ''}`; break; }
      eyebrow = u.purpose === 'colony' ? 'Colony ship' : 'Merchant ship'; title = `${k ? esc(k.base) : ''} vessel`; body = `<div class="i-sub">${kChip(k)}</div>${u.cargo ? `<p class="note">Carrying ${fmtNum(u.cargo.n)} colonists to new shores.</p>` : '<p class="note">Carrying goods and ideas between realms.</p>'}`; break;
    case 'caravan': if (u.fed) { const to = G.kMap.get(u.to); eyebrow = 'Federation caravan'; title = 'United Trade Federation'; body = `<p class="note">${u.leg ? 'Heading back beyond the edge of the world' : 'Coming to trade'}${to ? ' with ' : ''}</p>${to ? `<div class="i-sub">${kChip(to)}</div>` : ''}`; break; }
      eyebrow = 'Trade caravan'; title = `${k ? esc(k.base) : ''} caravan`; body = `<div class="i-sub">${kChip(k)}</div>`; break;
    case 'plane': eyebrow = u.bomber ? 'Bomber' : 'Airliner'; title = `${k ? esc(k.base) : ''} aircraft`; body = `<div class="i-sub">${kChip(k)}</div>`; break;
    case 'animal': { const F = ANIMALS[u.line].forms[u.form]; eyebrow = 'Wildlife'; title = F.n; body = `<div class="kv"><div><span class="label">Age</span><b>${Math.floor(u.age / 12)} yrs</b></div><div><span class="label">Form</span><b>${u.form + 1} of 3</b></div></div><p class="note">${u.line === 0 ? 'Herds grow where grass is plentiful and people are few.' : 'Hunts grazers. The hungriest grow bold enough to stalk people.'}</p>`; break; }
    case 'monster': eyebrow = MONSTERS[u.type].n; title = esc(u.name); body = `<span class="label">Vitality</span><div class="bar" style="margin:4px 0 10px"><i style="width:${clamp(u.hp / u.hpMax, 0, 1) * 100}%;background:var(--war)"></i></div><p class="note">${{ dragon: 'Burns what it cannot carry. Only strong cities and later-age armies can bring it down.', kraken: 'Hunts ships and harbors from the deep.', wyrm: 'Swallows travelers whole and undermines buildings.', ufo: 'Abducts people and studies their cities with burning light.', titan: 'Walks through cities as if they were tall grass.' }[u.type]}</p>`; break;
    case 'tornado': eyebrow = 'Storm'; title = 'Tornado'; break;
    default: eyebrow = u.kind; title = u.kind;
  }
  return `<button class="close" data-act="close" aria-label="Close">✕</button><div class="i-eyebrow">${eyebrow}</div><div class="i-title">${title}</div>${body}
  <div class="actions"><button class="act" data-act="follow">${UI.follow && UI.follow.id === u.id ? 'Following' : 'Follow'}</button></div>`;
}
/* ---------- inspector with tracking tabs ---------- */
function curView() { return UI.active >= 0 ? UI.tabs[UI.active] : R.sel; }
function viewTarget(v) {
  if (!v) return null;
  if (v.type === 'settlement') return G.sMap.get(v.id);
  if (v.type === 'kingdom') return G.kMap.get(v.id);
  return G.uMap.get(v.id) || findPerson(v.id);
}
function viewHTML(v) {
  if (!v) return '';
  if (v.type === 'settlement') { const s = G.sMap.get(v.id); return s ? inspSettlement(s) : ''; }
  if (v.type === 'kingdom') { const k = G.kMap.get(v.id); return k ? inspKingdom(k) : ''; }
  const u = viewTarget(v);
  if (u && (!u.dead || u.kind === 'person')) return inspUnit(u);
  return `<button class="close" data-act="close">✕</button><div class="i-eyebrow">Gone</div><div class="i-title">Lost to history</div><p class="note">This one is no more.</p>`;
}
function tabLabel(v) {
  const t = viewTarget(v);
  if (!t) return '—';
  if (v.type === 'kingdom') return (t.alive ? '' : '✝ ') + t.base;
  if (v.type === 'settlement') return t.name;
  if (t.kind === 'person') return (t.dead ? '✝ ' : '') + t.name;
  if (t.kind === 'creature') return CREATURES[t.type].n;
  return t.name || t.kind;
}
const isTracked = v => v && UI.tabs.some(t => t.type === v.type && t.id === v.id);
function track(v) {
  if (!v || isTracked(v)) return;
  if (UI.tabs.length >= 8) UI.tabs.shift();
  UI.tabs.push({ type: v.type, id: v.id });
  const t = viewTarget(v); if (t && t.kind === 'person') t.fav = true;
  UI.active = UI.tabs.length - 1;
}
function untrack(i) {
  UI.tabs.splice(i, 1);
  if (UI.active === i) UI.active = R.sel ? -1 : (UI.tabs.length ? Math.min(i, UI.tabs.length - 1) : -1);
  else if (UI.active > i) UI.active--;
}
function renderInspector() {
  const el = $('#insp');
  if (document.activeElement && document.activeElement.id === 'addTrait') return;
  if (UI.active >= UI.tabs.length) UI.active = -1;
  if (UI.active === -1 && !R.sel && UI.tabs.length) UI.active = 0;
  const v = UI.inspHidden && !R.sel ? null : curView();
  const body = UI.multi.length >= 2 && UI.active === -1 && !UI.inspHidden ? multiHTML() : viewHTML(v);
  let strip = '';
  if (UI.tabs.length) {
    strip = `<div class="itabs" role="tablist">${R.sel && !isTracked(R.sel) ? `<button class="itab${UI.active === -1 ? ' on' : ''}" data-act="tab" data-i="-1">${glyphSVG('lens')} ${esc(tabLabel(R.sel))}</button>` : ''}${UI.tabs.map((t, i) => `<button class="itab${UI.active === i && body ? ' on' : ''}" data-act="tab" data-i="${i}">${glyphSVG(t.type === 'kingdom' ? 'castle' : 'pin')} ${esc(tabLabel(t))}<span class="ix" data-act="untab" data-i="${i}" title="Stop tracking">×</span></button>`).join('')}</div>`;
  }
  $('#mini').style.visibility = body ? 'hidden' : 'visible';
  el.classList.toggle('tucked', !body && !!strip);
  if (!body && !strip) { el.hidden = true; el.innerHTML = ''; return; }
  const key = v ? v.type + v.id : '';
  const st = key === UI.lastViewKey ? el.scrollTop : 0;
  UI.lastViewKey = key;
  const bk = UI.back.length && body ? UI.back[UI.back.length - 1] : null;
  const back = bk ? `<button class="backbtn" data-act="back">← Back to ${esc(tabLabel(bk))}</button>` : '';
  el.innerHTML = strip + back + body; el.hidden = false; el.scrollTop = st;
  el.style.setProperty('--spine', spineColor(v));
}
// the inspector's left edge takes the colour of the realm the selected thing belongs to
function spineColor(v) {
  if (!v) return '';
  const k = v.type === 'kingdom' ? G.kMap.get(v.id) : v.type === 'settlement' ? (G.sMap.get(v.id) ? G.kMap.get(G.sMap.get(v.id).kid) : null) : v.type === 'unit' ? (G.uMap.get(v.id) ? G.kMap.get(G.uMap.get(v.id).kid) : null) : null;
  return k ? k.css : '';
}
function onInspectorClick(e) {
  const mo = e.target.closest('[data-more]');
  if (mo) { const key = (mo.dataset.k || 'w') + ':' + mo.dataset.more; UI.sagaOpen[key] = !UI.sagaOpen[key]; renderInspector(); return; }
  const pid = e.target.closest('[data-pid]');
  if (pid) { UI.plotSel = UI.plotSel === +pid.dataset.pid ? 0 : +pid.dataset.pid; renderInspector(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'tab') { const i = +b.dataset.i; if (i >= 0 && UI.active === i && !UI.inspHidden) { UI.inspHidden = true; R.sel = null; } else { UI.active = i; UI.inspHidden = false; } renderInspector(); return; }
  if (act === 'untab') { e.stopPropagation(); untrack(+b.dataset.i); renderInspector(); return; }
  if (act === 'track') { const v = curView(); if (isTracked(v)) untrack(UI.tabs.findIndex(t => t.type === v.type && t.id === v.id)); else track(v); renderInspector(); return; }
  if (act === 'history') { const v = curView(); UI.chronTab = v && v.type === 'kingdom' ? 'realms' : 'intrigue'; if (v && v.type === 'kingdom') UI.histSel = v.id; openPanel('chronicle'); return; }
  if (act === 'close') { closeInspector(); return; }
  if (act === 'back') { const v = UI.back.pop(); if (v) selectView(v, true); return; }
  if (act === 'traits') { const cv = curView(); if (cv) openTraitPicker([cv.id]); return; }
  if (act === 'mclear') { UI.multi = []; renderInspector(); return; }
  if (act === 'mtraits') { openTraitPicker(UI.multi.slice()); return; }
  if (act === 'mtrack') { for (const id of UI.multi) track({ type: 'unit', id }); UI.active = -1; renderInspector(); return; }
  if (act === 'mfav') { for (const id of UI.multi) { const u = G.uMap.get(id); if (u) u.fav = true; } renderInspector(); return; }
  if (act === 'marm') { for (const id of UI.multi) { const u = G.uMap.get(id); if (u && !u.dead) { const k = G.kMap.get(u.kid); if (u.job !== 'leader') u.job = 'warrior'; equip(u, k ? k.era : 0, true); } } renderInspector(); return; }
  if (act === 'msmite') { for (const id of UI.multi) { const u = G.uMap.get(id); if (u && !u.dead) { fxBolt(u.x, u.y); killPerson(u, 'struck down by the heavens'); } } UI.multi = []; renderInspector(); return; }
  if (act === 'kingdom' || act === 'unit' || act === 'city') { const cv = curView(); if (cv && !(cv.type === (act === 'city' ? 'settlement' : act) && cv.id === +b.dataset.id)) { UI.back.push({ type: cv.type, id: cv.id }); if (UI.back.length > 30) UI.back.shift(); } }
  if (act === 'kingdom') { const k = G.kMap.get(+b.dataset.id); if (k && k.alive) focusOn(k.cx + 0.5, k.cy + 0.5); selectView({ type: 'kingdom', id: +b.dataset.id }, true); }
  else if (act === 'goto') focusOn(+b.dataset.x + 0.5, +b.dataset.y + 0.5, 12);
  else if (act === 'unit') { const u = findPerson(+b.dataset.id) || G.uMap.get(+b.dataset.id); if (u) { if (!u.dead && u.st !== 'aboard') focusOn(u.x, u.y, Math.max(R.cam.z, 14)); selectView({ type: 'unit', id: u.id }, true); $('#insp').scrollTop = 0; } else uiNote('That villager has faded from memory.'); }
  else if (act === 'city') { const s = G.sMap.get(+b.dataset.id); if (s) { focusOn(s.x + 0.5, s.y + 0.5, Math.max(R.cam.z, 10)); selectView({ type: 'settlement', id: s.id }, true); } }
  else if (act === 'untrait' || act === 'fav' || act === 'crown' || act === 'arm' || act === 'smite') {
    const cv = curView();
    const u = cv && viewTarget(cv); if (!u || u.kind === undefined) return;
    if (act === 'fav') { u.fav = !u.fav; renderInspector(); return; }
    if (u.dead) return;
    if (act === 'untrait') { const t = b.dataset.t; removeTrait(u, t); if (u.kind === 'person') { keepAlive(u); story(u, '✨', `The gods took away their ${traitInfo(t).n.toLowerCase()} nature.`); } }
    else if (act === 'crown') { const k = G.kMap.get(u.kid); if (k) { const old = k.ruler ? rulerTitle(k) : ''; crown(k, u, false); logEvent('ruler', `By divine will, ${esc(u.name)} was crowned, ending the reign of ${esc(old)}. ${esc(rulerTitle(k))} now rules ${kSpan(k)}.`, u.x, u.y, true); } }
    else if (act === 'arm') { const k = G.kMap.get(u.kid); if (u.kind === 'person') { if (u.job !== 'leader') u.job = 'warrior'; equip(u, k ? k.era : 0, true); } }
    else if (act === 'smite') { fxBolt(u.x, u.y); if (u.kind === 'person') killPerson(u, 'struck down by the heavens'); else if (u.kind === 'creature') killCreature(u, 'the heavens'); else if (u.kind === 'monster') damageMonster(u, 99999, 'the heavens'); }
    renderInspector();
  }
  else if (act === 'follow') { const cv = curView(); if (UI.follow && cv && UI.follow.id === cv.id) UI.follow = null; else if (cv) { UI.follow = { type: cv.type, id: cv.id }; R.cam.z = Math.max(R.cam.z, 12); } renderInspector(); }
}

/* ---------- leaderboard & top bar ---------- */
function renderBoard() {
  const list = G.kingdoms.slice().sort((a, b) => b.pop - a.pop).slice(0, 10);
  $('#boardList').innerHTML = list.length ? list.map(k => `<button class="krow" data-id="${k.id}"><i class="sw" style="background:${k.css}"></i><span class="nm">${esc(kName(k))}${k.wars.size ? '<span class="war-dot" title="At war">⚔</span>' : ''}<small>${ERAS[k.era].n} · ${GOVS[k.gov].n}</small></span><span class="pp">${fmtNum(k.pop)}<small>${k.sids.length} ${k.sids.length === 1 ? 'city' : 'cities'}</small></span></button>`).join('')
    : G.extinct ? `<p class="empty">No one is left. The world belongs to the animals now.</p>`
    : G.mode === 'couple' ? `<p class="empty">No realm yet. Your two founders are still wandering, looking for a place to light the first fire.</p>`
    : `<p class="empty">No realms yet. Pick a people from the <b>Peoples</b> tab and drop them on good land, or press <b>Seed Peoples</b>.</p>`;
}
function updateTopBar() {
  $('#year').textContent = 'Year ' + year().toLocaleString('en-US');
  $('#age').textContent = G.kingdoms.length ? `World frontier: ${ERAS[G.curTopEra || 0].n}` : 'Before history';
  $('#stPop').textContent = fmtNum(G.worldPop);
  $('#stK').textContent = G.kingdoms.length;
  $('#stS').textContent = G.settlements.length;
  const living = new Set(G.settlements.map(s => s.lin));
  $('#stL').textContent = living.size;
  const o = $('#omen');
  if (G.omen) { o.classList.add('on'); o.innerHTML = `${G.omen.icon} ${esc(G.omen.n)} <span class="mono" style="color:var(--muted)">${G.omen.t}y</span>`; o.title = G.omen.d; }
  else o.classList.remove('on');
}
function updateHover() {
  const m = R.mouse; const el = $('#hover');
  if (!m.in) { el.style.opacity = 0; return; }
  const tx = Math.floor(m.wx), ty = Math.floor(m.wy);
  if (!inb(tx, ty)) { el.style.opacity = 0; return; }
  const i = idx(tx, ty);
  let t = BIOMES[G.tile[i]].n;
  if (G.scar[i]) t = SCAR_NAMES[G.scar[i]];
  else if (G.farm[i]) t = 'Farmland';
  if (G.river[i] && !isWaterT(G.tile[i])) t += ' · River';
  if (G.fire[i]) t += ' · Burning';
  let own = '';
  const s = G.sMap.get(G.ownS[i]);
  if (s) { const k = G.kMap.get(s.kid); own = ` · <b>${esc(s.name)}</b> (${TIERS[s.tier]}, ${fmtNum(s.pop)})${k ? ' · ' + esc(kName(k)) : ''}`; }
  el.innerHTML = `<b>${t}</b>${own}`; el.style.opacity = 1;
}

/* ---------- panels ---------- */
function openPanel(name) {
  if (name === 'new') { showTitle(true); return; }
  UI.modal = name;
  $('#modal').hidden = false;
  renderPanel(true);
}
function closePanel() { UI.modal = null; $('#modal').hidden = true; }
function renderPanel(first) {
  const body = $('#sheetBody'), tools = $('#sheetTools');
  const st = body.scrollTop;
  switch (UI.modal) {
    case 'chronicle': {
      $('#sheetTitle').textContent = 'Chronicle';
      const t = UI.chronTab || 'events';
      tools.innerHTML = `<div class="ctabs" role="tablist">${CHRON_TABS.map(([id, n]) => `<button role="tab" data-ct="${id}" class="${id === t ? 'on' : ''}" aria-selected="${id === t}">${n}</button>`).join('')}</div>`;
      body.innerHTML = t === 'realms' ? renderRealmHistory() : t === 'intrigue' ? renderIntrigue() : t === 'legends' ? renderLegends() : t === 'artifacts' ? renderArtifacts() : t === 'saga' ? renderWorldSaga() : renderChronicle();
      break;
    }
    case 'almanac': $('#sheetTitle').textContent = 'Almanac of the World'; tools.innerHTML = ''; body.innerHTML = renderAlmanac(); drawCharts(); break;
    case 'lineage': $('#sheetTitle').textContent = 'Tree of Peoples'; tools.innerHTML = ''; body.innerHTML = renderLineage(); break;
    case 'news': $('#sheetTitle').textContent = 'The World Herald'; tools.innerHTML = newsTools(); body.innerHTML = renderNews(); break;
    case 'family': $('#sheetTitle').textContent = 'Ancestry'; tools.innerHTML = ''; body.innerHTML = renderFamily(); break;
    case 'atlas': $('#sheetTitle').textContent = 'Atlas of Worlds'; tools.innerHTML = ''; body.innerHTML = renderAtlas(); break;
    case 'market': $('#sheetTitle').textContent = 'The trade board'; tools.innerHTML = ''; body.innerHTML = renderTradeBoard(); break;
    case 'laws': if (!first) return; $('#sheetTitle').textContent = 'World Rules'; tools.innerHTML = ''; body.innerHTML = renderLaws(); bindLaws(); break;
  }
  if (!first) body.scrollTop = st;
}
const CHRON_TABS = [['events', 'Events'], ['realms', 'Realms'], ['intrigue', 'Intrigue'], ['legends', 'Legends'], ['artifacts', 'Artifacts & books'], ['saga', 'World Saga']];
const ANNAL_ICON = { found: '🏕️', city: '🏘️', ruler: '👑', fall: '🏚️', plague: '🦠', famine: '🌾', rebel: '✊', war: '⚔️', peace: '🕊️', era: '📜', dark: '🌑', wonder: '🏛️', great: '⭐', ascend: '✨', plot: '🕯️', crime: '⚖️', art: '🏺', betrayal: '🐍', coup: '🗡️', capture: '🚩', loss: '🔥', life: '🎭', disaster: '🌋', gold: '🪙', invent: '💡', book: '📖' };
const realmLink = k => k ? `<button class="linkish" data-hk="${k.id}" style="color:${k.css}">${esc(kName(k))}</button>` : '';
function renderRealmHistory() {
  const all = [...G.kMap.values()];
  if (!all.length) return '<p class="empty">No realm has risen yet.</p>';
  const living = all.filter(k => k.alive).sort((a, b) => b.pop - a.pop);
  const gone = all.filter(k => !k.alive).sort((a, b) => (b.fell || b.ascended || 0) - (a.fell || a.ascended || 0));
  let k = G.kMap.get(UI.histSel);
  if (!k) { k = living[0] || gone[0]; UI.histSel = k.id; }
  const row = x => `<button class="hrow${x === k ? ' on' : ''}" data-hk="${x.id}"><i class="sw" style="background:${x.css}"></i><span>${x.alive ? '' : x.ascended ? '✨ ' : '✝ '}${esc(kName(x))}<small>${x.founded}–${x.alive ? 'now' : (x.fell || x.ascended)} · peak ${fmtNum(x.peakPop)}</small></span></button>`;
  const an = (k.annals || []);
  const wl = (k.warLog || []).slice().reverse();
  return `<div class="hist">
    <div class="hlist">${living.length ? `<div class="label">Standing · ${living.length}</div>${living.map(row).join('')}` : ''}${gone.length ? `<div class="label" style="margin-top:10px">Fallen &amp; departed · ${gone.length}</div>${gone.slice(0, 120).map(row).join('')}` : ''}</div>
    <div class="hdetail">
      <h2 class="h" style="margin-top:0;color:${k.css}">${esc(kName(k))}</h2>
      ${k.motto ? `<div class="motto">“${esc(k.motto)}”</div>` : ''}
      <div class="saga">${sagaHTML(realmSaga(k), k)}</div>
      <div class="hcols">
        <div><h3 class="h3">Line of rulers · ${(k.rulerLog || []).length}</h3>${rulersHTML(k) || '<p class="note">No ruler has been crowned.</p>'}</div>
        <div><h3 class="h3">Wars · ${wl.length}</h3>${wl.length ? `<ol class="rulers">${wl.map(w => { const e = G.kMap.get(w.enemy); return `<li>${e ? realmLink(e) : `<b>${esc(w.ename)}</b>`}<span class="note"> ${w.y0}–${w.y1 || 'now'} · ${w.attacker ? 'attacked' : 'defended'} · took ${w.gained}, lost ${w.lost}${w.y1 ? (w.gained > w.lost ? ' · victory' : w.lost > w.gained ? ' · defeat' : ' · stalemate') : ''}</span></li>`; }).join('')}</ol>` : '<p class="note">Never went to war.</p>'}</div>
      </div>
      <h3 class="h3">Annals · ${an.length} entries</h3>
      <ol class="story annals">${an.map(e => `<li><span class="sy">${e.y}</span><span class="si">${sym(ANNAL_ICON[e.k] || '•')}</span><span class="st">${tx(e.t)}</span></li>`).join('') || '<li class="note">Nothing recorded yet.</li>'}</ol>
      <div class="actions"><button class="act" data-hk-open="${k.id}">Open in the inspector</button></div>
    </div></div>`;
}
const PLOT_STATUS = { brewing: ['Brewing', 'gold'], exposed: ['Exposed', 'bad'], struck: ['Succeeded', 'gold'], failed: ['Failed', 'bad'], fizzled: ['Came to nothing', 'dim'] };
const PLOT_TYPE = { coup: 'Coup', assassination: 'Assassination', secession: 'Secession', treachery: 'Treachery' };
function renderIntrigue() {
  if (!G.plots.length) return `<p class="empty">No conspiracies yet. ${G.laws.plots === false ? 'Intrigue is switched off in World Rules.' : 'Give it time. Courts get restless, especially under cruel or greedy rulers.'}</p>`;
  const f = UI.plotFilter || 'all';
  const list = G.plots.filter(p => f === 'all' || p.status === f || (f === 'done' && p.status !== 'brewing')).slice().reverse().slice(0, 150);
  const counts = {}; for (const p of G.plots) counts[p.status] = (counts[p.status] || 0) + 1;
  return `<p class="note" style="margin-top:0">Plots unfold over years: whispers, recruits, informants, preparations, and finally the appointed night. Click any plot to read its full story.</p>
  <div class="filters" id="plotF">${[['all', 'All'], ['brewing', 'Brewing'], ['struck', 'Succeeded'], ['failed', 'Failed'], ['exposed', 'Exposed'], ['fizzled', 'Fizzled']].map(([id, n]) => `<button data-pf="${id}" class="${id === f ? 'on' : ''}">${n}${id !== 'all' && counts[id] ? ' · ' + counts[id] : ''}</button>`).join('')}</div>
  <div class="plots">${list.map(plotHTML).join('')}</div>`;
}
function renderLegends() {
  const seen = new Set(); const rows = [];
  const score = p => (p.great ? 50 : 0) + (p.nick ? 20 : 0) + (p.kills || 0) * 2 + (p.kids || 0) + (p.arts ? p.arts.length * 10 : 0) + (p.story ? p.story.length * 0.2 : 0) + (p.fav ? 30 : 0);
  for (const u of G.units) if (u.kind === 'person' && !u.dead && (u.notable || u.fav || u.nick || u.great)) { rows.push(u); seen.add(u.id); }
  for (const u of G.legends.values()) if (!seen.has(u.id)) { rows.push(u); seen.add(u.id); }
  if (!rows.length) return '<p class="empty">No legends yet. Heroes, villains, rulers and artisans will be remembered here.</p>';
  const f = UI.legFilter || 'all';
  const list = rows.filter(p => f === 'all' || (f === 'alive' ? !p.dead : p.dead)).sort((a, b) => score(b) - score(a)).slice(0, 200);
  return `<div class="filters" id="legF">${[['all', 'Everyone'], ['alive', 'Living'], ['dead', 'Remembered dead']].map(([id, n]) => `<button data-lf="${id}" class="${id === f ? 'on' : ''}">${n}</button>`).join('')}</div>
  <p class="note">Why each of them is remembered, and their story as the world tells it. Click a name to open their full life.</p>
  <div class="legends">${list.map(p => {
    const k = G.kMap.get(p.kid); const open = UI.legOpen === p.id;
    return `<div class="leg${p.dead ? ' gone' : ''}${open ? ' open' : ''}"><span class="dot" style="background:${G.lineages[p.lin] ? G.lineages[p.lin].css : '#999'}"></span><span>
      <button class="linkish" data-act="unit" data-id="${p.id}">${p.dead ? '✝ ' : ''}${esc(fullName(p))}</button>${p.great ? ` <span style="color:var(--gold)">${esc(p.great)}</span>` : ''}
      <small>${p.dead ? `${p.born}–${p.diedY} · ${tx(p.cause || '')}` : `${JOBS[p.job] || p.job}, age ${ageY(p)}${k ? ' · ' + esc(kName(k)) : ''}`}</small>
      <span class="why">${legendReasons(p).slice(0, 4).map(r => `<em>${esc(r)}</em>`).join('')}</span>
      ${open ? `<p class="bio">${tx(legendBio(p))}</p>` : ''}
      <button class="more" data-legopen="${p.id}">${open ? 'hide their story ▾' : 'read their story ▸'}</button></span></div>`;
  }).join('')}</div>`;
}
function renderArtifacts() {
  const books = (G.books || []).slice().reverse();
  const inv = (G.inventions || []).filter(v => !v.copy).slice().reverse();
  const t = UI.artTab || 'art';
  const tabs = `<div class="filters" style="margin-bottom:10px">${[['art', `Artifacts · ${G.artifacts.length}`], ['books', `Books · ${books.length}`], ['inv', `Inventions · ${inv.length}`]].map(([id, n]) => `<button data-at="${id}" class="${t === id ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  if (t === 'books') return tabs + (books.length ? `<p class="note" style="margin-top:0">Influential villagers leave writings behind. Fame isn't the same as wisdom: some books teach well, some mislead. Each generation they are copied, mistranslated or lost.</p><div class="arts">${books.slice(0, 150).map(b => `<div class="art${b.lost ? ' lostbook' : ''}"><b>📖 "${esc(b.title)}"</b><p class="note" style="margin:2px 0 6px">By ${tx(b.aname)} · ${b.y} · ${b.lost ? 'lost' : `${b.copies} cop${b.copies === 1 ? 'y' : 'ies'}`} · ${b.quality > 0.6 ? 'genuinely wise' : b.quality > 0.4 ? 'useful' : 'mostly nonsense'}${b.title !== b.orig ? ` · originally "${esc(b.orig)}"` : ''}</p><ol class="story">${b.hist.map(h => `<li><span class="sy">${h.y}</span><span class="si">•</span><span class="st">${tx(h.t)}</span></li>`).join('')}</ol></div>`).join('')}</div>` : '<p class="empty">No books yet. When a realm learns to write, its respected elders start leaving their knowledge behind.</p>');
  if (t === 'inv') return tabs + (inv.length ? `<div class="arts">${inv.slice(0, 150).map(v => { const k = G.kMap.get(v.kid); return `<div class="art"><b>💡 ${esc(cap(v.name))}</b><p class="note" style="margin:2px 0 6px">${k ? esc(kName(k)) + ' · ' : ''}used by ${fmtNum(v.users)} · ${esc(INVENTION_LINES[v.line].bonus)}</p><ol class="story">${v.hist.map(h => `<li><span class="sy">${h.y}</span><span class="si">•</span><span class="st">${tx(h.t)}</span></li>`).join('')}</ol></div>`; }).join('')}</div>` : '<p class="empty">Nothing useful has been invented yet. Plenty of useless things, though.</p>');
  return tabs + renderArtifactsOnly();
}
function renderArtifactsOnly() {
  if (!G.artifacts.length) return '<p class="empty">No artifacts yet. Every so often a villager is seized by a fit of inspiration and makes something extraordinary.</p>';
  return `<div class="arts">${G.artifacts.slice().reverse().slice(0, 150).map(a => { const o = findPerson(a.owner); return `<div class="art"><b>🏺 ${esc(a.name)}</b><p class="note" style="margin:2px 0 6px">${tx(a.desc)} Made in Year ${a.y} by ${esc(a.makerName)} in ${esc(a.city)}.</p>
    <div class="label">${a.lost ? 'Lost' : 'Held by'}</div>${a.lost ? '<p class="note" style="margin:0">Somewhere in the earth, waiting.</p>' : o ? personRow(o) : `<p class="note" style="margin:0">${esc(a.ownerName)}</p>`}
    <ol class="story">${a.hist.map(h => `<li><span class="sy">${h.y}</span><span class="si">•</span><span class="st">${tx(h.t)}</span></li>`).join('')}</ol></div>`; }).join('')}</div>`;
}
function renderWorldSaga() {
  const P = worldSaga();
  const ks = [...G.kMap.values()].sort((a, b) => a.founded - b.founded);
  return `<div class="saga big">${sagaHTML(P, null)}</div>
  ${ks.length ? `<h3 class="h3">Every realm, in order of founding</h3><div class="timeline">${ks.map(k => { const y0 = k.founded, y1 = k.alive ? year() : (k.fell || k.ascended || year()); const span = Math.max(1, year() - (ks[0].founded)); return `<button class="tl" data-hk="${k.id}" title="${esc(kName(k))} · ${y0}–${k.alive ? 'now' : y1}"><span class="tn">${esc(kName(k))}</span><span class="tb"><i style="left:${(y0 - ks[0].founded) / span * 100}%;width:${Math.max(0.6, (y1 - y0) / span * 100)}%;background:${k.css}${k.alive ? '' : ';opacity:.55'}"></i></span></button>`; }).join('')}</div>` : ''}`;
}
function renderChronicle() {
  const cats = ['all', 'war', 'peace', 'plot', 'life', 'crime', 'art', 'era', 'evo', 'ruler', 'rebel', 'faith', 'disaster', 'plague', 'monster', 'wonder', 'great', 'found', 'fall', 'ascend', 'omen', 'god'];
  const f = UI.chronFilter;
  const evs = [];
  for (let i = G.events.length - 1; i >= 0 && evs.length < 400; i--) {
    const e = G.events[i];
    if (f === 'all' || e.cat === f || (f === 'found' && e.cat === 'colony')) evs.push(e);
  }
  return `<div class="filters" id="chronF">${cats.map(c => `<button data-f="${c}" class="${c === f ? 'on' : ''}">${c === 'all' ? 'Everything' : EVENT_CATS[c].n}</button>`).join('')}</div>
  <div class="chron">${evs.length ? evs.map((e, n) => `<button class="ev" data-i="${n}" data-x="${e.x}" data-y="${e.y2}"><span class="y">${e.y.toLocaleString('en-US')}</span><span>${sym(EVENT_CATS[e.cat] ? EVENT_CATS[e.cat].icon : '')}</span><span>${linkify(e.html)}</span></button>`).join('') : '<p class="empty">Nothing has happened yet. History begins when the first people settle.</p>'}</div>`;
}
function renderAlmanac() {
  const living = new Set(G.settlements.map(s => s.lin)).size;
  const fallen = G.stats.fallen;
  const v = G.stats.verdicts || {};
  const trials = Object.entries(v).filter(([key]) => key !== 'wrongful' && key !== 'none').reduce((n, [, c]) => n + c, 0);
  const ledger = [
    ['People', [['Alive today', fmtNum(G.worldPop)], ['At the peak', fmtNum(G.stats.peakPop)], ['Peoples still living', living], ['New species', G.stats.species]]],
    ['Realms', [['Standing', G.kingdoms.length], ['Fallen', fallen], ['Settlements', G.settlements.length], ['Faiths', G.religions.length]]],
    ['Strife', [['Wars declared', G.stats.wars], ['Battles', G.stats.battles], ['Trials held', fmtNum(trials)], ['Atomic strikes', G.stats.nukes]]],
    ['Delving and trade', [['Tunnels dug', fmtNum(G.ugTunnels || 0)], ['Mines run dry', G.depleted || 0], ['Goods traded', fmtNum(Math.round(G.stats.traded || 0)) + ' coins'], ['Ascended realms', G.stats.ascended]]],
  ];
  const firsts = ERAS.map((e, i) => { const f = G.firsts[i]; return `<div><span>${e.n} ${f ? `· <b style="color:${f.css}">${esc(f.name)}</b>` : '<span style="color:var(--faint)">· not yet reached</span>'}</span><span class="y">${f ? 'Year ' + f.year.toLocaleString('en-US') : ''}</span></div>`; }).join('');
  const wonders = ERAS.map((e, i) => { const w = G.wonders[i]; return w ? `<div><span><b>${esc(w.name)}</b> · ${esc(w.city)}, <span style="color:${w.css}">${esc(w.kname)}</span>${w.destroyed ? ' <span style="color:var(--war)">(destroyed)</span>' : ''}</span><span class="y">Year ${w.year.toLocaleString('en-US')}</span></div>` : ''; }).join('');
  const rank = G.kingdoms.slice().sort((a, b) => b.pop - a.pop).slice(0, 12);
  return `<div class="ledger">${ledger.map(([h, rows]) => `<section><h3>${h}</h3><dl>${rows.map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl></section>`).join('')}</div>
  <div class="grid2">
    <div><h2 class="h">Share of the world's people</h2><div class="chartbox"><canvas id="chShare" aria-label="Share of world population by realm over time"></canvas><i class="xhair" id="xhShare"></i><div class="tip" id="tipShare"></div></div><div class="legend" id="lgShare"></div></div>
    <div><h2 class="h">World population</h2><div class="chartbox"><canvas id="chPop" aria-label="World population over time, logarithmic scale"></canvas><i class="xhair" id="xhPop"></i><div class="tip" id="tipPop"></div></div><p class="note">Logarithmic scale: each gridline is ten times the one below.</p></div>
  </div>
  <div class="grid2">
    <div><h2 class="h">The great realms</h2><div class="scroll-x"><table class="rank"><thead><tr><th>Realm</th><th>Age</th><th style="text-align:right">People</th><th style="text-align:right">Cities</th></tr></thead><tbody>
      ${rank.map(k => `<tr><td><span style="color:${k.css}">■</span> ${esc(kName(k))}</td><td>${ERAS[k.era].s}</td><td class="n">${fmtNum(k.pop)}</td><td class="n">${k.sids.length}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No realms yet.</td></tr>'}
    </tbody></table></div></div>
    <div><h2 class="h">First to each age</h2><div class="list">${firsts}</div></div>
  </div>
  <h2 class="h">Your favorites</h2><div class="plist">${(() => { const f = G.units.filter(u => u.kind === 'person' && u.fav && !u.dead); return f.length ? f.map(personRow).join('') : '<p class="empty">Open anyone\'s profile and mark them as a favorite to follow their life here.</p>'; })()}</div>
  <h2 class="h">Wonders of the world</h2><div class="list">${wonders || '<p class="empty">No wonder has been raised yet. Each age has one great wonder, and only one realm can claim it.</p>'}</div>
  ${G.firsts.asc ? `<h2 class="h">The Ascended</h2><div class="list">${G.firsts.asc.map(a => `<div><span style="color:${a.css}">${esc(a.name)}</span><span class="y">Year ${a.year.toLocaleString('en-US')}</span></div>`).join('')}</div>` : ''}`;
}
function chartCanvas(id) {
  const cv = document.getElementById(id); if (!cv) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { cv, c, w, h };
}
// chart ink comes from the theme so the charts match the panels around them
function chartInk() {
  const cs = getComputedStyle(document.documentElement);
  const v = n => cs.getPropertyValue(n).trim();
  return { surface: v('--ink-0') || '#151a28', text: v('--ink') || '#ece3cc', muted: v('--muted') || '#a4a294', grid: 'rgba(236,227,204,0.08)', accent: v('--gold') || '#d8a443', font: '12px "Alegreya Sans", system-ui, sans-serif' };
}
function drawCharts() {
  const H = G.hist, I = chartInk();
  // share of the world's people: one band per great realm, in the colour it wears on the map
  const A = chartCanvas('chShare');
  if (A) {
    const { c, w, h } = A;
    const pad = { l: 38, r: 8, t: 8, b: 22 };
    const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
    c.font = I.font; c.fillStyle = I.muted;
    if (H.length < 2) { c.fillText('History is still being written. Check back in a few years.', pad.l, h / 2); }
    else {
      const peak = new Map();
      for (const r of H) for (const id in r.k) peak.set(+id, Math.max(peak.get(+id) || 0, r.k[id]));
      const top = [...peak.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(e => e[0]);
      const series = top.map(id => { const k = G.kMap.get(id); return { id, name: k ? kName(k) : 'A fallen realm', col: k ? k.css : '#6b6d7a' }; });
      series.push({ id: -1, name: 'All others', col: '#3d4357' });
      const y0 = H[0].y, y1 = H[H.length - 1].y;
      const X = y => pad.l + (y - y0) / Math.max(1, y1 - y0) * pw;
      const shares = H.map(r => { const tot = r.t || 1; const v = top.map(id => (r.k[id] || 0) / tot); const acc = v.reduce((a, b) => a + b, 0); v.push(Math.max(0, 1 - acc)); return v; });
      c.strokeStyle = I.grid; c.lineWidth = 1;
      for (const g of [0, 0.5, 1]) { const yy = pad.t + ph * (1 - g); c.beginPath(); c.moveTo(pad.l, yy); c.lineTo(pad.l + pw, yy); c.stroke(); c.fillText(Math.round(g * 100) + '%', 2, yy + 4); }
      let base = H.map(() => 0);
      const ends = [];
      series.forEach((s, si) => {
        c.beginPath();
        H.forEach((r, i) => { const yy = pad.t + ph * (1 - (base[i] + shares[i][si])); if (i) c.lineTo(X(r.y), yy); else c.moveTo(X(r.y), yy); });
        for (let i = H.length - 1; i >= 0; i--) c.lineTo(X(H[i].y), pad.t + ph * (1 - base[i]));
        c.closePath(); c.fillStyle = s.col; c.fill();
        // a 2px gap in the panel colour between neighbouring bands
        c.strokeStyle = I.surface; c.lineWidth = 2; c.stroke();
        const L = H.length - 1;
        ends.push({ s, mid: base[L] + shares[L][si] / 2, v: shares[L][si] });
        base = base.map((b, i) => b + shares[i][si]);
      });
      // name the three largest bands where they end, in text ink with a halo
      c.textAlign = 'right'; c.font = '600 12px "Alegreya Sans", system-ui, sans-serif';
      for (const e of ends.filter(e => e.s.id !== -1 && e.v > 0.12).sort((a, b) => b.v - a.v).slice(0, 3)) {
        const yy = pad.t + ph * (1 - e.mid) + 4;
        c.lineWidth = 3; c.strokeStyle = 'rgba(12,15,24,0.75)'; c.strokeText(e.s.name, pad.l + pw - 6, yy);
        c.fillStyle = I.text; c.fillText(e.s.name, pad.l + pw - 6, yy);
      }
      c.textAlign = 'left'; c.font = I.font; c.fillStyle = I.muted;
      xTicks(c, y0, y1, X, pad.t + ph + 15);
      $('#lgShare').innerHTML = series.map(s => `<span><i style="background:${s.col}"></i>${esc(s.name)}</span>`).join('');
      UI.chartData.share = { H, series, shares, X, pad, pw, ph, w };
    }
  }
  // world population, on a log scale so the first campfires and the last cities share one chart
  const B = chartCanvas('chPop');
  if (B) {
    const { c, w, h } = B;
    const pad = { l: 40, r: 10, t: 8, b: 22 };
    const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
    c.font = I.font; c.fillStyle = I.muted;
    if (H.length < 2) { c.fillText('History is still being written. Check back in a few years.', pad.l, h / 2); }
    else {
      const y0 = H[0].y, y1 = H[H.length - 1].y;
      const mx = Math.max(10, ...H.map(r => r.t));
      const top = Math.ceil(Math.log10(mx));
      const Y = v => pad.t + ph * (1 - Math.log10(Math.max(1, v)) / top);
      const X = y => pad.l + (y - y0) / Math.max(1, y1 - y0) * pw;
      c.strokeStyle = I.grid; c.lineWidth = 1;
      for (let e = 0; e <= top; e += top > 6 ? 2 : 1) { const yy = Y(Math.pow(10, e)); c.beginPath(); c.moveTo(pad.l, yy); c.lineTo(pad.l + pw, yy); c.stroke(); c.fillText(['1', '10', '100', '1k', '10k', '100k', '1M', '10M', '100M', '1B', '10B', '100B'][e] || '', 2, yy + 4); }
      c.beginPath(); H.forEach((r, i) => { if (i) c.lineTo(X(r.y), Y(r.t)); else c.moveTo(X(r.y), Y(r.t)); });
      c.lineTo(X(y1), pad.t + ph); c.lineTo(X(y0), pad.t + ph); c.closePath();
      c.fillStyle = 'rgba(216,164,67,0.12)'; c.fill();
      c.beginPath(); H.forEach((r, i) => { if (i) c.lineTo(X(r.y), Y(r.t)); else c.moveTo(X(r.y), Y(r.t)); });
      c.strokeStyle = I.accent; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
      // the present: an 8px marker ringed in the panel colour, labelled with today's count
      const L = H[H.length - 1];
      c.fillStyle = I.surface; c.beginPath(); c.arc(X(L.y), Y(L.t), 6, 0, TAU); c.fill();
      c.fillStyle = I.accent; c.beginPath(); c.arc(X(L.y), Y(L.t), 4, 0, TAU); c.fill();
      c.textAlign = 'right'; c.fillStyle = I.text; c.font = '600 12px "Alegreya Sans", system-ui, sans-serif';
      c.fillText(fmtNum(L.t), X(L.y) - 10, Math.max(pad.t + 12, Y(L.t) - 8));
      c.textAlign = 'left'; c.font = I.font; c.fillStyle = I.muted;
      xTicks(c, y0, y1, X, pad.t + ph + 15);
      UI.chartData.pop = { H, X, Y, pad, pw, ph, w };
    }
  }
}
function xTicks(c, y0, y1, X, ty) {
  const n = 5;
  for (let k = 0; k <= n; k++) {
    const y = Math.round(y0 + (y1 - y0) * k / n);
    c.textAlign = k === 0 ? 'left' : k === n ? 'right' : 'center';
    c.fillText('Year ' + y.toLocaleString('en-US'), X(y), ty);
  }
  c.textAlign = 'left';
}
function chartHover(e) {
  const cv = e.target;
  if (cv.id !== 'chShare' && cv.id !== 'chPop') return;
  const rect = cv.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const share = cv.id === 'chShare';
  const tip = share ? $('#tipShare') : $('#tipPop'), xh = share ? $('#xhShare') : $('#xhPop');
  const D = share ? UI.chartData.share : UI.chartData.pop;
  if (!D || !D.H || D.H.length < 2) return;
  let bi = 0, bd = 1e9;
  D.H.forEach((r, i) => { const d = Math.abs(D.X(r.y) - mx); if (d < bd) { bd = d; bi = i; } });
  const r = D.H[bi];
  let html = `<b>Year ${r.y.toLocaleString('en-US')}</b><br>`;
  if (share) {
    D.series.map((s, si) => [s, D.shares[bi][si]]).filter(([, v]) => v > 0.004).sort((a, b) => b[1] - a[1])
      .forEach(([s, v]) => { html += `<span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${s.col};margin-right:6px"></span>${esc(s.name)}: <b>${(v * 100).toFixed(1)}%</b><br>`; });
  } else html += `<b>${fmtNum(r.t)}</b> people alive`;
  tip.innerHTML = html; tip.style.display = 'block';
  const x = D.X(r.y);
  xh.style.left = x + 'px'; xh.style.display = 'block';
  tip.style.left = Math.min(x + 12, rect.width - tip.offsetWidth - 4) + 'px'; tip.style.top = '10px';
}
function renderLineage() {
  const pops = new Map();
  for (const s of G.settlements) pops.set(s.lin, (pops.get(s.lin) || 0) + s.pop);
  const kids = new Map();
  for (const L of G.lineages) { const p = L.parent; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(L); }
  const node = L => {
    const p = pops.get(L.id) || 0;
    const ch = kids.get(L.id) || [];
    const extinct = p < 1;
    const genes = GENE_KEYS.filter(k => L.parent >= 0 && Math.abs(Math.log(L.genes[k] / G.lineages[L.parent].genes[k])) > 0.15).map(k => `${L.genes[k] > G.lineages[L.parent].genes[k] ? '+' : '−'}${GENE_NAMES[k]}`);
    return `<li><span class="node${extinct ? ' extinct' : ''}"><i class="dot" style="background:${L.css}"></i><span class="nm">${esc(L.name)}</span>
      <span class="meta">${L.parent < 0 ? 'origin' : 'since ' + L.born}${L.origin ? ' · ' + esc(L.origin) : ''} · ${extinct ? 'extinct' : fmtNum(p) + ' living'}</span>
      ${L.muts.map(m => `<span class="chip gold" title="${esc(MUTATIONS[m].d)}">${esc(MUTATIONS[m].n)}</span>`).join('')}
      ${genes.map(g => `<span class="chip dim">${g}</span>`).join('')}</span>
      ${ch.length ? `<ul>${ch.map(node).join('')}</ul>` : ''}</li>`;
  };
  const roots = kids.get(-1) || [];
  for (const u of G.units) if (u.kind === 'person' && !u.dead && u.sid < 0) pops.set(u.lin, (pops.get(u.lin) || 0) + 1);
  const wild = Object.keys(CREATURES).filter(k => CREATURES[k].evo).map(k => {
    const C = CREATURES[k], E = CREATURES[C.evo]; const done = G.evolved && G.evolved[k];
    return `<div><span><b>${esc(C.n)}</b> → ${done ? `<b style="color:var(--gold)">${esc(E.n)}</b>` : `<span style="color:var(--faint)">${esc(E.n)}?</span>`}</span><span class="y">${(G.cbirths && G.cbirths[k]) || 0} / 300 births</span></div>`;
  }).join('');
  return `<p class="note" style="margin-top:0">Every people drifts. Cold, war, plague and plenty push their bloodlines in new directions, and rare mutations appear. When a population drifts far enough from its ancestors, a new species is born.</p>
  <div class="tree">${roots.length ? `<ul>${roots.map(node).join('')}</ul>` : '<p class="empty">No peoples walk this world yet.</p>'}</div>
  <h2 class="h">Wild evolution</h2><div class="list">${wild}</div>`;
}
const LAW_DEFS = [
  {
    sec: 'The world', items: [
      { k: 'sea', n: 'Sea level', d: 'Raise it to drown coasts. Lower it to reveal land bridges.', type: 'range', min: 0.36, max: 0.64, step: 0.01, get: () => G.sea, set: v => setSeaLevel(v), fmt: v => (v - 0.5 >= 0 ? '+' : '') + Math.round((v - 0.5) * 100) },
      { k: 'temp', n: 'Global climate', d: 'Cool it for an ice age. Warm it to melt the poles.', type: 'range', min: -0.3, max: 0.3, step: 0.01, get: () => G.tOff, set: v => setClimate(v), fmt: v => (v >= 0 ? '+' : '') + Math.round(v * 100) },
      { k: 'dayNight', n: 'Sky', d: 'Watch cities light up as they advance.', type: 'select', options: [['auto', 'Day and night'], ['day', 'Always day'], ['night', 'Always night']] },
      { k: 'clouds', n: 'Clouds', d: 'Drifting clouds and their shadows.', type: 'bool' },
    ]
  },
  {
    sec: 'Realms & politics', items: [
      { k: 'wars', n: 'War', d: 'Realms may declare war on each other.', type: 'bool' },
      { k: 'diplomacy', n: 'Diplomacy', d: 'Opinions, trade and treaties between realms.', type: 'bool' },
      { k: 'alliances', n: 'Alliances', d: 'Realms may swear to defend each other.', type: 'bool' },
      { k: 'reputation', n: 'Reputation and creeds', d: 'Each realm has its own idea of peace. Attacking the weak, breaking pacts and atomic weapons make a realm feared; feared realms are shunned, and their neighbours band together against them. Realms sign pacts of peace.', type: 'bool' },
      { k: 'tribute', n: 'Tribute', d: 'A strong realm may demand tribute from a weak one instead of attacking it. The tributary pays every year and is defended by its liege.', type: 'bool' },
      { k: 'rebellion', n: 'Villages can break away', d: 'Unhappy towns may rise up and become realms of their own.', type: 'bool' },
      { k: 'civilWar', n: 'Succession wars', d: 'A disputed throne can tear a large realm in two.', type: 'bool' },
      { k: 'plots', n: 'Coups & assassinations', d: 'Conspiracies against rulers that unfold over years.', type: 'bool' },
      { k: 'secession', n: 'Secession plots', d: 'Mayors may scheme to free their town from the crown.', type: 'bool' },
      { k: 'treachery', n: 'Treachery between allies', d: 'Ambitious rulers may stab an ally in the back.', type: 'bool' },
      { k: 'elections', n: 'Election campaigns', d: 'Elected realms hold campaigns where candidates sway voters, sometimes wildly.', type: 'bool' },
      { k: 'wealthGap', n: 'Greedy rulers take', d: 'How much a greedy monarch and their court skim from the people.', type: 'range', min: 0, max: 2, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'expansion', n: 'Expansion', d: 'Towns send out settlers to found new villages.', type: 'bool' },
      { k: 'colonies', n: 'Colony ships', d: 'Coastal realms may settle lands across the sea.', type: 'bool' },
      { k: 'borderWars', n: 'Border disputes', d: 'Realms quarrel, and fight, over hunting grounds, forests and gold veins.', type: 'bool' },
      { k: 'aging', n: 'Mortal rulers', d: 'Rulers grow old and die.', type: 'bool' },
      { k: 'nukes', n: 'Atomic weapons', d: 'Atomic Age realms may use them in war.', type: 'bool' },
      { k: 'machines', n: 'Machine uprisings', d: 'Artificial minds may rebel against their makers.', type: 'bool' },
      { k: 'ascension', n: 'Ascension', d: 'Realms that learn everything leave the world 25 years later. Off: they stay, and the world plays on.', type: 'bool' },
      { k: 'techSpeed', n: 'Pace of discovery', d: 'How fast realms climb through the ages.', type: 'range', min: 0.25, max: 5, step: 0.25, fmt: v => v.toFixed(2) + '×' },
    ]
  },
  {
    sec: 'People & society', items: [
      { k: 'names', n: 'Names', d: 'Invented names, Earth names (American and from around the world), or a mix.', type: 'select', options: [['mixed', 'A mix of both'], ['earthly', 'Mostly Earth names'], ['fantasy', 'Invented names only']] },
      { k: 'birthRate', n: 'Birth rate', d: 'How often couples have children.', type: 'range', min: 0.2, max: 3, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'lifespan', n: 'Lifespans', d: 'How long villagers live (applies to newborns and changes as people age).', type: 'range', min: 0.5, max: 2, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'popCap', n: 'World population limit', d: 'Births slow as the world nears this many people. Lower it if the game runs slowly.', type: 'range', min: 500, max: 8000, step: 250, fmt: v => fmtNum(v) },
      { k: 'romance', n: 'Romance', d: 'Villagers form crushes and fall in love on their own.', type: 'bool' },
      { k: 'anyLove', n: 'Love between anyone', d: 'Same-sex couples can form (and adopt orphans).', type: 'bool' },
      { k: 'arranged', n: 'Arranged matches', d: 'Families sometimes pair off the shy and the lonely.', type: 'bool' },
      { k: 'infidelity', n: 'Infidelity', d: 'Unhappy or insecure partners may stray.', type: 'bool' },
      { k: 'infidelityRate', n: 'How often they stray', d: '', type: 'range', min: 0, max: 3, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'socialPace', n: 'Social life', d: 'How quickly friendships, feuds and romances develop.', type: 'range', min: 0.3, max: 2.5, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'cooperation', n: 'Neighbors help each other', d: 'Villagers ask each other for help and organize hunts, barn raisings and militias.', type: 'bool' },
      { k: 'crime', n: 'Crime', d: 'Theft, murder and the trials that follow.', type: 'bool' },
      { k: 'crimeRate', n: 'Crime rate', d: 'How readily unhappy, hungry or unequal towns turn to crime.', type: 'range', min: 0, max: 3, step: 0.25, fmt: v => v.toFixed(2) + '×' },
      { k: 'prisons', n: 'Prisons', d: 'Towns can lock up convicts instead of fining or exiling them.', type: 'bool' },
      { k: 'outlaws', n: 'Outlaws', d: 'Exiles and runaways band together and found hideouts in the wilds.', type: 'bool' },
      { k: 'justice', n: 'Justice', d: 'How harshly rulers punish crime.', type: 'select', options: [['lenient', 'Lenient'], ['normal', 'Depends on the realm'], ['harsh', 'Harsh']] },
      { k: 'violence', n: 'Deadly brawls', d: 'How often fistfights end in a death.', type: 'range', min: 0, max: 3, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'breakdowns', n: 'Breakdowns', d: 'Miserable villagers may sulk, throw tantrums or go berserk.', type: 'bool' },
      { k: 'mayors', n: 'Mayors & captains', d: 'Towns choose leaders of their own.', type: 'bool' },
      { k: 'migrants', n: 'Migrants', d: 'Small bands of wanderers join young villages.', type: 'bool' },
      { k: 'strangers', n: 'Lone strangers (two-villager worlds)', d: 'A stranger wanders in when someone has nobody left to marry.', type: 'bool' },
    ]
  },
  {
    sec: 'Growth & knowledge', items: [
      { k: 'learning', n: 'Learning from experience', d: 'Villagers start knowing nothing and learn by doing.', type: 'bool' },
      { k: 'teaching', n: 'Teaching', d: 'Skilled villagers teach crafts, lessons and traits to others.', type: 'bool' },
      { k: 'teachPace', n: 'Pace of teaching', d: '', type: 'range', min: 0.2, max: 3, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'traitPace', n: 'Pace of trait growth', d: 'How fast villagers earn traits from their work and lives.', type: 'range', min: 0.2, max: 4, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'inherit', n: 'Traits passed to children', d: 'How often children are born with their parents\' traits.', type: 'range', min: 0, max: 2, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'skillPace', n: 'Pace of skill', d: 'How quickly villagers get better at their work.', type: 'range', min: 0.2, max: 4, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'books', n: 'Books & scribes', d: 'Influential villagers leave writings that later generations learn from, or lose.', type: 'bool' },
      { k: 'inventions', n: 'Inventions', d: 'Villagers invent things. The popular ones spread and get improved.', type: 'bool' },
      { k: 'artifacts', n: 'Artifacts', d: 'How often inspired villagers craft legendary items.', type: 'range', min: 0, max: 4, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'gold', n: 'Gold & money', d: 'Villagers discover gold, decide it has value, and mine it from veins.', type: 'bool' },
      { k: 'finite', n: 'Finite resources', d: 'Forests can be cut down and mines run dry. Off: the land never runs out.', type: 'bool' },
      { k: 'richness', n: 'Mineral wealth', d: 'How much copper, iron, coal, gold, silver and gems lie in the hills. Applies to new worlds.', type: 'range', min: 0.25, max: 3, step: 0.25, fmt: v => v.toFixed(2) + '×' },
      { k: 'crafts', n: 'Crafts', d: 'Artisans turn timber, stone and metal into tools, arms and jewelry.', type: 'bool' },
      { k: 'federation', n: 'Trade Federation', d: 'Merchants from beyond the edge of the world buy and sell goods for gold, post what everyone wants on a trade board, hire out sellswords, and refuse to deal with aggressors.', type: 'bool' },
      { k: 'underground', n: 'Delving', d: 'Miners tunnel into the rock below, following seams, breaking into caverns and carving halls.', type: 'bool' },
      { k: 'expeditions', n: 'Expeditions', d: 'Hunters, woodcutters and miners travel beyond the borders for resources.', type: 'bool' },
      { k: 'setbacks', n: 'Disasters cost knowledge', d: 'Fires, floods and plagues can erase what a town had learned.', type: 'bool' },
    ]
  },
  {
    sec: 'Nature & beasts', items: [
      { k: 'disasters', n: 'Natural disasters', d: 'Earthquakes, eruptions, storms, wildfires, meteors.', type: 'range', min: 0, max: 2, step: 0.1, fmt: v => v.toFixed(1) + '×' },
      { k: 'plagues', n: 'Natural plagues', d: 'Outbreaks that travel between cities.', type: 'bool' },
      { k: 'monsters', n: 'Monsters', d: 'Dragons, krakens, wyrms, titans and visitors.', type: 'bool' },
      { k: 'omens', n: 'Celestial omens', d: 'Comets, eclipses and auroras that sway the world.', type: 'bool' },
      { k: 'evolution', n: 'Evolution', d: 'Bloodlines drift, mutate and split into new species.', type: 'bool' },
      { k: 'evoSpeed', n: 'Pace of evolution', d: 'How quickly peoples and beasts change.', type: 'range', min: 0.25, max: 5, step: 0.25, fmt: v => v.toFixed(2) + '×' },
    ]
  }
];
// one-click starting points for the rules
const LAW_PRESETS = {
  classic: { n: 'Classic', d: 'The default world.', v: {} },
  gentle: { n: 'Gentle', d: 'Few wars, kind people, rare disasters.', v: { wars: true, plots: false, treachery: false, violence: 0.2, crime: false, justice: 'lenient', disasters: 0.2, infidelityRate: 0.3, breakdowns: false, birthRate: 1.2, monsters: false, borderWars: false } },
  drama: { n: 'Soap opera', d: 'Love, betrayal, scandal and feuds everywhere.', v: { socialPace: 1.8, infidelityRate: 2.5, plots: true, treachery: true, secession: true, violence: 1.2, breakdowns: true, elections: true } },
  brutal: { n: 'Brutal', d: 'Harsh rulers, constant war, frequent catastrophe.', v: { justice: 'harsh', violence: 2.5, disasters: 1.6, wealthGap: 2, monsters: true, borderWars: true, treachery: true, plots: true } },
  scholars: { n: 'Age of learning', d: 'Knowledge spreads fast and is rarely lost.', v: { teachPace: 2.2, skillPace: 2, traitPace: 1.8, books: true, inventions: true, setbacks: false, techSpeed: 1.75 } },
};
function applyPreset(key) {
  const base = defaultLaws();
  for (const k in base) if (!['dayNight', 'clouds', 'weather', 'popCap'].includes(k)) G.laws[k] = base[k];
  Object.assign(G.laws, LAW_PRESETS[key].v);
  renderPanel(true);
  uiNote(`World rules set to "${LAW_PRESETS[key].n}".`);
}
function lawGet(it) { return it.get ? it.get() : (G.laws[it.k] === undefined ? defaultLaws()[it.k] : G.laws[it.k]); }
function renderLaws() {
  return `<div class="presets"><span class="label">Start from</span>${Object.entries(LAW_PRESETS).map(([k, p]) => `<button class="act" data-preset="${k}" title="${esc(p.d)}">${p.n}</button>`).join('')}</div>
  <div class="laws">${LAW_DEFS.map(sec => `<div><h2 class="h" style="margin-top:0">${sec.sec}</h2>${sec.items.map(it => {
    const v = lawGet(it), id = 'law-' + it.k;
    let ctl = '';
    if (it.type === 'bool') ctl = `<input type="checkbox" id="${id}" data-k="${it.k}" ${v ? 'checked' : ''}>`;
    else if (it.type === 'range') ctl = `<span style="display:flex;align-items:center;gap:6px"><input type="range" id="${id}" data-k="${it.k}" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}"><span class="val" id="${id}-v">${it.fmt ? it.fmt(v) : v}</span></span>`;
    else ctl = `<select id="${id}" data-k="${it.k}">${it.options.map(o => `<option value="${o[0]}" ${o[0] === v ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
    return `<label class="law" for="${id}"><span>${it.n}<small>${it.d}</small></span>${ctl}</label>`;
  }).join('')}</div>`).join('')}</div>`;
}
function bindLaws() {
  const all = {}; LAW_DEFS.forEach(s => s.items.forEach(it => all[it.k] = it));
  $('#sheetBody').querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => applyPreset(b.dataset.preset)));
  $('#sheetBody').querySelectorAll('[data-k]').forEach(el => {
    const it = all[el.dataset.k];
    const apply = () => {
      let v = it.type === 'bool' ? el.checked : it.type === 'range' ? +el.value : el.value;
      if (it.set) it.set(v); else G.laws[it.k] = v;
    };
    if (it.type === 'range') {
      el.addEventListener('input', () => { const out = document.getElementById(el.id + '-v'); if (out) out.textContent = it.fmt ? it.fmt(+el.value) : el.value; if (!it.set) apply(); });
      el.addEventListener('change', apply);
    } else el.addEventListener('change', apply);
  });
}

/* ---------- title screen ---------- */
const SIZES = { small: [192, 120, 'Small'], medium: [256, 160, 'Medium'], large: [320, 200, 'Large'] };
const TITLE = { type: 'continents', size: 'medium', start: 'peoples', species: 'random', hist: 0 };
const START_MODES = {
  peoples: ['Six peoples', 'Six wandering bands of different peoples, each looking for a home. Expect rivalries early.'],
  couple: ['Two villagers', 'Just two people in an empty world. Their children carry the bloodline, with only the odd lone stranger stumbling out of the hills to marry in. From a campfire to an empire, or to extinction.'],
  none: ['Nobody', 'An untouched world with only wildlife. Place peoples yourself from the Peoples tab.']
};
function buildTitle() {
  const types = Object.keys(MAP_TYPES).filter(t => t !== 'blank');
  const seg = (id, items, cur, on) => {
    $(id).innerHTML = items.map(([v, n]) => `<button data-v="${v}" class="${v === cur ? 'on' : ''}">${n}</button>`).join('');
    $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); on(b.dataset.v); });
  };
  seg('#fType', types.map(t => [t, MAP_TYPES[t].n]), TITLE.type, v => TITLE.type = v);
  seg('#fSize', Object.keys(SIZES).map(s => [s, `${SIZES[s][2]} <span class="mono" style="opacity:.6">${SIZES[s][0]}×${SIZES[s][1]}</span>`]), TITLE.size, v => TITLE.size = v);
  const syncStart = () => { $('#fSpRow').hidden = TITLE.start !== 'couple'; $('#fStartNote').textContent = START_MODES[TITLE.start][1]; };
  seg('#fStart', Object.keys(START_MODES).map(k => [k, START_MODES[k][0]]), TITLE.start, v => { TITLE.start = v; syncStart(); });
  seg('#fSpecies', [['random', '🎲 Random']].concat(PEOPLES.map(k => [k, `${SPECIES[k].icon} ${SPECIES[k].name}`])), TITLE.species, v => TITLE.species = v);
  seg('#fHist', HIST_OPTS.map(([y, n]) => [y, n]), TITLE.hist, v => TITLE.hist = +v);
  syncStart();
  $('#fSeed').value = randi(1000, 999999);
  $('#fGo').addEventListener('click', () => startFromTitle(false));
  $('#fBlank').addEventListener('click', () => startFromTitle(true));
  $('#fResume').addEventListener('click', () => showTitle(false));
  $('#extNew').addEventListener('click', () => { $('#extinct').hidden = true; showTitle(true); });
  $('#extKeep').addEventListener('click', () => { $('#extinct').hidden = true; });
  $('#extHist').addEventListener('click', () => { $('#extinct').hidden = true; UI.chronTab = 'saga'; openPanel('chronicle'); });
}
function startFromTitle(blank) {
  const seed = parseInt($('#fSeed').value, 10) || randi(1000, 999999);
  const [W, H] = SIZES[TITLE.size];
  const start = blank ? 'none' : TITLE.start;
  newWorld({ W, H, seed, type: blank ? 'blank' : TITLE.type, start, species: TITLE.species });
  showTitle(false);
  if (!blank && TITLE.hist > 0) startPrehistory(TITLE.hist);
  else if (blank) { selectCat('terrain'); selectTool('raise'); uiNote('Raise land from the ocean, then add life from the Life tab.'); }
  else if (start === 'peoples') uiNote('Six peoples are searching for land. Speed up time to watch them grow.');
  else if (start === 'couple') uiNote('Two people, one world. Both are pinned in tabs on the right. Their story starts now.');
  $('#fSeed').value = randi(1000, 999999);
}
function uiExtinction() {
  if (BG || !$('#title').hidden) return;   // a world out of sight dies quietly; the Atlas shows it
  if (G.prehist) finishPrehistory(true);
  setSpeed(0);
  $('#extSaga').innerHTML = worldSaga().map(it => `<p>${tx(it.t)}</p>`).join('');
  $('#extinct').hidden = false;
}
function showTitle(on) {
  $('#title').hidden = !on;
  $('#fResume').hidden = !UI.started;
  if (on) closePanel();
  else UI.started = true;
}

/* ---------- input ---------- */
function bindInput() {
  const cv = $('#view');
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    UI.pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    setMouse(e);
    if (UI.pointers.size === 2) {
      UI.holding = false; UI.pan = null;
      const [a, b] = [...UI.pointers.values()];
      UI.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      return;
    }
    if (UI.pointers.size > 2) return;
    UI.follow = null; UI.focus = null;
    if (e.button === 1 || e.button === 2 || UI.space) { UI.pan = { x: e.offsetX, y: e.offsetY, moved: 0, inspect: false }; if (UI.space) UI.spaceUsed = true; return; }
    if (R.tool === 'inspect') { UI.pan = { x: e.offsetX, y: e.offsetY, moved: 0, inspect: true, mod: e.ctrlKey || e.metaKey }; return; }
    UI.holding = true; UI.lastApply = performance.now();
    applyPower(R.tool, R.mouse.wx, R.mouse.wy, 'down', R.brush);
  });
  cv.addEventListener('pointermove', e => {
    setMouse(e);
    if (UI.pointers.has(e.pointerId)) UI.pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (UI.pinch && UI.pointers.size === 2) {
      const [a, b] = [...UI.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      zoomAt(cx, cy, d / Math.max(1, UI.pinch.d));
      R.cam.x -= (cx - UI.pinch.cx) / R.cam.z; R.cam.y -= (cy - UI.pinch.cy) / R.cam.z; clampCam();
      UI.pinch = { d, cx, cy };
      return;
    }
    if (UI.pan) {
      const dx = e.offsetX - UI.pan.x, dy = e.offsetY - UI.pan.y;
      UI.pan.moved += Math.abs(dx) + Math.abs(dy);
      if (!UI.pan.inspect || UI.pan.moved > 5) { R.cam.x -= dx / R.cam.z; R.cam.y -= dy / R.cam.z; clampCam(); }
      UI.pan.x = e.offsetX; UI.pan.y = e.offsetY;
      return;
    }
    if (UI.holding) {
      const p = POWER[R.tool];
      const now = performance.now();
      if (p.drag) applyPower(R.tool, R.mouse.wx, R.mouse.wy, 'move', R.brush);
      else if (p.rep && now - UI.lastApply >= p.rep) { UI.lastApply = now; applyPower(R.tool, R.mouse.wx, R.mouse.wy, 'move', R.brush); }
    }
  });
  const end = e => {
    UI.pointers.delete(e.pointerId);
    if (UI.pinch) { if (UI.pointers.size < 2) UI.pinch = null; return; }
    if (UI.pan) { if (UI.pan.inspect && UI.pan.moved <= 5) doInspect(R.mouse.wx, R.mouse.wy, UI.pan.mod); UI.pan = null; }
    if (UI.holding) { const p = POWER[R.tool]; if (p.drag) applyPower(R.tool, R.mouse.wx, R.mouse.wy, 'up', R.brush); UI.holding = false; }
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', () => { R.mouse.in = false; });
  cv.addEventListener('pointerenter', () => { R.mouse.in = true; });
  cv.addEventListener('wheel', e => { e.preventDefault(); UI.focus = null; zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0016)); }, { passive: false });
  window.addEventListener('keydown', e => {
    if (e.target.matches('input[type=text], select')) return;
    const k = e.key;
    if (k === ' ') { e.preventDefault(); if (!UI.space) { UI.space = true; UI.spaceUsed = false; } return; }
    if (k === 'Escape') { if (!$('#title').hidden && UI.started) showTitle(false); else if (UI.modal) closePanel(); else if (R.tool !== 'inspect') selectTool('inspect'); else closeInspector(); return; }
    if (!$('#title').hidden) return;
    if (k >= '1' && k <= '5') { setSpeed([1, 3, 10, 30, 100][+k - 1]); return; }
    if (k === '[') setBrush(R.brush - 1);
    else if (k === ']') setBrush(R.brush + 1);
    else if (k === 'u' || k === 'U') toggleLayer();
    else if (k === 'o' || k === 'O') openPanel('atlas');
    else if (k === 'b' || k === 'B') UI.modal === 'market' ? closePanel() : openPanel('market');
    else if (k === 'm' || k === 'M') { const sel = $('#mapmode'); sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length; setMapMode(sel.value); }
    else if (k === 'c' || k === 'C') UI.modal === 'chronicle' ? closePanel() : openPanel('chronicle');
    else if (k === 'h' || k === 'H') UI.modal === 'almanac' ? closePanel() : openPanel('almanac');
    else if (k === 'l' || k === 'L') UI.modal === 'lineage' ? closePanel() : openPanel('lineage');
    else if (k === 'n' || k === 'N') UI.modal === 'news' ? closePanel() : openPanel('news');
    else if (k === 'y' || k === 'Y') UI.modal === 'family' ? closePanel() : openPanel('family');
    else if (k === 'k' || k === 'K') UI.modal === 'laws' ? closePanel() : openPanel('laws');
    else if (k === 'f' || k === 'F') { const cv = curView(); if (cv) { UI.follow = UI.follow ? null : { type: cv.type, id: cv.id }; renderInspector(); } }
    else if (k === 't' || k === 'T') { const cv = curView(); if (cv) { if (isTracked(cv)) untrack(UI.tabs.findIndex(t => t.type === cv.type && t.id === cv.id)); else track(cv); UI.inspHidden = false; renderInspector(); } }
    else if (k === '+' || k === '=') zoomAt(R.w / 2, R.h / 2, 1.25);
    else if (k === '-' || k === '_') zoomAt(R.w / 2, R.h / 2, 0.8);
    else UI.keys.add(k.toLowerCase());
  });
  window.addEventListener('keyup', e => {
    if (e.key === ' ') { UI.space = false; if (!UI.spaceUsed && $('#title').hidden && !e.target.matches('input[type=text], select')) setSpeed(G.paused ? G.speed : 0); return; }
    UI.keys.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => { UI.keys.clear(); UI.holding = false; UI.space = false; });
}
function setMouse(e) {
  R.mouse.x = e.offsetX; R.mouse.y = e.offsetY; R.mouse.in = true;
  const [wx, wy] = toWorld(e.offsetX, e.offsetY);
  R.mouse.wx = wx; R.mouse.wy = wy;
}
function zoomAt(sx, sy, f) {
  const [wx, wy] = toWorld(sx, sy);
  R.cam.z *= f; clampCam();
  const [wx2, wy2] = toWorld(sx, sy);
  R.cam.x += wx - wx2; R.cam.y += wy - wy2; clampCam();
}
// surface or the rock below
// surface or the rock below; each press goes a level deeper, then back up to the surface
function toggleLayer(to) {
  if (to) { R.layer = to; R.ugLv = 0; }
  else if (R.layer !== 'under') { R.layer = 'under'; R.ugLv = 0; }
  else if (R.ugLv < UG_LEVELS.length - 1) R.ugLv++;
  else { R.layer = 'surface'; R.ugLv = 0; }
  const b = $('#layerBtn'), on = R.layer === 'under';
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  if (b.firstChild && b.firstChild.nodeType === 3) b.firstChild.textContent = on ? UG_LEVELS[R.ugLv].n : 'Underground';
  if (on && G.ug) { G.ugDirty = true; R.ugLast = 0; }
}
function setMapMode(m) {
  R.mode = m; $('#mapmode').value = m; G.dirtyPol = true; R.lastPol = 0;
  const lg = $('#resLegend');
  lg.hidden = m !== 'resources';
  if (!lg.hidden) lg.innerHTML = DEPOSITS.slice(1).filter(D => D.lv[0]).map(D => `<span><i style="background:${D.col}"></i>${D.n}</span>`).join('') + '<span><i style="background:rgba(120,84,40,0.6)"></i>Thinned forest</span>';
}

function initUI() {
  buildGodBar();
  buildTitle();
  bindInput();
  bindPrehist();
  $('#speed').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setSpeed(+b.dataset.s); });
  $('#mapmode').addEventListener('change', e => setMapMode(e.target.value));
  $('#layerBtn').addEventListener('click', () => toggleLayer());
  $('#navs').addEventListener('click', e => { const b = e.target.closest('[data-panel]'); if (b) openPanel(b.dataset.panel); });
  $('#boardToggle').addEventListener('click', () => { const b = $('#board'); b.classList.toggle('min'); $('#boardToggle').textContent = b.classList.contains('min') ? 'Show' : 'Hide'; });
  $('#boardList').addEventListener('click', e => { const b = e.target.closest('.krow'); if (!b) return; const k = G.kMap.get(+b.dataset.id); if (!k) return; focusOn(k.cx + 0.5, k.cy + 0.5, Math.max(R.cam.z, 8)); selectView({ type: 'kingdom', id: k.id }); });
  $('#insp').addEventListener('click', onInspectorClick);
  $('#insp').addEventListener('change', e => {
    if (e.target.id !== 'addTrait' || !e.target.value || !curView()) return;
    const cv = curView(); const u = cv && viewTarget(cv); if (!u || u.dead || u.kind !== 'person') return;
    const t = e.target.value;
    if (addTrait(u, t, true)) { keepAlive(u); story(u, '✨', `Was touched by the gods and became ${traitInfo(t).n.toLowerCase()}.`); }
    e.target.blur(); renderInspector();
  });
  $('#sheetClose').addEventListener('click', closePanel);
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closePanel(); });
  $('#sheetTools').addEventListener('click', e => {
    const nf = e.target.closest('[data-nf]'); if (nf) { UI.newsF = nf.dataset.nf; renderPanel(true); return; }
    const b = e.target.closest('[data-ct]'); if (!b) return; UI.chronTab = b.dataset.ct; renderPanel(true);
  });
  $('#sheetBody').addEventListener('input', e => { if (e.target.id === 'famQ') { UI.fam.q = e.target.value; const pos = e.target.selectionStart; renderPanel(false); const q = $('#famQ'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } } });
  // the trait picker window
  $('#pickClose').addEventListener('click', closeTraitPicker);
  $('#pickApply').addEventListener('click', applyTraitPicker);
  $('#pickClear').addEventListener('click', () => { if (UI.pick) { UI.pick.on.clear(); UI.pick.off.clear(); renderTraitPicker(); } });
  $('#picker').addEventListener('click', e => { if (e.target.id === 'picker') closeTraitPicker(); });
  $('#pickBody').addEventListener('click', e => {
    const b = e.target.closest('[data-tpick]'); if (!b || !UI.pick) return;
    const t = b.dataset.tpick, P = UI.pick;
    if (P.on.has(t)) P.on.delete(t); else if (P.off.has(t)) P.off.delete(t);
    else if (b.classList.contains('have')) P.off.add(t); else P.on.add(t);
    renderTraitPicker();
  });
  $('#sheetBody').addEventListener('click', e => {
    if (atlasClick(e)) return;
    // ancestry tree
    const fr = e.target.closest('[data-froot]'); if (fr) { UI.fam.root = +fr.dataset.froot; UI.fam.sel = UI.fam.root; UI.fam.mode = 'down'; renderPanel(true); return; }
    const fs = e.target.closest('[data-fsel]'); if (fs) { UI.fam.sel = +fs.dataset.fsel; renderPanel(false); return; }
    const fm = e.target.closest('[data-fmode]'); if (fm) { UI.fam.mode = fm.dataset.fmode; renderPanel(false); return; }
    const fo = e.target.closest('[data-fopen]'); if (fo) { const u = findPerson(+fo.dataset.fopen); if (u) { closePanel(); selectView({ type: 'unit', id: u.id }); if (!u.dead) focusOn(u.x, u.y, 16); } return; }
    // legends
    const at = e.target.closest('[data-at]'); if (at) { UI.artTab = at.dataset.at; renderPanel(true); return; }
    const lo = e.target.closest('[data-legopen]'); if (lo) { UI.legOpen = UI.legOpen === +lo.dataset.legopen ? 0 : +lo.dataset.legopen; renderPanel(false); return; }
    // news items point at the map
    const ni = e.target.closest('.nitem, .nlead');
    if (ni && !e.target.closest('.plink') && +ni.dataset.x >= 0) { closePanel(); focusOn(+ni.dataset.x + 0.5, +ni.dataset.y + 0.5, 14); return; }
    const f = e.target.closest('#chronF button');
    if (f) { UI.chronFilter = f.dataset.f; renderPanel(true); return; }
    const pf = e.target.closest('[data-pf]'); if (pf) { UI.plotFilter = pf.dataset.pf; renderPanel(true); return; }
    const lf = e.target.closest('[data-lf]'); if (lf) { UI.legFilter = lf.dataset.lf; renderPanel(true); return; }
    const pid = e.target.closest('[data-pid]'); if (pid) { UI.plotSel = UI.plotSel === +pid.dataset.pid ? 0 : +pid.dataset.pid; renderPanel(false); return; }
    const mo = e.target.closest('[data-more]'); if (mo) { const key = (mo.dataset.k || 'w') + ':' + mo.dataset.more; UI.sagaOpen[key] = !UI.sagaOpen[key]; renderPanel(false); return; }
    const kl = e.target.closest('[data-act="kingdom"]'); if (kl) { UI.histSel = +kl.dataset.id; UI.chronTab = 'realms'; renderPanel(true); return; }
    const cl = e.target.closest('[data-act="city"]'); if (cl) { const s = G.sMap.get(+cl.dataset.id); if (s) { closePanel(); focusOn(s.x + 0.5, s.y + 0.5, 10); selectView({ type: 'settlement', id: s.id }); } return; }
    const hko = e.target.closest('[data-hk-open]'); if (hko) { closePanel(); selectView({ type: 'kingdom', id: +hko.dataset.hkOpen }); return; }
    const hk = e.target.closest('[data-hk]'); if (hk) { UI.histSel = +hk.dataset.hk; UI.chronTab = 'realms'; renderPanel(true); return; }
    const pr = e.target.closest('[data-act="unit"]');
    if (pr) { const u = findPerson(+pr.dataset.id); if (u) { closePanel(); selectView({ type: 'unit', id: u.id }); if (!u.dead) focusOn(u.x, u.y, 16); } return; }
    const ev = e.target.closest('.ev');
    if (ev && +ev.dataset.x >= 0) { closePanel(); focusOn(+ev.dataset.x + 0.5, +ev.dataset.y + 0.5, 14); }
  });
  $('#sheetBody').addEventListener('pointermove', chartHover);
  $('#sheetBody').addEventListener('pointerleave', () => document.querySelectorAll('.tip, .xhair').forEach(t => t.style.display = 'none'));
  $('#mini').addEventListener('click', e => {
    const r = e.target.getBoundingClientRect();
    focusOn((e.clientX - r.left) / r.width * G.W, (e.clientY - r.top) / r.height * G.H);
  });
  if (window.innerWidth < 700) { $('#board').classList.add('min'); $('#boardToggle').textContent = 'Show'; }
}
function uiFrame(now, dt) {
  // keyboard panning
  if (UI.keys.size) {
    const sp = 600 / R.cam.z * dt;
    if (UI.keys.has('w') || UI.keys.has('arrowup')) R.cam.y -= sp;
    if (UI.keys.has('s') || UI.keys.has('arrowdown')) R.cam.y += sp;
    if (UI.keys.has('a') || UI.keys.has('arrowleft')) R.cam.x -= sp;
    if (UI.keys.has('d') || UI.keys.has('arrowright')) R.cam.x += sp;
    UI.focus = null; clampCam();
  }
  // held power repeat
  if (UI.holding) {
    const p = POWER[R.tool];
    if (p && p.rep && now - UI.lastApply >= p.rep) { UI.lastApply = now; applyPower(R.tool, R.mouse.wx, R.mouse.wy, 'hold', R.brush); }
  }
  // camera focus & follow
  if (UI.follow) {
    let x, y;
    if (UI.follow.type === 'unit') { const u = G.uMap.get(UI.follow.id); if (u && !u.dead) { x = u.x; y = u.y; } }
    else if (UI.follow.type === 'settlement') { const s = G.sMap.get(UI.follow.id); if (s) { x = s.x + 0.5; y = s.y + 0.5; } }
    if (x === undefined) UI.follow = null;
    else { const f = 1 - Math.exp(-dt * 5); R.cam.x += (x - R.cam.x) * f; R.cam.y += (y - R.cam.y) * f; }
  } else if (UI.focus) {
    const f = 1 - Math.exp(-dt * 5);
    R.cam.x += (UI.focus.x - R.cam.x) * f; R.cam.y += (UI.focus.y - R.cam.y) * f; R.cam.z += (UI.focus.z - R.cam.z) * f;
    if (Math.abs(UI.focus.x - R.cam.x) < 0.05 && Math.abs(UI.focus.y - R.cam.y) < 0.05 && Math.abs(UI.focus.z - R.cam.z) < 0.05) UI.focus = null;
    clampCam();
  }
  if (R.mouse.in) { const [wx, wy] = toWorld(R.mouse.x, R.mouse.y); R.mouse.wx = wx; R.mouse.wy = wy; }
  if (now - UI.lastUI > 300) { UI.lastUI = now; updateTopBar(); renderBoard(); if (G.prehist) renderPrehist(); }
  if (now - UI.lastInsp > 700 && (R.sel || (UI.tabs.length && !UI.inspHidden)) && !$('#insp').matches(':hover')) { UI.lastInsp = now; renderInspector(); }
  if (now - UI.lastHover > 120) { UI.lastHover = now; updateHover(); }
  if (now - UI.lastMini > 600 && window.innerWidth > 860) { UI.lastMini = now; drawMinimap($('#mini')); }
  const liveTab = UI.modal === 'news' || UI.modal === 'almanac' || UI.modal === 'atlas' || (UI.modal === 'chronicle' && (UI.chronTab === 'events' || UI.chronTab === 'intrigue'));
  if (UI.modal && liveTab && now - UI.lastModal > 1500) {
    UI.lastModal = now;
    const sb = $('#sheetBody');
    if (!sb.matches(':hover')) renderPanel(false);
  }
}
