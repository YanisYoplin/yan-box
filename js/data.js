'use strict';
/* ============================================================
   YAN BOX — static game data
   ============================================================ */

/* ---------- terrain ---------- */
const T = { DEEP: 0, OCEAN: 1, SHALLOW: 2, SAND: 3, GRASS: 4, FOREST: 5, JUNGLE: 6, SAVANNA: 7, DESERT: 8, TUNDRA: 9, SNOW: 10, SWAMP: 11, HILLS: 12, MOUNTAIN: 13, PEAK: 14, ICE: 15, TAIGA: 16 };
const BIOMES = [
  { k: 'DEEP', n: 'Abyssal Ocean', c: [16, 36, 72], food: 0.04, cost: -1, water: 1 },
  { k: 'OCEAN', n: 'Open Ocean', c: [26, 64, 114], food: 0.18, cost: -1, water: 1 },
  { k: 'SHALLOW', n: 'Shallows', c: [48, 118, 148], food: 0.5, cost: -1, water: 1 },
  { k: 'SAND', n: 'Beach', c: [214, 196, 146], food: 0.3, cost: 1.2, flam: 0 },
  { k: 'GRASS', n: 'Grassland', c: [114, 156, 76], food: 1.0, cost: 1, flam: 0.1 },
  { k: 'FOREST', n: 'Forest', c: [50, 98, 54], food: 0.55, cost: 1.8, flam: 0.6, tree: 1 },
  { k: 'JUNGLE', n: 'Jungle', c: [30, 104, 62], food: 0.7, cost: 2.2, flam: 0.3, tree: 1 },
  { k: 'SAVANNA', n: 'Savanna', c: [176, 164, 92], food: 0.75, cost: 1, flam: 0.3 },
  { k: 'DESERT', n: 'Desert', c: [220, 188, 126], food: 0.1, cost: 1.5, flam: 0 },
  { k: 'TUNDRA', n: 'Tundra', c: [138, 146, 120], food: 0.3, cost: 1.4, flam: 0.08 },
  { k: 'SNOW', n: 'Snowfield', c: [234, 238, 245], food: 0.03, cost: 2.2, flam: 0 },
  { k: 'SWAMP', n: 'Swamp', c: [82, 102, 72], food: 0.45, cost: 2.5, flam: 0.08 },
  { k: 'HILLS', n: 'Highlands', c: [126, 132, 88], food: 0.55, cost: 2, flam: 0.12 },
  { k: 'MOUNTAIN', n: 'Mountains', c: [120, 108, 96], food: 0.15, cost: 5, flam: 0 },
  { k: 'PEAK', n: 'Snowy Peaks', c: [240, 243, 250], food: 0, cost: 12, flam: 0 },
  { k: 'ICE', n: 'Sea Ice', c: [204, 222, 236], food: 0.05, cost: 2, water: 1, flam: 0 },
  { k: 'TAIGA', n: 'Taiga', c: [60, 94, 76], food: 0.4, cost: 1.8, flam: 0.45, tree: 1 },
];
const S = { NONE: 0, BURNT: 1, LAVA: 2, ROCK: 3, WASTE: 4, CRYSTAL: 5 };
const SCAR_NAMES = ['', 'Scorched Earth', 'Lava', 'Volcanic Rock', 'Irradiated Wasteland', 'Ascended Crystal'];

/* ---------- peoples ---------- */
const SPECIES = {
  ashkin: {
    name: 'Ashkin', color: '#e3a35f', icon: '🧑',
    desc: 'Restless plainsfolk. Quick to learn, quick to breed, quick to wander.',
    genes: { str: 1, int: 1.15, fer: 1.1, lon: 1, cold: 1, heat: 1, agg: 1, res: 1 },
    aff: { GRASS: 1.25, SAVANNA: 1.1, FOREST: 0.9 }, settle: ['GRASS', 'SAVANNA', 'FOREST', 'SAND', 'HILLS', 'TUNDRA', 'TAIGA', 'JUNGLE', 'SWAMP', 'DESERT']
  },
  verdani: {
    name: 'Verdani', color: '#72c178', icon: '🧝',
    desc: 'Long-lived forest dwellers. Slow to multiply, slow to anger, quick of mind.',
    genes: { str: 0.85, int: 1.2, fer: 0.75, lon: 1.8, cold: 1, heat: 1, agg: 0.6, res: 1 },
    aff: { FOREST: 2.0, JUNGLE: 1.8, TAIGA: 1.6, GRASS: 0.9, DESERT: 0.5 }, settle: ['FOREST', 'JUNGLE', 'TAIGA', 'GRASS', 'SAVANNA', 'SWAMP', 'HILLS']
  },
  durrock: {
    name: 'Durrock', color: '#b0927a', icon: '⛏',
    desc: 'Stone-blooded mountain clans. Tough, stubborn, unmatched miners and builders.',
    genes: { str: 1.35, int: 1.0, fer: 0.85, lon: 1.4, cold: 1.4, heat: 0.8, agg: 1.0, res: 1.2 },
    aff: { HILLS: 2.2, MOUNTAIN: 4.0, TUNDRA: 1.3, GRASS: 0.8 }, settle: ['HILLS', 'MOUNTAIN', 'TUNDRA', 'GRASS', 'TAIGA', 'SNOW', 'FOREST']
  },
  skarr: {
    name: 'Skarr', color: '#d2574b', icon: '🦎',
    desc: 'Scaled marsh raiders. They breed fast, fight hard and rarely sit still.',
    genes: { str: 1.2, int: 0.82, fer: 1.45, lon: 0.8, cold: 0.6, heat: 1.4, agg: 1.7, res: 1.1 },
    aff: { JUNGLE: 1.8, SWAMP: 2.4, SAVANNA: 1.4, DESERT: 0.8, TUNDRA: 0.5 }, settle: ['JUNGLE', 'SWAMP', 'SAVANNA', 'GRASS', 'DESERT', 'FOREST', 'SAND']
  },
  tidewyn: {
    name: 'Tidewyn', color: '#4fb7c3', icon: '🧜',
    desc: 'Amphibious coast-folk. Born sailors and traders; they can swim the shallows.',
    genes: { str: 0.9, int: 1.05, fer: 1.05, lon: 1.1, cold: 1.1, heat: 1, agg: 0.8, res: 1 },
    aff: { SHALLOW: 2.8, OCEAN: 1.8, SAND: 1.6, SWAMP: 1.4, GRASS: 0.9 }, settle: ['SAND', 'GRASS', 'SWAMP', 'FOREST', 'SAVANNA', 'JUNGLE', 'TUNDRA'], swim: true
  },
  duneborn: {
    name: 'Duneborn', color: '#e2c174', icon: '🐪',
    desc: 'Desert nomads and stargazers. They thrive where others wither.',
    genes: { str: 1.0, int: 1.15, fer: 1.0, lon: 1.0, cold: 0.6, heat: 1.6, agg: 1.0, res: 1.1 },
    aff: { DESERT: 5.0, SAVANNA: 1.6, SAND: 1.5, GRASS: 0.9, SNOW: 0.3, TUNDRA: 0.5 }, settle: ['DESERT', 'SAVANNA', 'SAND', 'GRASS', 'HILLS']
  },
  rimefolk: {
    name: 'Rimefolk', color: '#a9d6f2', icon: '❄',
    desc: 'Pale, patient people of the snowfields. They endure what kills others.',
    genes: { str: 1.1, int: 1.05, fer: 0.9, lon: 1.3, cold: 2.0, heat: 0.4, agg: 0.8, res: 1.3 },
    aff: { SNOW: 3.0, TUNDRA: 2.4, TAIGA: 1.8, ICE: 1.2, GRASS: 0.7, DESERT: 0.1 }, settle: ['SNOW', 'TUNDRA', 'TAIGA', 'HILLS', 'FOREST', 'GRASS']
  },
  emberkin: {
    name: 'Emberkin', color: '#ff8a3d', icon: '🔥',
    desc: 'Ash-skinned folk born near fire mountains. Hot-headed, inventive, fearless.',
    genes: { str: 1.15, int: 1.15, fer: 1.05, lon: 0.9, cold: 0.5, heat: 1.8, agg: 1.35, res: 1.0 },
    aff: { HILLS: 1.8, DESERT: 1.6, SAVANNA: 1.4, MOUNTAIN: 1.6, SNOW: 0.2 }, settle: ['HILLS', 'DESERT', 'SAVANNA', 'GRASS', 'SAND', 'MOUNTAIN']
  },
  mossling: {
    name: 'Mosslings', color: '#8fb85a', icon: '🍄',
    desc: 'Small, gentle bog-dwellers. Fond of mushrooms, naps and very large families.',
    genes: { str: 0.75, int: 1.0, fer: 1.6, lon: 0.95, cold: 0.9, heat: 1.1, agg: 0.5, res: 1.4 },
    aff: { SWAMP: 2.6, JUNGLE: 1.8, FOREST: 1.6, GRASS: 1.0, DESERT: 0.3 }, settle: ['SWAMP', 'JUNGLE', 'FOREST', 'GRASS', 'TAIGA']
  },
  vaskar: {
    name: 'Vaskar', color: '#c9a2e8', icon: '🐎',
    desc: 'Steppe riders who never stay anywhere long. Fast, proud and quick to war.',
    genes: { str: 1.15, int: 0.95, fer: 1.15, lon: 0.95, cold: 1.1, heat: 1.1, agg: 1.4, res: 1.0 },
    aff: { GRASS: 2.0, SAVANNA: 2.0, TUNDRA: 1.2, DESERT: 0.8 }, settle: ['GRASS', 'SAVANNA', 'TUNDRA', 'DESERT', 'HILLS', 'SAND']
  },
  synth: {
    name: 'Synths', color: '#b9c6d8', icon: '🤖', hidden: true,
    desc: 'Thinking machines that outgrew their makers.',
    genes: { str: 2, int: 2, fer: 0.7, lon: 5, cold: 2, heat: 2, agg: 1.3, res: 5 },
    aff: {}, settle: ['GRASS', 'SAVANNA', 'FOREST', 'SAND', 'HILLS', 'TUNDRA', 'TAIGA', 'JUNGLE', 'SWAMP', 'DESERT', 'SNOW', 'MOUNTAIN']
  },
};
const PEOPLES = ['ashkin', 'verdani', 'durrock', 'skarr', 'tidewyn', 'duneborn', 'rimefolk', 'emberkin', 'mossling', 'vaskar'];
for (const k in SPECIES) {
  const sp = SPECIES[k];
  sp.key = k;
  sp.rgb = hexToRgb(sp.color);
  sp.affA = BIOMES.map(b => sp.aff[b.k] !== undefined ? sp.aff[b.k] : 1);
  sp.settleA = BIOMES.map(b => sp.settle.indexOf(b.k) >= 0);
}

