// ============ СОХРАНЕНИЯ (v4: + события и поломки) ============
const SAVE_KEY='clinic_save_v4';

function getSaveData(){
  return {
    v:4,
    levelIndex: currentLevelIndex,
    money: state.money,
    reputation: state.reputation,
    day: state.day,
    time: state.time,
    served: state.served,
    earned: state.earned,
    happyServed: state.happyServed,
    mysterySolved: state.mysterySolved,
    treatedByDisease: state.treatedByDisease,
    levelCompleted: state.levelCompleted,
    tutorialStep: state.tutorialStep,
    tutorialDone: state.tutorialDone,
    angryTotal: state.angryTotal,
    dayAngry: state.dayAngry,
    dayMystery: state.dayMystery,
    eventsLeft: state.eventsLeft,
    dayEvent: state.dayEvent,
    rushUntil: state.rushUntil,
    donorArmed: state.donorArmed,
    rooms: state.rooms.map(r=>({id:r.id,type:r.type,x:r.x,y:r.y,ori:r.ori||0,equip:r.equip||0,open:r.open!==false,broken:!!r.broken,treated:r.treated||0,revenue:r.revenue||0})),
    staff: state.staff.map(s=>({id:s.id,type:s.type,roomId:s.roomId,name:s.name}))
  };
}
function saveGame(){
  try{ localStorage.setItem(SAVE_KEY, JSON.stringify(getSaveData())); }catch(e){}
}
function hasSave(){
  try{ return !!localStorage.getItem(SAVE_KEY); }catch(e){ return false; }
}
function clearSave(){
  try{
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem('clinic_save_v3');
    localStorage.removeItem('clinic_save_v2');
  }catch(e){}
}

function migrateV3(o){
  o.v=4;
  o.eventsLeft = (LEVELS[o.levelIndex||0].eventsMin||0);
  o.dayEvent=null; o.rushUntil=0; o.donorArmed=false;
  (o.rooms||[]).forEach(r=>{ r.broken=false; });
  return o;
}
function migrateV2(o){
  return migrateV3({
    v:3, levelIndex:o.levelIndex||0, money:o.money, reputation:o.reputation,
    day:o.day, time:o.time, served:o.served, earned:o.earned,
    happyServed:o.happyServed||0, mysterySolved:0, treatedByDisease:{},
    levelCompleted:!!o.levelCompleted,
    rooms:(o.rooms||[]).map(r=>({...r,ori:0,equip:0,open:true,treated:0,revenue:0})),
    staff:o.staff||[]
  });
}

function loadGame(){
  try{
    let d=null;
    const raw4=localStorage.getItem(SAVE_KEY);
    if(raw4){ d=JSON.parse(raw4); if(!d||d.v!==4) d=null; }
    if(!d){
      const raw3=localStorage.getItem('clinic_save_v3');
      if(raw3){ const o=JSON.parse(raw3); if(o&&o.v===3) d=migrateV3(o); }
    }
    if(!d){
      const raw2=localStorage.getItem('clinic_save_v2');
      if(raw2){ const o=JSON.parse(raw2); if(o&&o.v===2) d=migrateV2(o); }
    }
    if(!d) return false;

    applyLevel(d.levelIndex||0);
    state.money=d.money; state.reputation=d.reputation;
    state.day=d.day; state.time=Math.min(d.time,DAY_END-0.5);
    state.served=d.served; state.earned=d.earned;
    state.happyServed=d.happyServed||0;
    state.mysterySolved=d.mysterySolved||0;
    state.treatedByDisease=d.treatedByDisease||{};
    state.levelCompleted=!!d.levelCompleted;
    state.angryTotal=d.angryTotal||0;
    state.dayAngry=d.dayAngry||0;
    state.dayMystery=d.dayMystery||0;
    state.tutorialDone = d.tutorialDone!==undefined ? !!d.tutorialDone : (currentLevelIndex>0 || state.served>=3);
    state.tutorialStep = clamp(d.tutorialStep||0, 0, TUTORIAL.length);
    if(state.tutorialStep>=TUTORIAL.length) state.tutorialDone=true;
    state.eventsLeft = d.eventsLeft||0;
    state.dayEvent = d.dayEvent||null;
    state.rushUntil = d.rushUntil||0;
    state.donorArmed = !!d.donorArmed;

    for(const r of d.rooms){
      if(!ROOM_TYPES[r.type]) continue;
      const room=createRoom(r.type,r.x,r.y,r.ori||0);
      room.id=r.id;
      room.equip=clamp(r.equip||0,0,EQUIP.length-1);
      room.open=r.open!==false;
      room.broken=!!r.broken;
      room.treated=r.treated||0;
      room.revenue=r.revenue||0;
      nextRoomId=Math.max(nextRoomId,r.id+1);
      state.rooms.push(room);
      const L=RL(room);
      for(let dy=0;dy<L.dims.h;dy++)
        for(let dx=0;dx<L.dims.w;dx++)
          if(inB(r.x+dx,r.y+dy)) state.grid[r.y+dy][r.x+dx]=room.id;
    }
    for(const s of d.staff){
      if(!STAFF_TYPES[s.type]) continue;
      if(!state.rooms.some(r=>r.id===s.roomId)) continue;
      const st=createStaff(s.type,s.roomId);
      st.id=s.id;
      if(s.name) st.name=s.name;
      nextStaffId=Math.max(nextStaffId,s.id+1);
      state.staff.push(st);
    }
    rebuildNav();
    try{ localStorage.removeItem('clinic_save_v3'); localStorage.removeItem('clinic_save_v2'); }catch(e){}
    saveGame();
    addLog('📂 Клиника восстановлена','info');
    return true;
  }catch(e){ return false; }
}

setInterval(()=>{
  if(state.started && !state.dayEnded && !state.gameOver) saveGame();
}, 20000);