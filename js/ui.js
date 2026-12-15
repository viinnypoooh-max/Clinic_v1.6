// ============ UI ============
let currentTab='rooms', shopSig='', inspectorRoomId=null;
let questShownStep=-1, questCelebrate=false;
let shopOpen=false, goalsOpen=false;
const isMobileUI = ()=> window.matchMedia('(max-width: 900px)').matches;
const isCoarseUI = ()=> window.matchMedia('(pointer: coarse)').matches;

function closeDrawers(){
  shopOpen=false; goalsOpen=false;
  const s=document.getElementById('shop'); if(s) s.classList.remove('open');
  const g=document.getElementById('goals'); if(g) g.classList.remove('open');
}
// v2.1: плавающая панель действий призрака
function updatePlaceBar(){
  const bar=document.getElementById('placeBar');
  if(!bar) return;
  const show = !!state.selectedTool && state.selectedTool.kind==='room'
    && isCoarseUI() && state.started && !state.dayEnded && !state.gameOver
    && !shopOpen && !goalsOpen;
  bar.classList.toggle('hidden', !show);
  if(!show) return;
  const btn=document.getElementById('placeGoBtn');
  let ok=false;
  if(mouseTile){
    ok=placementValid(state.selectedTool.type, state.selectedTool.ori||0, mouseTile.x, mouseTile.y).ok;
  }
  if(btn) btn.disabled=!ok;
}



