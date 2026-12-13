// ============ УРОВНИ ============
const LEVELS = [
  {
    id:1, name:'Первая помощь',
    intro:'Начало пути. Обучение проведёт вас за руку: ресепшн, администратор, кабинет терапевта и первые пациенты. Комнаты поворачиваются клавишей R или правым кликом, клик по кабинету открывает управление.',
    startMoney:5000, startRep:50,
    rooms:['reception','therapy','waiting'],
    staff:['admin','therapist'],
    diseases:['cold'],
    mysteryChance:0,
    spawnInterval:7, maxVisitors:4, eventsMin:0, eventsMax:0,
    goals:[{type:'rooms',target:2},{type:'served',target:6}]
  },
  {
    id:2, name:'Зубы и нервы',
    intro:'Слава растёт: зубная боль и аллергия. Скамейки — открытая зона, сидящие злятся вдвое медленнее. Репутацию дают сложные случаи, а не справки. Пустой кабинет мигает янтарным и показывает 👨‍⚕️? — кликните по нему, чтобы нанять врача. Цель разнообразия: лечите разные жалобы.',
    startMoney:7500, startRep:55,
    rooms:['reception','therapy','dental','waiting'],
    staff:['admin','therapist','dentist'],
    diseases:['cold','tooth','allergy'],
    mysteryChance:0,
    spawnInterval:6, maxVisitors:5, eventsMin:0, eventsMax:0,
    goals:[{type:'served',target:16},{type:'earn',target:7000},{type:'staff',target:3},{type:'variety',target:2}]
  },
  {
    id:3, name:'Диагностика',
    intro:'Переломы, анализы, гастрит. Появились медсёстры — нанимайте через клик по кабинету, они ускоряют лечение на 50%. И главное: пациенты «с загадкой» ❓ — диагноз неизвестен, цепочка терапевт → лаборатория → терапевт → специалист покажет, что лечить.',
    startMoney:11000, startRep:60,
    rooms:['reception','therapy','dental','xray','lab','waiting'],
    staff:['admin','therapist','dentist','radiologist','labtech','nurse'],
    diseases:['cold','tooth','fracture','analysis','allergy','stomach'],
    mysteryChance:0.12,
    spawnInterval:5, maxVisitors:6, eventsMin:1, eventsMax:1,
    goals:[{type:'served',target:28},{type:'variety',target:4},{type:'disease',disease:'fracture',target:4},{type:'rep',target:70}]
  },
  {
    id:4, name:'Узкие специалисты',
    intro:'Окулист, ЛОР, кардиолог и боль в спине. Улучшайте оборудование в кабинетах — скорость и оплата растут. Загадочных пациентов стало больше. Держите очередь короткой, а пациентов — спокойными.',
    startMoney:15000, startRep:65,
    rooms:['reception','therapy','dental','xray','lab','eye','ent','cardio','waiting'],
    staff:['admin','therapist','dentist','radiologist','labtech','ophthalmologist','ent','cardiologist','nurse'],
    diseases:['cold','tooth','fracture','analysis','allergy','stomach','vision','entdis','heart','back'],
    mysteryChance:0.16,
    spawnInterval:4, maxVisitors:8, eventsMin:2, eventsMax:3,
    goals:[{type:'served',target:44},{type:'earn',target:24000},{type:'nurses',target:1},{type:'happy',target:20},{type:'variety',target:6}]
  },
  {
    id:5, name:'Экзамен',
    intro:'Финал: хирург и невролог, все 12 жалоб, огромный поток и высокая планка. Пять точных диагнозов подряд — и клиника станет лучшей в городе.',
    startMoney:20000, startRep:72,
    rooms:['reception','therapy','dental','xray','lab','eye','ent','cardio','neuro','surgery','waiting'],
    staff:['admin','therapist','dentist','radiologist','labtech','ophthalmologist','ent','cardiologist','neurologist','surgeon','nurse'],
    diseases:['cold','tooth','fracture','analysis','allergy','stomach','vision','entdis','heart','nerve','back','trauma'],
    mysteryChance:0.20,
    spawnInterval:3.4, maxVisitors:10, eventsMin:3, eventsMax:4,
    goals:[{type:'served',target:66},{type:'earn',target:36000},{type:'rep',target:82},{type:'mystery',target:5},{type:'variety',target:8}]
  }
];

let currentLevelIndex = 0;
const getCurrentLevel = ()=> LEVELS[currentLevelIndex];
const levelBonus = idx => 1200 + 800*idx;

