const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const scoreEl  = document.getElementById('score-val');
const livesEl  = document.getElementById('lives-val');
const waveEl   = document.getElementById('wave-val');
const echoEl   = document.getElementById('echo-val');

/* ── CONSTANTS ── */
const GRAVITY          = 0.52;
const FLOOR            = H - 55;
const RECORD_DURATION  = 310;
const PLAYER_COLOR     = '#5bbcff';
const GHOST_COLOR      = '#ff6eb0';
const ORB_COLORS       = ['#f7c948','#44e5a0','#e06bff','#5bbcff','#ff8c5a'];

/* ── PLATFORMS ── */
const PLATFORMS = [
  {x:0,      y:FLOOR, w:W,   h:55},    // floor
  {x:70,     y:320,   w:130, h:12},
  {x:260,    y:255,   w:150, h:12},
  {x:470,    y:290,   w:130, h:12},
  {x:650,    y:230,   w:120, h:12},
  {x:155,    y:190,   w:110, h:12},
  {x:400,    y:185,   w:110, h:12},
  {x:560,    y:150,   w:100, h:12},
  {x:280,    y:120,   w:120, h:12},
  {x:90,     y:130,   w:100, h:12},
];

function rectOverlap(a,b){
  return a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;
}

/* ── BACKGROUND STARS ── */
const STARS = Array.from({length:90}, (_,i)=>({
  x: (i*137+73)%W,
  y: (i*97+11)%(FLOOR-20),
  r: Math.random()*1.4+0.3,
  a: Math.random()*0.5+0.1,
  flicker: Math.random()*Math.PI*2
}));

