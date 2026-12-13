// ============ ВНЕШНОСТЬ ============
const SKINS=['#FFE0BD','#F5CBA7','#E6B98C','#C68642','#8D5524'];
const HAIRS=['#2C1810','#8B4513','#DAA520','#B22222','#696969','#1a1a1a'];
const CLOTHES=['#7dd3fc','#a78bfa','#f472b6','#4ade80','#fbbf24','#fb923c','#60a5fa','#2dd4bf'];

let nextRoomId=1, nextStaffId=1, nextPatientId=1;

// ============ СОЗДАНИЕ ============
function createRoom(type,x,y,ori){
  return { id:nextRoomId++, type, x, y, ori:ori||0, busy:null, equip:0, open:true, treated:0, revenue:0 };
}
function createStaff(type,roomId){
  return { id:nextStaffId++, type, roomId, name:genStaffName(type), anim:Math.random()*6, blink:Math.random()*3 };
}
function createPatient(disease,complexity,chain,mystery,primaryIndex){
  const c = tileCenter(ENTRANCE.x,ENTRANCE.y);
  return {
    id:nextPatientId++, name:genPatientName(), disease, complexity, chain, step:0,
    mystery:!!mystery, revealed:!mystery, primaryIndex:primaryIndex||0,
    finalPayMult:1, finalRoomId:null,
    x:c.x, y:c.y, tile:{x:ENTRANCE.x,y:ENTRANCE.y}, next:null,
    path:[], pathIdx:0, goal:null, detour:false, triedSide:false,
    blocked:0, blockTotal:0, ignoreOcc:false,
    state:'seek', roomId:null, seat:null, queueTile:null, seated:false,
    progress:0, total:1, irritation:0, temper:rand(0.8,1.3),
    speed:rand(74,94), served:false, angry:false, remove:false, vip:false,
    facing:1, anim:Math.random()*6, blink:Math.random()*3, retry:0,
    skin:pick(SKINS), hair:pick(HAIRS), clothes:pick(CLOTHES), hairStyle:Math.floor(Math.random()*4)
  };
}

// ============ ПОИСК ============
const roomById = id => state.rooms.find(r=>r.id===id);
const patientById = id => state.patients.find(p=>p.id===id);
const staffInRoom = r => state.staff.find(s=>s.roomId===r.id && s.type!=='nurse');
const nurseInRoom = r => state.staff.find(s=>s.roomId===r.id && s.type==='nurse');
const roomsOfType = t => state.rooms.filter(r=>r.type===t);

function serviceTile(r){
  const L = RL(r);
  if(!L.service) return null;
  return { x:r.x+L.service.x, y:r.y+L.service.y };
}

function freeRoomFor(type,id){
  for(const r of state.rooms){
    if(r.type!==type || r.busy!==null || r.open===false) continue;
    const def = ROOM_TYPES[r.type];
    if(def.staff && !staffInRoom(r)) continue;
    const s = serviceTile(r);
    if(!s) continue;
    if(!isFree(s.x,s.y,id)) continue;
    return r;
  }
  return null;
}
function freeRoomForStaff(staffType){
  const entry = Object.entries(ROOM_TYPES).find(([k,v])=>v.staff===staffType);
  if(!entry) return null;
  return state.rooms.find(r=>r.type===entry[0] && !staffInRoom(r)) || null;
}
function officeWithoutNurse(){
  return state.rooms.find(r=>RL(r).kind==='office' && staffInRoom(r) && !nurseInRoom(r)) || null;
}