const LANG = {
  ashkin: {
    a: ['Al', 'Bran', 'Cor', 'Dun', 'Ed', 'Fen', 'Gal', 'Har', 'Is', 'Jor', 'Kel', 'Lor', 'Mar', 'Nor', 'Os', 'Per', 'Ran', 'Sel', 'Tor', 'Val', 'Wen', 'Ash', 'Bel', 'Cal', 'Thal', 'Ard', 'Ves'],
    m: ['', '', 'a', 'e', 'i', 'o', 'an', 'er', 'il', 'or'],
    e: ['ton', 'ford', 'wick', 'mere', 'dale', 'holm', 'by', 'stead', 'mark', 'gate', 'bury', 'well', 'haven', 'crest', 'moor', 'field', 'ia', 'land'],
    p: ['ric', 'win', 'mond', 'a', 'ia', 'on', 'en', 'ard', 'wyn', 'eth', 'ald', 'ira', 'os', 'us', 'elle', 'ar']
  },
  verdani: {
    a: ['Ae', 'Lir', 'Sil', 'Tha', 'Wyn', 'El', 'Or', 'Nym', 'Fae', 'Lis', 'Ven', 'Ri', 'Ith', 'Sae', 'Myr', 'Quel', 'Dri', 'Ile', 'Cael', 'Ny'],
    m: ['', 'a', 'e', 'i', 'ae', 'ia', 'el', 'ir', 'on'],
    e: ['wen', 'lith', 'dell', 'thas', 'ion', 'iel', 'oth', 'aren', 'lor', 'nore', 'vale', 'wood', 'sil', 'ara'],
    p: ['el', 'iel', 'wen', 'or', 'ath', 'ion', 'ys', 'a', 'ae', 'ith', 'ara']
  },
  durrock: {
    a: ['Dur', 'Grim', 'Bar', 'Thok', 'Kaz', 'Dum', 'Brak', 'Mor', 'Gol', 'Rund', 'Hak', 'Drum', 'Bok', 'Dwal', 'Krag', 'Ost', 'Bal', 'Thrun', 'Gor', 'Nar'],
    m: ['', '', 'a', 'u', 'o', 'in', 'ur', 'ak'],
    e: ['heim', 'dun', 'grad', 'hold', 'forge', 'mund', 'delve', 'kar', 'barak', 'rock', 'deep', 'gard', 'thal', 'zad'],
    p: ['in', 'ar', 'ur', 'im', 'ok', 'rik', 'grim', 'dal', 'ri', 'li', 'orn', 'a', 'ga']
  },
  skarr: {
    a: ['Sk', 'Zak', 'Ghul', 'Rax', 'Thr', 'Vex', 'Ks', 'Zar', 'Mog', 'Grak', 'Ssi', 'Tch', 'Uz', 'Kr', 'Vak', 'Ix', 'Ssa', 'Ghor', 'Xa', 'Zz'],
    m: ['a', 'i', 'u', 'aa', 'ra', 'ss', 'ix', 'ak', 'or'],
    e: ['rax', 'ghul', 'vex', 'zar', 'tak', 'ssik', 'mog', 'krul', 'zath', 'grak', 'ix', 'uk', 'oth'],
    p: ['ax', 'ix', 'uk', 'ra', 'ss', 'esh', 'orr', 'ak', 'ith', 'za']
  },
  tidewyn: {
    a: ['Mar', 'Nel', 'Oa', 'Shi', 'Tal', 'Wae', 'Cor', 'Lu', 'Pel', 'Ren', 'Sae', 'Ty', 'Una', 'Vel', 'Mer', 'Isl', 'Aqu', 'Nau', 'Ond', 'Brin'],
    m: ['', 'a', 'e', 'i', 'o', 'ae', 'ui', 'el'],
    e: ['mere', 'sund', 'haven', 'reef', 'tide', 'port', 'shoal', 'lagoon', 'wyn', 'ula', 'ea', 'oris', 'enne'],
    p: ['a', 'ae', 'is', 'ine', 'el', 'oa', 'u', 'ys', 'an', 'ira']
  },
  duneborn: {
    a: ['Sah', 'Kar', 'Zim', 'Ra', 'Dar', 'Ahm', 'Qal', 'Sur', 'Jin', 'Tam', 'Yar', 'Hal', 'Mir', 'Za', 'Bek', 'Az', 'Nas', 'Kha', 'Ish', 'Om'],
    m: ['', 'a', 'i', 'u', 'ar', 'im', 'al', 'ah'],
    e: ['abad', 'istan', 'qar', 'ra', 'zir', 'mun', 'ahr', 'dun', 'sar', 'kesh', 'am', 'ir', 'ul'],
    p: ['ir', 'an', 'im', 'a', 'ah', 'ud', 'iya', 'el', 'is', 'ar']
  },
  rimefolk: {
    a: ['Ys', 'Hrim', 'Skal', 'Frey', 'Kel', 'Vind', 'Iss', 'Brea', 'Sig', 'Hal', 'Tor', 'Aud', 'Ing', 'Rok', 'Esk', 'Ul', 'Sno', 'Gry'],
    m: ['', 'a', 'e', 'i', 'ul', 'ir', 've'],
    e: ['fell', 'heim', 'vik', 'stad', 'holm', 'mark', 'frost', 'by', 'gard', 'vall', 'rime', 'skar'],
    p: ['ja', 'rid', 'olf', 'mar', 'en', 'is', 'a', 'dis', 'vald', 'rik', 'un']
  },
  emberkin: {
    a: ['Ash', 'Cin', 'Pyr', 'Ka', 'Sol', 'Ign', 'Bra', 'Vul', 'Tor', 'Emb', 'Fla', 'Scor', 'Ru', 'Ha', 'Zer', 'Ox'],
    m: ['', 'a', 'o', 'u', 'ra', 'ar', 'is'],
    e: ['kiln', 'forge', 'cinder', 'pyre', 'ash', 'blaze', 'crag', 'ember', 'hearth', 'brand', 'flint'],
    p: ['ix', 'a', 'on', 'ra', 'is', 'en', 'ka', 'ar', 'eth', 'yx']
  },
  mossling: {
    a: ['Pip', 'Bram', 'Tum', 'Fen', 'Mo', 'Nib', 'Wil', 'Tib', 'Bob', 'Dil', 'Mil', 'Puck', 'Lo', 'Hob', 'Tuf', 'Nub'],
    m: ['', 'a', 'i', 'le', 'bo', 'ky'],
    e: ['bottom', 'hollow', 'puddle', 'stool', 'burrow', 'mire', 'nook', 'patch', 'bog', 'dell', 'wallow'],
    p: ['kin', 'wick', 'a', 'o', 'by', 'let', 'ling', 'ie', 'pin', 'bun']
  },
  vaskar: {
    a: ['Tem', 'Bat', 'Khul', 'Ar', 'Sar', 'Oyu', 'Ger', 'Tol', 'Bor', 'Ses', 'Jo', 'Al', 'Mun', 'Uk', 'Ba', 'Ka'],
    m: ['', 'a', 'u', 'o', 'ul', 'ur'],
    e: ['ger', 'ordu', 'tal', 'khan', 'steppe', 'yurt', 'sar', 'baatar', 'gol', 'tash'],
    p: ['u', 'ai', 'ul', 'en', 'tar', 'ka', 'mur', 'a', 'gai', 'ir']
  },
  synth: {
    a: ['Ax', 'Neo', 'Core', 'Vex', 'Prim', 'Omni', 'Zero', 'Hex', 'Kilo', 'Nexus', 'Ion', 'Syn', 'Cyb', 'Tera'],
    m: ['', '-', 'o', 'i'],
    e: ['-01', '-7', 'prime', '-9', 'node', 'grid', 'core', 'sys', '-X', 'tron'],
    p: ['-1', '-2', '-77', '-0', 'prime', '-9', '-X']
  }
};

