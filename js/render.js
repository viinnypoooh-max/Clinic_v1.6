// ============ ЭФФЕКТЫ ============
const view = { scale:1, dpr:1 };
// v2.0 камера: zoom=1 и центр поля = сегодняшняя картинка
const cam = { x: LOGICAL_W/2, y: LOGICAL_H/2, zoom: 1 };
function clampCam(){
  const hw = (LOGICAL_W/2)/cam.zoom, hh = (LOGICAL_H/2)/cam.zoom;
  cam.x = clamp(cam.x, hw, LOGICAL_W-hw);
  cam.y = clamp(cam.y, hh, LOGICAL_H-hh);
}
function applyCam(){
  const a = view.scale * cam.zoom * view.dpr;
  const tx = canvas.width/2  - cam.x*a;
  const ty = canvas.height/2 - cam.y*a;
  ctx.setTransform(a,0,0,a,tx,ty);
}
const particles = [];
const floaters = [];
const motes = [];
let shakeT=0, shakeAmp=0, flashT=0;

for(let i=0;i<22;i++){
  motes.push({ x:rand(0,LOGICAL_W), y:rand(0,LOGICAL_H), r:rand(0.8,1.9), s:rand(3,9), ph:rand(0,6.28) });
}

function shake(amp){ shakeT=0.24; shakeAmp=amp; }
function flash(){ flashT=0.5; }

function burst(x,y,kind,n,color){
  for(let i=0;i<n;i++){
    if(particles.length>240) break;
    particles.push({
      x,y, kind, color,
      vx:rand(-42,42), vy:rand(-72,-18),
      life:rand(0.5,1.1), age:0, size:rand(2,4.4), rot:rand(0,6.28)
    });
  }
}
function addFloater(x,y,text,color){
  if(floaters.length>26) floaters.shift();
  floaters.push({x,y,text,color,age:0,life:1.25});
}
function updateEffects(dt){
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.age+=dt;
    if(p.age>=p.life){ particles.splice(i,1); continue; }
    p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=150*dt; p.rot+=dt*4;
  }
  for(let i=floaters.length-1;i>=0;i--){
    const f=floaters[i]; f.age+=dt; f.y-=22*dt;
    if(f.age>=f.life) floaters.splice(i,1);
  }
  for(const m of motes){
    m.ph+=dt*0.6;
    m.y-=m.s*dt*0.5;
    m.x+=Math.sin(m.ph)*dt*7;
    if(m.y<-4){ m.y=LOGICAL_H+4; m.x=rand(0,LOGICAL_W); }
    if(m.x<-4) m.x=LOGICAL_W+4;
    if(m.x>LOGICAL_W+4) m.x=-4;
  }
  if(shakeT>0) shakeT-=dt;
  if(flashT>0) flashT-=dt;
}

// ============ ПАЛИТРА ОБЪЁМА ============
const WALL = { H:13, T:5, front:'#2e5060', top:'#41697c', edge:'#5f93a6', dark:'#162b35' };
const WOOD = { top:'#e2bf95', front:'#b3855a', dark:'#8a6238' };
let _ao = null;

function aoStrip(a,b,y){
  if(!_ao){
    _ao = ctx.createLinearGradient(0,0,0,6);
    _ao.addColorStop(0,'rgba(10,25,35,.30)');
    _ao.addColorStop(1,'rgba(10,25,35,0)');
  }
  ctx.save(); ctx.translate(0,y);
  ctx.fillStyle=_ao; ctx.fillRect(a,0,b-a,6);
  ctx.restore();
}