// ============ СПАВН ============
function pickDisease(){
  const lvl = getCurrentLevel();
  const ready = lvl.diseases.filter(d=>{
    const r = roomsOfType(DISEASES[d].primary);
    return r.length && r.some(x=>staffInRoom(x));
  });
  if(ready.length && Math.random()<0.82) return pick(ready);
  return pick(lvl.diseases);
}
function buildChain(disease,complexity){
  const d = DISEASES[disease];
  const lvl = getCurrentLevel();
  let k = 0;
  if(complexity>=2.3) k=2;
  else if(complexity>=1.5) k=1;
  else if(complexity>=0.75) k = Math.random()<0.45?1:0;
  const extras = shuffle(d.extras.filter(t=>lvl.rooms.includes(t))).slice(0,k);
  return ['reception', d.primary, ...extras];
}
function buildMysteryChain(actual){
  const primary = DISEASES[actual].primary;
  const chain = ['reception','therapy','lab','therapy'];
  if(primary!=='therapy') chain.push(primary);
  return { chain, primaryIndex:chain.length-1 };
}
function spawnPatient(){
  if(!isFree(ENTRANCE.x,ENTRANCE.y,-1)) return;
  const lvl = getCurrentLevel();
  let p;
  const canMystery = lvl.mysteryChance>0 && lvl.rooms.includes('therapy') && lvl.rooms.includes('lab');
  if(canMystery && Math.random()<lvl.mysteryChance){
    const pool = lvl.diseases.filter(d=>lvl.rooms.includes(DISEASES[d].primary));
    const actual = pick(pool);
    const complexity = rand(1.2,2.8);
    const m = buildMysteryChain(actual);
    p = createPatient(actual,complexity,m.chain,true,m.primaryIndex);
  }else{
    const disease = pickDisease();
    const complexity = 0.3 + Math.pow(Math.random(),1.6)*2.7;
    p = createPatient(disease,complexity,buildChain(disease,complexity),false,0);
  }
  reserve(ENTRANCE.x,ENTRANCE.y,p.id);
  state.patients.push(p);
}
function spawnVipPatient(){
  if(!isFree(ENTRANCE.x,ENTRANCE.y,-1)) return;
  const disease=pickDisease();
  const complexity=rand(1.0,2.2);
  const p=createPatient(disease,complexity,buildChain(disease,complexity),false,0);
  p.vip=true;
  p.temper=rand(1.6,2.0); // терпение вдвое меньше: темперамент уже множит раздражение
  reserve(ENTRANCE.x,ENTRANCE.y,p.id);
  state.patients.push(p);
}

// ============ ОЧЕРЕДЬ ============
function enterQueue(p){
  p.state='queue'; p.retry=0.4;
  const seat = findFreeSeat(p);
  if(seat){
    reserve(seat.x,seat.y,p.id);
    if(goTo(p,seat.x,seat.y)){ p.seat=seat; return; }
    release(seat.x,seat.y,p.id);
  }
  const target = roomById(p.roomId) || roomsOfType(p.chain[p.step])[0] || roomsOfType('reception')[0];
  const t = findQueueTile(target,p.id);
  if(t){
    reserve(t.x,t.y,p.id);
    if(goTo(p,t.x,t.y)){ p.queueTile=t; return; }
    release(t.x,t.y,p.id);
  }
  clearPath(p);
}
function releaseQueueSpots(p){
  if(p.seat){
    if(!(p.tile && p.tile.x===p.seat.x && p.tile.y===p.seat.y)) release(p.seat.x,p.seat.y,p.id);
    p.seat=null;
  }
  if(p.queueTile){
    if(!(p.tile && p.tile.x===p.queueTile.x && p.tile.y===p.queueTile.y)) release(p.queueTile.x,p.queueTile.y,p.id);
    p.queueTile=null;
  }
  p.seated=false;
}
function leaveQueueSpot(p){ releaseQueueSpots(p); clearPath(p); }

function freeRoom(p){
  if(p.roomId){
    const r = roomById(p.roomId);
    if(r && r.busy===p.id) r.busy=null;
    p.roomId=null;
  }
}
function tryAssign(p){
  const type = p.chain[p.step];
  const r = freeRoomFor(type,p.id);
  if(!r) return false;
  const s = serviceTile(r);
  if(!s) return false;
  if(!goTo(p,s.x,s.y)) return false;
  r.busy=p.id; p.roomId=r.id; p.state='walk';
  return true;
}

// ============ ЗАВЕРШЕНИЯ ============
function paymentOf(p){
  const d = DISEASES[p.disease];
  let v = d.pay*(0.45+p.complexity*0.55)*(1+0.08*(p.chain.length-1));
  if(p.mystery) v*=1.5;
  if(p.vip) v*=3;
  v*=p.finalPayMult||1;
  return Math.round(v/10)*10;
}
function finishPatient(p){
  freeRoom(p); releaseQueueSpots(p);
  p.served=true; p.state='exit';
  addFloater(p.x,p.y-30,'Готово ✓',PAL.mint);
  burst(p.x,p.y-10,'spark',8,PAL.mint);
  Sfx.play('heal');
  if(!goTo(p,ENTRANCE.x,ENTRANCE.y)){ p.remove=true; releaseAll(p.id); }
}
function angryLeave(p){
  freeRoom(p); releaseQueueSpots(p);
  p.served=false; p.angry=true; p.state='exit';
  state.reputation = clamp(state.reputation-(p.vip?7:3.5),0,100);
  state.dayAngry++; state.angryTotal++;
  addLog(`Пациент ушёл раздражённым: ${p.mystery&&!p.revealed?'диагноз не установлен':DISEASES[p.disease].name}`,'bad');
  addFloater(p.x,p.y-30,'Ушёл 😠',PAL.coral);
  burst(p.x,p.y-10,'puff',7,PAL.coral);
  shake(3);
  Sfx.play('angry');
  if(!goTo(p,ENTRANCE.x,ENTRANCE.y)){ p.remove=true; releaseAll(p.id); }
}