function drawBG(frame){
  // deep space gradient
  const grad = ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#06080f');
  grad.addColorStop(1,'#0a0d1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,W,H);

  // stars
  for(const s of STARS){
    s.flicker += 0.025;
    const alpha = s.a + Math.sin(s.flicker)*0.08;
    ctx.save();
    ctx.globalAlpha = Math.max(0,alpha);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }

  // nebula blobs
  ctx.save();
  ctx.globalAlpha = 0.04;
  const nb1 = ctx.createRadialGradient(160,100,0,160,100,200);
  nb1.addColorStop(0,'#5bbcff'); nb1.addColorStop(1,'transparent');
  ctx.fillStyle = nb1; ctx.fillRect(0,0,W,H);
  const nb2 = ctx.createRadialGradient(650,80,0,650,80,180);
  nb2.addColorStop(0,'#ff6eb0'); nb2.addColorStop(1,'transparent');
  ctx.fillStyle = nb2; ctx.fillRect(0,0,W,H);
  ctx.restore();

  // platforms
  for(const p of PLATFORMS){
    const isFloor = p.h > 20;
    if(isFloor){
      ctx.fillStyle = '#0c1526';
      ctx.fillRect(p.x,p.y,p.w,p.h);
      // glowing top edge
      const eg = ctx.createLinearGradient(0,p.y,0,p.y+4);
      eg.addColorStop(0,'rgba(91,188,255,0.25)'); eg.addColorStop(1,'transparent');
      ctx.fillStyle = eg; ctx.fillRect(0,p.y,W,4);
    } else {
      // platform body
      ctx.fillStyle = '#0f1e36';
      roundRect(p.x,p.y,p.w,p.h,5);
      ctx.fill();
      // top glow strip
      ctx.fillStyle = 'rgba(91,188,255,0.3)';
      roundRect(p.x,p.y,p.w,3,3);
      ctx.fill();
      // subtle underside shadow
      ctx.save();
      ctx.globalAlpha = 0.15;
      ctx.fillStyle = '#5bbcff';
      ctx.fillRect(p.x+8, p.y+p.h, p.w-16, 4);
      ctx.restore();
    }
  }
}

function roundRect(x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.lineTo(x+w-r,y); ctx.arcTo(x+w,y,x+w,y+r,r);
  ctx.lineTo(x+w,y+h-r); ctx.arcTo(x+w,y+h,x+w-r,y+h,r);
  ctx.lineTo(x+r,y+h); ctx.arcTo(x,y+h,x,y+h-r,r);
  ctx.lineTo(x,y+r); ctx.arcTo(x,y,x+r,y,r);
  ctx.closePath();
}

/* ── PLAYER CLASS ── */
class Player {
  constructor(color, isGhost=false){
    this.color = color;
    this.isGhost = isGhost;
    this.w = 22; this.h = 28;
    this.reset();
  }
  reset(){
    this.x = 80; this.y = FLOOR-28;
    this.vx = 0; this.vy = 0;
    this.onGround = false;
    this.facing = 1;
    this.animFrame = 0;
  }
  resolveCollisions(){
    for(const p of PLATFORMS){
      if(!rectOverlap(this,p)) continue;
      const ox = Math.min(this.x+this.w,p.x+p.w)-Math.max(this.x,p.x);
      const oy = Math.min(this.y+this.h,p.y+p.h)-Math.max(this.y,p.y);
      if(oy < ox){
        if(this.y+this.h/2 < p.y+p.h/2){ this.y=p.y-this.h; this.vy=0; this.onGround=true; }
        else { this.y=p.y+p.h; this.vy=0; }
      } else {
        if(this.x+this.w/2 < p.x+p.w/2) this.x=p.x-this.w;
        else this.x=p.x+p.w;
        this.vx=0;
      }
    }
  }
  update(keys){
    if(!this.isGhost){
      this.vx = 0;
      if(keys['ArrowLeft']||keys['a']||keys['A']) { this.vx=-3.8; this.facing=-1; }
      if(keys['ArrowRight']||keys['d']||keys['D']) { this.vx=3.8; this.facing=1; }
      if((keys['ArrowUp']||keys['w']||keys['W']||keys[' '])&&this.onGround){
        this.vy=-12.5; this.onGround=false;
      }
    }
    this.vy += GRAVITY;
    this.x += this.vx; this.y += this.vy;
    this.onGround = false;
    this.x = Math.max(0, Math.min(W-this.w, this.x));
    if(this.y > H+50) this.y = H+50;
    this.resolveCollisions();
    this.animFrame = (this.animFrame+1)%32;
  }
  draw(alpha=1){
    ctx.save();
    ctx.globalAlpha = alpha;
    const px = Math.round(this.x), py = Math.round(this.y);
    const leg = Math.sin(this.animFrame*0.38)*6;
    const bobY = Math.sin(this.animFrame*0.2)*1;

    if(!this.isGhost){
      // shadow
      ctx.save();
      ctx.globalAlpha = 0.25*alpha;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.ellipse(px+this.w/2, py+this.h+3, 10, 3, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
      // legs
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 4; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(px+6,py+this.h+bobY); ctx.lineTo(px+6,py+this.h+leg+bobY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px+this.w-6,py+this.h+bobY); ctx.lineTo(px+this.w-6,py+this.h-leg+bobY); ctx.stroke();
    }

    // glow halo
    ctx.save();
    ctx.globalAlpha = 0.12*alpha;
    ctx.shadowBlur = 22; ctx.shadowColor = this.color;
    ctx.fillStyle = this.color;
    roundRect(px-4, py+4+bobY, this.w+8, this.h, 10);
    ctx.fill();
    ctx.restore();

    // body
    ctx.fillStyle = this.color;
    roundRect(px, py+8+bobY, this.w, this.h-8, 6);
    ctx.fill();

    // head
    ctx.beginPath();
    ctx.arc(px+this.w/2, py+7+bobY, 11, 0, Math.PI*2);
    ctx.fillStyle = this.color;
    ctx.fill();

    // visor / eye
    const eyeOffX = this.facing===1 ? 3 : -3;
    ctx.fillStyle = this.isGhost ? 'rgba(255,255,255,0.55)' : '#c8eeff';
    ctx.beginPath(); ctx.arc(px+this.w/2+eyeOffX, py+6+bobY, 4, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = this.isGhost ? '#1a0010' : '#0a1a2a';
    ctx.beginPath(); ctx.arc(px+this.w/2+eyeOffX+this.facing, py+6+bobY, 2.2, 0, Math.PI*2); ctx.fill();

    // ghost effect
    if(this.isGhost){
      ctx.save();
      ctx.globalAlpha = 0.2*alpha;
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 1.5;
      roundRect(px-3,py+5+bobY,this.w+6,this.h+5,8);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}

/* ── ORB CLASS ── */
class Orb {
  constructor(){ this.w=16; this.h=16; this.respawn(); }
  respawn(){
    const pl = PLATFORMS[1+Math.floor(Math.random()*(PLATFORMS.length-1))];
    this.x = pl.x + Math.random()*(pl.w-20)+6;
    this.y = pl.y - 20;
    this.r = 7;
    this.color = ORB_COLORS[Math.floor(Math.random()*ORB_COLORS.length)];
    this.collected = false;
    this.pulse = Math.random()*Math.PI*2;
    this.floatOff = Math.random()*Math.PI*2;
  }
  draw(frame){
    if(this.collected) return;
    this.pulse += 0.08;
    this.floatOff += 0.03;
    const floatY = Math.sin(this.floatOff)*3;
    const pr = this.r + Math.sin(this.pulse)*1.2;
    ctx.save();
    // outer glow ring
    ctx.shadowBlur = 18+Math.sin(this.pulse)*6;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y+floatY, pr+3, 0, Math.PI*2);
    ctx.strokeStyle = this.color+'55';
    ctx.lineWidth = 2;
    ctx.stroke();
    // inner orb
    const g = ctx.createRadialGradient(this.x-2,this.y+floatY-2,0,this.x,this.y+floatY,pr);
    g.addColorStop(0,'#fff');
    g.addColorStop(0.4,this.color);
    g.addColorStop(1,this.color+'88');
    ctx.beginPath(); ctx.arc(this.x,this.y+floatY,pr,0,Math.PI*2);
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  }
}

/* ── PARTICLE SYSTEM ── */
let particles = [];
function spawnParticles(x,y,color,n=12){
  for(let i=0;i<n;i++) particles.push({
    x, y,
    vx:(Math.random()-0.5)*5,
    vy:(Math.random()-0.5)*5-2.5,
    r:3+Math.random()*4,
    life:1, color
  });
}
function drawParticles(){
  for(const p of particles){
    ctx.save(); ctx.globalAlpha=p.life;
    ctx.shadowBlur=8; ctx.shadowColor=p.color;
    ctx.fillStyle=p.color;
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r*p.life,0,Math.PI*2); ctx.fill();
    ctx.restore();
    p.x+=p.vx; p.y+=p.vy; p.vy+=0.18; p.life-=0.038;
  }
  particles = particles.filter(p=>p.life>0);
}

/* ── ECHO TRAIL ── */
function drawEchoTrail(recording, echoIndex){
  const trailLen = 10;
  for(let i=Math.max(0,echoIndex-trailLen);i<echoIndex;i++){
    const f = recording[i];
    const alpha = 0.035*(i-(echoIndex-trailLen));
    ctx.save();
    ctx.globalAlpha = Math.max(0,alpha);
    ctx.fillStyle = GHOST_COLOR;
    roundRect(f.x, f.y+8, 22, 20, 5);
    ctx.fill();
    ctx.restore();
  }
}

/* ── SCREEN OVERLAYS ── */
function drawStartScreen(){
  ctx.save();
  ctx.fillStyle = 'rgba(6,8,15,0.82)';
  ctx.fillRect(0,0,W,H);

  // title glow
  ctx.shadowBlur = 40; ctx.shadowColor = '#5bbcff';
  ctx.font = '700 46px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  const grd = ctx.createLinearGradient(W/2-100,0,W/2+100,0);
  grd.addColorStop(0,'#5bbcff'); grd.addColorStop(1,'#ff6eb0');
  ctx.fillStyle = grd;
  ctx.fillText('ECHO RUN', W/2, H/2-60);

  ctx.shadowBlur = 0;
  ctx.font = '400 16px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#8b96b0';
  ctx.fillText('Your past self will hunt you.', W/2, H/2-15);
  ctx.fillText('Collect orbs. Dodge your echo.', W/2, H/2+10);

  ctx.font = '700 13px "Space Mono", monospace';
  ctx.fillStyle = '#ff6eb0';
  ctx.fillText('Each wave, your echo releases sooner.', W/2, H/2+40);

  // press any key badge
  ctx.strokeStyle = 'rgba(91,188,255,0.35)';
  ctx.lineWidth = 1;
  roundRect(W/2-130, H/2+68, 260, 38, 8);
  ctx.stroke();
  ctx.font = '500 13px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#5bbcff';
  ctx.fillText('Press any arrow key to begin', W/2, H/2+91);

  ctx.restore();
}

function drawGameOverScreen(score, wave){
  ctx.save();
  ctx.fillStyle = 'rgba(6,8,15,0.85)';
  ctx.fillRect(0,0,W,H);

  ctx.font = '700 38px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowBlur = 30; ctx.shadowColor = '#ff6eb0';
  ctx.fillStyle = '#ff6eb0';
  ctx.fillText('GAME OVER', W/2, H/2-60);
  ctx.shadowBlur = 0;

  ctx.font = '400 16px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#8b96b0';
  ctx.fillText('Score: '+score, W/2, H/2-10);
  ctx.fillStyle = '#5bbcff';
  ctx.fillText('Wave reached: '+wave, W/2, H/2+18);

  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1;
  roundRect(W/2-80, H/2+44, 160, 36, 8);
  ctx.stroke();
  ctx.font = '500 13px "Space Mono", monospace';
  ctx.fillStyle = '#f0f4ff';
  ctx.fillText('[ R ] to restart', W/2, H/2+66);

  ctx.restore();
}

function drawWaveBanner(waveNum, alpha){
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '700 28px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowBlur = 20; ctx.shadowColor = '#5bbcff';
  ctx.fillStyle = '#5bbcff';
  ctx.fillText('WAVE ' + waveNum, W/2, H/2);
  ctx.shadowBlur = 0;
  ctx.font = '400 13px "Space Mono", monospace';
  ctx.fillStyle = '#ff6eb0';
  ctx.fillText('echo incoming...', W/2, H/2+26);
  ctx.restore();
}

/* ── HUD UPDATE ── */
function updateHUD(score, lives, wave, countdown, echoPlaying){
  scoreEl.textContent = score;
  const hearts = '❤ '.repeat(lives).trim() || '—';
  livesEl.textContent = hearts || '—';
  waveEl.textContent  = wave;
  const sec = Math.max(0, Math.ceil(countdown/60));
  echoEl.textContent  = echoPlaying ? 'NOW!' : sec+'s';
}

/* ── INPUT ── */
const keys = {};
window.addEventListener('keydown', e=>{
  keys[e.key]=true;
  if([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) e.preventDefault();
});
window.addEventListener('keyup',  e=>{ keys[e.key]=false; });

/* ── GAME STATE ── */
let player, ghost, orbs;
let score, lives, wave;
let recording, echoPlaying, echoIndex;
let frameCount, ghostVisible;
let countdown, hitFlash, invincible;
let gameState;
let waveBanner = 0;

function spawnOrbs(n){
  orbs = [];
  const used = new Set();
  let count = 0;
  while(count < n){
    const idx = 1+Math.floor(Math.random()*(PLATFORMS.length-1));
    const o = new Orb();
    orbs.push(o);
    count++;
  }
}

function initGame(){
  player    = new Player(PLAYER_COLOR, false);
  ghost     = new Player(GHOST_COLOR,  true);
  score     = 0; lives = 3; wave = 1;
  recording = []; echoPlaying = false; echoIndex = 0;
  frameCount = 0; ghostVisible = false;
  countdown  = RECORD_DURATION;
  hitFlash   = 0; invincible = 0;
  waveBanner = 0;
  spawnOrbs(6);
  updateHUD(0,3,1,RECORD_DURATION,false);
  gameState = 'playing';
}

/* ── MAIN LOOP ── */
function gameLoop(){
  ctx.clearRect(0,0,W,H);
  drawBG(frameCount);

  if(gameState==='start'){
    drawStartScreen();
    const anyKey = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','a','d','w','A','D','W'];
    if(anyKey.some(k=>keys[k])) initGame();

  } else if(gameState==='playing'){

    // record
    if(!echoPlaying){
      recording.push({x:player.x, y:player.y, facing:player.facing, animFrame:player.animFrame});
      countdown--;
      if(countdown<=0){
        echoPlaying = true; echoIndex = 0;
        const f = recording[0];
        ghost.x = f.x; ghost.y = f.y;
      }
    }

    // replay ghost
    if(echoPlaying && recording.length>0){
      ghostVisible = true;
      if(echoIndex < recording.length){
        const f = recording[echoIndex];
        ghost.x = f.x; ghost.y = f.y;
        ghost.facing = f.facing; ghost.animFrame = f.animFrame;
        echoIndex++;
      } else {
        // wave clear
        wave++;
        recording = []; echoPlaying = false; echoIndex = 0;
        ghostVisible = false;
        countdown = Math.max(160, RECORD_DURATION - (wave-1)*18);
        spawnOrbs(5+wave);
        waveBanner = 120;
        spawnParticles(W/2, H/2, '#f7c948', 24);
        spawnParticles(W/4, H/3, '#5bbcff', 14);
        spawnParticles(3*W/4, H/3, '#ff6eb0', 14);
        updateHUD(score,lives,wave,countdown,false);
      }
    }

    player.update(keys);
    frameCount++;

    // orb collection
    for(const o of orbs){
      if(!o.collected && rectOverlap(player,{x:o.x-o.r,y:o.y-o.r,w:o.r*2,h:o.r*2})){
        o.collected = true;
        score += 10*wave;
        spawnParticles(o.x, o.y, o.color, 14);
      }
    }
    if(orbs.every(o=>o.collected)) spawnOrbs(4+wave);

    // ghost hit
    if(ghostVisible && invincible<=0){
      if(rectOverlap(player,ghost)){
        lives--;
        invincible = 90; hitFlash = 1;
        spawnParticles(player.x+11,player.y+14,GHOST_COLOR,20);
        if(lives<=0){ gameState='over'; }
        else { player.reset(); }
      }
    }
    if(hitFlash>0) hitFlash -= 0.045;
    if(invincible>0) invincible--;

    // DRAW
    drawEchoTrail(recording, echoIndex);
    for(const o of orbs) o.draw(frameCount);
    if(ghostVisible) ghost.draw(0.65+Math.sin(frameCount*0.13)*0.2);

    const blinkOff = invincible>0 && Math.floor(invincible/6)%2===1;
    if(!blinkOff) player.draw();

    drawParticles();

    // hit flash
    if(hitFlash>0){
      ctx.save();
      ctx.globalAlpha = hitFlash*0.28;
      ctx.fillStyle = '#ff4455';
      ctx.fillRect(0,0,W,H);
      ctx.restore();
    }

    // wave banner
    if(waveBanner>0){
      drawWaveBanner(wave, Math.min(1, waveBanner/30) * Math.min(1,(waveBanner)/30) );
      waveBanner--;
    }

    // echo countdown HUD overlay
    if(!echoPlaying){
      const sec = Math.max(0,Math.ceil(countdown/60));
      ctx.save();
      ctx.font = '700 11px "Space Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = sec<=2 ? '#ff6eb0' : '#8b96b0';
      ctx.globalAlpha = 0.8;
      if(sec<=2){ ctx.shadowBlur=10; ctx.shadowColor='#ff6eb0'; }
      ctx.fillText('echo in '+sec+'s', W-16, 22);
      ctx.restore();
    }

    updateHUD(score,lives,wave,countdown,echoPlaying);

  } else if(gameState==='over'){
    drawParticles();
    drawGameOverScreen(score, wave);
    if(keys['r']||keys['R']) initGame();
  }

  requestAnimationFrame(gameLoop);
}

// init start screen state
gameState = 'start';
player = new Player(PLAYER_COLOR, false);
ghost  = new Player(GHOST_COLOR, true);
orbs = []; particles = [];
score=0; lives=3; wave=1;
recording=[]; echoPlaying=false; echoIndex=0;
frameCount=0; ghostVisible=false; countdown=RECORD_DURATION;
hitFlash=0; invincible=0; waveBanner=0;

requestAnimationFrame(gameLoop);