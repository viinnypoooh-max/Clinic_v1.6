// ============ ЦИКЛ ============
let lastTime=0, spawnAcc=0, uiAcc=0, goalAcc=0, inspAcc=0;
function setSpeed(s){
  if(state.dayEnded || state.gameOver) return;
  state.speed=s;
  const pb=document.getElementById('sp1');
  if(pb) pb.classList.remove('blink');
  for(let i=0;i<=3;i++){
    const b=document.getElementById('sp'+i);
    if(b) b.classList.toggle('active', i===s);
  }
  const lbl=document.getElementById('speedLabel');
  if(lbl){
    const compact=window.matchMedia('(max-width:900px)').matches;
    lbl.textContent = s===0 ? (compact?'⏸ Пауза':'⏸ Пауза · Space') : (compact?'▶ ×'+s:'▶ x'+s);
    lbl.classList.toggle('paused', s===0);
  }
  Sfx.play('click');
}
function updateTime(dt){
  state.time += dt*DAY_SPEED;
  if(state.time>=DAY_END) endDay();
}
function endDay(){
  state.dayEnded=true; state.speed=0;
  let salary=0;
  for(const s of state.staff) salary += STAFF_TYPES[s.type].salary;
  state.money -= salary;
  state.lastSalary = salary;
  addLog(`День ${state.day} окончен. Зарплаты: −${salary}₽`, 'info');
  Sfx.play('day');
  saveGame();
  pulseMoney();
  setTimeout(()=>{
    if(state.money<0 || state.reputation<=0) showLossModal();
    else showDayEndModal(salary);
  },420);
}
function nextDay(){
  state.day++;
  state.time=DAY_START;
  state.dayEnded=false;
  state.dayIncome=0;
  state.dayServed=0;
  state.dayAngry=0;
  state.dayMystery=0;
  for(const p of state.patients) releaseAll(p.id);
  state.patients=[];
  for(const r of state.rooms) r.busy=null;
  spawnAcc=0;
  planDayEvent();
  setSpeed(1);
  updateUI(true);
}
function checkLevelComplete(){
  if(state.levelCompleted || state.dayEnded || state.gameOver) return;
  if(areAllGoalsDone()){
    state.levelCompleted=true;
    state.speed=0;
    flash();
    for(let i=0;i<5;i++) burst(rand(120,LOGICAL_W-120), rand(80,LOGICAL_H-120),'coin',10,PAL.amber);
    Sfx.play('level');
    saveGame();
    setTimeout(showLevelCompleteModal, 500);
  }
}
function restartLevel(){
  applyLevel(currentLevelIndex);
  saveGame(); updateUI(true); showLevelIntro();
}
function newGame(){
  clearSave();
  applyLevel(0);
  updateUI(true); showLevelIntro();
}
function gameLoop(ts){
  if(!lastTime) lastTime=ts;
  const raw=Math.min(0.05,(ts-lastTime)/1000);
  lastTime=ts;
  const dt=raw*state.speed;
  const time=ts/1000;
  if(state.started && !state.dayEnded && !state.gameOver && state.speed>0){
    updateTime(dt);
    updateEvents();
    updatePatients(dt);
    updateStaffAnim(dt);
    state.bumpAcc = Math.max(0, state.bumpAcc - dt*0.5);
    checkBumpHint();
    const lvl=getCurrentLevel();
    if(state.time>=DAY_START && state.time<DAY_END-0.6){
      spawnAcc+=dt;
      const rec=roomsOfType('reception').some(r=>staffInRoom(r));
      const rushing = state.rushUntil > state.time;
      const interval = rushing ? 1.2 : lvl.spawnInterval*(1.15-state.reputation/400);
      const cap = lvl.maxVisitors + (rushing?3:0);
      if(spawnAcc>=interval){
        spawnAcc=0;
        if(rec && state.patients.length<cap) spawnPatient();
      }
    }
    checkLevelComplete();
    if(state.reputation<=0 && !state.gameOver){
      state.gameOver=true; state.speed=0; Sfx.play('lose'); showLossModal();
    }
  }
  updateEffects(raw);
  uiAcc+=raw;
  if(uiAcc>0.12){ uiAcc=0; updateStats(); updateHint(); updateEventChip(); }
  goalAcc+=raw;
  if(goalAcc>0.3){ goalAcc=0; updateGoalsUI(); updateShopUI(); updateTutorial(); updatePlaceBar(); }
  inspAcc+=raw;
  if(inspAcc>0.35){ inspAcc=0; updateInspector(); updatePatientCard(); }
  render(time);
  requestAnimationFrame(gameLoop);
}
// ============ СОБЫТИЯ ============
const EVENT_DEFS = {
  rush:  { name:'Наплыв пациентов',     icon:'🌊', lead:1.5 },
  vip:   { name:'VIP-пациент',          icon:'👑', lead:1.2 },
  break: { name:'Поломка оборудования', icon:'⚠️', lead:1.0 },
  donor: { name:'День донора',          icon:'🎁', lead:1.0 }
};
function planDayEvent(){
  state.dayEvent = null;
  if(state.eventsLeft<=0 || state.day<3) return;
  state.dayEvent = { type:pick(['rush','vip','break','donor']), at:rand(10,17), announced:false, fired:false };
}
function updateEvents(){
  const ev=state.dayEvent;
  if(!ev || ev.fired) return;
  const def=EVENT_DEFS[ev.type];
  if(!ev.announced && state.time >= ev.at - def.lead){
    ev.announced=true;
    const hh=Math.floor(ev.at), mm=Math.floor((ev.at-hh)*60);
    addLog(`⚠ Анонс: в ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')} — ${def.name}`,'warn');
    Sfx.play('click');
  }
  if(ev.announced && state.time >= ev.at) fireDayEvent();
}
function fireDayEvent(){
  const ev=state.dayEvent;
  if(!ev) return;
  ev.fired=true;
  state.eventsLeft--;
  const def=EVENT_DEFS[ev.type];
  switch(ev.type){
    case 'rush':
      state.rushUntil = state.time + 2.0;
      addLog(`${def.icon} НАПЛЫВ: волна пациентов идёт ~2 часа!`,'warn');
      Sfx.play('angry');
      break;
    case 'vip':
      spawnVipPatient();
      addLog(`${def.icon} VIP в клинике: оплата ×3, но терпение вдвое меньше!`,'warn');
      Sfx.play('quest');
      break;
    case 'break': {
      const cand=state.rooms.filter(r=>RL(r).kind==='office' && staffInRoom(r) && !r.broken);
      if(!cand.length){ addLog(`${def.icon} Поломка обошла стороной: ломаться нечему`,'info'); break; }
      const r=pick(cand);
      r.broken=true;
      addLog(`${def.icon} ПОЛОМКА: ${ROOM_TYPES[r.type].name} лечит ×0.5. Ремонт — в инспекторе кабинета`,'bad');
      burst(r.x*TILE+TILE*1.5, r.y*TILE+TILE, 'puff', 10, PAL.coral);
      Sfx.play('error');
      break;
    }
    case 'donor':
      state.donorArmed=true;
      addLog(`${def.icon} День донора: следующий вылеченный заплатит ×2 и даст +2 репутации!`,'good');
      Sfx.play('quest');
      break;
  }
  saveGame();
}
// Подсказка о тесноте — не чаще раза в день
function checkBumpHint(){
  if(state.bumpAcc > 8 && state.bumpWarnDay !== state.day){
    state.bumpWarnDay = state.day;
    state.bumpAcc = 0;
    addLog('⚠ Пациенты застревают в узком проходе: расширьте до 2 клеток или отставьте скамейки','warn');
    Sfx.play('error');
  }
}