// ============ ОБНОВЛЕНИЕ ПАЦИЕНТОВ ============
function updatePatients(dt){
  for(const p of state.patients){
    p.anim += dt;
    p.blink -= dt; if(p.blink < -0.14) p.blink = 2+Math.random()*3;

    switch(p.state){

      case 'seek':
        if(!tryAssign(p)) enterQueue(p);
        break;

      case 'walk': {
        const r = roomById(p.roomId);
        if(!r || r.busy!==p.id){ freeRoom(p); clearPath(p); p.state='seek'; break; }
        p.irritation = clamp(p.irritation + 0.7*p.temper*dt, 0, 100);
        const st = moveAlong(p,dt);
        if(st==='arrived'){
          const s = serviceTile(r);
          if(!s || !p.tile || p.tile.x!==s.x || p.tile.y!==s.y){
            if(!s || !goTo(p,s.x,s.y)){ freeRoom(p); clearPath(p); p.state='seek'; }
            break;
          }
          p.state='treat'; p.progress=0;
          p.total = p.step===0 ? REG_TIME : DISEASES[p.disease].base*p.complexity*TREAT_SCALE;
          if(p.step===1 && (!p.mystery||p.revealed)) addFloater(p.x,p.y-32,tierOf(p.complexity).name,PAL.cyan);
          Sfx.play('step');
        }
        if(p.irritation>=100) angryLeave(p);
        break;
      }

      case 'treat': {
        const r = roomById(p.roomId);
        if(!r){ clearPath(p); p.state='seek'; break; }
        const boost = (nurseInRoom(r)?NURSE_BOOST:1) * EQUIP[r.equip||0].speed * (r.broken?0.5:1);
        p.progress += dt*boost/p.total;
        p.irritation = clamp(p.irritation - 4*dt, 0, 100);
        if(Math.random()<dt*3) burst(p.x+rand(-8,8), p.y-14, 'spark', 1, ROOM_TYPES[r.type].hue);
        if(p.progress>=1){
          r.treated++;
          r.busy=null; p.roomId=null; p.step++;
          if(p.mystery && !p.revealed && p.step>=p.primaryIndex){
            p.revealed=true;
            addFloater(p.x,p.y-34,'Диагноз: '+DISEASES[p.disease].name+'!',PAL.amber);
            addLog(`❓→${DISEASES[p.disease].icon} Диагноз установлен: ${DISEASES[p.disease].name}`,'info');
            burst(p.x,p.y-16,'spark',12,PAL.amber);
            Sfx.play('heal');
          }
          if(p.step < p.chain.length){
            addFloater(p.x,p.y-30,'→ '+ROOM_TYPES[p.chain[p.step]].name,PAL.amber);
            p.state='seek';
          }else{
            p.finalPayMult = EQUIP[r.equip||0].pay;
            p.finalRoomId = r.id;
            finishPatient(p);
          }
        }
        break;
      }

      case 'queue': {
        const st = moveAlong(p,dt);
        p.seated = (st==='arrived' && !!p.seat);
        const rate = p.seated ? 1.5 : 3.1;
        p.irritation = clamp(p.irritation + rate*p.temper*dt, 0, 100);
        p.retry -= dt;
        if(p.retry<=0){
          p.retry = 0.6;
          if(tryAssign(p)) releaseQueueSpots(p);
        }
        if(p.irritation>=100) angryLeave(p);
        break;
      }

      case 'exit': {
        const st = moveAlong(p,dt);
        p.irritation = clamp(p.irritation - 2*dt, 0, 100);
        if(st==='arrived'){
          if(p.served){
            let pay = paymentOf(p);
            if(state.donorArmed){
              pay*=2; state.donorArmed=false;
              state.reputation = clamp(state.reputation+2,0,100);
              addFloater(p.x,p.y-40,'🎁 Донат ×2!',PAL.magenta);
              Sfx.play('level');
            }
            state.money += pay; state.earned += pay; state.dayIncome += pay;
            state.served++; state.dayServed++;
            state.treatedByDisease[p.disease]=(state.treatedByDisease[p.disease]||0)+1;
            if(p.mystery){ state.mysterySolved++; state.dayMystery++; }
            const fr = p.finalRoomId ? roomById(p.finalRoomId) : null;
            if(fr) fr.revenue += pay;
            const calm = p.irritation < 40;
            if(calm) state.happyServed++;
                        let rep = tierOf(p.complexity).rep + (p.mystery?1.5:0) + 0.25*Math.max(0,p.chain.length-2);
            if(!calm) rep*=0.5;
            // v1.4: мягкий потолок — чем ближе к сотне, тем дороже каждый процент
            const r0=state.reputation;
            rep *= r0>=90 ? 0.25 : r0>=80 ? 0.5 : 1;
            state.reputation = clamp(state.reputation + rep, 0, 100);
            addFloater(p.x+6,p.y-26,'+'+pay+'₽',PAL.mint);
            burst(p.x,p.y-14,'coin',6,PAL.amber);
            if(calm) burst(p.x,p.y-24,'heart',3,PAL.magenta);
            addLog(`+${pay}₽ · ${DISEASES[p.disease].name} (${p.mystery?'диагноз❓':tierOf(p.complexity).short})`,'good');
            Sfx.play('coin');
            pulseMoney();
          }
          p.remove=true; releaseAll(p.id);
        }
        break;
      }
    }
  }
  if(state.patients.some(p=>p.remove)){
    for(const p of state.patients) if(p.remove) releaseAll(p.id);
    state.patients = state.patients.filter(p=>!p.remove);
  }
}

