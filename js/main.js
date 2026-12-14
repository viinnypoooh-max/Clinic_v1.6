// ============ СОСТОЯНИЕ ============
const state = {
money:5000, reputation:50, day:1, time:DAY_START,
served:0, earned:0, happyServed:0, mysterySolved:0, treatedByDisease:{},
dayIncome:0, dayServed:0, dayAngry:0, dayMystery:0, angryTotal:0, lastSalary:0,
eventsLeft:0, dayEvent:null, rushUntil:0, donorArmed:false,
bumpAcc:0, bumpWarnDay:0,
level:1, levelCompleted:false, gameOver:false,
tutorialStep:0, tutorialDone:false,
speed:1, grid:[], rooms:[], staff:[], patients:[],
selectedTool:null, logs:[], started:false, dayEnded:false
};
for(let y=0;y<GRID_H;y++){ state.grid[y]=[]; for(let x=0;x<GRID_W;x++) state.grid[y][x]=null; }

// ============ CANVAS ============
const canvas=document.getElementById('canvas');
const ctx=canvas.getContext('2d');
let mouseTile=null;

function resizeCanvas(){
const wrap=document.getElementById('canvasWrap');
const availW=Math.max(120, wrap.clientWidth-16);
const availH=Math.max(120, wrap.clientHeight-16);
const scale=Math.min(availW/LOGICAL_W, availH/LOGICAL_H);
const dpr=Math.min(2, window.devicePixelRatio||1);
canvas.width=Math.round(LOGICAL_W*scale*dpr);
canvas.height=Math.round(LOGICAL_H*scale*dpr);
canvas.style.width=(LOGICAL_W*scale)+'px';
canvas.style.height=(LOGICAL_H*scale)+'px';
view.scale=scale; view.dpr=dpr;
ctx.setTransform(scale*dpr,0,0,scale*dpr,0,0);
ctx.imageSmoothingEnabled=true;
}
window.addEventListener('resize', resizeCanvas);

// v2.0: обратный пересчёт с учётом камеры
function toTile(e){
const rect=canvas.getBoundingClientRect();
const Lx=(e.clientX-rect.left)/view.scale;
const Ly=(e.clientY-rect.top )/view.scale;
const wx=(Lx-LOGICAL_W/2)/cam.zoom + cam.x;
const wy=(Ly-LOGICAL_H/2)/cam.zoom + cam.y;
return { gx:Math.floor(wx/TILE), gy:Math.floor(wy/TILE), px:wx, py:wy };
}

canvas.addEventListener('mousemove', e=>{
const t=toTile(e);
if(!inB(t.gx,t.gy)){ mouseTile=null; hideTooltip(); return; }
mouseTile={x:t.gx,y:t.gy};
if(state.selectedTool) hideTooltip();
else updateTooltip(t.gx,t.gy,e.clientX,e.clientY);
});
canvas.addEventListener('mouseleave', ()=>{ mouseTile=null; hideTooltip(); });

const canHover = window.matchMedia('(hover: hover)').matches;

// v2.0: зум колесом к курсору + сброс двойным кликом
canvas.addEventListener('wheel', e=>{
e.preventDefault();
const rect=canvas.getBoundingClientRect();
const Lx=(e.clientX-rect.left)/view.scale;
const Ly=(e.clientY-rect.top )/view.scale;
const wx=(Lx-LOGICAL_W/2)/cam.zoom + cam.x;
const wy=(Ly-LOGICAL_H/2)/cam.zoom + cam.y;
const nz = clamp(cam.zoom * (e.deltaY<0 ? 1.15 : 1/1.15), 1, 3);
cam.zoom = nz;
cam.x = wx - (Lx-LOGICAL_W/2)/nz;
cam.y = wy - (Ly-LOGICAL_H/2)/nz;
clampCam();
}, {passive:false});

canvas.addEventListener('dblclick', ()=>{
cam.zoom=1; cam.x=LOGICAL_W/2; cam.y=LOGICAL_H/2;
});

// v2.0: панорама перетаскиванием (десктоп)
let isPanning=false, panStart={x:0,y:0}, camStart={x:0,y:0}, hasPanned=false;

canvas.addEventListener('mousedown', e=>{
if(e.button===1 || (e.button===0 && !state.selectedTool)){
isPanning=true; hasPanned=false;
panStart={x:e.clientX, y:e.clientY};
camStart={x:cam.x, y:cam.y};
canvas.style.cursor='grabbing';
e.preventDefault();
}
});
window.addEventListener('mousemove', e=>{
if(!isPanning) return;
const dx=e.clientX-panStart.x, dy=e.clientY-panStart.y;
if(Math.abs(dx)>3 || Math.abs(dy)>3) hasPanned=true;
cam.x = camStart.x - (dx/view.scale)/cam.zoom;
cam.y = camStart.y - (dy/view.scale)/cam.zoom;
clampCam();
});
window.addEventListener('mouseup', ()=>{
if(isPanning){ isPanning=false; canvas.style.cursor=''; }
});

// v2.0: тач-панорама (мобильный)
let touchStartDist=0, touchStartZoom=1, touchStartCenter={x:0,y:0}, touchStartCam={x:0,y:0};
let isPinching=false, isTouchPanning=false, touchPanStart={x:0,y:0}, touchCamStart={x:0,y:0}, hasTouchPanned=false;

