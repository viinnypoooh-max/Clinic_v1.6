// ============ ЗВУК (WebAudio, без внешних файлов) ============
const Sfx = {
  ctx:null, master:null, muted:false,
  init(){
    if(this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    try{
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.3;
      this.master.connect(this.ctx.destination);
    }catch(e){ this.ctx = null; }
  },
  unlock(){
    this.init();
    if(this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(()=>{});
  },
  tone(freq, dur, type, vol, delay, slide){
    if(!this.ctx) return;
    const t0 = this.ctx.currentTime + (delay||0);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(40,slide), t0+dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001,(vol||1)*0.5), t0+0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0+dur+0.03);
  },
  noise(dur, vol, delay){
    if(!this.ctx) return;
    const t0 = this.ctx.currentTime + (delay||0);
    const len = Math.floor(this.ctx.sampleRate*dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i] = (Math.random()*2-1)*(1-i/len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=900;
    const g = this.ctx.createGain(); g.gain.value = (vol||1)*0.35;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0);
  },
  play(name){
    if(this.muted) return;
    this.unlock();
    if(!this.ctx) return;
    switch(name){
      case 'click':  this.tone(620,0.05,'triangle',0.5); break;
      case 'build':  this.tone(180,0.16,'square',0.5,0,110); this.noise(0.16,0.5); break;
      case 'hire':   this.tone(520,0.09,'triangle',0.6); this.tone(780,0.12,'triangle',0.5,0.07); break;
      case 'coin':   this.tone(880,0.07,'square',0.45); this.tone(1320,0.11,'square',0.4,0.06); break;
      case 'heal':   this.tone(660,0.09,'sine',0.5); this.tone(990,0.13,'sine',0.4,0.07); break;
      case 'step':   this.tone(500,0.06,'sine',0.35); break;
      case 'quest':  [660,880,1100].forEach((f,i)=>this.tone(f,0.14,'triangle',0.5,i*0.07)); break;
      case 'angry':  this.tone(200,0.22,'sawtooth',0.4,0,90); break;
      case 'error':  this.tone(150,0.13,'square',0.4); break;
      case 'day':    this.tone(330,0.3,'sine',0.5); this.tone(247,0.4,'sine',0.4,0.1); break;
      case 'level':  [523,659,784,1046].forEach((f,i)=>this.tone(f,0.22,'triangle',0.5,i*0.09)); break;
      case 'lose':   [440,349,262].forEach((f,i)=>this.tone(f,0.34,'sawtooth',0.35,i*0.16)); break;
    }
  },
  setMuted(m){
    this.muted = m;
    try{ localStorage.setItem('clinic_sound', m?'0':'1'); }catch(e){}
    const b = document.getElementById('soundBtn');
    if(b){ b.textContent = m?'🔇':'🔊'; b.classList.toggle('active', !m); }
  }
};
function toggleSound(){ Sfx.setMuted(!Sfx.muted); if(!Sfx.muted) Sfx.play('click'); }