/* ---------- eras & technology ---------- */
const ERAS = [
  { n: 'Dawn Age', s: 'Dawn', col: '#9b7653', density: 4, power: 1, wonder: 'The Standing Stones', techs: ['Firecraft', 'Stone Tools', 'Foraging', 'Burial Rites'] },
  { n: 'Neolithic Age', s: 'Neolithic', col: '#a98a4f', density: 12, power: 1.4, wonder: 'The Great Mound', techs: ['Agriculture', 'Pottery', 'Animal Husbandry', 'Weaving'] },
  { n: 'Bronze Age', s: 'Bronze', col: '#c8843a', density: 30, power: 2.2, wonder: 'The Sun Ziggurat', techs: ['Bronze Working', 'Writing', 'The Wheel', 'Sailing', 'Masonry'] },
  { n: 'Iron Age', s: 'Iron', col: '#9a6b5a', density: 60, power: 3.2, wonder: 'The Iron Colossus', techs: ['Iron Working', 'Mathematics', 'Currency', 'Horseback Riding'] },
  { n: 'Classical Age', s: 'Classical', col: '#d9c9a0', density: 120, power: 4.5, wonder: 'The Grand Library', techs: ['Philosophy', 'Engineering', 'Law', 'Astronomy'] },
  { n: 'Medieval Age', s: 'Medieval', col: '#8f6fb0', density: 220, power: 6.5, wonder: 'The Cathedral of Ages', techs: ['Feudalism', 'Fortification', 'Theology', 'Guilds'] },
  { n: 'Renaissance', s: 'Renaissance', col: '#c95f6d', density: 400, power: 10, wonder: 'The Celestial Observatory', techs: ['Printing Press', 'Gunpowder', 'Navigation', 'Banking'] },
  { n: 'Industrial Age', s: 'Industrial', col: '#7d8a99', density: 1000, power: 18, wonder: 'The Crystal Exhibition', techs: ['Steam Power', 'Railroads', 'Metallurgy', 'Sanitation'] },
  { n: 'Electric Age', s: 'Electric', col: '#e6c84f', density: 3000, power: 35, wonder: 'The Sky Needle', techs: ['Electricity', 'Combustion Engine', 'Flight', 'Radio', 'Vaccines'] },
  { n: 'Atomic Age', s: 'Atomic', col: '#9fd36a', density: 7000, power: 70, wonder: 'The Fission Citadel', techs: ['Nuclear Fission', 'Rocketry', 'Plastics', 'Television'] },
  { n: 'Information Age', s: 'Information', col: '#4fb3e8', density: 15000, power: 120, wonder: 'The Global Datavault', techs: ['Computers', 'The Network', 'Genetic Engineering', 'Robotics'] },
  { n: 'Space Age', s: 'Space', col: '#7f8cff', density: 30000, power: 200, wonder: 'The Orbital Ring', techs: ['Orbital Habitats', 'Fusion Power', 'Artificial Minds', 'Space Elevators'] },
  { n: 'Stellar Age', s: 'Stellar', col: '#d78cff', density: 60000, power: 350, wonder: 'The Star Gate', techs: ['Nanoforging', 'Mind Uploading', 'Stellar Engines', 'Transcendence'] },
];
const TECHS = [];
const TECH_IDX = {};
const ERA_START = [];
ERAS.forEach((e, ei) => {
  e.rgb = hexToRgb(e.col);
  ERA_START[ei] = TECHS.length;
  e.techs.forEach(t => { TECH_IDX[t] = TECHS.length; TECHS.push({ n: t, era: ei }); });
});
const MAX_ERA = ERAS.length - 1;
const TECH_FLAVOR = {
  'Firecraft': 'tamed fire', 'Agriculture': 'planted the first fields', 'Writing': 'set words in clay',
  'Sailing': 'raised the first sails', 'Iron Working': 'smelted iron', 'Philosophy': 'began to ask why',
  'Engineering': 'built roads of stone', 'Printing Press': 'printed books by the thousand', 'Gunpowder': 'harnessed gunpowder',
  'Navigation': 'charted the open ocean', 'Steam Power': 'built engines of steam', 'Railroads': 'laid iron rails',
  'Electricity': 'lit their cities with electricity', 'Flight': 'took to the skies', 'Nuclear Fission': 'split the atom',
  'Rocketry': 'reached for orbit', 'Computers': 'built thinking machines', 'The Network': 'wired the world together',
  'Genetic Engineering': 'rewrote their own blood', 'Artificial Minds': 'woke true artificial minds', 'Fusion Power': 'bottled a star',
  'Mind Uploading': 'left their bodies behind', 'Transcendence': 'glimpsed what lies beyond'
};