// ============ СТРОИТЕЛЬСТВО ============
function placeRoom(gx,gy,type,ori){
  ori = ori||0;
  const v = placementValid(type,ori,gx,gy);
  if(!v.ok){ addLog(v.reason,'bad'); Sfx.play('error'); return; }
  const def = ROOM_TYPES[type];
  const L = getRoomLayout(type,ori);
  state.money -= def.price;
  const r = createRoom(type,gx,gy,ori);
  state.rooms.push(r);
  for(let dy=0;dy<L.dims.h;dy++)
    for(let dx=0;dx<L.dims.w;dx++)
      state.grid[gy+dy][gx+dx]=r.id;
  rebuildNav();
  repathAll();
  addLog(`Построено: ${def.name} (дверь ${ORIENT[ori].label})`,'good');
  burst(gx*TILE+L.dims.w*TILE/2, gy*TILE+L.dims.h*TILE/2,'dust',12,def.hue);
  Sfx.play('build');
  pulseMoney(); shopSig=''; saveGame(); updateUI(true);
}

function demolishRoom(id){
  const r = roomById(id); if(!r) return;
  const def = ROOM_TYPES[r.type];
  const L = RL(r);
  const refund = Math.floor(def.price*0.5);
  const fired = state.staff.filter(s=>s.roomId===id);
  state.staff = state.staff.filter(s=>s.roomId!==id);
  for(const p of state.patients){
    if(p.roomId===id){ freeRoom(p); clearPath(p); p.state='seek'; }
    if(p.seat && p.seat.roomId===id){ release(p.seat.x,p.seat.y,p.id); p.seat=null; p.seated=false; }
  }
  for(let dy=0;dy<L.dims.h;dy++)
    for(let dx=0;dx<L.dims.w;dx++)
      if(state.grid[r.y+dy][r.x+dx]===id) state.grid[r.y+dy][r.x+dx]=null;
  state.rooms = state.rooms.filter(x=>x.id!==id);
  state.money += refund;
  rebuildNav();
  repathAll();
  addLog(`Снесено: ${def.name} (+${refund}₽)`,'warn');
  if(fired.length) addLog(`Уволено сотрудников: ${fired.length}`,'warn');
  burst(r.x*TILE+L.dims.w*TILE/2, r.y*TILE+L.dims.h*TILE/2,'dust',14,PAL.coral);
  Sfx.play('build');
  closeInspector(); shopSig=''; saveGame(); updateUI(true);
}

