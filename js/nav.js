// ============ НАВИГАЦИЯ, СТЕНЫ И ЗАНЯТОСТЬ КЛЕТОК ============
let navWalk = new Uint8Array(GRID_W*GRID_H);
const occ = new Map();

const YIELD_TIME = 1.0;
const SIDE_TRY   = 0.18;

const K = (x,y)=> y*GRID_W+x;
const inB = (x,y)=> x>=0 && y>=0 && x<GRID_W && y<GRID_H;

function rebuildNav(){
  navWalk.fill(1);
  for(const r of state.rooms){
    const L = RL(r);
    for(let dy=0;dy<L.dims.h;dy++)
      for(let dx=0;dx<L.dims.w;dx++)
        if(inB(r.x+dx,r.y+dy)) navWalk[K(r.x+dx,r.y+dy)] = 0;
    for(const w of L.walk)
      if(inB(r.x+w.x,r.y+w.y)) navWalk[K(r.x+w.x,r.y+w.y)] = 1;
  }
  for(const p of PROTECTED) navWalk[K(p.x,p.y)] = 1;
}

const walkable = (x,y)=> inB(x,y) && navWalk[K(x,y)]===1;
const isFree = (x,y,id)=>{ const o=occ.get(K(x,y)); return o===undefined || o===id; };
const reserve = (x,y,id)=> occ.set(K(x,y),id);
const release = (x,y,id)=>{ if(occ.get(K(x,y))===id) occ.delete(K(x,y)); };
function releaseAll(id){ for(const [k,v] of Array.from(occ)) if(v===id) occ.delete(k); }

function nearestTile(e){
  return { x:clamp(Math.floor(e.x/TILE),0,GRID_W-1), y:clamp(Math.floor(e.y/TILE),0,GRID_H-1) };
}

// ---------- СТЕНЫ И ДВЕРИ ----------
function doorOutside(r){
  const L = RL(r);
  if(!L.door) return null;
  return { x:r.x+L.door.x+L.dir.dx, y:r.y+L.door.y+L.dir.dy };
}
function isDoorStep(r,inX,inY,outX,outY){
  const L = RL(r);
  if(!L.door) return false;
  if(inX!==r.x+L.door.x || inY!==r.y+L.door.y) return false;
  return outX===inX+L.dir.dx && outY===inY+L.dir.dy;
}
function roomOpen(id){
  if(!id) return false;
  const r=roomById(id);
  return !!(r && RL(r).open);
}

function canStep(ax,ay,bx,by){
  if(!walkable(ax,ay) || !walkable(bx,by)) return false;
  if(Math.abs(ax-bx)+Math.abs(ay-by)!==1) return false;
  const ra=state.grid[ay][ax], rb=state.grid[by][bx];
  if(ra===rb) return !roomOpen(ra);   // по скамейкам своей зоны транзитом не гуляем
  const aOpen=roomOpen(ra), bOpen=roomOpen(rb);
  if(aOpen||bOpen){
    // открытая зона ↔ коридор или другая открытая зона. В кабинеты сквозь стены — нет
    return (aOpen&&!rb) || (bOpen&&!ra) || (aOpen&&bOpen);
  }
  const A=roomById(ra), B=roomById(rb);
  if(A && isDoorStep(A,ax,ay,bx,by)) return true;
  if(B && isDoorStep(B,bx,by,ax,ay)) return true;
  return false;
}

// ---------- ПОИСК ПУТИ ----------
function findPath(sx,sy,tx,ty,avoid){
  if(!walkable(sx,sy) || !walkable(tx,ty)) return null;
  const start=K(sx,sy), goal=K(tx,ty);
  if(start===goal) return [{x:sx,y:sy}];
  const prev = new Int32Array(GRID_W*GRID_H).fill(-1);
  const seen = new Uint8Array(GRID_W*GRID_H);
  const q=[start]; seen[start]=1;
  let head=0, found=false;
  while(head<q.length){
    const cur=q[head++];
    if(cur===goal){ found=true; break; }
    const cx=cur%GRID_W, cy=(cur-cx)/GRID_W;
    const nb=[[cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]];
    for(let i=0;i<4;i++){
      const nx=nb[i][0], ny=nb[i][1];
      if(!canStep(cx,cy,nx,ny)) continue;
      const nk=K(nx,ny);
      if(seen[nk]) continue;
      if(nk!==goal){ const gid=state.grid[ny][nx]; if(gid && roomOpen(gid)) continue;} 
      if(avoid && nk!==goal && !isFree(nx,ny,-1)) continue;
      seen[nk]=1; prev[nk]=cur; q.push(nk);
    }
  }
  if(!found) return null;
  const path=[]; let c=goal;
  while(c!==-1){
    const x=c%GRID_W, y=(c-x)/GRID_W;
    path.push({x,y});
    if(c===start) break;
    c=prev[c];
  }
  return path.reverse();
}