/* ---------- government ---------- */
const GOVS = [
  { n: 'Tribe', fmt: 'The {n} Tribe', r: ['Chief', 'Chief'], mon: 1 },
  { n: 'Chiefdom', fmt: 'Chiefdom of {n}', r: ['Chieftain', 'Chieftess'], mon: 1 },
  { n: 'Kingdom', fmt: 'Kingdom of {n}', r: ['King', 'Queen'], mon: 1 },
  { n: 'Empire', fmt: '{n} Empire', r: ['Emperor', 'Empress'], mon: 1, army: 1.15, happy: -0.05 },
  { n: 'Theocracy', fmt: 'Holy See of {n}', r: ['High Priest', 'High Priestess'], mon: 1, faith: 2 },
  { n: 'Republic', fmt: 'Republic of {n}', r: ['Consul', 'Consul'], elect: 1, research: 1.15, happy: 0.06, war: 0.7 },
  { n: 'Federation', fmt: '{n} Federation', r: ['President', 'President'], elect: 1, research: 1.1, happy: 0.08, war: 0.6 },
  { n: 'Technocracy', fmt: '{n} Technocracy', r: ['Director', 'Director'], elect: 1, research: 1.3 },
  { n: 'Collective', fmt: 'The {n} Collective', r: ['Overmind', 'Overmind'], research: 1.2, happy: 0.1, war: 1.2 },
  { n: 'Ascendancy', fmt: '{n} Ascendancy', r: ['Archon', 'Archon'], research: 1.4, happy: 0.1 },
  { n: 'Horde', fmt: '{n} Horde', r: ['Warlord', 'Warlady'], mon: 1, army: 1.2, war: 1.5 },
  { n: 'Dominion', fmt: 'Machine Dominion of {n}', r: ['Prime Unit', 'Prime Unit'], research: 1.5, army: 1.3, war: 1.6 },
  // later forms a realm can grow into
  { n: 'Crowned Republic', fmt: 'Crowned Republic of {n}', r: ['King', 'Queen'], mon: 1, research: 1.1, happy: 0.06, war: 0.8 },
  { n: 'Merchant Republic', fmt: 'Serene Republic of {n}', r: ['Doge', 'Dogaressa'], elect: 1, research: 1.1, happy: 0.04, war: 0.8, trade: 1.5 },
  { n: 'Junta', fmt: '{n} Military Junta', r: ['General', 'General'], mon: 1, army: 1.25, war: 1.5, happy: -0.08 },
  { n: 'Consortium', fmt: '{n} Consortium', r: ['Chair', 'Chair'], elect: 1, research: 1.25, happy: -0.03, trade: 1.6 },
  { n: 'Green Commune', fmt: '{n} Green Commune', r: ['Steward', 'Steward'], elect: 1, research: 1.15, happy: 0.12, war: 0.5 },
  { n: 'Planetary Union', fmt: '{n} Planetary Union', r: ['Chancellor', 'Chancellor'], elect: 1, research: 1.3, happy: 0.1, war: 0.5 },
  { n: 'Imperium', fmt: 'Star Imperium of {n}', r: ['Sovereign', 'Sovereign'], mon: 1, research: 1.25, army: 1.35, war: 1.4 },
  { n: 'Hive', fmt: 'The {n} Hive', r: ['Queen-Mind', 'Queen-Mind'], research: 1.45, happy: 0.05, army: 1.2 },
  { n: 'Stellar Concord', fmt: '{n} Stellar Concord', r: ['Speaker', 'Speaker'], elect: 1, research: 1.5, happy: 0.12, war: 0.4 },
  // founded by exiles and runaways in the wilds
  { n: 'Outlaw Band', fmt: 'The {n} Outlaws', r: ['Bandit King', 'Bandit Queen'], mon: 1, army: 1.1, war: 1.4, happy: -0.04 },
];
const GOV = {}; GOVS.forEach((g, i) => GOV[g.n] = i);

const TRAITS = {
  wise: { n: 'Wise', research: 1.25, ep: 'the Wise' },
  warlike: { n: 'Warlike', war: 1.9, army: 1.15, ep: 'the Conqueror' },
  peaceful: { n: 'Peaceful', war: 0.35, ep: 'the Peacemaker' },
  cruel: { n: 'Cruel', happy: -0.12, army: 1.1, ep: 'the Cruel' },
  just: { n: 'Just', happy: 0.1, ep: 'the Just' },
  greedy: { n: 'Greedy', happy: -0.06, ep: 'the Greedy' },
  pious: { n: 'Pious', faith: 1.6, ep: 'the Pious' },
  builder: { n: 'Builder', growth: 1.12, wonder: 2.5, ep: 'the Builder' },
  ambitious: { n: 'Ambitious', expand: 1.7, war: 1.3, ep: 'the Ambitious' },
  paranoid: { n: 'Paranoid', diplo: -15, ep: 'the Suspicious' },
  mad: { n: 'Mad', war: 2.5, happy: -0.1, ep: 'the Mad' },
  charismatic: { n: 'Charismatic', diplo: 15, happy: 0.05, ep: 'the Beloved' },
  genius: { n: 'Genius', research: 1.6, ep: 'the Brilliant' },
  cowardly: { n: 'Cowardly', war: 0.6, army: 0.85, ep: 'the Timid' },
  explorer: { n: 'Explorer', expand: 1.6, ep: 'the Navigator' },
};
const TRAIT_KEYS = Object.keys(TRAITS);
const TRAIT_D = {
  wise: 'Rules with insight: +25% research', warlike: 'Craves conquest; armies hit harder', peaceful: 'Avoids war', cruel: 'Feared: armies +10%, unrest grows',
  just: 'Fair rule calms the people', greedy: 'Hoards wealth; people grumble', pious: 'Spreads the faith', builder: 'Raises wonders and towns',
  ambitious: 'Expands and picks fights', paranoid: 'Distrusts every neighbor', mad: 'Unpredictable and violent', charismatic: 'Loved at home and abroad',
  genius: 'Brilliant: +60% research', cowardly: 'Flees fights; avoids war', explorer: 'Sends settlers far and wide'
};
/* ---------- life-story moments ({city} {friend} {lover} {animal} {ruler} {realm} {weapon} are filled in) ---------- */
const QUIRKS = {
  any: [
    'Lost a shouting match with a goose.',
    'Insisted all winter that the moon was following them home.',
    'Set their own roof on fire while making soup.',
    'Won the {city} pie-eating contest. Nobody else entered.',
    'Named a rock "Gerald" and carried it everywhere for a year.',
    'Fell in the river and climbed out holding a fish. Claimed it was the plan all along.',
    'Swore a blood oath of revenge against a particularly rude crow.',
    'Spent a month teaching a {animal} to sit. It did not sit.',
    'Started a rumor about {friend} that somehow became a yearly festival.',
    'Tried to invent flying. Invented a broken arm instead.',
    'Got lost on the way home. Lives four doors away.',
    'Was chased the length of {city} by a furious goat.',
    'Claimed to have seen a dragon. It was a large lizard.',
    'Found a shiny coin in the mud and bragged about it for ten years.',
    'Ate something from the swamp. Regrets it deeply.',
    'Danced at the harvest festival until the sun came up.',
    'Fell asleep during a sermon and snored loud enough to stop it.',
    'Challenged {friend} to an arm-wrestle and pulled a muscle immediately.',
    'Tried to count every star. Gave up at eleven.',
    'Accidentally adopted a {animal}. It follows them everywhere now.',
    'Sneezed during a solemn ceremony and became briefly famous for it.',
    'Planted a tree for good luck. It fell on their fence.',
    'Got into a long feud with a neighbor over the exact color of the sky.',
    'Swapped hats with {friend} for a joke. Neither ever swapped back.',
    'Was briefly convinced they could talk to {animal}s.',
  ],
  love: [
    'Wrote terrible poetry about {lover}. {lover} kept every page.',
    'Got lost on purpose so {lover} would come looking.',
    'Carved {lover}\'s name into the biggest tree in {city}. Misspelled it.',
    'Forgot {lover}\'s birthday and spent a year apologizing.',
  ],
  child: [
    'Convinced the other children that adults cannot see in the dark.',
    'Adopted a frog and named it after the ruler.',
    'Built a fort out of firewood. The family was cold that week.',
    'Climbed the tallest roof in {city} and refused to come down.',
    'Asked "why" four hundred times in one afternoon.',
  ],
  elder: [
    'Tells the same story about the old days to anyone who stands still.',
    'Has outlived three rivals and mentions it often.',
    'Claims things were better back when nobody had anything.',
    'Took up a new hobby: glaring at young people.',
  ],
  farmer: ['Grew a turnip as big as a child\'s head. It sits in the town hall now.', 'Lost an argument with the weather.', 'Named every cow. Cried at all of their funerals.'],
  gatherer: ['Picked the wrong berries. Saw colors for three days.', 'Found a mushroom shaped exactly like {ruler}.'],
  warrior: ['Polished their {weapon} until it shone brighter than their future.', 'Tripped during a victory parade and caused a small stampede.', 'Gave their {weapon} a name and a birthday.'],
  hunter: ['Spent a week stalking a deer that turned out to be a bush.', 'Came home empty-handed and blamed the wind.'],
  fisher: ['Hooked a fish so large it pulled them into the water.', 'Tells everyone about the one that got away. It grows every year.'],
  woodcutter: ['Felled a tree directly onto their own house.', 'Swears one of the trees looked back at them.'],
  miner: ['Swears they heard singing deep inside the mountain.', 'Dug a tunnel straight into the neighbor\'s cellar.'],
  builder: ['Built a door that only opens on rainy days.', 'Put a window in the floor. Called it art.'],
  scholar: ['Spent three years proving something everyone already knew.', 'Invented a new word. Nobody will use it.', 'Argued with a book. The book won.'],
  priest: ['Predicted the end of the world. Was wrong. Predicted it again.', 'Blessed a {animal} by mistake. It seems luckier now.'],
  merchant: ['Sold the same goat three times in one week.', 'Tried to sell sand to the Duneborn.'],
  leader: ['Declared a holiday in their own honor.', 'Commissioned a statue of themselves. Then a bigger one.', 'Gave a long speech to an empty square. Called it a success.'],
  trait: {
    mad: ['Declared war on a tree. The tree has not surrendered.', 'Insisted they were a {animal} for an entire summer.'],
    greedy: ['Hoarded so many coins that the floor gave way.'],
    bloodthirsty: ['Picked a fight with a bear. The bear barely won.'],
    lucky: ['Walked away from a falling wall without a scratch.', 'Found a gold coin in every loaf of bread for a week.'],
    unlucky: ['Was struck by lightning. Twice. Same afternoon.'],
    beloved: ['Received three marriage proposals in a single week.'],
    cowardly: ['Hid in a barrel during a thunderstorm.'],
    genius: ['Invented a machine that does nothing, very efficiently.'],
    pious: ['Prayed so loudly the neighbors moved.'],
    paranoid: ['Built a second, secret house inside their house.'],
    towering: ['Hit their head on every doorway in {city}.'],
    small: ['Won hide-and-seek every year by default.'],
  },
  modern: ['Got stuck in a revolving door for an afternoon.', 'Became briefly famous on the Network for a video of their {animal}.', 'Spent a fortune on a machine that makes toast slightly faster.'],
};
const PEACEFUL_OPP = { peaceful: 'warlike', warlike: 'peaceful', brave: 'cowardly', cowardly: 'brave', bloodthirsty: 'peaceful' };
const RANGED = new Set(['Sling', 'Crossbow', 'Arquebus', 'Rifle', 'Bolt Rifle', 'Machine Gun', 'Assault Rifle', 'Rocket Tube', 'Smart Rifle', 'Drone Rig', 'Plasma Rifle', 'Railgun', 'Photon Lance']);