// Объёмный ящик: верхняя грань + передняя грань + контактная тень
function box3(x0,x1,yb,depth,h,top,front){
  const w=x1-x0, yt=yb-h;
  ctx.fillStyle='rgba(15,32,42,.20)';
  ctx.beginPath(); ctx.ellipse((x0+x1)/2, yb+1.5, w*0.56, 4.2, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle=front; ctx.fillRect(x0,yt,w,h);
  ctx.fillStyle='rgba(0,0,0,.20)'; ctx.fillRect(x0,yb-2.4,w,2.4);
  ctx.fillStyle=top; ctx.fillRect(x0,yt-depth,w,depth);
  ctx.fillStyle='rgba(255,255,255,.30)'; ctx.fillRect(x0,yt-depth,w,1.4);
  ctx.fillStyle='rgba(255,255,255,.14)'; ctx.fillRect(x0,yt,w,1.2);
  ctx.strokeStyle='rgba(15,32,42,.32)'; ctx.lineWidth=1;
  ctx.strokeRect(x0+.5, yt-depth+.5, w-1, depth+h-1);
  return { yt, yTop:yt-depth, cx:(x0+x1)/2 };
}

// ============ СТЕНЫ С ВЫСОТОЙ ============
function wallH(a,b,y,hue,gapA,gapB){
  const segs = gapA!=null ? [[a,gapA],[gapB,b]] : [[a,b]];
  for(const [s,e] of segs){
    if(e-s<2) continue;
    aoStrip(s,e,y);
    ctx.fillStyle=WALL.front; ctx.fillRect(s,y-WALL.H,e-s,WALL.H);
    ctx.fillStyle='rgba(0,0,0,.22)'; ctx.fillRect(s,y-3,e-s,3);
    ctx.fillStyle=WALL.top; ctx.fillRect(s,y-WALL.H-WALL.T,e-s,WALL.T);
    ctx.fillStyle=WALL.edge; ctx.fillRect(s,y-WALL.H-WALL.T,e-s,1.4);
    ctx.fillStyle=hue+'55'; ctx.fillRect(s,y-WALL.H-1,e-s,1);
    ctx.fillStyle=WALL.dark; ctx.fillRect(s,y-1,e-s,1.4);
  }
  if(gapA!=null){
    for(const gx of [gapA,gapB]){
      ctx.fillStyle=WALL.front; ctx.fillRect(gx-2,y-WALL.H-2,4,WALL.H+2);
      ctx.fillStyle=hue; ctx.fillRect(gx-2,y-WALL.H-4,4,3);
    }
    ctx.fillStyle=hue; ctx.fillRect(gapA+2,y-1.5,gapB-gapA-4,3);
    ctx.fillStyle=hue+'33'; ctx.fillRect(gapA+4,y+2,gapB-gapA-8,7);
  }
}

function wallV(x,a,b,hue,gapA,gapB){
  const segs = gapA!=null ? [[a,gapA],[gapB,b]] : [[a,b]];
  const t=WALL.T, x0=x-t/2;
  for(const [s,e] of segs){
    if(e-s<2) continue;
    ctx.fillStyle=WALL.top; ctx.fillRect(x0,s-WALL.H,t,e-s);
    ctx.fillStyle=WALL.edge; ctx.fillRect(x0,s-WALL.H,1.2,e-s);
    ctx.fillStyle='rgba(0,0,0,.25)'; ctx.fillRect(x0+t-1.2,s-WALL.H,1.2,e-s);
    ctx.fillStyle=WALL.front; ctx.fillRect(x0,e-WALL.H,t,WALL.H);
    ctx.fillStyle=WALL.dark; ctx.fillRect(x0,e-1.2,t,1.4);
  }
  if(gapA!=null){
    for(const gy of [gapA,gapB]){
      ctx.fillStyle=WALL.front; ctx.fillRect(x0-1,gy-WALL.H-2,t+2,4);
      ctx.fillStyle=hue; ctx.fillRect(x0-1,gy-WALL.H-4,t+2,2.4);
    }
    ctx.fillStyle=hue; ctx.fillRect(x-1.5,gapA+2,3,gapB-gapA-4);
  }
}

// ============ ЭКРАН ОБОРУДОВАНИЯ (биллборд на столе) ============
function drawScreen(cx, yTop, type, hue, time, active){
  const w=18, h=13, x=cx-w/2, y=yTop-h-2;
  if(active){ ctx.fillStyle=hue+'44'; ctx.fillRect(x-2,y-2,w+4,h+4); }
  ctx.fillStyle='#22303a'; ctx.fillRect(x,y,w,h);
  ctx.fillStyle='#141e26'; ctx.fillRect(cx-1.5,yTop-2,3,3);
  const sx=x+2, sy=y+2, sw=w-4, sh=h-5;
  ctx.fillStyle=active?'#0d1a22':'#2c3e4a'; ctx.fillRect(sx,sy,sw,sh);
  ctx.save();
  ctx.beginPath(); ctx.rect(sx,sy,sw,sh); ctx.clip();
  const t=time*3;
  switch(type){
    case 'cardio':
      ctx.strokeStyle=active?hue:'#5b7a8a'; ctx.lineWidth=1.2;
      ctx.beginPath();
      for(let i=0;i<=sw;i++){
        const ph=(i+ (active?t*6:0))%12;
        const sp=ph===5?-3:ph===6?4:ph===7?-2:0;
        const yy=sy+sh/2+sp;
        i?ctx.lineTo(sx+i,yy):ctx.moveTo(sx+i,yy);
      }
      ctx.stroke();
      break;
    case 'xray':
      ctx.fillStyle=active?'#bfe3ff':'#41586a'; ctx.fillRect(sx,sy,sw,sh);
      ctx.strokeStyle=active?'#fff':'#6b8492'; ctx.lineWidth=1.6;
      ctx.beginPath(); ctx.moveTo(sx+3,sy+2); ctx.lineTo(sx+sw-3,sy+sh-2); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx+3,sy+2,1.6,0,Math.PI*2); ctx.arc(sx+sw-3,sy+sh-2,1.6,0,Math.PI*2); ctx.stroke();
      break;
    case 'lab':
      ctx.fillStyle=active?hue:'#5b7a8a';
      ctx.beginPath(); ctx.moveTo(cx-1,sy+1); ctx.lineTo(cx+1,sy+1); ctx.lineTo(cx+3.5,sy+sh-1); ctx.lineTo(cx-3.5,sy+sh-1); ctx.closePath(); ctx.fill();
      if(active){
        const by=sy+sh-2-((time*7)%5);
        ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(cx,by,1,0,Math.PI*2); ctx.fill();
      }
      break;
    case 'eye':
      ctx.fillStyle='#f2f7fa'; ctx.fillRect(sx,sy,sw,sh);
      ctx.fillStyle='#22303a'; ctx.textAlign='center';
      ctx.font='bold 5px sans-serif'; ctx.fillText('E',cx,sy+4);
      ctx.font='3.5px sans-serif'; ctx.fillText('F P',cx,sy+7.5);
      break;
    case 'dental':
      ctx.fillStyle=active?'#fff6cf':'#8fa6b2';
      ctx.beginPath(); ctx.arc(cx,sy+3.5,2.6,0,Math.PI*2); ctx.fill();
      ctx.fillRect(cx-2,sy+4,1.4,3.4); ctx.fillRect(cx+.6,sy+4,1.4,3.4);
      break;
    case 'ent':
      ctx.strokeStyle=active?hue:'#5b7a8a'; ctx.lineWidth=1.2;
      ctx.beginPath(); ctx.arc(cx,sy+sh/2,3.4,-.6,3.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx,sy+sh/2,1.6,0,4.6); ctx.stroke();
      break;
    case 'neuro':
      ctx.strokeStyle=active?hue:'#5b7a8a'; ctx.lineWidth=1.2;
      ctx.beginPath();
      for(let i=0;i<=sw;i+=2){
        const yy=sy+sh/2+Math.sin(i*1.4+(active?t*4:0))*2.4;
        i?ctx.lineTo(sx+i,yy):ctx.moveTo(sx+i,yy);
      }
      ctx.stroke();
      break;
    case 'surgery':
      ctx.fillStyle=active?'#fff':'#8fa6b2';
      ctx.beginPath(); ctx.arc(cx,sy+sh/2,2.8,0,Math.PI*2); ctx.fill();
      if(active){
        ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.lineWidth=1;
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2+time;
          ctx.beginPath(); ctx.moveTo(cx+Math.cos(a)*3.6,sy+sh/2+Math.sin(a)*3.6);
          ctx.lineTo(cx+Math.cos(a)*5,sy+sh/2+Math.sin(a)*5); ctx.stroke();
        }
      }
      break;
    case 'reception':
      ctx.fillStyle=active?hue:'#5b7a8a'; ctx.textAlign='center';
      ctx.font='bold 6px sans-serif';
      ctx.fillText('№'+String(state.dayServed%99+1),cx,sy+6);
      break;
    default:
      ctx.strokeStyle=active?hue:'#5b7a8a'; ctx.lineWidth=1;
      for(let i=0;i<3;i++){ ctx.beginPath(); ctx.moveTo(sx+2,sy+2+i*2.4); ctx.lineTo(sx+sw-2-(i===2?4:0),sy+2+i*2.4); ctx.stroke(); }
      if(active){ ctx.strokeStyle=PAL.mint; ctx.beginPath(); ctx.moveTo(sx+sw-4,sy+sh-2); ctx.lineTo(sx+sw-2.5,sy+sh-0.5); ctx.lineTo(sx+sw,sy+sh-4); ctx.stroke(); }
  }
  ctx.restore();
}