function goTo(e,tx,ty){
  const s = e.tile || nearestTile(e);
  const p = findPath(s.x,s.y,tx,ty,true) || findPath(s.x,s.y,tx,ty,false);
  if(!p) return false;
  if(e.next){ release(e.next.x,e.next.y,e.id); e.next=null; }
  e.path=p; e.pathIdx=0; e.goal={x:tx,y:ty};
  e.blocked=0; e.blockTotal=0; e.ignoreOcc=false; e.triedSide=false; e.detour=false;
  return true;
}

function clearPath(e){
  if(e.next){ release(e.next.x,e.next.y,e.id); e.next=null; }
  e.path=[]; e.pathIdx=0; e.goal=null;
  e.ignoreOcc=false; e.detour=false; e.triedSide=false;
  e.blocked=0; e.blockTotal=0;
}

function repathAll(){
  for(const p of state.patients){
    if(p.goal){
      const g=p.goal;
      if(!goTo(p,g.x,g.y)) clearPath(p);
    }
  }
}

// ---------- РАССТУПИТЬСЯ ----------
function trySidestep(e){
  if(!e.tile || !e.goal || !e.path || e.pathIdx>=e.path.length) return false;
  const n = e.path[e.pathIdx];
  const dx = n.x-e.tile.x, dy = n.y-e.tile.y;
  const dirs = [{x:-dy,y:dx},{x:dy,y:-dx}];
  for(const d of dirs){
    const sx=e.tile.x+d.x, sy=e.tile.y+d.y;
    if(!canStep(e.tile.x,e.tile.y,sx,sy)) continue;
    if(!isFree(sx,sy,e.id)) continue;
    reserve(sx,sy,e.id);
    e.path=[{x:e.tile.x,y:e.tile.y},{x:sx,y:sy}];
    e.pathIdx=0;
    e.detour=true; e.triedSide=false; e.blocked=0;
    return true;
  }
  return false;
}
function hasRightOfWay(e,n){
  const o = occ.get(K(n.x,n.y));
  return o!==undefined && e.id < o;
}

// ---------- ДВИЖЕНИЕ ----------
function moveAlong(e,dt){
  if(!e.path || e.pathIdx>=e.path.length){
    if(e.detour && e.goal){
      e.detour=false;
      if(goTo(e,e.goal.x,e.goal.y)) return 'moving';
    }
    return 'arrived';
  }

  const sp = e.speed*dt;

  if(!e.next){
    const n = e.path[e.pathIdx];
    const cur = e.tile;

    if(cur && (n.x!==cur.x || n.y!==cur.y) && !canStep(cur.x,cur.y,n.x,n.y)){
      if(e.goal && goTo(e,e.goal.x,e.goal.y)) return 'moving';
      return 'blocked';
    }

    if(e.ignoreOcc || isFree(n.x,n.y,e.id)){
      if(!e.ignoreOcc) reserve(n.x,n.y,e.id);
      e.next=n; e.blocked=0; e.triedSide=false;
    }else{
      e.blocked += dt; e.blockTotal += dt;
      state.bumpAcc += dt;
      if(e.blocked > SIDE_TRY && !e.triedSide){
        e.triedSide = true;
        if(trySidestep(e)) return 'moving';
      }
      if(e.blocked > YIELD_TIME && hasRightOfWay(e,n)) e.ignoreOcc = true;
      return 'blocked';
    }
  }

  const c = tileCenter(e.next.x,e.next.y);
  const dx=c.x-e.x, dy=c.y-e.y, d=Math.hypot(dx,dy);

  if(d <= sp || d < 0.5){
    e.x=c.x; e.y=c.y;
    if(e.tile) release(e.tile.x,e.tile.y,e.id);
    e.tile={x:e.next.x,y:e.next.y};
    if(!e.ignoreOcc) reserve(e.tile.x,e.tile.y,e.id);
    e.next=null; e.pathIdx++;
    if(e.pathIdx>=e.path.length){
      e.ignoreOcc=false;
      if(isFree(e.tile.x,e.tile.y,e.id)) reserve(e.tile.x,e.tile.y,e.id);
      if(e.detour && e.goal){
        e.detour=false;
        if(goTo(e,e.goal.x,e.goal.y)) return 'moving';
      }
      return 'arrived';
    }
    return 'moving';
  }

  e.x += dx/d*sp; e.y += dy/d*sp;
  if(Math.abs(dx)>0.2) e.facing = dx<0?-1:1;
  return 'moving';
}

