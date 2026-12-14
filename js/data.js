// ============ СЕТКА И ВРЕМЯ ============
const GRID_W = 20, GRID_H = 13, TILE = 44;
const LOGICAL_W = GRID_W * TILE, LOGICAL_H = GRID_H * TILE;
const DAY_START = 8, DAY_END = 20, DAY_SPEED = 0.12;
const TREAT_SCALE = 0.55;
const REG_TIME = 1.6;
const NURSE_BOOST = 1.5;
const ENTRANCE = { x: 0, y: 6 };
const PROTECTED = [{ x: 0, y: 6 }, { x: 1, y: 6 }];

// ============ ОРИЕНТАЦИИ (сторона двери) ============
const ORIENT = [
  { dx: 0, dy: 1,  label: 'снизу ↓'  },
  { dx: -1, dy: 0, label: 'слева ←' },
  { dx: 0, dy: -1, label: 'сверху ↑' },
  { dx: 1, dy: 0,  label: 'справа →' }
];

// ============ ПАЛИТРА ============
const PAL = {
  floor:'#f3efe6', floorAlt:'#ebe6da', grout:'#ddd6c6',
  wall:'#2b4a58', wallTop:'#3d6474', door:'#8b5a3c',
  ink:'#1f3540', mint:'#34e0a1', cyan:'#4cc9ff', amber:'#ffb020',
  coral:'#ff5d5d', magenta:'#ff5fa2', violet:'#a78bfa', teal:'#2dd4bf'
};

// ============ КОМНАТЫ ============
const ROOM_TYPES = {
  reception:{ name:'Ресепшн',      icon:'🛎️', hue:'#4cc9ff', price:600,  desc:'Регистрация пациентов',    staff:'admin',          kind:'desk' },
  therapy:  { name:'Терапевт',     icon:'🩺', hue:'#34e0a1', price:1200, desc:'Простуда, справки',        staff:'therapist',      kind:'office' },
  dental:   { name:'Стоматолог',   icon:'🦷', hue:'#ff5fa2', price:1800, desc:'Лечение зубов',            staff:'dentist',        kind:'office' },
  xray:     { name:'Рентген',      icon:'📡', hue:'#ffb020', price:2500, desc:'Снимки и переломы',        staff:'radiologist',    kind:'office' },
  lab:      { name:'Лаборатория',  icon:'🧪', hue:'#a78bfa', price:2200, desc:'Анализы',                  staff:'labtech',        kind:'office' },
  eye:      { name:'Окулист',      icon:'👓', hue:'#38bdf8', price:2000, desc:'Проверка зрения',          staff:'ophthalmologist',kind:'office' },
  ent:      { name:'ЛОР',          icon:'👂', hue:'#2dd4bf', price:2000, desc:'Ухо, горло, нос',          staff:'ent',            kind:'office' },
  cardio:   { name:'Кардиолог',    icon:'❤️', hue:'#f43f5e', price:2600, desc:'Сердце и сосуды',          staff:'cardiologist',   kind:'office' },
  neuro:    { name:'Невролог',     icon:'🧠', hue:'#c084fc', price:2400, desc:'Нервная система',          staff:'neurologist',    kind:'office' },
  surgery:  { name:'Хирург',       icon:'🔪', hue:'#ff5d5d', price:2800, desc:'Операции и травмы',        staff:'surgeon',        kind:'office' },
  waiting:  { name:'Скамейки',     icon:'🪑', hue:'#fbbf24', price:400,  desc:'Открытая зона · 3 места',  staff:null,             kind:'waiting' }
};

// ============ ПЕРСОНАЛ ============
const STAFF_TYPES = {
  admin:          { name:'Администратор', icon:'💼', salary:100, hue:'#4cc9ff', role:'admin' },
  therapist:      { name:'Терапевт',      icon:'🩺', salary:200, hue:'#34e0a1', role:'doctor' },
  dentist:        { name:'Стоматолог',    icon:'🦷', salary:250, hue:'#ff5fa2', role:'doctor' },
  radiologist:    { name:'Рентгенолог',   icon:'📡', salary:280, hue:'#ffb020', role:'doctor' },
  labtech:        { name:'Лаборант',      icon:'🧪', salary:220, hue:'#a78bfa', role:'doctor' },
  ophthalmologist:{ name:'Окулист',       icon:'👓', salary:260, hue:'#38bdf8', role:'doctor' },
  ent:            { name:'ЛОР',           icon:'👂', salary:260, hue:'#2dd4bf', role:'doctor' },
  cardiologist:   { name:'Кардиолог',     icon:'❤️', salary:300, hue:'#f43f5e', role:'doctor' },
  neurologist:    { name:'Невролог',      icon:'🧠', salary:300, hue:'#c084fc', role:'doctor' },
  surgeon:        { name:'Хирург',        icon:'🔪', salary:320, hue:'#ff5d5d', role:'doctor' },
  nurse:          { name:'Медсестра',     icon:'💉', salary:180, hue:'#7dd3fc', role:'nurse' }
};
const HIRE_MULT = 5;