// ============ ПЕРСОНАЛ ============
function hireStaff(type,roomId){
  const def = STAFF_TYPES[type];
  const cost = def.salary*HIRE_MULT;
  if(state.money < cost){ addLog(`Нужно ${cost}₽ для найма`,'bad'); Sfx.play('error'); return; }
  if(type==='nurse'){ hireNurse(roomId); return; }
  let room;
  if(roomId){
    room = roomById(roomId);
    if(!room || ROOM_TYPES[room.type].staff!==type || staffInRoom(room)){ addLog('Кабинет занят или не подходит','bad'); Sfx.play('error'); return; }
  }else{
    room = freeRoomForStaff(type);
  }
  if(!room){
    const key = Object.keys(ROOM_TYPES).find(k=>ROOM_TYPES[k].staff===type);
    addLog(`Нет свободного кабинета: ${ROOM_TYPES[key].name}`,'bad'); Sfx.play('error'); return;
  }
  state.money -= cost;
  const s = createStaff(type,room.id);
  state.staff.push(s);
  addLog(`Нанят: ${s.name}`,'good');
  burst(room.x*TILE+TILE/2, room.y*TILE+TILE/2,'spark',10,def.hue);
  Sfx.play('hire');
  pulseMoney(); shopSig=''; saveGame(); updateUI(true);
}

function hireNurse(roomId){
  const cost = STAFF_TYPES.nurse.salary*HIRE_MULT;
  if(!getCurrentLevel().staff.includes('nurse')){ addLog('Медсёстры доступны с 3 уровня','bad'); Sfx.play('error'); return; }
  if(state.money < cost){ addLog(`Нужно ${cost}₽ для найма медсестры`,'bad'); Sfx.play('error'); return; }
  const room = roomId ? roomById(roomId) : officeWithoutNurse();
  if(!room || RL(room).kind!=='office'){ addLog('Нет кабинета для медсестры','bad'); Sfx.play('error'); return; }
  if(nurseInRoom(room)){ addLog('В этом кабинете уже есть медсестра','bad'); Sfx.play('error'); return; }
  state.money -= cost;
  const s = createStaff('nurse',room.id);
  state.staff.push(s);
  addLog(`Медсестра ${s.name} → ${ROOM_TYPES[room.type].name}`,'good');
  const L = RL(room);
  const spot = L.nurse||{x:0,y:1};
  burst(room.x*TILE+spot.x*TILE+TILE/2, room.y*TILE+spot.y*TILE+TILE/2,'spark',10,STAFF_TYPES.nurse.hue);
  Sfx.play('hire');
  pulseMoney(); shopSig=''; saveGame(); updateUI(true);
}

function fireNurse(roomId){
  const r = roomById(roomId); if(!r) return;
  const n = nurseInRoom(r); if(!n) return;
  state.staff = state.staff.filter(s=>s.id!==n.id);
  addLog(`Медсестра уволена: ${ROOM_TYPES[r.type].name}`,'warn');
  Sfx.play('click'); shopSig=''; saveGame(); updateUI(true);
}

function fireDoctor(roomId){
  const r = roomById(roomId); if(!r) return;
  const d = staffInRoom(r); if(!d) return;
  state.staff = state.staff.filter(s=>s.id!==d.id);
  for(const p of state.patients){
    if(p.roomId===roomId && p.state!=='treat'){ freeRoom(p); clearPath(p); p.state='seek'; }
  }
  addLog(`Уволен: ${d.name}`,'warn');
  Sfx.play('click'); shopSig=''; saveGame(); updateUI(true);
}

function toggleRoomOpen(roomId){
  const r = roomById(roomId); if(!r) return;
  r.open = !r.open;
  addLog(`${ROOM_TYPES[r.type].name}: приём ${r.open?'открыт':'закрыт'}`, r.open?'good':'warn');
  Sfx.play('click'); saveGame(); updateUI(true);
}

function upgradeRoom(roomId){
  const r = roomById(roomId); if(!r) return;
  const next = (r.equip||0)+1;
  if(next>=EQUIP.length){ addLog('Оборудование уже максимальное','info'); return; }
  const cost = EQUIP[next].cost;
  if(state.money<cost){ addLog(`Нужно ${cost}₽ для улучшения`,'bad'); Sfx.play('error'); return; }
  state.money -= cost;
  r.equip = next;
  const L = RL(r);
  addLog(`Оборудование «${EQUIP[next].name}»: ${ROOM_TYPES[r.type].name}`,'good');
  burst(r.x*TILE+L.dims.w*TILE/2, r.y*TILE+L.dims.h*TILE/2,'spark',14,PAL.amber);
  Sfx.play('build');
  pulseMoney(); saveGame(); updateUI(true);
}
function repairRoom(roomId){
  const r=roomById(roomId); if(!r||!r.broken) return;
  const cost=300+150*(r.equip||0);
  if(state.money<cost){ addLog(`Нужно ${cost}₽ на ремонт`,'bad'); Sfx.play('error'); return; }
  state.money-=cost;
  r.broken=false;
  addLog(`🔧 Отремонтировано: ${ROOM_TYPES[r.type].name} (−${cost}₽)`,'good');
  burst(r.x*TILE+TILE*1.5, r.y*TILE+TILE,'spark',12,PAL.mint);
  Sfx.play('build');
  pulseMoney(); saveGame(); updateUI(true);
}