function pulseMoney(){
  const el=document.getElementById('money');
  if(!el) return;
  el.classList.remove('pulse');
  void el.offsetWidth;
  el.classList.add('pulse');
}
function updateStats(){
  document.getElementById('money').textContent = fmtMoney(state.money);
  document.getElementById('day').textContent = `День ${state.day}`;
  const h=Math.floor(state.time), m=Math.floor((state.time-h)*60);
  document.getElementById('time').textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
  document.getElementById('rep').textContent = Math.floor(state.reputation)+'%';
  document.getElementById('served').textContent = state.served;
  document.getElementById('rooms').textContent = state.rooms.length;
  document.getElementById('queue').textContent = state.patients.filter(p=>p.state==='queue').length;
  const t=clamp((state.time-DAY_START)/(DAY_END-DAY_START),0,1);
  document.getElementById('dayBar').style.width = (t*100)+'%';
  document.getElementById('repBar').style.width = clamp(state.reputation,0,100)+'%';
  const dayIcon=document.getElementById('dayIcon');
  if(dayIcon) dayIcon.textContent = t<0.18?'🌅':t<0.68?'☀️':t<0.9?'🌇':'🌙';
  const lvl=getCurrentLevel();
  document.getElementById('levelChip').textContent = `🏥 Уровень ${lvl.id} · ${lvl.name}`;
  let salary=0;
  for(const s of state.staff) salary += STAFF_TYPES[s.type].salary;
  const salEl=document.getElementById('salary');
  salEl.textContent = salary>0
    ? `Зарплаты: −${salary.toLocaleString('ru-RU')}₽/день`
    : 'Зарплаты: 0₽/день';
  salEl.classList.toggle('danger', salary>0 && state.money < salary);
}
function updateGoalsUI(){
  const lvl=getCurrentLevel();
  document.getElementById('goalsTitle').textContent = `🎯 Уровень ${lvl.id}: ${lvl.name}`;
  let doneCount=0;
  document.getElementById('goalsList').innerHTML = lvl.goals.map(g=>{
    const cur=getGoalCurrent(g), done=cur>=g.target;
    if(done) doneCount++;
    const pct=clamp(cur/g.target*100,0,100);
    return `<div class="goal ${done?'done':''}">
      <div class="goal-check">${done?'✓':''}</div>
      <div class="goal-text">${getGoalText(g)}
        <div class="goal-bar"><i style="width:${pct}%"></i></div>
      </div>
      <div class="goal-progress">${Math.min(Math.floor(cur),g.target)}/${g.target}</div>
    </div>`;
  }).join('');
  const gb=document.getElementById('goalsBtn');
  if(gb){
    const allDone=doneCount>=lvl.goals.length;
    gb.innerHTML=`🎯 Цели ${doneCount}/${lvl.goals.length}${allDone?'':' <span class="gb-dot"></span>'}`;
  }
}
function switchTab(tab){
  currentTab='rooms'; shopSig='';
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active', t.dataset.tab==='rooms'));
  updateShopUI(); Sfx.play('click');
}
function activeQuest(){
  if(!state.started || state.tutorialDone || currentLevelIndex!==0) return null;
  return TUTORIAL[state.tutorialStep] || null;
}
function updateShopUI(){
  const lvl=getCurrentLevel();
  const quest=activeQuest();
  const sig=`${currentTab}|${state.selectedTool?state.selectedTool.type+'_'+state.selectedTool.ori:''}|${state.rooms.length}|${state.staff.length}|${Math.floor(state.money/50)}|${currentLevelIndex}|${state.tutorialStep}|${state.tutorialDone?1:0}|${state.started?1:0}|${shopOpen?1:0}`;
  if(sig===shopSig) return;
  shopSig=sig;
  const list=document.getElementById('shopList');
  const foot=document.getElementById('shopFoot');
  list.innerHTML = Object.entries(ROOM_TYPES)
    .filter(([k])=>lvl.rooms.includes(k))
    .map(([key,def])=>{
      const sel = state.selectedTool && state.selectedTool.type===key;
      const can = state.money>=def.price;
      const count = roomsOfType(key).length;
      const isQ = quest && quest.tab==='rooms' && quest.shop===key;
      const hasOverlay = sel && state.selectedTool;
      return `<div class="shopItem ${sel?'selected':''} ${can?'':'disabled'} ${isQ?'quest':''}" onclick="selectRoom('${key}')">
        <div class="shopIcon" style="background:${def.hue}33">${def.icon}</div>
        <div class="shopInfo">
          <div class="shopName">${def.name} ${count?`<span class="shopTag">×${count}</span>`:''}</div>
          <div class="shopDesc">${def.desc}</div>
          <div class="shopPrice ${can?'':'no'}">${def.price}₽</div>
          ${hasOverlay?`<div class="shopOverlay">
            <button class="overlayBtn go" onclick="event.stopPropagation();confirmPlace()">✅ Установить</button>
            <button class="overlayBtn rot" onclick="event.stopPropagation();rotateTool()">⟲ Повернуть</button>
            <button class="overlayBtn cancel" onclick="event.stopPropagation();cancelTool()">✕ Отмена</button>
          </div>`:''}
        </div>
      </div>`;
    }).join('');
  document.querySelectorAll('.tab').forEach(t=>{
    t.classList.toggle('quest', !!(quest && quest.tab==='rooms' && t.dataset.tab==='rooms'));
  });
  if(!state.selectedTool){
    foot.textContent = hintText();
  }else{
    foot.textContent = '';
  }
}
function hintText(){
  const coarse=isCoarseUI();
  if(!state.started) return coarse?'Выберите комнату и коснитесь поля':'Выберите комнату и кликните на поле';
  const q=activeQuest();
  if(q) return `📘 ${q.text}`;
  const rec=roomsOfType('reception');
  const nq=state.patients.filter(p=>p.state==='queue').length;
  if(state.bumpAcc>4) return '⚠ Узкий проход: пациенты толкаются — расширьте до 2 клеток';
  if(!rec.length) return 'Постройте ресепшн — магазин 🏗';
  if(!rec.some(r=>staffInRoom(r))) return 'Кликните по ресепшену → нанять администратора';
  if(!state.rooms.some(r=>RL(r).kind==='office' && staffInRoom(r))) return 'Кликните по кабинету → нанять врача';
  const closedNeeded = state.patients.some(p=>p.state==='queue' && roomsOfType(p.chain[p.step]).length && roomsOfType(p.chain[p.step]).every(r=>r.open===false));
  if(closedNeeded) return 'Кабинеты закрыты — откройте приём через клик по кабинету';
  if(nq>=3 && !roomsOfType('waiting').length) return 'Очередь растёт — поставьте скамейки 🪑';
  if(nq>=4) return 'Много ожидающих: добавьте кабинет или медсестру';
  if(state.levelCompleted) return 'Уровень пройден! Свободный режим';
  return coarse?'Тап по кабинету — управление · ⟲ — поворот при стройке':'Клик по кабинету — управление · R — поворот при стройке';
}
function updateHint(){
  updatePlaceBar();
  if(state.selectedTool) return;
  const foot=document.getElementById('shopFoot');
  const t=hintText();
  if(foot.textContent!==t) foot.textContent=t;
}
// ============ ОБУЧЕНИЕ ============
function updateTutorial(){
  const chip=document.getElementById('questChip');
  if(!state.started || currentLevelIndex!==0){
    chip.classList.add('hidden'); questShownStep=-1; return;
  }
  if(state.speed===0 && !state.tutorialDone){
    chip.classList.add('hidden'); questShownStep=-1; return;
  }
  if(state.tutorialDone){
    if(questCelebrate){
      questCelebrate=false; questShownStep='done';
      chip.innerHTML='🎓 Обучение завершено — клиника работает!';
      chip.classList.remove('hidden');
      setTimeout(()=>chip.classList.add('hidden'),4000);
    }else if(questShownStep!=='done'){
      chip.classList.add('hidden'); questShownStep=-1;
    }
    return;
  }
  const s=TUTORIAL[state.tutorialStep];
  if(!s){
    state.tutorialDone=true; questCelebrate=true; shopSig=''; saveGame(); return;
  }
  if(s.check()){
    state.money += s.reward;
    addFloater(LOGICAL_W/2, 84, `+${s.reward}₽ · шаг пройден ✓`, PAL.amber);
    burst(LOGICAL_W/2, 96, 'coin', 10, PAL.amber);
    addLog(`📘 Шаг ${state.tutorialStep+1}: ${s.text} — выполнено (+${s.reward}₽)`,'good');
    Sfx.play('quest'); pulseMoney();
    state.tutorialStep++;
    if(state.tutorialStep>=TUTORIAL.length){
      state.tutorialDone=true; questCelebrate=true;
      addLog('🎓 Обучение завершено! Дальше — цели уровня.','info');
    }else{
      const n=TUTORIAL[state.tutorialStep];
      if(n.tab && n.tab!==currentTab) switchTab(n.tab);
    }
    shopSig=''; saveGame();
  }
  const key=state.tutorialDone?'done':state.tutorialStep;
  if(key!==questShownStep){
    questShownStep=key;
    if(state.tutorialDone){
      questCelebrate=false;
      chip.innerHTML='🎓 Обучение завершено — клиника работает!';
      chip.classList.remove('hidden');
      setTimeout(()=>chip.classList.add('hidden'),4000);
    }else{
      const st=TUTORIAL[state.tutorialStep];
      chip.innerHTML=`<b>Шаг ${state.tutorialStep+1}/${TUTORIAL.length}</b> · ${st.text}<span>${st.hint}</span>`;
      chip.classList.remove('hidden');
    }
  }
}
// ============ СТРОИТЕЛЬСТВО ============
function selectRoom(type){
  const def=ROOM_TYPES[type];
  if(state.money<def.price){ addLog('Недостаточно средств!','bad'); Sfx.play('error'); return; }
  if(state.selectedTool && state.selectedTool.type===type) state.selectedTool=null;
  else state.selectedTool={kind:'room',type,ori:0};
  // на мобильном сразу сворачиваем шторку — поле и панель действий на виду
  if(isMobileUI() && shopOpen && state.selectedTool){
    shopOpen=false;
    document.getElementById('shop').classList.remove('open');
  }
  shopSig=''; updateShopUI(); updatePlaceBar(); Sfx.play('click');
}
function rotateTool(){
  if(!state.selectedTool) return;
  state.selectedTool.ori=((state.selectedTool.ori||0)+1)%4;
  shopSig=''; updateShopUI(); updatePlaceBar(); Sfx.play('click');
}
function cancelTool(){
  state.selectedTool=null; shopSig=''; updateShopUI(); updatePlaceBar(); Sfx.play('click');
}
function confirmPlace(){
  if(!state.selectedTool) return;
  if(!mouseTile){
    if(isCoarseUI()) addLog('Коснитесь поля, чтобы выбрать место','info');
    return;
  }
  const v=placementValid(state.selectedTool.type, state.selectedTool.ori||0, mouseTile.x, mouseTile.y);
  if(!v.ok){ addLog(v.reason,'bad'); Sfx.play('error'); updatePlaceBar(); return; }
  placeRoom(mouseTile.x, mouseTile.y, state.selectedTool.type, state.selectedTool.ori||0);
  state.selectedTool=null;
  shopSig=''; updateShopUI(); updatePlaceBar();
}
// Плавающая панель действий призрака (тач-экраны)
function updatePlaceBar(){
  const bar=document.getElementById('placeBar');
  if(!bar) return;
  const show = !!state.selectedTool && state.selectedTool.kind==='room'
    && isCoarseUI() && state.started && !state.dayEnded && !state.gameOver
    && !shopOpen && !goalsOpen;
  bar.classList.toggle('hidden', !show);
  if(!show) return;
  const btn=document.getElementById('placeGoBtn');
  let ok=false;
  if(mouseTile){
    ok=placementValid(state.selectedTool.type, state.selectedTool.ori||0, mouseTile.x, mouseTile.y).ok;
  }
  if(btn) btn.disabled=!ok;
}
// ============ ШТОРКИ ============
function closeDrawers(){
  shopOpen=false; goalsOpen=false;
  const s=document.getElementById('shop'); if(s) s.classList.remove('open');
  const g=document.getElementById('goals'); if(g) g.classList.remove('open');
}
function toggleShop(){
  shopOpen=!shopOpen;
  if(shopOpen){
    goalsOpen=false;
    document.getElementById('goals').classList.remove('open');
    closeInspector(); closePatientCard();
  }
  document.getElementById('shop').classList.toggle('open', shopOpen);
  updatePlaceBar(); Sfx.play('click');
}
function toggleGoals(){
  goalsOpen=!goalsOpen;
  if(goalsOpen){
    shopOpen=false;
    document.getElementById('shop').classList.remove('open');
    closeInspector(); closePatientCard();
  }
  document.getElementById('goals').classList.toggle('open', goalsOpen);
  updatePlaceBar(); Sfx.play('click');
}
function addLog(text,type){
  type=type||'info';
  state.logs.unshift({text,type});
  if(state.logs.length>60) state.logs.pop();
  document.getElementById('logContent').innerHTML =
    state.logs.slice(0,24).map(l=>`<div class="log-entry ${l.type}">${l.text}</div>`).join('');
}
// ============ ИНСПЕКТОР ============
function openInspector(id){
  inspectorRoomId=id;
  closePatientCard();
  if(isMobileUI()) closeDrawers();
  if(isMobileUI()) closeDrawers();
  document.getElementById('inspector').classList.remove('hidden');
  updateInspector(); Sfx.play('click');
}
function closeInspector(){
  inspectorRoomId=null;
  const el=document.getElementById('inspector');
  if(el) el.classList.add('hidden');
}
function toggleInspectorCollapse(){
  const el=document.getElementById('inspector');
  el.classList.toggle('collapsed');
  document.getElementById('inspCollapse').textContent = el.classList.contains('collapsed') ? '+' : '–';
}
function updateInspector(){
  if(inspectorRoomId===null) return;
  const r=roomById(inspectorRoomId);
  if(!r){ closeInspector(); return; }
  const def=ROOM_TYPES[r.type], L=RL(r);
  const stars=(r.equip||0)>0?`<span class="insp-stars">${'★'.repeat(r.equip)}</span>`:'';
  document.getElementById('inspTitle').innerHTML = `${def.icon} ${def.name}${stars}`;
  const doc=staffInRoom(r), nurse=nurseInRoom(r);
  const patient = r.busy ? patientById(r.busy) : null;
  const waiting = state.patients.filter(p=>p.state==='queue' && p.chain[p.step]===r.type).length;
  let html='';
  if(L.open){
    let free=0;
    for(const s of L.seats) if(isFree(r.x+s.x,r.y+s.y,-1)) free++;
    html += `<div class="insp-row"><span>Свободных мест</span><b>${free}/${L.seats.length}</b></div>`;
    html += `<div class="insp-row"><span>Раздражение сидя</span><b>×0.5</b></div>`;
    html += `<div class="insp-note">Открытая зона — пациенты заходят с любой стороны. Чем больше скамеек, тем спокойнее очередь.</div>`;
  }else{
    html += `<div class="insp-row"><span>${def.kind==='desk'?'Администратор':'Врач'}</span><b>${doc?doc.name:'нет'}</b></div>`;
    if(doc) html += `<div class="insp-row"><span>Зарплата</span><b>${STAFF_TYPES[doc.type].salary}₽/день</b></div>`;
    if(def.kind==='office')
      html += `<div class="insp-row"><span>Медсестра</span><b>${nurse?nurse.name+' ×1.5':'нет'}</b></div>`;
    html += `<div class="insp-row"><span>Оборудование</span><b>${EQUIP[r.equip||0].name}</b></div>`;
    if(r.broken){
      const rc=300+150*(r.equip||0);
      html += `<div class="insp-row"><span>Состояние</span><b style="color:var(--coral)">⚠ поломка ×0.5</b></div>`;
      html += `<button class="insp-btn" onclick="repairRoom(${r.id})" ${state.money>=rc?'':'disabled'}>🔧 Ремонт (${rc}₽)</button>`;
    }
    html += `<div class="insp-row"><span>Приём</span><b>${r.open===false?'⛔ закрыт':'🟢 открыт'}</b></div>`;
    html += `<div class="insp-row"><span>Принято / выручка</span><b>${r.treated} · ${fmtMoney(r.revenue)}</b></div>`;
    html += `<div class="insp-row"><span>Ждут этот кабинет</span><b>${waiting}</b></div>`;
    if(patient){
      const pName = (patient.mystery && !patient.revealed)?'❓ диагноз не установлен':DISEASES[patient.disease].name;
      html += `<div class="insp-row"><span>Пациент</span><b>${pName}</b></div>`;
      html += `<div class="insp-row"><span>Сложность</span><b>${tierOf(patient.complexity).name}</b></div>`;
      html += `<div class="insp-row"><span>Маршрут</span><b>${patient.step}/${patient.chain.length-1}</b></div>`;
    }
    if(!doc){
      const staffKey=def.staff;
      const cost=STAFF_TYPES[staffKey].salary*HIRE_MULT;
      html += `<button class="insp-btn" onclick="hireStaff('${staffKey}',${r.id})" ${state.money>=cost?'':'disabled'}>Нанять: ${STAFF_TYPES[staffKey].name} (${cost}₽)</button>`;
    }else{
      html += `<button class="insp-btn warn" onclick="fireDoctor(${r.id})">Уволить: ${doc.name}</button>`;
    }
    if(def.kind==='office' && getCurrentLevel().staff.includes('nurse')){
      const ncost=STAFF_TYPES.nurse.salary*HIRE_MULT;
      if(nurse) html += `<button class="insp-btn warn" onclick="fireNurse(${r.id})">Уволить медсестру</button>`;
      else html += `<button class="insp-btn" onclick="hireNurse(${r.id})" ${state.money>=ncost?'':'disabled'}>＋ Медсестра ×1.5 (${ncost}₽)</button>`;
    }
    if(def.kind==='office'){
      const next=(r.equip||0)+1;
      if(next<EQUIP.length){
        const e=EQUIP[next];
        html += `<button class="insp-btn" onclick="upgradeRoom(${r.id})" ${state.money>=e.cost?'':'disabled'}>⬆ Оборудование «${e.name}» (${e.cost}₽)</button>`;
        html += `<div class="insp-note">+${Math.round((e.speed-1)*100)}% скорость · +${Math.round((e.pay-1)*100)}% оплата</div>`;
      }else{
        html += `<div class="insp-note">Оборудование максимального уровня.</div>`;
      }
    }
    html += `<button class="insp-btn" onclick="toggleRoomOpen(${r.id})">${r.open===false?'▶ Открыть приём':'⏸ Закрыть приём'}</button>`;
  }
  html += `<button class="insp-btn warn" onclick="demolishRoom(${r.id})">Снести · возврат ${Math.floor(def.price*0.5)}₽</button>`;
  document.getElementById('inspBody').innerHTML = html;
}
// ============ КАРТОЧКА ПАЦИЕНТА ============
let patientCardId=null;
function pickPatient(px,py){
  let best=null, bd=20;
  for(const p of state.patients){
    const d=Math.hypot(p.x-px, (p.y-8)-py);
    if(d<bd){ bd=d; best=p; }
  }
  return best?best.id:null;
}
function openPatientCard(id){
  patientCardId=id;
  closeInspector();
  if(isMobileUI()) closeDrawers();
  if(isMobileUI()) closeDrawers();
  document.getElementById('patientCard').classList.remove('hidden');
  updatePatientCard(); Sfx.play('click');
}
function closePatientCard(){
  patientCardId=null;
  const el=document.getElementById('patientCard');
  if(el) el.classList.add('hidden');
}
function temperWord(t){
  return t<0.95?'терпеливый':t<1.15?'спокойный':'вспыльчивый';
}
function patientEtaPayment(p){
  const d=DISEASES[p.disease];
  let v=d.pay*(0.45+p.complexity*0.55)*(1+0.08*(p.chain.length-1));
  if(p.mystery) v*=1.5;
  if(p.vip) v*=3;
  return Math.round(v/10)*10;
}
function patientReason(p){
  const type=p.chain[p.step];
  const def=type?ROOM_TYPES[type]:null;
  switch(p.state){
    case 'seek':  return `подбирает кабинет: ${def?def.name:'—'}`;
    case 'walk':  return `идёт в кабинет: ${def?def.name:'—'}`;
    case 'treat': {
      const left=Math.max(0,(1-p.progress)*p.total);
      return `лечится: ${Math.floor(p.progress*100)}% · ещё ~${left.toFixed(0)} с`;
    }
    case 'queue': {
      if(!def) return 'ждёт';
      const rooms=roomsOfType(type);
      if(!rooms.length) return `ждёт: кабинет «${def.name}» не построен`;
      if(!rooms.some(r=>staffInRoom(r))) return `ждёт: в «${def.name}» нет врача`;
      if(rooms.every(r=>r.open===false)) return `ждёт: приём в «${def.name}» закрыт`;
      const ahead = state.patients.filter(q=>q!==p &&
        (q.state==='queue'||q.state==='walk') &&
        q.chain[q.step]===type && q.id<p.id).length;
      return p.seated
        ? `сидит на скамейке, ждёт «${def.name}» · перед ним: ${ahead}`
        : `стоит в очереди к «${def.name}» · он ${ahead+1}-й`;
    }
    case 'exit':
      return p.served?'уходит довольным, оплатит на выходе':'уходит раздражённым, без оплаты';
  }
  return '';
}
function updatePatientCard(){
  if(patientCardId===null) return;
  const p=patientById(patientCardId);
  if(!p){ closePatientCard(); return; }
  const d=DISEASES[p.disease];
  const hidden=p.mystery&&!p.revealed;
  const irr=Math.floor(p.irritation);
  const irrCol = irr>65?'var(--coral)':irr>35?'var(--amber)':'var(--mint)';
  const route=p.chain.slice(1).map((t,i)=>{
    const idx=i+1;
    const nm = (!p.revealed && idx>p.primaryIndex) ? '???' : ROOM_TYPES[t].name;
    if(idx<p.step)  return `<span style="opacity:.45;text-decoration:line-through">${nm}</span>`;
    if(idx===p.step) return `<b style="color:var(--cyan)">${nm}</b>`;
    return nm;
  }).join(' → ');
  document.getElementById('pcTitle').textContent = `${hidden?'❓':d.icon} ${p.name}`;
  document.getElementById('pcBody').innerHTML = `
    <div class="insp-row"><span>Диагноз</span><b>${hidden?'не установлен':d.name}</b></div>
    <div class="insp-row"><span>Сложность</span><b>${tierOf(p.complexity).name} · ×${p.complexity.toFixed(1)}</b></div>
    <div class="insp-row"><span>Темперамент</span><b>${temperWord(p.temper)}</b></div>
    <div class="insp-row"><span>Раздражение</span><b style="color:${irrCol}">${irr}%</b></div>
    <div class="goal-bar" style="margin:2px 0 6px"><i style="width:${irr}%;background:${irrCol}"></i></div>
    <div class="insp-row"><span>Оплата на выходе</span><b>≈${patientEtaPayment(p)}₽</b></div>
    <div class="insp-note">Маршрут: ${route}</div>
    <div class="insp-note" style="color:var(--text)">${patientReason(p)}</div>
  `;
}
// ============ ЧИП СОБЫТИЙ ============
function updateEventChip(){
  const chip=document.getElementById('eventChip');
  if(!chip) return;
  if(!state.started || state.dayEnded || state.gameOver){ chip.classList.add('hidden'); return; }
  const ev=state.dayEvent;
  if(state.rushUntil>state.time){
    chip.innerHTML='🌊 <b>НАПЛЫВ</b>: волна пациентов идёт!';
    chip.classList.remove('hidden'); return;
  }
  if(ev && ev.announced && !ev.fired){
    const def=EVENT_DEFS[ev.type];
    const hh=Math.floor(ev.at), mm=Math.floor((ev.at-hh)*60);
    chip.innerHTML=`${def.icon} <b>${def.name}</b> в ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')} — приготовьтесь`;
    chip.classList.remove('hidden'); return;
  }
  if(ev && ev.fired && ev.type==='break' && state.rooms.some(r=>r.broken)){
    chip.innerHTML='⚠ Поломка: кабинет лечит ×0.5 — ремонт в инспекторе';
    chip.classList.remove('hidden'); return;
  }
  chip.classList.add('hidden');
}
// ============ МОДАЛКИ ============
const overlayEl = ()=>document.getElementById('overlay');
const modalEl = ()=>document.getElementById('modalContent');
function showLevelIntro(){
  const lvl=getCurrentLevel();
  overlayEl().classList.remove('hidden');
  modalEl().innerHTML = `
    <div class="modal-badge">🏥</div>
    <h1>Уровень ${lvl.id}: ${lvl.name}</h1>
    <p>${lvl.intro}</p>
    <div class="modal-stats">
      <div class="ms"><div class="ms-v">${fmtMoney(state.money)}</div><div class="ms-l">Стартовый капитал</div></div>
      <div class="ms"><div class="ms-v">${lvl.diseases.length}</div><div class="ms-l">Типов жалоб</div></div>
    </div>
    <div class="goal-list-modal">${lvl.goals.map(g=>'🎯 '+getGoalText(g)).join('<br>')}</div>
    <button class="btn" onclick="beginLevel()">Начать уровень →</button>
  `;
}
function beginLevel(){
  overlayEl().classList.add('hidden');
  state.started=true; state.dayEnded=false;
  setSpeed(0);
  const playBtn=document.getElementById('sp1');
  if(playBtn) playBtn.classList.add('blink');
  const lbl=document.getElementById('speedLabel');
  if(lbl) lbl.textContent='⏸ Пауза';
  resizeCanvas(); updateUI(true);
  addLog(`Уровень ${getCurrentLevel().id}: ${getCurrentLevel().name} — нажмите ▶ чтобы начать день.`,'info');
  Sfx.play('click');
}
function startNewGame(){ applyLevel(0); updateUI(true); showLevelIntro(); }
function loadAndStart(){
  if(loadGame()){
    overlayEl().classList.add('hidden');
    state.started=true; setSpeed(1); resizeCanvas(); updateUI(true);
  }else startNewGame();
}
function clearSaveAndStart(){ clearSave(); startNewGame(); }
function showDayEndModal(salary){
  const net=state.dayIncome-salary;
  overlayEl().classList.remove('hidden');
  modalEl().innerHTML = `
    <div class="modal-badge">🌙</div>
    <h1>Конец дня ${state.day}</h1>
    <div class="modal-stats">
      <div class="ms"><div class="ms-v">${state.dayServed}</div><div class="ms-l">Вылечено за день</div></div>
      <div class="ms"><div class="ms-v" style="color:${net>=0?'var(--mint)':'var(--coral)'}">${net>=0?'+':''}${net}₽</div><div class="ms-l">Итог дня</div></div>
      <div class="ms"><div class="ms-v">${fmtMoney(state.dayIncome)}</div><div class="ms-l">Доход</div></div>
      <div class="ms"><div class="ms-v" style="color:var(--coral)">−${salary}₽</div><div class="ms-l">Зарплаты</div></div>
      <div class="ms"><div class="ms-v" style="color:${state.dayAngry?'var(--coral)':'var(--mint)'}">${state.dayAngry}</div><div class="ms-l">Ушли раздражёнными</div></div>
      <div class="ms"><div class="ms-v" style="color:var(--cyan)">${state.dayMystery}</div><div class="ms-l">Диагнозов ❓</div></div>
    </div>
    <p>Баланс: <b style="color:var(--mint)">${fmtMoney(state.money)}</b> · Репутация: <b style="color:var(--amber)">${Math.floor(state.reputation)}%</b></p>
    <button class="btn" onclick="continueGame()">Следующий день →</button>
    <button class="btn secondary" onclick="showRestartModal()">Заново</button>
  `;
}
function continueGame(){ overlayEl().classList.add('hidden'); nextDay(); Sfx.play('click'); }
function showLevelCompleteModal(){
  const lvl=getCurrentLevel();
  const last = currentLevelIndex>=LEVELS.length-1;
  const bonus = levelBonus(currentLevelIndex);
  overlayEl().classList.remove('hidden');
  modalEl().innerHTML = `
    <div class="modal-badge">${last?'🏆':'🎉'}</div>
    <h1>${last?'Клиника №1 в городе!':'Уровень '+lvl.id+' пройден!'}</h1>
    <p>${last?'Все пять уровней пройдены. Вы построили клинику, которой доверяет весь город.':'Цели выполнены. Впереди новые кабинеты и более сложные случаи.'}</p>
    <div class="modal-stats">
      <div class="ms"><div class="ms-v">${fmtMoney(state.money)}</div><div class="ms-l">Баланс</div></div>
      <div class="ms"><div class="ms-v">${state.served}</div><div class="ms-l">Вылечено</div></div>
      <div class="ms"><div class="ms-v">${Math.floor(state.reputation)}%</div><div class="ms-l">Репутация</div></div>
      <div class="ms"><div class="ms-v">${state.mysterySolved}</div><div class="ms-l">Диагнозов ❓</div></div>
    </div>
    <p style="font-size:12px">Ушло раздражёнными за уровень: <b style="color:${state.angryTotal?'var(--coral)':'var(--mint)'}">${state.angryTotal}</b></p>
    ${last?'':`<p>Бонус за уровень: <b style="color:var(--mint)">+${bonus}₽</b> и 30% капитала перейдут дальше.</p>`}
    ${last
      ? `<button class="btn" onclick="newGame()">Играть снова</button>
         <button class="btn secondary" onclick="stayAndPlay()">Остаться в клинике</button>`
      : `<button class="btn" onclick="goNextLevel()">Следующий уровень →</button>
         <button class="btn secondary" onclick="stayAndPlay()">Остаться здесь</button>`}
  `;
}
function goNextLevel(){ overlayEl().classList.add('hidden'); startNextLevel(); Sfx.play('click'); }
function stayAndPlay(){ overlayEl().classList.add('hidden'); setSpeed(1); Sfx.play('click'); }
function showLossModal(){
  state.gameOver=true; state.speed=0;
  const reason = state.money<0 ? 'Клиника не смогла выплатить зарплаты.' : 'Репутация упала до нуля — пациенты больше не приходят.';
  overlayEl().classList.remove('hidden');
  modalEl().innerHTML = `
    <div class="modal-badge">😢</div>
    <h1>Клиника закрыта</h1>
    <p>${reason}</p>
    <div class="modal-stats">
      <div class="ms"><div class="ms-v">${state.served}</div><div class="ms-l">Вылечено</div></div>
      <div class="ms"><div class="ms-v">${state.day}</div><div class="ms-l">Дней работы</div></div>
    </div>
    <button class="btn" onclick="restartLevel()">Переиграть уровень</button>
    <button class="btn secondary" onclick="newGame()">Начать с 1 уровня</button>
  `;
  Sfx.play('lose');
}
function showRestartModal(){
  overlayEl().classList.remove('hidden');
  modalEl().innerHTML = `
    <div class="modal-badge">⟳</div>
    <h1>Начать заново?</h1>
    <p>Текущий прогресс уровня будет потерян.</p>
    <button class="btn danger" onclick="restartLevel()">Переиграть уровень ${getCurrentLevel().id}</button>
    <button class="btn secondary" onclick="newGame()">Новая игра с 1 уровня</button>
    <button class="btn secondary" onclick="resumeFromModal()">Отмена</button>
  `;
}
function resumeFromModal(){
  overlayEl().classList.add('hidden');
  if(state.gameOver){ showLossModal(); return; }
  if(state.dayEnded){ showDayEndModal(state.lastSalary||0); return; }
  if(state.levelCompleted){ showLevelCompleteModal(); return; }
  setSpeed(1);
}
function updateUI(force){
  updateStats(); updateGoalsUI();
  if(force) shopSig='';
  updateShopUI(); updateHint(); updateInspector(); updateTutorial(); updateEventChip(); updatePlaceBar();
}
// ============ ТУЛТИП ============
function updateTooltip(mx,my,clientX,clientY){
  const tip=document.getElementById('tooltip');
  let html='';
  const id = state.grid[my] && state.grid[my][mx];
  if(id){
    const r=roomById(id);
    if(r){
      const def=ROOM_TYPES[r.type], L=RL(r);
      const doc=staffInRoom(r), nurse=nurseInRoom(r);
      html=`<b>${def.icon} ${def.name}${(r.equip||0)>0?' '+'★'.repeat(r.equip):''}</b>`;
      if(L.open){
        let free=0;
        for(const s of L.seats) if(isFree(r.x+s.x,r.y+s.y,-1)) free++;
        html+=`<div class="tt-row">Свободно мест: ${free}/${L.seats.length}</div>`;
      }else{
        if(def.staff) html+=`<div class="tt-row">${doc?doc.name:'⚠ нет персонала'}</div>`;
        if(L.kind==='office') html+=`<div class="tt-row">${nurse?'💉 '+nurse.name:'без медсестры'}</div>`;
        html+=`<div class="tt-row">${r.open===false?'⛔ приём закрыт':(r.busy?'🔵 принимает пациента':'⚪ свободен')}</div>`;
        html+=`<div class="tt-row">Принято: ${r.treated} · ${fmtMoney(r.revenue)}</div>`;
      }
      html+=`<div class="tt-row">Клик — управление${L.kind==='office'?' и медсестра':''}</div>`;
    }
  }else{
    let best=null,bd=22;
    for(const p of state.patients){
      const d=Math.hypot(p.x-mx*TILE-TILE/2, p.y-my*TILE-TILE/2);
      if(d<bd){bd=d;best=p;}
    }
    if(best){
      const d=DISEASES[best.disease];
      const hidden = best.mystery && !best.revealed;
      html=`<b>${hidden?'❓ Загадочный пациент':d.icon+' '+d.name}</b>
        <div class="tt-row">${hidden?'Комплексное обследование':tierOf(best.complexity).name+' · ×'+best.complexity.toFixed(1)}</div>
        <div class="tt-row">Маршрут: ${best.chain.slice(1).map((t,i)=>(hidden && i===best.chain.length-2)?'???':ROOM_TYPES[t].name).join(' → ')}</div>
        <div class="tt-row">Раздражение: ${Math.floor(best.irritation)}%</div>`;
    }
  }
  if(!html){ tip.classList.add('hidden'); return; }
  tip.innerHTML=html;
  tip.classList.remove('hidden');
  const wrap=document.getElementById('canvasWrap');
  const wr=wrap.getBoundingClientRect();
  let lx=clientX-wr.left+14, ly=clientY-wr.top+14;
  lx=Math.min(lx, wr.width-tip.offsetWidth-8);
  ly=Math.min(ly, wr.height-tip.offsetHeight-8);
  tip.style.left=Math.max(6,lx)+'px';
  tip.style.top=Math.max(6,ly)+'px';
}
function hideTooltip(){ document.getElementById('tooltip').classList.add('hidden'); }
// ============ FULLSCREEN ============
function toggleFullscreen(){
  const el=document.documentElement;
  const req=el.requestFullscreen||el.webkitRequestFullscreen||el.msRequestFullscreen;
  const exit=document.exitFullscreen||document.webkitExitFullscreen||document.msExitFullscreen;
  if(!document.fullscreenElement && !document.webkitFullscreenElement){
    if(req) req.call(el);
  }else{
    if(exit) exit.call(document);
  }
}
document.addEventListener('fullscreenchange', updateFsBtn);
document.addEventListener('webkitfullscreenchange', updateFsBtn);
function updateFsBtn(){
  const btn=document.getElementById('fsBtn');
  if(btn) btn.textContent = (document.fullscreenElement||document.webkitFullscreenElement) ? '🗗' : '⛶';
}