// ---------- МЕСТА ----------
function corridorConnected(ax,ay,bx,by){
  if(!inB(ax,ay)||!inB(bx,by)) return false;
  if(state.grid[ay][ax]||state.grid[by][bx]) return false;
  const seen=new Uint8Array(GRID_W*GRID_H);
  const q=[K(ax,ay)]; seen[q[0]]=1;
  let h=0;
  while(h<q.length){
    const c=q[h++], cx=c%GRID_W, cy=(c-cx)/GRID_W;
    if(cx===bx&&cy===by) return true;
    const nb=[[cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]];
    for(const [nx,ny] of nb){
      if(!inB(nx,ny)||state.grid[ny][nx]) continue;
      const nk=K(nx,ny);
      if(seen[nk]) continue;
      seen[nk]=1; q.push(nk);
    }
  }
  return false;
}

function findQueueTile(room,id){
  if(!room) return null;
  const out = doorOutside(room);
  if(!out || !inB(out.x,out.y)) return null;
  const cand=[];
  for(let y=Math.max(0,out.y-3); y<=Math.min(GRID_H-1,out.y+3); y++){
    for(let x=Math.max(0,out.x-4); x<=Math.min(GRID_W-1,out.x+4); x++){
      if(state.grid[y][x]) continue;
      if(!walkable(x,y) || !isFree(x,y,id)) continue;
      if(!corridorConnected(out.x,out.y,x,y)) continue;
      cand.push({x,y,d:Math.abs(x-out.x)+Math.abs(y-out.y)});
    }
  }
  cand.sort((a,b)=>a.d-b.d);
  return cand[0] || null;
}

function findFreeSeat(p){
  let best=null, bestD=1e9;
  for(const r of state.rooms){
    const L = RL(r);
    if(!L.open) continue;
    for(let i=0;i<L.seats.length;i++){
      const tx=r.x+L.seats[i].x, ty=r.y+L.seats[i].y;
      if(!walkable(tx,ty) || !isFree(tx,ty,p.id)) continue;
      const d = Math.abs(tx*TILE-p.x)+Math.abs(ty*TILE-p.y);
      if(d<bestD){ bestD=d; best={roomId:r.id, idx:i, x:tx, y:ty}; }
    }
  }
  return best;
}

// ---------- ПРОВЕРКА ПОСТРОЙКИ ----------
function floodCorridor(rect){
  const seen=new Uint8Array(GRID_W*GRID_H);
  const blocked=(x,y)=>{
    if(state.grid[y][x]) return true;
    if(rect && x>=rect.x && x<rect.x+rect.w && y>=rect.y && y<rect.y+rect.h) return true;
    return false;
  };
  if(blocked(ENTRANCE.x,ENTRANCE.y)) return seen;
  const q=[K(ENTRANCE.x,ENTRANCE.y)]; seen[q[0]]=1;
  let h=0;
  while(h<q.length){
    const c=q[h++], cx=c%GRID_W, cy=(c-cx)/GRID_W;
    const nb=[[cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]];
    for(const [nx,ny] of nb){
      if(!inB(nx,ny)||blocked(nx,ny)) continue;
      const nk=K(nx,ny);
      if(seen[nk]) continue;
      seen[nk]=1; q.push(nk);
    }
  }
  return seen;
}