// ============ РИСОВАНИЕ ЧЕЛОВЕЧКОВ ============
function drawChibiBody(x,y,o){
  const s=o.scale, walk=o.walking, sit=o.sitting;
  const cyc=Math.sin(o.anim*7+o.phase);
  const bob = walk ? Math.abs(Math.sin(o.anim*7+o.phase))*2.6*s : Math.sin(o.anim*1.8+o.phase)*0.7*s;
  const yOff = sit ? 5*s : 0;

  ctx.save();
  ctx.translate(x, y-bob+yOff);

  ctx.fillStyle='rgba(20,40,50,.18)';
  ctx.beginPath(); ctx.ellipse(0,26*s,13*s,4*s,0,0,Math.PI*2); ctx.fill();

  ctx.fillStyle=o.legs;
  if(sit){
    ctx.beginPath(); ctx.ellipse(-5*s,20*s,4.4*s,5*s,0,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5*s,20*s,4.4*s,5*s,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=o.shoes;
    ctx.beginPath(); ctx.ellipse(-5*s,24*s,4.6*s,3*s,0,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5*s,24*s,4.6*s,3*s,0,0,Math.PI*2); ctx.fill();
  }else{
    const sw = walk ? cyc*5*s : 0;
    ctx.beginPath(); ctx.ellipse(-4.6*s+sw,22*s,4*s,6*s,0,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.6*s-sw,22*s,4*s,6*s,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=o.shoes;
    ctx.beginPath(); ctx.ellipse(-4.6*s+sw,26*s,4.2*s,2.6*s,0,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.6*s-sw,26*s,4.2*s,2.6*s,0,0,Math.PI*2); ctx.fill();
  }

  ctx.fillStyle=o.clothes;
  ctx.beginPath(); ctx.ellipse(0,9*s,10.5*s,12.5*s,0,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle='rgba(20,40,50,.22)'; ctx.lineWidth=1.4; ctx.stroke();
  if(o.apron){
    ctx.fillStyle='rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.ellipse(0,11*s,7*s,9*s,0,0,Math.PI*2); ctx.fill();
  }

  const arm = walk ? -cyc*4*s : (o.working ? Math.sin(o.anim*9+o.phase)*3.4*s : Math.sin(o.anim*1.6+o.phase)*0.8*s);
  ctx.fillStyle=o.clothes;
  ctx.beginPath(); ctx.ellipse(-10.5*s,9*s+arm,3.4*s,7.6*s,0.2,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(10.5*s,9*s-arm,3.4*s,7.6*s,-0.2,0,Math.PI*2); ctx.fill();
  ctx.fillStyle=o.skin;
  ctx.beginPath(); ctx.arc(-10.5*s,16*s+arm,2.9*s,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(10.5*s,16*s-arm,2.9*s,0,Math.PI*2); ctx.fill();

  ctx.fillStyle=o.skin;
  ctx.beginPath(); ctx.arc(0,-8*s,11.5*s,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle='rgba(20,40,50,.16)'; ctx.lineWidth=1.4; ctx.stroke();

  if(o.cap){
    ctx.fillStyle=o.cap;
    ctx.beginPath(); ctx.arc(0,-9.5*s,11.6*s,Math.PI,2*Math.PI); ctx.fill();
    ctx.fillRect(-11.6*s,-10*s,23.2*s,2.4*s);
  }else if(o.hairStyle!==3){
    ctx.fillStyle=o.hair;
    ctx.beginPath(); ctx.arc(0,-10*s,11.5*s,Math.PI,2*Math.PI); ctx.fill();
    if(o.hairStyle===1){ ctx.beginPath(); ctx.arc(0,-19*s,4.6*s,0,Math.PI*2); ctx.fill(); }
    if(o.hairStyle===2){ ctx.fillRect(-11.5*s,-10*s,3.6*s,16*s); ctx.fillRect(7.9*s,-10*s,3.6*s,16*s); }
  }

  const eyeY=-8*s, blinking = o.blink<0 && o.blink>-0.1;
  if(o.mood==='angry'){
    ctx.strokeStyle=o.hair; ctx.lineWidth=2*s;
    ctx.beginPath();
    ctx.moveTo(-7*s,eyeY-5*s); ctx.lineTo(-2*s,eyeY-3*s);
    ctx.moveTo(7*s,eyeY-5*s); ctx.lineTo(2*s,eyeY-3*s);
    ctx.stroke();
  }
  if(blinking || o.mood==='treat'){
    ctx.strokeStyle='#1f2937'; ctx.lineWidth=1.9*s;
    ctx.beginPath();
    ctx.moveTo(-6*s,eyeY); ctx.lineTo(-2*s,eyeY);
    ctx.moveTo(2*s,eyeY); ctx.lineTo(6*s,eyeY);
    ctx.stroke();
  }else{
    ctx.fillStyle='#fff';
    ctx.beginPath(); ctx.ellipse(-4*s,eyeY,2.4*s,2.9*s,0,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4*s,eyeY,2.4*s,2.9*s,0,0,Math.PI*2); ctx.fill();
    const po = o.mood==='wait' ? Math.sin(o.anim*2)*1*s : 0;
    ctx.fillStyle='#1f2937';
    ctx.beginPath(); ctx.arc(-4*s+po,eyeY+0.5*s,1.4*s,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(4*s+po,eyeY+0.5*s,1.4*s,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#fff';
    ctx.beginPath(); ctx.arc(-4.5*s+po,eyeY-0.6*s,0.55*s,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(3.5*s+po,eyeY-0.6*s,0.55*s,0,Math.PI*2); ctx.fill();
  }

  if(o.mask){
    ctx.fillStyle='rgba(255,255,255,.92)';
    ctx.beginPath(); ctx.ellipse(0,-2.5*s,6.4*s,4.2*s,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='rgba(20,40,50,.2)'; ctx.lineWidth=1; ctx.stroke();
  }else{
    if(o.mood==='happy'||o.mood==='treat'){
      ctx.fillStyle='rgba(255,105,180,.38)';
      ctx.beginPath(); ctx.arc(-7.6*s,-4*s,2.4*s,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(7.6*s,-4*s,2.4*s,0,Math.PI*2); ctx.fill();
    }
    ctx.strokeStyle='#1f2937'; ctx.lineWidth=1.7*s; ctx.lineCap='round';
    ctx.beginPath();
    const my=-2*s;
    if(o.mood==='happy') ctx.arc(0,my-1*s,3*s,0.1,Math.PI-0.1);
    else if(o.mood==='angry') ctx.arc(0,my+3*s,3*s,Math.PI+0.3,2*Math.PI-0.3);
    else if(o.mood==='treat'){ ctx.arc(0,my,1.9*s,0,Math.PI*2); ctx.fillStyle='#1f2937'; ctx.fill(); }
    else if(o.mood==='wait'){ ctx.moveTo(-2*s,my); ctx.lineTo(2*s,my); }
    else ctx.arc(0,my-1*s,2*s,0.2,Math.PI-0.2);
    ctx.stroke();
  }
  ctx.restore();
}

function patientMood(p){
  if(p.state==='exit') return p.served?'happy':'angry';
  if(p.state==='treat') return 'treat';
  if(p.state==='queue') return p.irritation>65?'angry':'wait';
  return 'walk';
}

function drawPatient(p){
  const mood = patientMood(p);
  const walking = (p.state==='walk'||p.state==='exit'||(p.state==='queue'&&!p.seated&&p.pathIdx<p.path.length));
  const room = p.roomId ? roomById(p.roomId) : null;
  const sit = p.seated || (p.state==='treat' && room && RL(room).kind!=='desk');
  drawChibiBody(p.x,p.y,{
    scale:0.82, anim:p.anim, phase:p.id*1.7, blink:p.blink, mood,
    walking, sitting:sit,
    skin:p.skin, hair:p.hair, clothes:p.clothes, hairStyle:p.hairStyle,
    legs:'#3b4a55', shoes:'#22303a', cap:null, mask:false, apron:false, working:false
  });

  const top=p.y-30;
  ctx.textAlign='center'; ctx.textBaseline='alphabetic';

  if(p.irritation>25){
    const w=26, col = p.irritation>65?PAL.coral:PAL.amber;
    ctx.fillStyle='rgba(20,40,50,.45)';
    ctx.fillRect(p.x-w/2, top-6, w, 4);
    ctx.fillStyle=col;
    ctx.fillRect(p.x-w/2, top-6, w*p.irritation/100, 4);
  }
  if(p.state==='treat'){
    const w=30;
    ctx.fillStyle='rgba(20,40,50,.5)';
    ctx.fillRect(p.x-w/2, top-13, w, 5);
    ctx.fillStyle=PAL.mint;
    ctx.fillRect(p.x-w/2, top-13, w*clamp(p.progress,0,1), 5);
  }
  if(p.chain.length>2){
    const n=p.chain.length-1, gap=7;
    for(let i=0;i<n;i++){
      const cx=p.x-(n-1)*gap/2+i*gap;
      ctx.beginPath(); ctx.arc(cx, top-19, 2.4, 0, Math.PI*2);
      ctx.fillStyle = (i+1)<p.step ? PAL.mint : (i+1===p.step ? PAL.cyan : 'rgba(20,40,50,.3)');
      ctx.fill();
    }
  }
  ctx.font='13px sans-serif';
  let icon='';
  if(p.state==='treat') icon = (p.mystery&&!p.revealed)?'🔎':'✨';
  else if(p.state==='queue') icon = p.seated?'💤':(p.irritation>65?'💢':'⏳');
  else if(p.state==='exit') icon = p.served?'💖':'💢';
  else icon = (p.mystery&&!p.revealed)?'❓':DISEASES[p.disease].icon;
  ctx.fillText(icon, p.x, top-24);
  if(p.vip){ ctx.font='12px sans-serif'; ctx.fillText('👑', p.x+11, top-24); }
}

function drawStaffMember(s){
  const r = roomById(s.roomId); if(!r) return;
  const L = RL(r);
  const def = STAFF_TYPES[s.type];
  const isNurse = s.type==='nurse';
  const spot = isNurse ? (L.nurse||{x:0,y:1}) : L.staff;
  if(!spot) return;
  const c = tileCenter(r.x+spot.x, r.y+spot.y);
  const working = r.busy!==null;
  drawChibiBody(c.x, c.y+2, {
    scale:0.8, anim:s.anim, phase:s.id*2.3, blink:s.blink,
    mood: working?'treat':'walk',
    walking:false, sitting:!isNurse,
    skin:'#F5CBA7', hair:'#2C1810', clothes:def.hue, hairStyle:0,
    legs:'#3b4a55', shoes:'#22303a', cap:def.hue, mask:true, apron:true, working
  });
  if(isNurse){
    const patient = r.busy!==null ? patientById(r.busy) : null;
    const pr = patient ? clamp(patient.progress,0,1) : 0;
    const win1 = pr>=0.30 && pr<0.42;
    const win2 = pr>=0.70 && pr<0.82;

    if(working && patient && (win1||win2)){
      // передача инструмента: два коротких жеста за лечение, по дуге
      const start = win1 ? 0.30 : 0.70;
      const t = clamp((pr-start)/0.12, 0, 1);
      const sv = L.service||{x:1,y:0};
      const from={x:c.x+8,y:c.y-2};
      const to={x:r.x*TILE+sv.x*TILE+TILE/2, y:r.y*TILE+sv.y*TILE+TILE/2};
      const mx=from.x+(to.x-from.x)*t;
      const my=from.y+(to.y-from.y)*t - Math.sin(t*Math.PI)*6;
      ctx.fillStyle=PAL.cyan;
      ctx.beginPath(); ctx.arc(mx,my,2.2,0,Math.PI*2); ctx.fill();
    }else{
      // простой: планшет в руках, иногда делает пометку
      const write = (s.anim%2.4)<0.5 ? Math.sin(s.anim*18)*1.2 : 0;
      ctx.save();
      ctx.translate(c.x+9, c.y+4);
      ctx.rotate(-0.15);
      ctx.fillStyle='#e8eef2'; ctx.fillRect(-4,-6,8,11);
      ctx.strokeStyle='rgba(20,40,50,.4)'; ctx.lineWidth=.8;
      ctx.strokeRect(-4,-6,8,11);
      ctx.beginPath();
      ctx.moveTo(-2.5,-3); ctx.lineTo(2.5,-3);
      ctx.moveTo(-2.5,0);  ctx.lineTo(2.5,0);
      ctx.moveTo(-2.5,3);  ctx.lineTo(1,3);
      ctx.stroke();
      ctx.fillStyle=STAFF_TYPES.nurse.hue;
      ctx.fillRect(2,-7+write,1.6,4);
      ctx.restore();
    }
  }
}

function updateStaffAnim(dt){
  for(const s of state.staff){
    s.anim += dt;
    s.blink -= dt; if(s.blink<-0.14) s.blink=2+Math.random()*3;
  }
}