/* ---------- evolution ---------- */
const GENE_KEYS = ['str', 'int', 'fer', 'lon', 'cold', 'heat', 'agg', 'res'];
const GENE_NAMES = { str: 'Strength', int: 'Intellect', fer: 'Fertility', lon: 'Longevity', cold: 'Cold-hardy', heat: 'Heat-hardy', agg: 'Aggression', res: 'Disease resist' };
const GENE_PREFIX = { str: 'Iron', int: 'High', fer: 'Teeming', lon: 'Elder', cold: 'Frost', heat: 'Sun', agg: 'Blood', res: 'Hardy' };
const MUTATIONS = {
  winged: { n: 'Winged', d: 'Flies over water and mountains', pre: 'Winged' },
  gills: { n: 'Gilled', d: 'Swims freely; double fishing yields', pre: 'Sea' },
  giant: { n: 'Gigantism', d: '+50% strength, -25% fertility', pre: 'Giant' },
  glow: { n: 'Bioluminescent', d: '+15% intellect; cities glow at night', pre: 'Lumin' },
  horns: { n: 'Horned', d: '+25% strength', pre: 'Horned' },
  eye: { n: 'Third Eye', d: '+30% intellect', pre: 'Seer' },
  ageless: { n: 'Ageless', d: 'Rulers live 2.5x longer', pre: 'Ageless' },
  chitin: { n: 'Chitin Shell', d: '+40% defense, resists plague', pre: 'Shelled' },
  psychic: { n: 'Psychic', d: 'Better diplomacy, fewer revolts', pre: 'Mind' },
  photo: { n: 'Photosynthetic', d: '+25% food from land', pre: 'Sunleaf' },
  fireborn: { n: 'Fireborn', d: 'Immune to fire, loves heat', pre: 'Ember' },
  twohead: { n: 'Two-Headed', d: '+15% intellect, +20% aggression', pre: 'Twinhead' },
};
const MUT_KEYS = Object.keys(MUTATIONS);

/* ---------- settlements ---------- */
const TIERS = ['Camp', 'Hamlet', 'Village', 'Town', 'City', 'Metropolis', 'Megalopolis', 'Ecumenopolis'];
const TIER_POP = [0, 10, 20, 38, 65, 100, 150, 220];
const TIER_BLD = [2, 4, 6, 9, 13, 17, 21, 28]; // non-house buildings and slack
const HCAP = [3, 4, 5, 6, 6, 7, 8, 9, 10, 12, 14, 16, 18]; // people per house, by age (bigger homes keep towns tidier)