const SURNAMES = ['Соколова','Волков','Морозова','Лебедев','Крылова','Орлов','Зайцева','Медведев','Лисова','Барсуков','Ежова','Синицын','Громова','Тихонов','Ветрова','Ключников'];
const INITIALS = ['А.П.','В.И.','Н.С.','Е.Д.','М.К.','О.Л.','Т.Р.','С.В.','И.Г.','Д.А.'];
function genStaffName(type){
  const role = STAFF_TYPES[type].role;
  const prefix = role==='nurse' ? 'М/с' : role==='admin' ? 'Адм.' : 'Др.';
  return `${prefix} ${pick(SURNAMES)} ${pick(INITIALS)}`;
}
function genPatientName(){
  return `${pick(SURNAMES)} ${pick(INITIALS)}`;
}
// ============ ОБОРУДОВАНИЕ ============
const EQUIP = [
  { name:'Стандарт', speed:1.00, pay:1.00, cost:0 },
  { name:'Плюс',     speed:1.25, pay:1.15, cost:900 },
  { name:'Профи',    speed:1.55, pay:1.35, cost:2200 }
];

// ============ БОЛЕЗНИ ============

const DISEASES = {
  // ===== СУЩЕСТВУЮЩИЕ 12 =====
  cold:      { name:'Простуда',          icon:'🤧', primary:'therapy', extras:['lab','ent'],     base:5,  pay:300 },
  tooth:     { name:'Зубная боль',   icon:'😣', primary:'dental',  extras:['xray'],          base:7,  pay:520 },
  fracture:  { name:'Перелом',           icon:'🩹', primary:'xray',    extras:['surgery','lab'], base:8,  pay:720 },
  analysis:  { name:'Нужен анализ',      icon:'🤒', primary:'lab',     extras:['therapy'],       base:4,  pay:380 },
  allergy:   { name:'Аллергия',          icon:'🌿', primary:'therapy', extras:['lab','ent'],     base:5,  pay:420 },
  stomach:   { name:'Гастрит',       icon:'🤢', primary:'therapy', extras:['lab'],           base:6,  pay:480 },
  vision:    { name:'Падает зрение',     icon:'👓', primary:'eye',     extras:['neuro'],         base:6,  pay:560 },
  entdis:    { name:'Болит ухо',     icon:'👂', primary:'ent',     extras:['lab'],           base:6,  pay:540 },
  heart:     { name:'Аритмия',       icon:'❤️', primary:'cardio',  extras:['lab','neuro'],   base:9,  pay:900 },
  nerve:     { name:'Мигрень',       icon:'🧠', primary:'neuro',   extras:['xray','cardio'], base:9,  pay:860 },
  back:      { name:'Боль в спине',  icon:'🦴', primary:'neuro',   extras:['xray','surgery'],base:8,  pay:760 },
  trauma:    { name:'Травма',            icon:'🩸', primary:'surgery', extras:['xray','lab'],    base:10, pay:1050 },

  // ===== НОВЫЕ 17 =====
  // Терапевт (+3)
  angina:    { name:'Ангина',            icon:'🔴', primary:'therapy', extras:['lab'],           base:6,  pay:450 },
  bronchitis:{ name:'Бронхит',           icon:'🫁', primary:'therapy', extras:['xray','lab'],    base:7,  pay:520 },
  pressure:  { name:'Давление',          icon:'💉', primary:'therapy', extras:['cardio','lab'],  base:5,  pay:400 },

  // Стоматолог (+2)
  caries:    { name:'Кариес',            icon:'🦷', primary:'dental',  extras:['xray'],          base:6,  pay:480 },
  pulpitis:  { name:'Пульпит',           icon:'⚡', primary:'dental',  extras:['xray','lab'],    base:8,  pay:620 },

  // Рентген (+2)
  dislocation:{ name:'Вывих',            icon:'🦴', primary:'xray',    extras:['surgery'],       base:7,  pay:650 },
  crack:     { name:'Трещина',           icon:'🔍', primary:'xray',    extras:['surgery','lab'], base:9,  pay:780 },

  // Лаборатория (+2)
  anemia:    { name:'Анемия',            icon:'🩸', primary:'lab',     extras:['therapy'],       base:5,  pay:420 },
  diabetes:  { name:'Диабет',            icon:'🍬', primary:'lab',     extras:['therapy','cardio'],base:6,pay:480 },

  // Окулист (+2)
  conjunctivitis:{ name:'Конъюнктивит',  icon:'👁️', primary:'eye',     extras:['lab'],           base:5,  pay:480 },
  myopia:    { name:'Близорукость',      icon:'🔭', primary:'eye',     extras:['neuro'],         base:6,  pay:520 },

  // ЛОР (+2)
  sinusitis: { name:'Гайморит',          icon:'👃', primary:'ent',     extras:['xray','lab'],    base:7,  pay:580 },
  tonsillitis:{ name:'Тонзиллит',        icon:'🗣️', primary:'ent',     extras:['lab'],           base:6,  pay:540 },

  // Кардиолог (+2)
  hypertension:{ name:'Гипертония',      icon:'📈', primary:'cardio',  extras:['lab','neuro'],   base:8,  pay:850 },
  anginaPec: { name:'Стенокардия',       icon:'💔', primary:'cardio',  extras:['lab','xray'],    base:10, pay:950 },

  // Невролог (+2)
  neuralgia: { name:'Невралгия',         icon:'⚡', primary:'neuro',   extras:['xray','lab'],    base:8,  pay:780 },
  insomnia:  { name:'Бессонница',        icon:'😴', primary:'neuro',   extras:['therapy','lab'], base:7,  pay:720 },

  // Хирург (+2)
  appendicitis:{ name:'Аппендицит',      icon:'🔪', primary:'surgery', extras:['lab','xray'],    base:12, pay:1200 },
  burn:      { name:'Ожог',              icon:'🔥', primary:'surgery', extras:['lab'],           base:11, pay:1100 }
};

