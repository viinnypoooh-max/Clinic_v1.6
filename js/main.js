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

function toTile(e){
  const rect=canvas.getBoundingClientRect();
  const x=(e.clientX-rect.left)/view.scale;
  const y=(e.clientY-rect.top)/view.scale;
  return { gx:Math.floor(x/TILE), gy:Math.floor(y/TILE), px:x, py:y };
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

canvas.addEventListener('click', e=>{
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
    ? `<button class="btn" onclick="loadAndStart()">📂 Продолжить</button>
       <button class="btn secondary" onclick="clearSaveAndStart()">🆕 Новая игра</button>`
    : `<button class="btn" onclick="startNewGame()">Начать игру</button>`;
}

requestAnimationFrame(gameLoop);