/* ---------- individuals ---------- */
const PTRAITS = {
  strong: { n: 'Iron-boned', d: '+30% damage', atk: 1.3, opp: 'weak' },
  weak: { n: 'Brittle', d: '-25% damage', atk: 0.75, opp: 'strong' },
  tough: { n: 'Thick-skinned', d: '+35% health', hp: 1.35, opp: 'frail' },
  frail: { n: 'Frail', d: '-25% health', hp: 0.75, opp: 'tough' },
  swift: { n: 'Quick-footed', d: '+30% speed', spd: 1.3, opp: 'slowfoot' },
  slowfoot: { n: 'Heavy-footed', d: '-25% speed', spd: 0.75, opp: 'swift' },
  bright: { n: 'Bright', d: 'Learns fast; better scholar', int: 1.5, opp: 'dull' },
  dull: { n: 'Dull', d: 'Slow to learn', int: 0.6, opp: 'bright' },
  longlived: { n: 'Long-lived', d: 'Lives 40% longer', life: 1.4, opp: 'shortlived' },
  shortlived: { n: 'Short-lived', d: 'Lives 30% shorter', life: 0.7, opp: 'longlived' },
  fertile: { n: 'Fertile', d: 'Has many children', fer: 1.8, opp: 'barren' },
  barren: { n: 'Barren', d: 'Rarely has children', fer: 0.15, opp: 'fertile' },
  lucky: { n: 'Lucky Star', d: 'Dodges one blow in five', dodge: 0.2, opp: 'unlucky' },
  unlucky: { n: 'Ill-fated', d: 'Blows land harder', dodge: -0.15, opp: 'lucky' },
  brave: { n: 'Lionhearted', d: 'Never flees a fight', opp: 'cowardly' },
  bloodthirsty: { n: 'Bloodthirsty', d: '+20% damage, picks fights', atk: 1.2, opp: 'peaceful' },
  hale: { n: 'Hale', d: 'Shrugs off plague', res: 2.5, opp: 'sickly' },
  sickly: { n: 'Sickly', d: 'Plague hits hard', res: 0.4, opp: 'hale' },
  mending: { n: 'Mending', d: 'Heals wounds quickly', regen: 1, rare: 1 },
  ashborn: { n: 'Ashborn', d: 'Immune to fire and lava', fire: 1, rare: 1 },
  towering: { n: 'Towering', d: '+50% health, +30% damage, slower', hp: 1.5, atk: 1.3, spd: 0.85, rare: 1, opp: 'small' },
  small: { n: 'Small', d: '-30% health, faster', hp: 0.7, spd: 1.2, opp: 'towering' },
  keen: { n: 'Keen-eyed', d: 'Strikes from further away', range: 1 },
  unaging: { n: 'Unaging', d: 'Never dies of old age', ageless: 1, rare: 1 },
  wanderlust: { n: 'Wanderlust', d: 'Eager to found new villages' },
  beloved: { n: 'Beloved', d: 'Finds love easily', love: 2 },
  // earned through a life's work or taught by a mentor, never born with
  veteran: { n: 'Battle-hardened', d: '+20% health, +10% damage', hp: 1.2, atk: 1.1, earned: 1 },
  greenthumb: { n: 'Green Thumb', d: 'Farms and forages 35% better', earned: 1 },
  tracker: { n: 'Tracker', d: 'Hunts and fishes 35% better; +30% damage to beasts', earned: 1 },
  crafter: { n: 'Deft Hands', d: 'Cuts, mines and builds 35% better; crafts gear for others', earned: 1 },
  healer: { n: 'Healer', d: 'Tends the sick and wounded around them', earned: 1 },
  learned: { n: 'Learned', d: 'Studies 40% better; teaches twice as well', earned: 1 },
  silver: { n: 'Silver-tongued', d: 'Wins people over; trades 50% better', earned: 1 },
  kind: { n: 'Kind-hearted', d: 'Always helps a neighbor in need; well liked', earned: 1 },
  commanding: { n: 'Commanding', d: 'Natural leader; warriors rally to them', earned: 1 },
};
const JOBS = { child: 'Child', elder: 'Elder', gatherer: 'Gatherer', farmer: 'Farmer', hunter: 'Hunter', fisher: 'Fisher', woodcutter: 'Woodcutter', artisan: 'Artisan', miner: 'Miner', builder: 'Builder', warrior: 'Warrior', scholar: 'Scholar', priest: 'Priest', merchant: 'Merchant', leader: 'Ruler', settler: 'Settler', nomad: 'Wanderer' };
const GEAR = [
  [['Club', 'Flint Spear'], ['Hide Wrap']],
  [['Stone Axe', 'Sling'], ['Woven Vest']],
  [['Bronze Spear', 'Bronze Sword'], ['Bronze Cuirass']],
  [['Iron Sword', 'Iron Axe'], ['Iron Mail']],
  [['Steel Gladius', 'War Pike'], ['Lamellar']],
  [['Longsword', 'Crossbow', 'Flanged Mace'], ['Plate Armor']],
  [['Arquebus', 'Rapier'], ['Steel Breastplate']],
  [['Rifle', 'Cavalry Saber'], ['Wool Uniform']],
  [['Bolt Rifle', 'Machine Gun'], ['Steel Helmet']],
  [['Assault Rifle', 'Rocket Tube'], ['Flak Vest']],
  [['Smart Rifle', 'Drone Rig'], ['Composite Armor']],
  [['Plasma Rifle', 'Railgun'], ['Exosuit']],
  [['Photon Lance', 'Void Blade'], ['Phase Shield']],
];
const WDMG = [3, 4, 5, 6, 7, 8, 10, 13, 16, 20, 24, 28, 34];
const WARM = [0, 1, 1, 2, 3, 4, 4, 5, 6, 7, 8, 10, 12];
const QUALITY = [['Crude', 0.8, '#9aa0a8'], ['Common', 1, '#d8d8d8'], ['Fine', 1.15, '#7fd18a'], ['Masterwork', 1.3, '#7fb3ff'], ['Legendary', 1.6, '#ffb347']];
const BT = { NONE: 0, HOUSE: 1, CENTER: 2, TEMPLE: 3, MINE: 4, LUMBER: 5, DOCK: 6, FACTORY: 7, TOWER: 8, SPACEPORT: 9, WONDER: 10, RUIN: 11, RELIC: 12, BARRACKS: 13, SCHOOL: 14, MARKET: 15, WORKSHOP: 16 };
const BT_NAMES = ['', 'Dwelling', 'Seat of power', 'Temple', 'Mine', 'Lumber camp', 'Harbor', 'Factory', 'Tower', 'Spaceport', 'Wonder', 'Ruins', 'Ascended relic', 'Barracks', 'School', 'Market', 'Workshop'];

/* ---------- omens ---------- */
const OMENS = [
  { id: 'comet', n: 'The Red Comet', icon: '☄️', d: 'Tempers flare across the world. Wars break out twice as often.', war: 2, opinion: -15 },
  { id: 'moons', n: 'The Twin Moons', icon: '🌗', d: 'Twin moons align. Births bloom everywhere.', fer: 1.35 },
  { id: 'pale', n: 'The Pale Sun', icon: '🌫️', d: 'The sun dims. A long cold creeps from the poles.', temp: -0.11 },
  { id: 'burn', n: 'The Burning Sky', icon: '🔥', d: 'Heat and drought. Wildfires spread easily.', temp: 0.1, fire: 2.5 },
  { id: 'starfall', n: 'Starfall', icon: '🌠', d: 'Stars fall from the heavens.', meteors: 1 },
  { id: 'aurora', n: 'The Aurora Veil', icon: '🌌', d: 'Lights dance in the sky. Minds everywhere awaken.', research: 1.45 },
  { id: 'eclipse', n: 'The Long Eclipse', icon: '🌑', d: 'Darkness stirs plague and monsters.', plague: 3, monsters: 3 },
  { id: 'calm', n: 'The Great Calm', icon: '🕊️', d: 'The world rests. Fewer wars, fewer disasters.', war: 0.4, disasters: 0.2 },
];