canvas.addEventListener('touchstart', e=>{
if(e.touches.length===2){
e.preventDefault();
isPinching=true;
const t1=e.touches[0], t2=e.touches[1];
touchStartDist=Math.hypot(t2.clientX-t1.clientX, t2.clientY-t1.clientY);
touchStartZoom=cam.zoom;
const rect=canvas.getBoundingClientRect();
touchStartCenter={
x:((t1.clientX+t2.clientX)/2-rect.left)/view.scale,
y:((t1.clientY+t2.clientY)/2-rect.top )/view.scale
};
const wx=(touchStartCenter.x-LOGICAL_W/2)/cam.zoom + cam.x;
const wy=(touchStartCenter.y-LOGICAL_H/2)/cam.zoom + cam.y;
touchStartCam={x:wx, y:wy};
}else if(e.touches.length===1 && !state.selectedTool){
e.preventDefault();
isTouchPanning=true; hasTouchPanned=false;
touchPanStart={x:e.touches[0].clientX, y:e.touches[0].clientY};
touchCamStart={x:cam.x, y:cam.y};
}
}, {passive:false});

canvas.addEventListener('touchmove', e=>{
if(e.touches.length===2 && isPinching){
e.preventDefault();
const t1=e.touches[0], t2=e.touches[1];
const dist=Math.hypot(t2.clientX-t1.clientX, t2.clientY-t1.clientY);
const rect=canvas.getBoundingClientRect();
const cx=((t1.clientX+t2.clientX)/2-rect.left)/view.scale;
const cy=((t1.clientY+t2.clientY)/2-rect.top )/view.scale;
const newZoom=clamp(touchStartZoom*(dist/touchStartDist), 1, 3);
cam.zoom=newZoom;
const wx=(cx-LOGICAL_W/2)/newZoom + touchStartCam.x;
const wy=(cy-LOGICAL_H/2)/newZoom + touchStartCam.y;
cam.x=wx - (cx-LOGICAL_W/2)/newZoom;
cam.y=wy - (cy-LOGICAL_H/2)/newZoom;
clampCam();
}else if(e.touches.length===1 && isTouchPanning){
e.preventDefault();
const dx=e.touches[0].clientX-touchPanStart.x;
const dy=e.touches[0].clientY-touchPanStart.y;
if(Math.abs(dx)>6 || Math.abs(dy)>6) hasTouchPanned=true;
cam.x=touchCamStart.x - (dx/view.scale)/cam.zoom;
cam.y=touchCamStart.y - (dy/view.scale)/cam.zoom;
clampCam();
}
}, {passive:false});

canvas.addEventListener('touchend', e=>{
if(e.touches.length<2) isPinching=false;
if(e.touches.length===0) isTouchPanning=false;
});

canvas.addEventListener('click', e=>{
if(hasPanned){ hasPanned=false; return; }
if(hasTouchPanned){ hasTouchPanned=false; return; }
Sfx.unlock();
if(!state.started || state.dayEnded || state.gameOver) return;
const t=toTile(e);
if(!inB(t.gx,t.gy)) return;
if(state.selectedTool && state.selectedTool.kind==='room'){
mouseTile={x:t.gx,y:t.gy};
if(canHover){ confirmPlace(); }
else { shopSig=''; updateShopUI(); }
return;
}
const pid = pickPatient(t.px, t.py);
if(pid){ openPatientCard(pid); return; }
const id=state.grid[t.gy][t.gx];
if(id) openInspector(id);
else closeInspector();
});

canvas.addEventListener('contextmenu', e=>{
e.preventDefault();
if(state.selectedTool) rotateTool();
});

document.addEventListener('keydown', e=>{
if(e.key==='Escape'){
if(state.selectedTool){ state.selectedTool=null; shopSig=''; updateShopUI(); }
else { closeInspector(); closePatientCard(); }
}
if(e.code==='KeyR' && state.selectedTool){ rotateTool(); }
if(e.code==='Space'){ e.preventDefault(); setSpeed(state.speed===0?1:0); }
if(e.key==='1') setSpeed(1);
if(e.key==='2') setSpeed(2);
if(e.key==='3') setSpeed(3);
if(e.key==='m'||e.key==='M'||e.key==='ь') toggleSound();
if(e.code==='Enter' && state.selectedTool){ confirmPlace(); }
});

document.addEventListener('pointerdown', ()=>Sfx.unlock(), {once:true});

// ============ СТАРТ ============
try{ Sfx.setMuted(localStorage.getItem('clinic_sound')==='0'); }catch(e){ Sfx.setMuted(false); }
rebuildNav();
resizeCanvas();
updateUI(true);
addLog('Добро пожаловать в вашу клинику!','info');
const startButtons=document.getElementById('startButtons');
if(startButtons){
startButtons.innerHTML = hasSave()
? `<button class="btn" onclick="loadAndStart()">📂 Продолжить</button> <button class="btn secondary" onclick="clearSaveAndStart()">🆕 Новая игра</button>`
: `<button class="btn" onclick="startNewGame()">Начать игру</button>`;
}
requestAnimationFrame(gameLoop);