// ============ СЛОЖНОСТЬ ============
const TIERS = [
  { max:0.75, name:'Справка',        short:'справка',      rep:0.2 },
  { max:1.5,  name:'Обычный приём',  short:'приём',        rep:0.9 },
  { max:2.3,  name:'Сложный случай', short:'сложный',      rep:2.0 },
  { max:99,   name:'Обследование',   short:'обследование', rep:3.2 }
];

// ============ ПЛАНИРОВКИ (базовая ориентация: дверь снизу) ============
const BASE_LAYOUTS = {
  office:{
    door:{x:1,y:1}, service:{x:2,y:0}, staff:{x:0,y:0}, nurse:{x:0,y:1}, equip:{x:1,y:0},
    walk:[{x:1,y:1},{x:2,y:1},{x:2,y:0}],
    furniture:[{x:0,y:0,t:'chair'},{x:1,y:0,t:'desk'},{x:2,y:0,t:'stool'},{x:0,y:1,t:'cabinet'}]
  },
  desk:{
    door:{x:1,y:1}, service:{x:2,y:1}, staff:{x:0,y:0}, nurse:null, equip:null,
    walk:[{x:1,y:1},{x:2,y:1}],
    furniture:[{x:0,y:0,t:'chair'},{x:1,y:0,t:'counter'},{x:2,y:0,t:'counter'},{x:0,y:1,t:'plant'}]
  },
  waiting:{
    door:null, service:null, staff:null, nurse:null, equip:null,
    walk:[{x:0,y:0},{x:1,y:0},{x:2,y:0}],
    seats:[{x:0,y:0},{x:1,y:0},{x:2,y:0}],
    furniture:[{x:0,y:0,t:'bench'},{x:1,y:0,t:'bench'},{x:2,y:0,t:'bench'}]
  }
};

function rotPoint(x,y,ori,W,H){
  switch(ori){
    case 1: return {x:H-1-y, y:x};
    case 2: return {x:W-1-x, y:H-1-y};
    case 3: return {x:y, y:W-1-x};
    default:return {x,y};
  }
}

const LAYOUT_CACHE = {};
function getRoomLayout(type,ori){
  ori = ori||0;
  const key = type+'_'+ori;
  if(LAYOUT_CACHE[key]) return LAYOUT_CACHE[key];
  const def = ROOM_TYPES[type];
  const base = BASE_LAYOUTS[def.kind];
  const W = 3, H = def.kind==='waiting' ? 1 : 2;
  const dims = ori%2===0 ? {w:W,h:H} : {w:H,h:W};
  const tp = p => p ? rotPoint(p.x,p.y,ori,W,H) : null;
  const L = {
    kind:def.kind, open:def.kind==='waiting', dims, dir:ORIENT[ori],
    door:tp(base.door), service:tp(base.service), staff:tp(base.staff),
    nurse:tp(base.nurse), equip:tp(base.equip),
    walk:base.walk.map(tp),
    seats:(base.seats||[]).map(tp),
    furniture:base.furniture.map(f=>{ const p=rotPoint(f.x,f.y,ori,W,H); return {x:p.x,y:p.y,t:f.t}; })
  };
  LAYOUT_CACHE[key]=L;
  return L;
}
const RL = r => getRoomLayout(r.type, r.ori||0);
const roomDims = (type,ori) => getRoomLayout(type,ori).dims;

// ============ УТИЛИТЫ ============
const clamp = (v,a,b)=> v<a?a:(v>b?b:v);
const rand  = (a,b)=> a + Math.random()*(b-a);
const pick  = arr => arr[Math.floor(Math.random()*arr.length)];
const randInt=(a,b)=> a+Math.floor(Math.random()*(b-a+1));
const fmtMoney = v => Math.floor(v).toLocaleString('ru-RU') + '₽';
const tileCenter = (x,y)=> ({ x:x*TILE+TILE/2, y:y*TILE+TILE/2 });
function tierOf(c){ for(const t of TIERS) if(c<=t.max) return t; return TIERS[3]; }
function shuffle(a){ const r=a.slice(); for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]];} return r; }