/* ---------- creatures ---------- */
// cat: animal | evolved | insect | magic | terra | spawner | undead | hostile
// shape: quad | bird | bug | swarm | blob | orb | humanoid | giant | mound | rift | crab | serpent
const G_ = ['GRASS', 'FOREST', 'TAIGA', 'SAVANNA', 'HILLS'];
const CREATURES = {
  deer: { n: 'Deer', cat: 'animal', shape: 'quad', c1: '#a8794e', c2: '#eadcc2', size: 0.5, hp: 12, atk: 1, spd: 0.09, diet: 'graze', biomes: G_, evo: 'stag', cap: 40 },
  stag: { n: 'Elder Stag', cat: 'evolved', shape: 'quad', c1: '#7b5534', c2: '#f3e9d2', size: 0.8, hp: 50, atk: 6, spd: 0.1, diet: 'graze', biomes: G_, horns: 1, cap: 20 },
  sheep: { n: 'Sheep', cat: 'animal', shape: 'quad', c1: '#ece6d6', c2: '#3a3430', size: 0.45, hp: 10, atk: 1, spd: 0.07, diet: 'graze', biomes: ['GRASS', 'HILLS', 'TUNDRA'], evo: 'stormram', cap: 40 },
  stormram: { n: 'Storm Ram', cat: 'evolved', shape: 'quad', c1: '#c9d2e2', c2: '#3a3f56', size: 0.7, hp: 45, atk: 7, spd: 0.09, diet: 'graze', biomes: ['GRASS', 'HILLS', 'TUNDRA'], horns: 1, cap: 15, glow: '170,200,255' },
  aurochs: { n: 'Aurochs', cat: 'animal', shape: 'quad', c1: '#5e4636', c2: '#d9c9a8', size: 0.65, hp: 30, atk: 4, spd: 0.06, diet: 'graze', biomes: ['GRASS', 'SAVANNA'], evo: 'behemoth', horns: 1, cap: 30 },
  behemoth: { n: 'Ironhide Behemoth', cat: 'evolved', shape: 'quad', c1: '#6f747d', c2: '#c9ccd2', size: 1.1, hp: 160, atk: 14, spd: 0.05, diet: 'graze', biomes: ['GRASS', 'SAVANNA'], horns: 1, cap: 10 },
  boar: { n: 'Boar', cat: 'animal', shape: 'quad', c1: '#5a4234', c2: '#e8e0d0', size: 0.45, hp: 18, atk: 4, spd: 0.09, diet: 'graze', biomes: ['FOREST', 'JUNGLE', 'TAIGA'], evo: 'tusker', cap: 30 },
  tusker: { n: 'Tusked Brute', cat: 'evolved', shape: 'quad', c1: '#3d2c24', c2: '#fff4dc', size: 0.75, hp: 70, atk: 12, spd: 0.1, diet: 'graze', biomes: ['FOREST', 'JUNGLE', 'TAIGA'], horns: 1, cap: 12 },
  rabbit: { n: 'Rabbit', cat: 'animal', shape: 'quad', c1: '#cdb89a', c2: '#ffffff', size: 0.28, hp: 4, atk: 0, spd: 0.12, diet: 'graze', biomes: ['GRASS', 'FOREST', 'TUNDRA'], evo: 'jackalope', cap: 50 },
  jackalope: { n: 'Jackalope', cat: 'evolved', shape: 'quad', c1: '#b49372', c2: '#fff3d6', size: 0.4, hp: 16, atk: 3, spd: 0.16, diet: 'graze', biomes: ['GRASS', 'FOREST', 'TUNDRA'], horns: 1, cap: 25 },
  goat: { n: 'Mountain Goat', cat: 'animal', shape: 'quad', c1: '#e2ddd2', c2: '#5a5046', size: 0.42, hp: 12, atk: 2, spd: 0.09, diet: 'graze', biomes: ['HILLS', 'MOUNTAIN', 'TUNDRA'], horns: 1, cap: 30 },
  camel: { n: 'Camel', cat: 'animal', shape: 'quad', c1: '#c99c5e', c2: '#7a5a34', size: 0.6, hp: 22, atk: 2, spd: 0.07, diet: 'graze', biomes: ['DESERT', 'SAVANNA', 'SAND'], cap: 25 },
  crab: { n: 'Shore Crab', cat: 'animal', shape: 'crab', c1: '#d2573c', c2: '#ffd2a8', size: 0.3, hp: 8, atk: 1, spd: 0.05, diet: 'graze', biomes: ['SAND'], evo: 'kingcrab', cap: 30 },
  kingcrab: { n: 'King Crab', cat: 'evolved', shape: 'crab', c1: '#9c2f2a', c2: '#ffcf8a', size: 0.7, hp: 60, atk: 9, spd: 0.05, diet: 'graze', biomes: ['SAND'], cap: 10 },
  frog: { n: 'Frog', cat: 'animal', shape: 'blob', c1: '#5c9c4a', c2: '#e8f0a0', size: 0.25, hp: 4, atk: 0, spd: 0.08, diet: 'graze', biomes: ['SWAMP', 'JUNGLE'], evo: 'bogtoad', cap: 40 },
  bogtoad: { n: 'Bog Toad', cat: 'evolved', shape: 'blob', c1: '#4b6e3a', c2: '#d6c26a', size: 0.75, hp: 55, atk: 8, spd: 0.06, diet: 'hunt', prey: 'small', biomes: ['SWAMP', 'JUNGLE'], cap: 10 },
  penguin: { n: 'Penguin', cat: 'animal', shape: 'bird', c1: '#22252c', c2: '#f4f4f0', size: 0.32, hp: 6, atk: 0, spd: 0.05, diet: 'graze', biomes: ['SNOW', 'TUNDRA', 'SAND'], walk: 1, cap: 30 },
  wolf: { n: 'Wolf', cat: 'animal', shape: 'quad', c1: '#8a8d96', c2: '#d8dbe2', size: 0.45, hp: 18, atk: 5, spd: 0.13, diet: 'hunt', prey: 'small', biomes: ['FOREST', 'TAIGA', 'TUNDRA', 'GRASS'], evo: 'direwolf', cap: 22 },
  direwolf: { n: 'Direwolf', cat: 'evolved', shape: 'quad', c1: '#4b4652', c2: '#a8a3b4', size: 0.7, hp: 60, atk: 12, spd: 0.15, diet: 'hunt', prey: 'any', biomes: ['FOREST', 'TAIGA', 'TUNDRA', 'GRASS'], cap: 12 },
  bear: { n: 'Bear', cat: 'animal', shape: 'quad', c1: '#5a3f2c', c2: '#2c201a', size: 0.65, hp: 45, atk: 9, spd: 0.08, diet: 'hunt', prey: 'small', biomes: ['FOREST', 'TAIGA'], evo: 'cavebear', cap: 14 },
  cavebear: { n: 'Cave Bear', cat: 'evolved', shape: 'quad', c1: '#3b2a20', c2: '#e2d6c0', size: 1.0, hp: 140, atk: 18, spd: 0.08, diet: 'hunt', prey: 'any', biomes: ['FOREST', 'TAIGA', 'HILLS'], cap: 8 },
  fox: { n: 'Fox', cat: 'animal', shape: 'quad', c1: '#d0702c', c2: '#ffffff', size: 0.33, hp: 8, atk: 3, spd: 0.13, diet: 'hunt', prey: 'tiny', biomes: ['GRASS', 'FOREST', 'TAIGA'], cap: 20 },
  croc: { n: 'Crocodile', cat: 'animal', shape: 'serpent', c1: '#4d6b3a', c2: '#c9c48a', size: 0.7, hp: 40, atk: 9, spd: 0.06, diet: 'hunt', prey: 'any', biomes: ['SWAMP', 'JUNGLE'], cap: 12 },
  beetle: { n: 'Beetle', cat: 'insect', shape: 'bug', c1: '#2e4a3a', c2: '#6fd0a0', size: 0.3, hp: 6, atk: 1, spd: 0.07, diet: 'graze', biomes: null, evo: 'warbeetle', cap: 40 },
  warbeetle: { n: 'War Beetle', cat: 'evolved', shape: 'bug', c1: '#2a2f45', c2: '#e0b040', size: 0.7, hp: 70, atk: 10, spd: 0.08, diet: 'hunt', prey: 'any', biomes: null, horns: 1, cap: 15 },
  ants: { n: 'Ant Colony', cat: 'insect', shape: 'swarm', c1: '#3a2218', c2: '#7a4a30', size: 0.5, hp: 10, atk: 1, spd: 0.06, diet: 'graze', biomes: null, cap: 15 },
  bees: { n: 'Bee Swarm', cat: 'insect', shape: 'swarm', c1: '#f0c030', c2: '#3a2a10', size: 0.5, hp: 6, atk: 1, spd: 0.1, diet: 'graze', biomes: ['GRASS', 'FOREST', 'SAVANNA', 'JUNGLE'], fly: 1, special: 'pollinate', cap: 15 },
  locusts: { n: 'Locust Swarm', cat: 'insect', shape: 'swarm', c1: '#8a8a3a', c2: '#c8c070', size: 0.8, hp: 12, atk: 0, spd: 0.14, diet: 'graze', biomes: null, fly: 1, special: 'devour', cap: 10 },
  spider: { n: 'Giant Spider', cat: 'insect', shape: 'bug', c1: '#2a2228', c2: '#c03030', size: 0.55, hp: 35, atk: 8, spd: 0.1, diet: 'hunt', prey: 'any', biomes: ['FOREST', 'JUNGLE', 'SWAMP'], legs: 1, cap: 12 },
  fireflies: { n: 'Fireflies', cat: 'insect', shape: 'swarm', c1: '#e8ff8a', c2: '#a0c040', size: 0.6, hp: 3, atk: 0, spd: 0.06, diet: 'graze', biomes: ['FOREST', 'SWAMP', 'JUNGLE', 'GRASS'], fly: 1, glow: '220,255,140', cap: 20 },
  phoenix: { n: 'Phoenix', cat: 'magic', shape: 'bird', c1: '#ff7a2a', c2: '#ffe070', size: 0.8, hp: 220, atk: 14, spd: 0.2, diet: 'none', biomes: null, fly: 1, glow: '255,160,60', special: 'rebirth', cap: 4 },
  moonhorn: { n: 'Moonhorn', cat: 'magic', shape: 'quad', c1: '#eef0ff', c2: '#b8a8ff', size: 0.65, hp: 90, atk: 8, spd: 0.1, diet: 'graze', biomes: ['FOREST', 'GRASS', 'TAIGA'], horns: 1, glow: '200,190,255', special: 'heal', cap: 6 },
  wisp: { n: 'Wisp', cat: 'magic', shape: 'orb', c1: '#a8f0ff', c2: '#ffffff', size: 0.3, hp: 20, atk: 0, spd: 0.07, diet: 'none', biomes: ['FOREST', 'SWAMP', 'TAIGA'], fly: 1, glow: '150,240,255', cap: 15 },
  slime: { n: 'Slime', cat: 'magic', shape: 'blob', c1: '#6fe07a', c2: '#d8ffd0', size: 0.45, hp: 40, atk: 3, spd: 0.05, diet: 'hunt', prey: 'small', biomes: null, special: 'split', cap: 30 },
  stormbird: { n: 'Stormbird', cat: 'magic', shape: 'bird', c1: '#3a4a7a', c2: '#a8d8ff', size: 0.9, hp: 160, atk: 12, spd: 0.22, diet: 'none', biomes: null, fly: 1, glow: '160,200,255', special: 'storm', cap: 4 },
  frostwalker: { n: 'Frost Wanderer', cat: 'terra', shape: 'giant', c1: '#cfe6f6', c2: '#6fa8d8', size: 1.0, hp: 400, atk: 10, spd: 0.04, diet: 'none', biomes: null, special: 'terra', terra: 'SNOW', cap: 3 },
  treant: { n: 'Grove Warden', cat: 'terra', shape: 'giant', c1: '#5a4230', c2: '#4f9a4a', size: 1.0, hp: 400, atk: 10, spd: 0.035, diet: 'none', biomes: null, special: 'terra', terra: 'FOREST', cap: 3 },
  cinderwalker: { n: 'Cinder Walker', cat: 'terra', shape: 'giant', c1: '#3a2a26', c2: '#ff7a30', size: 1.0, hp: 400, atk: 14, spd: 0.04, diet: 'none', biomes: null, special: 'terra', terra: 'BURN', glow: '255,120,50', cap: 3 },
  dunestrider: { n: 'Dune Strider', cat: 'terra', shape: 'giant', c1: '#d6b47a', c2: '#8a6a3a', size: 1.0, hp: 400, atk: 10, spd: 0.045, diet: 'none', biomes: null, special: 'terra', terra: 'DESERT', cap: 3 },
  stonegiant: { n: 'Mountain Shaper', cat: 'terra', shape: 'giant', c1: '#7d7670', c2: '#b8b0a6', size: 1.1, hp: 600, atk: 16, spd: 0.03, diet: 'none', biomes: null, special: 'terra', terra: 'RAISE', cap: 3 },
  hive: { n: 'Hive Mound', cat: 'spawner', shape: 'mound', c1: '#8a6a3a', c2: '#2a1a10', size: 1.0, hp: 300, atk: 0, spd: 0, diet: 'none', biomes: null, spawns: 'beetle', cap: 4 },
  rift: { n: 'Ember Rift', cat: 'spawner', shape: 'rift', c1: '#2a0f12', c2: '#ff5a2a', size: 1.0, hp: 400, atk: 0, spd: 0, diet: 'none', biomes: null, spawns: 'imp', glow: '255,90,40', cap: 4 },
  crypt: { n: 'Bone Crypt', cat: 'spawner', shape: 'mound', c1: '#5a5862', c2: '#d8d4c8', size: 1.0, hp: 350, atk: 0, spd: 0, diet: 'none', biomes: null, spawns: 'undead', cap: 4 },
  imp: { n: 'Imp', cat: 'hostile', shape: 'humanoid', c1: '#c23a2a', c2: '#ffb040', size: 0.4, hp: 25, atk: 6, spd: 0.11, diet: 'hunt', prey: 'people', biomes: null, cap: 40 },
  undead: { n: 'Restless Dead', cat: 'undead', shape: 'humanoid', c1: '#7f9a72', c2: '#c8d8b8', size: 0.42, hp: 30, atk: 6, spd: 0.07, diet: 'hunt', prey: 'people', biomes: null, special: 'infect', cap: 300 },
};
for (const k in CREATURES) { const c = CREATURES[k]; c.key = k; c.r1 = hexToRgb(c.c1); c.r2 = hexToRgb(c.c2); c.bA = c.biomes ? BIOMES.map(b => c.biomes.indexOf(b.k) >= 0) : null; }
const CREATURE_CATS = [
  { id: 'animal', n: 'Animals' }, { id: 'insect', n: 'Insects' }, { id: 'magic', n: 'Magical' },
  { id: 'terra', n: 'Terraformers' }, { id: 'spawner', n: 'Spawners' }, { id: 'hostile', n: 'Fiends' }, { id: 'undead', n: 'Undead' }, { id: 'evolved', n: 'Evolved' }
];
const MONSTERS = {
  dragon: { n: 'Dragon', hp: 1100, speed: 0.32, fly: 1, names: ['Vyrmathax', 'Scorchwing', 'Ashmaw', 'Kaelthrys', 'Ignivar', 'Morrowgast', 'Cindervane', 'Sulfra'] },
  kraken: { n: 'Kraken', hp: 1300, speed: 0.16, sea: 1, names: ['the Deep Mother', 'Thalassor', 'Grimtide', 'the Coiled King'] },
  wyrm: { n: 'Sandwyrm', hp: 900, speed: 0.3, names: ['Duneeater', 'the Burrower', 'Shai-Kor', 'Hollowmaw'] },
  ufo: { n: 'Visitor Saucer', hp: 600, speed: 0.42, fly: 1, names: ['Unknown Craft', 'The Visitors', 'Object 7', 'The Watchers'] },
  titan: { n: 'Stone Titan', hp: 2800, speed: 0.07, names: ['Korgath', 'the Walking Hill', 'Olmeth', 'the Last Colossus'] },
};