// ============ ОБУЧЕНИЕ (уровень 1) ============
const TUTORIAL = [
  { text:'Постройте ресепшн', hint:'Вкладка «Комнаты» → Ресепшн → двигайте призрак по полю → «Установить». R — поворот. Совет: между комнатами оставляйте проход 2 клетки.',
    tab:'rooms', shop:'reception', reward:300, check:()=>roomsOfType('reception').length>0 },
  { text:'Наймите администратора', hint:'Кликните по ресепшену → в панели кабинета «Нанять: Администратор».',
    tab:'rooms', shop:null, reward:300, check:()=>state.staff.some(s=>s.type==='admin') },
  { text:'Постройте кабинет терапевта', hint:'Под дверью нужен свободный проход. Кнопка ▶ вверху — старт дня, ⏸ — пауза, ⏩⏭ — ускорение.',
    tab:'rooms', shop:'therapy', reward:400, check:()=>roomsOfType('therapy').length>0 },
  { text:'Наймите терапевта', hint:'Кликните по кабинету терапевта → «Нанять: Терапевт». Или через вкладку «Персонал» (если открыта).',
    tab:'rooms', shop:null, reward:400, check:()=>state.staff.some(s=>s.type==='therapist') },
  { text:'Вылечите 3 пациентов', hint:'Нажмите ▶ если игра на паузе. Пациенты пойдут сами. Следите за очередью ⏳ и раздражением.',
    tab:null, shop:null, reward:600, check:()=>state.served>=3 }
];

// ============ ЦЕЛИ ============
function getGoalText(g){
  switch(g.type){
    case 'money':  return `Накопить ${g.target.toLocaleString('ru-RU')}₽`;
    case 'earn':   return `Заработать ${g.target.toLocaleString('ru-RU')}₽`;
    case 'served': return `Вылечить ${g.target} пациентов`;
    case 'staff':  return `Нанять ${g.target} сотрудников`;
    case 'nurses': return `Нанять ${g.target} медсестёр`;
    case 'rep':    return `Репутация ${g.target}%`;
    case 'rooms':  return `Построить ${g.target} комнаты`;
    case 'happy':  return `Вылечить без раздражения: ${g.target}`;
    case 'variety':return `Разных видов жалоб вылечено: ${g.target}`;
    case 'disease':return `Вылечить «${DISEASES[g.disease].name}»: ${g.target}`;
    case 'mystery':return `Поставить точный диагноз ❓: ${g.target}`;
  }
  return '';
}
function getGoalCurrent(g){
  switch(g.type){
    case 'money':  return state.money;
    case 'earn':   return state.earned;
    case 'served': return state.served;
    case 'staff':  return state.staff.length;
    case 'nurses': return state.staff.filter(s=>s.type==='nurse').length;
    case 'rep':    return state.reputation;
    case 'rooms':  return state.rooms.length;
    case 'happy':  return state.happyServed;
    case 'variety':return Object.keys(state.treatedByDisease).length;
    case 'disease':return state.treatedByDisease[g.disease]||0;
    case 'mystery':return state.mysterySolved;
  }
  return 0;
}
const isGoalDone = g => getGoalCurrent(g) >= g.target;
const areAllGoalsDone = ()=> getCurrentLevel().goals.every(isGoalDone);

// ============ ПЕРЕКЛЮЧЕНИЕ ============
function applyLevel(idx, opts){
  opts = opts || {};
  currentLevelIndex = clamp(idx, 0, LEVELS.length-1);
  const lvl = getCurrentLevel();

  state.level = lvl.id;
  state.levelCompleted = false;
  state.money = lvl.startMoney + (opts.carry||0) + (opts.bonus||0);
  state.reputation = lvl.startRep;
  state.day = 1;
  state.time = DAY_START;
  state.served = 0;
  state.earned = 0;
  state.happyServed = 0;
  state.mysterySolved = 0;
  state.treatedByDisease = {};
  state.dayIncome = 0;
  state.dayServed = 0;
  state.dayAngry = 0;
  state.dayMystery = 0;
  state.eventsLeft = randInt(lvl.eventsMin||0, lvl.eventsMax||0);
  state.dayEvent = null;
  state.rushUntil = 0;
  state.donorArmed = false;
  state.bumpAcc = 0;
  state.bumpWarnDay = 0;
  state.angryTotal = 0;
  state.lastSalary = 0;
  state.tutorialStep = 0;
  state.tutorialDone = currentLevelIndex > 0;
  state.speed = 1;
  state.rooms = [];
  state.staff = [];
  state.patients = [];
  state.selectedTool = null;
  state.dayEnded = false;
  state.gameOver = false;
  state.grid = [];
  for(let y=0;y<GRID_H;y++){ state.grid[y]=[]; for(let x=0;x<GRID_W;x++) state.grid[y][x]=null; }

  occ.clear();
  particles.length = 0;
  floaters.length = 0;
  rebuildNav();
  closeInspector();
  shopSig = '';
  questShownStep = -1;
}

function startNextLevel(){
  if(currentLevelIndex + 1 >= LEVELS.length) return;
  const carry = Math.max(0, Math.floor(state.money*0.3));
  const bonus = levelBonus(currentLevelIndex);
  applyLevel(currentLevelIndex+1, { carry, bonus });
  saveGame();
  updateUI(true);
  showLevelIntro();
}