// ============ МЕБЕЛЬ С ОБЪЁМОМ ============
function drawFurn3(t, px, py, def, r, time){
  const cx=px+TILE/2, yb=py+TILE-6, hue=def.hue;
  const active = r.busy!==null;
  switch(t){
    case 'desk': {
      const b=box3(px+5,px+TILE-5,yb,24,15,WOOD.top,WOOD.front);
      ctx.fillStyle='#fff'; ctx.fillRect(px+8,b.yTop+13,9,6);
      ctx.strokeStyle='rgba(15,32,42,.3)'; ctx.lineWidth=.8;
      ctx.beginPath(); ctx.moveTo(px+9.5,b.yTop+15); ctx.lineTo(px+15,b.yTop+15);
      ctx.moveTo(px+9.5,b.yTop+17); ctx.lineTo(px+14,b.yTop+17); ctx.stroke();
      ctx.fillStyle='#3d5666'; ctx.fillRect(cx-7,b.yt-4,14,3);
      drawScreen(cx, b.yTop+11, r.type, hue, time, active);
      break;
    }
    case 'counter': {
      const b=box3(px+2,px+TILE-2,yb,22,17,'#dcb488','#a97e52');
      ctx.fillStyle=hue+'66'; ctx.fillRect(px+4,b.yt+4,TILE-8,7);
      ctx.fillStyle='rgba(255,255,255,.35)'; ctx.fillRect(px+4,b.yt+4,TILE-8,1.2);
      if(f_x===1){ // первый counter — монитор админа
        drawScreen(cx, b.yTop+10, 'reception', hue, time, active);
      } else {
        ctx.fillStyle='#ffd166'; ctx.beginPath(); ctx.arc(cx,b.yTop+12,3.4,Math.PI,0); ctx.fill();
        ctx.fillStyle='#b8860b'; ctx.fillRect(cx-4,b.yTop+12,8,1.6);
        ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(cx,b.yTop+8.4,1,0,Math.PI*2); ctx.fill();
      }
      break;
    }
    case 'chair': {
      box3(px+13,px+TILE-13,yb-13,4,18,'#35586a','#2b4a58');
      box3(px+12,px+TILE-12,yb,13,9,'#4a7488','#35586a');
      break;
    }
    case 'stool': {
      ctx.fillStyle='rgba(15,32,42,.18)';
      ctx.beginPath(); ctx.ellipse(cx,yb+1,9,3.4,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#6b8492'; ctx.fillRect(cx-1.6,yb-8,3.2,8);
      ctx.fillStyle='#7d94a0'; ctx.fillRect(cx-9,yb-13,18,5);
      ctx.fillStyle='#9fb6c2';
      ctx.beginPath(); ctx.ellipse(cx,yb-13,9,4.6,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.4)';
      ctx.beginPath(); ctx.ellipse(cx-2,yb-14,4,1.8,-.4,0,Math.PI*2); ctx.fill();
      break;
    }
    case 'cabinet': {
      const b=box3(px+7,px+TILE-7,yb,18,26,'#eef4f7','#dfe7ec');
      ctx.strokeStyle='#a9bcc6'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(px+8,b.yt+9); ctx.lineTo(px+TILE-8,b.yt+9);
      ctx.moveTo(px+8,b.yt+18); ctx.lineTo(px+TILE-8,b.yt+18); ctx.stroke();
      ctx.fillStyle=hue;
      ctx.fillRect(cx-4,b.yt+4,8,2.2); ctx.fillRect(cx-4,b.yt+13,8,2.2); ctx.fillRect(cx-4,b.yt+22,8,2.2);
      ctx.fillStyle=hue+'55'; ctx.fillRect(b.cx-6,b.yTop+4,12,8);
      break;
    }
    case 'plant': {
      const b=box3(cx-6,cx+6,yb,9,9,'#c9825a','#a5643f');
      const sway=Math.sin(time*1.4+px*.3)*.06;
      ctx.fillStyle='#2f9e6a';
      for(let i=0;i<5;i++){
        const a=-Math.PI/2+(i-2)*.44+sway;
        ctx.beginPath();
        ctx.ellipse(b.cx+Math.cos(a)*8, b.yTop+2+Math.sin(a)*8, 6, 3.4, a, 0, Math.PI*2);
        ctx.fill();
      }
      ctx.fillStyle='#3fbf7f';
      ctx.beginPath(); ctx.ellipse(b.cx,b.yTop-4,4,6,sway,0,Math.PI*2); ctx.fill();
      break;
    }
    case 'bench': {
      box3(px+6,px+TILE-6,yb-11,4,16,hue+'ee','#8a6a3f');
      const b=box3(px+5,px+TILE-5,yb,12,9,hue+'cc','#9c7a4a');
      ctx.fillStyle='rgba(0,0,0,.25)';
      ctx.fillRect(px+8,b.yt-1,3,4); ctx.fillRect(px+TILE-11,b.yt-1,3,4);
      ctx.fillStyle='rgba(255,255,255,.3)'; ctx.fillRect(px+6,b.yTop+2,TILE-12,1.2);
      break;
    }
  }
}
let f_x=0; // локальная координата текущей мебели (для вариантов counter)

// ============ ОСВЕЩЕНИЕ ДНЯ ============
function dayPhase(){
  const t=clamp((state.time-DAY_START)/(DAY_END-DAY_START),0,1);
  let warm=0, dusk=0;
  if(t<0.2) warm=(0.2-t)/0.2*0.12;
  if(t>0.68) warm=Math.max(warm, Math.min(0.16,(t-0.68)/0.2*0.16));
  if(t>0.88) dusk=(t-0.88)/0.12*0.20;
  return {t,warm,dusk};
}

function drawLighting(){
  const {warm,dusk}=dayPhase();
  ctx.save();
  const moteCol = warm>0.05 ? '255,220,170' : '255,255,255';
  const moteA = 0.06 + warm*0.35;
  for(const m of motes){
    ctx.fillStyle=`rgba(${moteCol},${moteA*(0.6+0.4*Math.sin(m.ph*2))})`;
    ctx.beginPath(); ctx.arc(m.x,m.y,m.r,0,Math.PI*2); ctx.fill();
  }
  ctx.restore();
  if(warm>0.003){
    const g=ctx.createLinearGradient(0,0,0,LOGICAL_H);
    g.addColorStop(0,`rgba(255,170,80,${warm})`);
    g.addColorStop(1,`rgba(255,120,60,${warm*0.45})`);
    ctx.fillStyle=g; ctx.fillRect(0,0,LOGICAL_W,LOGICAL_H);
  }
  if(dusk>0.003){
    ctx.fillStyle=`rgba(30,50,110,${dusk})`;
    ctx.fillRect(0,0,LOGICAL_W,LOGICAL_H);
  }
  const v=ctx.createRadialGradient(LOGICAL_W/2,LOGICAL_H/2,LOGICAL_H*0.45,LOGICAL_W/2,LOGICAL_H/2,LOGICAL_H*0.98);
  v.addColorStop(0,'rgba(0,0,0,0)');
  v.addColorStop(1,'rgba(10,25,35,0.16)');
  ctx.fillStyle=v; ctx.fillRect(0,0,LOGICAL_W,LOGICAL_H);
}

// ============ ПОЛ ============
function drawFloor(){
  ctx.fillStyle=PAL.floor;
  ctx.fillRect(0,0,LOGICAL_W,LOGICAL_H);
  for(let y=0;y<GRID_H;y++){
    for(let x=0;x<GRID_W;x++){
      if((x+y)%2===0){
        ctx.fillStyle=PAL.floorAlt;
        ctx.fillRect(x*TILE,y*TILE,TILE,TILE);
      }
    }
  }
  ctx.strokeStyle=PAL.grout; ctx.lineWidth=1;
  ctx.beginPath();
  for(let x=1;x<GRID_W;x++){ ctx.moveTo(x*TILE,0); ctx.lineTo(x*TILE,LOGICAL_H); }
  for(let y=1;y<GRID_H;y++){ ctx.moveTo(0,y*TILE); ctx.lineTo(LOGICAL_W,y*TILE); }
  ctx.stroke();

  const c=tileCenter(ENTRANCE.x,ENTRANCE.y);
  ctx.fillStyle='rgba(52,224,161,.16)';
  ctx.fillRect(0,c.y-TILE/2,TILE*2,TILE);
  for(let i=0;i<4;i++){
    ctx.fillStyle=i%2?'rgba(52,224,161,.22)':'rgba(45,212,191,.14)';
    ctx.fillRect(TILE+4+i*8, c.y-TILE/2+6, 6, TILE-12);
  }
  ctx.fillStyle='rgba(31,53,64,.5)'; ctx.font='bold 8px sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('ВХОД',TILE*1.1,c.y+TILE*0.36);

  ctx.strokeStyle=PAL.wall; ctx.lineWidth=4;
  ctx.strokeRect(2,2,LOGICAL_W-4,LOGICAL_H-4);
}

function entranceDrawables(list){
  const c=tileCenter(ENTRANCE.x,ENTRANCE.y);
  const top=c.y-TILE/2, bot=c.y+TILE/2;
  list.push({ y:top+3, draw:()=>{
    ctx.fillStyle=WALL.front; ctx.fillRect(0,top-WALL.H-2,7,WALL.H+4);
    ctx.fillStyle=WALL.top; ctx.fillRect(0,top-WALL.H-5,7,3);
  }});
  list.push({ y:bot+3, draw:()=>{
    ctx.fillStyle=WALL.front; ctx.fillRect(0,bot-WALL.H-2,7,WALL.H+4);
    ctx.fillStyle=WALL.top; ctx.fillRect(0,bot-WALL.H-5,7,3);
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(3.5,bot-WALL.H-12,6,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=PAL.mint; ctx.lineWidth=2.2;
    ctx.beginPath();
    ctx.moveTo(.5,bot-WALL.H-12); ctx.lineTo(6.5,bot-WALL.H-12);
    ctx.moveTo(3.5,bot-WALL.H-15); ctx.lineTo(3.5,bot-WALL.H-9);
    ctx.stroke();
  }});
}

// ============ КОМНАТЫ: БАЗА + ОБЪЁМНЫЕ ЭЛЕМЕНТЫ ============
function drawRoomBase(r){
  const def=ROOM_TYPES[r.type], L=RL(r);
  const px=r.x*TILE, py=r.y*TILE, w=L.dims.w*TILE, h=L.dims.h*TILE;
  if(L.open){
    ctx.fillStyle=def.hue+'26';
    ctx.fillRect(px+3,py+3,w-6,h-6);
    ctx.strokeStyle=def.hue+'88'; ctx.lineWidth=1.5;
    ctx.setLineDash([4,4]); ctx.strokeRect(px+3,py+3,w-6,h-6); ctx.setLineDash([]);
    return;
  }
  ctx.fillStyle=def.hue+'20';
  ctx.fillRect(px+2,py+2,w-4,h-4);
  ctx.fillStyle='rgba(255,255,255,.28)';
  ctx.fillRect(px+4,py+4,w-8,3);
}

function roomDrawables(r,list,time){
  const def=ROOM_TYPES[r.type], L=RL(r);
  const px=r.x*TILE, py=r.y*TILE, w=L.dims.w*TILE, h=L.dims.h*TILE;
  const hue=def.hue, dir=L.dir;

  if(!L.open){
    const yN=py+2, yS=py+h-2, xW=px+2, xE=px+w-2;
    let gN=null,gS=null,gW=null,gE=null;
    if(L.door){
      if(dir.dy===-1) gN=[px+L.door.x*TILE+3, px+(L.door.x+1)*TILE-3];
      if(dir.dy=== 1) gS=[px+L.door.x*TILE+3, px+(L.door.x+1)*TILE-3];
      if(dir.dx===-1) gW=[py+L.door.y*TILE+3, py+(L.door.y+1)*TILE-3];
      if(dir.dx=== 1) gE=[py+L.door.y*TILE+3, py+(L.door.y+1)*TILE-3];
    }
    list.push({ y:yN, draw:()=>wallH(xW,xE,yN,hue,gN?gN[0]:null,gN?gN[1]:null) });
        // v1.3: южная стена ближе к зрителю, чем персонажи внутри комнаты — рисуем после них
    list.push({ y:yS+30, draw:()=>wallH(xW,xE,yS,hue,gS?gS[0]:null,gS?gS[1]:null) });
    list.push({ y:yS+.2, draw:()=>wallV(xW,yN,yS,hue,gW?gW[0]:null,gW?gW[1]:null) });
    list.push({ y:yS+.2, draw:()=>wallV(xE,yN,yS,hue,gE?gE[0]:null,gE?gE[1]:null) });
  }

  for(const f of L.furniture){
    const fx=px+f.x*TILE, fy=py+f.y*TILE;
    list.push({ y:fy+TILE-4, draw:()=>{ f_x=f.x; drawFurn3(f.t,fx,fy,def,r,time); } });
  }
}

function drawRoomBadges(r){
  const def=ROOM_TYPES[r.type], L=RL(r);
  const px=r.x*TILE, py=r.y*TILE, w=L.dims.w*TILE, h=L.dims.h*TILE;
  ctx.textAlign='center'; ctx.textBaseline='middle';

  if(L.open){
    let free=0;
    for(const s of L.seats) if(isFree(r.x+s.x,r.y+s.y,-1)) free++;
    ctx.fillStyle='rgba(31,53,64,.62)'; ctx.font='bold 8px sans-serif';
    ctx.fillText(`🪑 ${free}/${L.seats.length}`, px+w/2, py+h-6);
    return;
  }

  const above = py - WALL.H - WALL.T - 9;
  const onFloor = above < 10;
  const by = onFloor ? py + 13 : above;

  if(onFloor){
    let pw = 22;
    if((r.equip||0)>0) pw += 6*r.equip+4;
    if(def.staff) pw += 12;
    if(nurseInRoom(r)) pw += 12;
    ctx.fillStyle='rgba(8,30,40,.55)';
    ctx.fillRect(px+2, by-9, pw, 18);
  }

  ctx.fillStyle=def.hue;
  ctx.beginPath(); ctx.arc(px+11,by,8,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.75)'; ctx.lineWidth=1.4; ctx.stroke();
  ctx.font='10px sans-serif';
  ctx.fillText(def.icon,px+11,by+.5);

  if((r.equip||0)>0){
    ctx.fillStyle=PAL.amber; ctx.font='bold 9px sans-serif'; ctx.textAlign='left';
    ctx.fillText('★'.repeat(r.equip), px+22, by);
    ctx.textAlign='center';
  }
  if(def.staff){
    const ok=!!staffInRoom(r);
    ctx.fillStyle=ok?PAL.mint:PAL.coral;
    ctx.beginPath(); ctx.arc(px+w-10,by,4.4,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=1.4; ctx.stroke();
    if(!ok && r.open!==false){
      const pulse=0.5+0.5*Math.sin(time*4);
      ctx.strokeStyle=`rgba(255,176,32,${0.35+0.45*pulse})`;
      ctx.lineWidth=3; ctx.setLineDash([6,4]);
      ctx.strokeRect(px+2,py+2,w-4,h-4);
      ctx.setLineDash([]);
      ctx.globalAlpha=0.55+0.45*pulse;
      ctx.font='17px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText('👨‍⚕️?',px+w/2,py+h/2);
      ctx.globalAlpha=1;
    }
  }
  if(nurseInRoom(r)){
    ctx.fillStyle=STAFF_TYPES.nurse.hue;
    ctx.beginPath(); ctx.arc(px+w-22,by,4.4,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=1.4; ctx.stroke();
  }
  if(r.broken){
    ctx.font='12px sans-serif';
    ctx.fillText('⚠️', px+w/2, by);
  }
  if(r.open===false){
    ctx.fillStyle='rgba(15,30,40,.45)';
    ctx.fillRect(px+3,py+3,w-6,h-6);
    ctx.font='16px sans-serif';
    ctx.fillText('⛔',px+w/2,py+h/2-5);
    ctx.fillStyle='#ffd9d9'; ctx.font='bold 8px sans-serif';
    ctx.fillText('приём закрыт',px+w/2,py+h/2+11);
  }
}

// ============ ПРЕВЬЮ ПОСТРОЙКИ ============
function hexToRgb(hex){
  const m=hex.replace('#','');
  const f=m.length===3?m.split('').map(c=>c+c).join(''):m;
  const n=parseInt(f,16);
  return `${(n>>16)&255},${(n>>8)&255},${n&255}`;
}

function drawPreview(){
  if(!state.selectedTool || state.selectedTool.kind!=='room' || !mouseTile) return;
  const {x,y}=mouseTile;
  const type=state.selectedTool.type, ori=state.selectedTool.ori||0;
  const v=placementValid(type,ori,x,y);
  const def=ROOM_TYPES[type];
  const L=getRoomLayout(type,ori);
  const px=x*TILE, py=y*TILE, w=L.dims.w*TILE, h=L.dims.h*TILE;
  const col=v.ok?def.hue:PAL.coral;
  ctx.save();
  const ghostPulse = 0.5+0.5*Math.sin(performance.now()/400);
  ctx.fillStyle = v.ok ? `rgba(${hexToRgb(def.hue)},${0.35+0.2*ghostPulse})` : 'rgba(255,93,93,.35)';
  ctx.fillRect(px,py,w,h);

  if(!L.open){
    ctx.globalAlpha=.5;
    const dir=L.dir;
    const gapH = L.door && dir.dy!==0 ? [px+L.door.x*TILE+3, px+(L.door.x+1)*TILE-3] : null;
    const gapV = L.door && dir.dx!==0 ? [py+L.door.y*TILE+3, py+(L.door.y+1)*TILE-3] : null;
    ctx.fillStyle=col;
    const bands=[[px+2,px+w-2,py+2,gapH],[px+2,px+w-2,py+h-2,gapH]];
    for(const [a,b,yl,g] of bands){
      if(g){ ctx.fillRect(a,yl-WALL.H,g[0]-a,WALL.H); ctx.fillRect(g[1],yl-WALL.H,b-g[1],WALL.H); }
      else ctx.fillRect(a,yl-WALL.H,b-a,WALL.H);
    }
    const vb=[[px+2,gapV],[px+w-2,gapV]];
    for(const [xl,g] of vb){
      if(g){ ctx.fillRect(xl-2,py+2-WALL.H,4,g[0]-(py+2)); ctx.fillRect(xl-2,g[1]-WALL.H,4,(py+h-2)-g[1]); }
      else ctx.fillRect(xl-2,py+2-WALL.H,4,h-4);
    }
    ctx.globalAlpha=1;
  }

  ctx.strokeStyle=col; ctx.lineWidth=2.5; ctx.setLineDash([7,5]);
  ctx.strokeRect(px+1,py+1,w-2,h-2);
  ctx.setLineDash([]);
  ctx.globalAlpha=.85; ctx.font='24px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(def.icon, px+w/2, py+h/2);
  ctx.globalAlpha=1;

  if(L.door){
    const dcx=px+(L.door.x+0.5)*TILE, dcy=py+(L.door.y+0.5)*TILE;
    const ox=dcx+L.dir.dx*(TILE*0.5+8), oy=dcy+L.dir.dy*(TILE*0.5+8);
    ctx.save();
    ctx.translate(ox,oy); ctx.rotate(ori*Math.PI/2);
    ctx.fillStyle=col;
    ctx.beginPath(); ctx.moveTo(-5,-4); ctx.lineTo(5,-4); ctx.lineTo(0,5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  let noteTxt=null, noteCol=null;
  if(!v.ok){ noteTxt=v.reason; noteCol='#ffd9d9'; }
  else{
    const door = L.door ? {x:x+L.door.x+L.dir.dx, y:y+L.door.y+L.dir.dy} : null;
    if(chokeTilesWithRect({x,y,w:L.dims.w,h:L.dims.h}, door).length){
      noteTxt='⚠ Узкий проход: пациенты будут толкаться'; noteCol='#ffe3b0';
    }
  }
  if(noteTxt){
    let ty=py+h+11;
    if(ty>LOGICAL_H-8) ty=py-9;
    ctx.fillStyle='rgba(20,40,50,.85)';
    ctx.fillRect(px, ty-8, w, 15);
    ctx.fillStyle=noteCol; ctx.font='bold 9px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(noteTxt, px+w/2, ty);
  }
  ctx.restore();
}

// ============ ЧАСТИЦЫ И ТЕКСТ ============
function drawParticles(){
  for(const p of particles){
    const a=1-p.age/p.life;
    ctx.globalAlpha=Math.max(0,a);
    if(p.kind==='coin'){
      ctx.fillStyle=p.color;
      ctx.beginPath(); ctx.ellipse(p.x,p.y,p.size+1.4,p.size+1.4,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='rgba(120,70,0,.7)'; ctx.font='bold 6px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText('₽',p.x,p.y+0.5);
    }else if(p.kind==='heart'){
      ctx.fillStyle=p.color; ctx.font='10px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText('♥',p.x,p.y);
    }else if(p.kind==='puff'){
      ctx.fillStyle=p.color;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.size+1.6,0,Math.PI*2); ctx.fill();
    }else{
      ctx.fillStyle=p.color;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,Math.PI*2); ctx.fill();
    }
  }
  ctx.globalAlpha=1;
}

function drawFloaters(){
  ctx.textAlign='center'; ctx.textBaseline='middle';
  for(const f of floaters){
    const a=1-f.age/f.life;
    ctx.globalAlpha=Math.max(0,a);
    ctx.font='bold 12px Segoe UI, sans-serif';
    ctx.lineWidth=3; ctx.strokeStyle='rgba(255,255,255,.85)';
    ctx.strokeText(f.text,f.x,f.y);
    ctx.fillStyle=f.color;
    ctx.fillText(f.text,f.x,f.y);
  }
  ctx.globalAlpha=1;
}

function drawHover(){
  if(!mouseTile || state.selectedTool) return;
  const id = state.grid[mouseTile.y] && state.grid[mouseTile.y][mouseTile.x];
  if(!id) return;
  const r=roomById(id); if(!r) return;
  const L=RL(r);
  ctx.strokeStyle=ROOM_TYPES[r.type].hue; ctx.lineWidth=2;
  ctx.strokeRect(r.x*TILE+1,r.y*TILE+1,L.dims.w*TILE-2,L.dims.h*TILE-2);
}

// ============ ОБЩИЙ РЕНДЕР (единая глубина) ============
function render(time){
  ctx.save();
  applyCam();
  if(shakeT>0){
    const k=shakeT/0.24;
    ctx.translate(rand(-1,1)*shakeAmp*k, rand(-1,1)*shakeAmp*k);
  }
  ctx.clearRect(-10,-10,LOGICAL_W+20,LOGICAL_H+20);
  drawFloor();
  for(const r of state.rooms) drawRoomBase(r);

  const list=[];
  entranceDrawables(list);
  for(const r of state.rooms) roomDrawables(r,list,time);

  for(const s of state.staff){
    const r=roomById(s.roomId); if(!r) continue;
    const L=RL(r);
    const spot = s.type==='nurse' ? (L.nurse||{x:0,y:1}) : L.staff;
    if(!spot) continue;
    const c=tileCenter(r.x+spot.x, r.y+spot.y);
    list.push({ y:c.y+26, draw:()=>drawStaffMember(s) });
  }
  for(const p of state.patients){
    const room = p.roomId ? roomById(p.roomId) : null;
    const sit = p.seated || (p.state==='treat' && room && RL(room).kind!=='desk');
    list.push({ y:p.y+24, draw:()=>{
      if(sit){ ctx.save(); ctx.translate(0,-6); drawPatient(p); ctx.restore(); }
      else drawPatient(p);
    }});
  }

  list.sort((a,b)=>a.y-b.y);
  for(const it of list) it.draw();

  for(const r of state.rooms) drawRoomBadges(r);
  drawHover();
  drawParticles();
  drawLighting();
  drawFloaters();
  drawPreview();

  if(flashT>0){
    ctx.fillStyle=`rgba(52,224,161,${0.28*flashT/0.5})`;
    ctx.fillRect(0,0,LOGICAL_W,LOGICAL_H);
  }
  ctx.restore();
}