/* ---------- flavor text ---------- */
const REL_ADJ = ['Burning', 'Silent', 'Seventh', 'Hollow', 'Radiant', 'Pale', 'Eternal', 'Weeping', 'Golden', 'Endless', 'Veiled', 'Crimson', 'Last', 'Shining', 'Sunken', 'Iron', 'Wandering', 'Starborn', 'Twin', 'Ashen', 'Patient', 'Thousandfold'];
const REL_NOUN = ['Flame', 'Eye', 'Tide', 'Root', 'Star', 'Moon', 'Serpent', 'Mountain', 'Hand', 'Crown', 'Path', 'Bloom', 'Void', 'Song', 'Light', 'Stone', 'Storm', 'Seed', 'Dawn', 'Wheel', 'Mother', 'Gate'];
const REL_FMT = ['Faith of the {a} {n}', 'Cult of the {a} {n}', 'Order of the {n}', 'Church of the {a} {n}', 'Way of the {a} {n}', 'Children of the {n}', 'Covenant of the {a} {n}'];
const PLAGUE_A = ['Crimson', 'Grey', 'Weeping', 'Black', 'Pale', 'Sweating', 'Laughing', 'Rotting', 'Burning', 'Shivering', 'Blue', 'Silent'];
const PLAGUE_N = ['Cough', 'Rot', 'Fever', 'Pox', 'Blight', 'Death', 'Plague', 'Sickness', 'Flux', 'Wasting'];
const CASUS = ['over a border dispute', 'to claim the river valleys', 'in a holy war', 'for the glory of the throne', 'after a royal insult', 'over stolen herds', 'to seize the iron mines', 'over trade routes', 'to avenge an old defeat', 'for living space', 'over a disputed succession'];
const GREAT_KINDS = [
  { k: 'scientist', n: 'Great Scientist', icon: '🔭' },
  { k: 'general', n: 'Great General', icon: '🗡️' },
  { k: 'prophet', n: 'Great Prophet', icon: '📿' },
  { k: 'artist', n: 'Great Artist', icon: '🎨' },
  { k: 'explorer', n: 'Great Explorer', icon: '🧭' },
];
const EVENT_CATS = {
  war: { n: 'War', icon: '⚔️' }, peace: { n: 'Diplomacy', icon: '🕊️' }, era: { n: 'Progress', icon: '💡' },
  found: { n: 'Settlement', icon: '🏕️' }, fall: { n: 'Collapse', icon: '💀' }, rebel: { n: 'Revolt', icon: '✊' },
  ruler: { n: 'Rulers', icon: '👑' }, faith: { n: 'Faith', icon: '✨' }, evo: { n: 'Evolution', icon: '🧬' },
  disaster: { n: 'Disaster', icon: '🌋' }, monster: { n: 'Monster', icon: '🐉' }, plague: { n: 'Plague', icon: '🦠' },
  wonder: { n: 'Wonder', icon: '🏛️' }, ascend: { n: 'Ascension', icon: '🌌' }, omen: { n: 'Omen', icon: '🌠' },
  god: { n: 'Divine', icon: '☀️' }, great: { n: 'Great person', icon: '⭐' }, colony: { n: 'Colony', icon: '⛵' }, fav: { n: 'Favorites', icon: '💛' },
  plot: { n: 'Intrigue', icon: '🗡️' }, crime: { n: 'Crime', icon: '⚖️' }, art: { n: 'Artifacts', icon: '🏺' }, life: { n: 'Lives', icon: '🎭' },
  trade: { n: 'Trade', icon: '🪙' }
};