function placementValid(type,ori,gx,gy){
  const def = ROOM_TYPES[type];
  const L = getRoomLayout(type,ori);
  const w=L.dims.w, h=L.dims.h;
  if(gx<0||gy<0||gx+w>GRID_W||gy+h>GRID_H) return {ok:false,reason:'Не помещается на поле'};

  for(let dy=0;dy<h;dy++)
    for(let dx=0;dx<w;dx++){
      const x=gx+dx, y=gy+dy;
      if(state.grid[y][x]) return {ok:false,reason:'Клетка занята'};
      for(const p of PROTECTED) if(p.x===x&&p.y===y) return {ok:false,reason:'Здесь вход в клинику'};
    }

  for(const p of state.patients){
    const t = p.tile;
    if(t && t.x>=gx && t.x<gx+w && t.y>=gy && t.y<gy+h)
      return {ok:false,reason:'Здесь стоит пациент'};
  }
  if(state.money < def.price) return {ok:false,reason:'Недостаточно средств'};

  const reach = floodCorridor({x:gx,y:gy,w,h});

  if(L.door){
    const outX=gx+L.door.x+L.dir.dx, outY=gy+L.door.y+L.dir.dy;
    if(!inB(outX,outY)) return {ok:false,reason:'Под дверью нужен проход'};
    if(state.grid[outY][outX]) return {ok:false,reason:'Под дверью нужен проход'};
    if(!reach[K(outX,outY)]) return {ok:false,reason:'Дверь окажется отрезана'};
  }else{
    let ok=false;
    for(let dy=-1;dy<=h&&!ok;dy++)
      for(let dx=-1;dx<=w&&!ok;dx++){
        const x=gx+dx,y=gy+dy;
        const edge=(dx===-1||dx===w||dy===-1||dy===h)&&!(dx===-1&&dy===-1)&&!(dx===w&&dy===-1)&&!(dx===-1&&dy===h)&&!(dx===w&&dy===h);
        if(!edge||!inB(x,y)||state.grid[y][x]) continue;
        if(reach[K(x,y)]) ok=true;
      }
    if(!ok) return {ok:false,reason:'Нужен проход рядом со скамейками'};
  }

  for(const r of state.rooms){
    const out = doorOutside(r);
    if(out && inB(out.x,out.y) && !reach[K(out.x,out.y)])
      return {ok:false,reason:'Перекроет проход к кабинету'};
  }
  return {ok:true,reason:''};
}
// ---------- v1.6: узкие проходы ----------
// rect — воображаемая комната {x,y,w,h} или null; extraDoor — её дверь снаружи или null
function chokeTilesWithRect(rect, extraDoor){
  const blockedAt=(x,y)=>{
    if(!inB(x,y)) return true;
    if(state.grid[y][x]) return true;
    if(rect && x>=rect.x && x<rect.x+rect.w && y>=rect.y && y<rect.y+rect.h) return true;
    return false;
  };
  const walkAt=(x,y)=> inB(x,y) && !blockedAt(x,y);

  // достижимость от входа
  const reachE=new Uint8Array(GRID_W*GRID_H);
  if(walkAt(ENTRANCE.x,ENTRANCE.y)){
    const q=[K(ENTRANCE.x,ENTRANCE.y)]; reachE[q[0]]=1; let h=0;
    while(h<q.length){
      const c=q[h++], cx=c%GRID_W, cy=(c-cx)/GRID_W;
      const nb=[[cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]];
      for(const [nx,ny] of nb){
        if(!walkAt(nx,ny)) continue;
        const nk=K(nx,ny);
        if(!reachE[nk]){ reachE[nk]=1; q.push(nk); }
      }
    }
  }

  // достижимость до дверей кабинетов (многоисточниковый BFS)
  const doors=[];
  for(const r of state.rooms){
    const o=doorOutside(r);
    if(o && walkAt(o.x,o.y)) doors.push(o);
  }
  if(extraDoor && walkAt(extraDoor.x,extraDoor.y)) doors.push(extraDoor);

  const reachD=new Uint8Array(GRID_W*GRID_H);
  const q2=[];
  for(const d of doors){ const k=K(d.x,d.y); if(!reachD[k]){ reachD[k]=1; q2.push(k); } }
  let h2=0;
  while(h2<q2.length){
    const c=q2[h2++], cx=c%GRID_W, cy=(c-cx)/GRID_W;
    const nb=[[cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]];
    for(const [nx,ny] of nb){
      if(!walkAt(nx,ny)) continue;
      const nk=K(nx,ny);
      if(!reachD[nk]){ reachD[nk]=1; q2.push(nk); }
    }
  }

  // горлышко: проходимо, лежит на маршрутах, зажато с двух сторон
  const res=[];
  for(let y=0;y<GRID_H;y++)for(let x=0;x<GRID_W;x++){
    const k=K(x,y);
    if(!reachE[k]||!reachD[k]) continue;
    if(rect && x>=rect.x&&x<rect.x+rect.w&&y>=rect.y&&y<rect.y+rect.h) continue;
    let isDoor=false;
    for(const d of doors) if(d.x===x&&d.y===y){ isDoor=true; break; }
    if(isDoor) continue; // дверной проём узкий по определению — не ошибка
    const lr=blockedAt(x-1,y)&&blockedAt(x+1,y);
    const ud=blockedAt(x,y-1)&&blockedAt(x,y+1);
    if(lr||ud) res.push({x,y});
  }
  return res;
}