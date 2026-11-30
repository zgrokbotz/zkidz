/* Last Ball Standing — ZKIDZ mini game. Roster friends bounce in a glowing ocean ring
 * as round portrait balls. Each trails a fan of colored strings. Crossing an opponent's fan
 * cuts exactly one string per pass; a ball can cut that same fan again only after it fully
 * exits (per-pair inside-fan state). A friend POPS OUT when they have none left. Tap a
 * favorite to cheer before the round.
 *   import { openBallSim } from './ballsim/ballsim.js';
 *   openBallSim({ ECO, S, save, artUrl, chars, kit, sfxOn, onWin, onExit });
 * Economy APPROVED by Zander: 8 starfish for a finish, +12 if the favorite lasts,
 * a Play-chest win (noteWin) only if the fight lasted >= 20 s.
 * Paid through ECO.ensureDay + ECO.cardsEarn. No leaderboard / submit_score.
 * Own save key: zkidz_ballsim_v1. */
import { INK, FONT, clamp, rand, hex, firstName, esc, injectCss, loadSave, writeSave, makeSfx, creditStarfish, payHtml, chestHtml, showModal, hideModal, toast, confetti, charMap, badge } from '../mini/mini.js?v=20261124-3';

export const BS_COUNT = 10;          // balls per round (within the 8–12 range)
export const BS_STRINGS = 24;        // rays in each trailing fan
export const BS_SPREAD = 1.00;       // fan width in radians (~57°)
export const BS_SPEED = 0.30;        // arena-radii per second
export const BS_SPEED_JITTER = 0.28; // kick speed spread (± fraction)
export const BS_HEADING_JITTER = 0.55;// kick heading spread (radians)
export const BS_GRACE = 2.0;         // seconds after GO before cuts count
export const BS_RING = 0.58;         // start ring radius (arena units)
export const BS_RADIUS = 0.086;      // ball radius (arena units)
export const BS_WALL = 0.995;        // bounce wall (arena units)
export const BS_AIM_FAST = 10.8;     // aim lerp rate per second when moving
export const BS_AIM_SLOW = 4.8;      // aim lerp rate per second when nearly still
export const BS_STEP = 1/60;         // fixed physics step (frame-rate independent)
export const BS_FAN_EXIT_PAD = 0.14; // extra angular clearance to fully exit a fan
// Late-game ramps: if the live count is stuck, shrink the wall and raise speed.
// A hard cap then pops the weakest (fewest strings, then lower id).
export const BS_DUEL_START = 4;      // 2 balls: start ramp after this many stuck seconds
export const BS_DUEL_MAX = 18;       // 2 balls: hard cap (final duel target ≤ 18 s)
export const BS_DUEL_SPEED = 2.4;
export const BS_DUEL_SHRINK = 0.58;
export const BS_THIN_START = 6;
export const BS_THIN_MAX = 16;
export const BS_THIN_SPEED = 1.7;
export const BS_THIN_SHRINK = 0.62;
export const BS_MID_START = 14;
export const BS_MID_MAX = 24;
export const BS_MID_SPEED = 1.35;
export const BS_MID_SHRINK = 0.75;
export const BS_FINISH = 8;          // starfish for finishing a round (APPROVED by Zander)
export const BS_FAV_BONUS = 12;      // extra if the kid's favorite lasted (APPROVED by Zander)
export const BS_WIN_MIN_SECONDS = 20;// Play-chest win only if the fight lasted >= 20 s (APPROVED by Zander)
export function bsPayout(favWon){
  const finish=BS_FINISH, bonus=favWon?BS_FAV_BONUS:0;
  return { finish, bonus, favWon:!!favWon, total:finish+bonus };
}

const SAVE_KEY='zkidz_ballsim_v1';
const DEFAULTS={ v:1, plays:0, favWins:0 };
const BAKE_MAX=256, PAD=0.12, BALL_PX=192, POP_MS=700;
const INK_N=0x16163a;

let H=null;

/* ================= public API ================= */
export function openBallSim(opts={}){
  if(H) closeBallSim();
  if(!opts.noCss){ injectCss('zkMiniCss','../mini/mini.css', import.meta.url); injectCss('oceanBallCss','./ballsim.css', import.meta.url); }
  const root=document.createElement('div'); root.id='oceanBall'; root.className='zmini';
  root.innerHTML=`<canvas class="zm-cv bs-cv"></canvas>
    <div class="zm-top"><button class="zm-btn blue zm-back" aria-label="Back">◀</button><div class="bs-title-bar"></div><div class="zm-right"><button class="zm-btn gray zm-snd" aria-label="Sound">🔊</button></div></div>
    <div class="zm-modal hidden"></div><div class="zm-toast"></div>`;
  root.style.position='fixed'; root.style.inset='0'; root.style.zIndex='40';
  document.body.appendChild(root);
  H={ opts, root, P:loadSave(SAVE_KEY, DEFAULTS), cmap:charMap(opts), muted:false, screen:'load', raf:0, last:performance.now(), t:0,
      cv:root.querySelector('.bs-cv'), cx:null, vw:800, vh:600, dpr:1, lay:null, roster:[], fav:null, balls:[], fx:[], ghosts:[],
      bakeQ:[], sprites:new Map(), ballsSpr:new Map(), bakeScene:null, bakeCam:null,
      callout:null, frozen:false, fightT:0, paid:false, reduceMotion:matchMedia('(prefers-reduced-motion: reduce)').matches };
  H.cx=H.cv.getContext('2d', { alpha:false });
  H.sfx=makeSfx(()=>!H.muted && (typeof opts.sfxOn==='function' ? opts.sfxOn() : !(opts.S && opts.S.music===false)));
  root.addEventListener('pointerdown', ()=>H&&H.sfx.unlock(), {passive:true, capture:true});
  root.querySelector('.zm-back').onclick=()=>{ H.sfx.click(); onBack(); };
  root.querySelector('.zm-snd').onclick=e=>{ H.muted=!H.muted; e.currentTarget.textContent=H.muted?'🔇':'🔊'; if(!H.muted){ H.sfx.unlock(); H.sfx.click(); } };
  H.cv.addEventListener('pointerdown', onDown);
  H._key=e=>onKey(e); addEventListener('keydown', H._key);
  H._rs=()=>fit(); addEventListener('resize', H._rs); if(window.visualViewport) visualViewport.addEventListener('resize', H._rs);
  try{ document.fonts && document.fonts.load(`24px 'Lilita One'`); }catch(e){}
  fit(); newRound(true);
  H.raf=requestAnimationFrame(loop);
  window.__ballSim={ _owned:true, get H(){ return H; }, newRound, pickFav, startFight, posePick, poseBattle, poseWin, bsPayout, finish,
    ready:()=>!!(H && H.roster.length && H.roster.every(id=>H.ballsSpr.has(id))),
    consts:{ BS_COUNT, BS_STRINGS, BS_SPREAD, BS_SPEED, BS_SPEED_JITTER, BS_HEADING_JITTER, BS_GRACE, BS_RING, BS_RADIUS, BS_WALL, BS_AIM_FAST, BS_AIM_SLOW, BS_STEP, BS_FAN_EXIT_PAD, BS_DUEL_START, BS_DUEL_MAX, BS_DUEL_SPEED, BS_DUEL_SHRINK, BS_THIN_START, BS_THIN_MAX, BS_THIN_SPEED, BS_THIN_SHRINK, BS_MID_START, BS_MID_MAX, BS_MID_SPEED, BS_MID_SHRINK, BAKE_MAX, BS_FINISH, BS_FAV_BONUS, BS_WIN_MIN_SECONDS } };
  return { close:closeBallSim };
}
export function closeBallSim(){
  if(!H) return;
  cancelAnimationFrame(H.raf); removeEventListener('keydown', H._key); removeEventListener('resize', H._rs);
  if(window.visualViewport) visualViewport.removeEventListener('resize', H._rs);
  if(H.root.parentNode) H.root.parentNode.removeChild(H.root);
  if(window.__ballSim && window.__ballSim._owned) window.__ballSim=null;
  H=null;
}
function exitToLobby(){ const cb=H&&H.opts.onExit; closeBallSim(); if(typeof cb==='function') cb(); }
const $=s=>H.root.querySelector(s);
function onBack(){
  if(!H) return;
  if(H.screen==='play' || H.screen==='go' || H.screen==='win'){ hideModal(H.root); newRound(false); }
  else exitToLobby();
}
function onKey(e){
  if(!H) return;
  if(e.key==='Escape'){ e.preventDefault(); onBack(); }
}

/* ================= bake: 2D snapshot (bgswim technique) ================= */
function ensureBakeScene(){
  const kit=H.opts.kit, THREE=kit&&kit.THREE;
  if(!kit||!THREE||!kit.renderer) return null;
  if(H.bakeScene) return H.bakeScene;
  const sc=new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0x6a7aa8, 1.55));
  const d=new THREE.DirectionalLight(0xffffff, 2.15); d.position.set(2.4,5,6); sc.add(d);
  const f=new THREE.DirectionalLight(0x9fd8ff, .85); f.position.set(-4,2,-3); sc.add(f);
  H.bakeCam=new THREE.OrthographicCamera(-1,1,1,-1, 0.05, 80);
  H.bakeScene=sc; return sc;
}
function posePortrait(o){
  const p=o.userData.parts||{};
  o.position.set(0,0,0);
  o.rotation.set(0, .42, 0);
  if(p.rig){ p.rig.position.y=0; p.rig.rotation.set(0,0,0); p.rig.quaternion.setFromEuler(p.rig.rotation); }
  if(p.head){ p.head.rotation.set(.06,.1,0); p.head.quaternion.setFromEuler(p.head.rotation); }
  if(p['sh-1']){ p['sh-1'].rotation.set(0,0,-.25); p['sh-1'].quaternion.setFromEuler(p['sh-1'].rotation); }
  if(p.sh1){ p.sh1.rotation.set(0,0,.25); p.sh1.quaternion.setFromEuler(p.sh1.rotation); }
  if(p['arm-1']) p['arm-1'].rotation.set(0,0,0);
  if(p.arm1) p.arm1.rotation.set(0,0,0);
  o.updateMatrixWorld(true);
}
function worldBox(o, THREE){
  o.updateMatrixWorld(true);
  const box=new THREE.Box3(); box.makeEmpty();
  o.traverse(m=>{
    if(!m.isMesh || !m.geometry) return;
    if(!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const b=m.geometry.boundingBox; if(!b) return;
    const v=new THREE.Vector3();
    for(const x of [b.min.x,b.max.x]) for(const y of [b.min.y,b.max.y]) for(const z of [b.min.z,b.max.z]){
      v.set(x,y,z).applyMatrix4(m.matrixWorld); box.expandByPoint(v);
    }
  });
  if(box.isEmpty()) box.setFromObject(o);
  return box;
}
function frameCam(box, THREE){
  const cam=H.bakeCam;
  const c=box.getCenter(new THREE.Vector3());
  const sz=box.getSize(new THREE.Vector3());
  const dir=new THREE.Vector3(.1,.18,1).normalize();
  const dist=Math.max(4, sz.length()*1.6);
  cam.position.copy(c).addScaledVector(dir, dist);
  cam.up.set(0,1,0); cam.lookAt(c); cam.updateMatrixWorld(true);
  const inv=cam.matrixWorldInverse, v=new THREE.Vector3();
  let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity, minZ=Infinity, maxZ=-Infinity;
  for(const x of [box.min.x,box.max.x]) for(const y of [box.min.y,box.max.y]) for(const z of [box.min.z,box.max.z]){
    v.set(x,y,z).applyMatrix4(inv);
    if(v.x<minX)minX=v.x; if(v.x>maxX)maxX=v.x;
    if(v.y<minY)minY=v.y; if(v.y>maxY)maxY=v.y;
    if(v.z<minZ)minZ=v.z; if(v.z>maxZ)maxZ=v.z;
  }
  const hw=(maxX-minX)/2, hh=(maxY-minY)/2, cx=(minX+maxX)/2, cy=(minY+maxY)/2;
  const padX=Math.max(hw*PAD, (hw+hh)*0.03, 0.04), padY=Math.max(hh*PAD, (hw+hh)*0.03, 0.04);
  cam.left=cx-hw-padX; cam.right=cx+hw+padX; cam.top=cy+hh+padY; cam.bottom=cy-hh-padY;
  cam.near=Math.max(0.05, -maxZ-1); cam.far=Math.max(cam.near+1, -minZ+1);
  cam.updateProjectionMatrix();
  const fw=cam.right-cam.left, fh=cam.top-cam.bottom, aspect=fw/Math.max(1e-6,fh);
  let w,h;
  if(aspect>=1){ w=BAKE_MAX; h=Math.max(48, Math.round(BAKE_MAX/aspect)); }
  else { h=BAKE_MAX; w=Math.max(48, Math.round(BAKE_MAX*aspect)); }
  return { w, h };
}
function snapshotChar(id){
  const kit=H.opts.kit, THREE=kit&&kit.THREE, renderer=kit&&kit.renderer;
  if(!kit||!THREE||!renderer) return null;
  const sc=ensureBakeScene(); if(!sc) return null;
  let o=null;
  try{ o=kit.buildChar ? kit.buildChar(id) : kit.buildOllie && kit.buildOllie({ charId:id, equipped:{} }); }catch(e){ return null; }
  if(!o) return null;
  o.userData.baseY=0; posePortrait(o); sc.add(o);
  const box=worldBox(o, THREE);
  if(box.isEmpty()){ sc.remove(o); return null; }
  const { w, h }=frameCam(box, THREE);
  const rt=new THREE.WebGLRenderTarget(w,h,{ depthBuffer:true });
  try{ if(rt.texture) rt.texture.colorSpace=THREE.SRGBColorSpace; }catch(e){}
  const prevRT=renderer.getRenderTarget();
  const col=new THREE.Color(); renderer.getClearColor(col);
  const prevA=renderer.getClearAlpha();
  const vp=new THREE.Vector4(); renderer.getViewport(vp);
  const scis=new THREE.Vector4(); renderer.getScissor(scis);
  const prevScissorTest=renderer.getScissorTest();
  renderer.setClearColor(0x000000, 0);
  // RT already has a 0,0,w,h viewport in its own pixels. Do not call setViewport:
  // the renderer multiplies those values by getPixelRatio() and clips the bake.
  renderer.setRenderTarget(rt);
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.render(sc, H.bakeCam);
  const buf=new Uint8Array(w*h*4);
  renderer.readRenderTargetPixels(rt,0,0,w,h,buf);
  renderer.setRenderTarget(prevRT); renderer.setClearColor(col, prevA);
  renderer.setViewport(vp); renderer.setScissor(scis); renderer.setScissorTest(prevScissorTest);
  rt.dispose(); sc.remove(o);
  const src=document.createElement('canvas'); src.width=w; src.height=h;
  const sctx=src.getContext('2d', { alpha:true });
  const img=sctx.createImageData(w,h);
  for(let y=0;y<h;y++) img.data.set(buf.subarray((h-1-y)*w*4, (h-y)*w*4), y*w*4);
  sctx.putImageData(img,0,0);
  return outlineAndCrop(src);
}
function outlineAndCrop(src){
  const w=src.width, h=src.height, data=src.getContext('2d').getImageData(0,0,w,h).data;
  let minx=w,miny=h,maxx=0,maxy=0;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(data[(y*w+x)*4+3]>12){
    if(x<minx)minx=x; if(y<miny)miny=y; if(x>maxx)maxx=x; if(y>maxy)maxy=y;
  }
  if(maxx<minx) return null;
  const o=Math.max(4, Math.round(Math.min(w,h)/28)), pad=o+2;
  minx=Math.max(0,minx-pad); miny=Math.max(0,miny-pad);
  maxx=Math.min(w-1,maxx+pad); maxy=Math.min(h-1,maxy+pad);
  const cw=maxx-minx+1, ch=maxy-miny+1;
  const out=document.createElement('canvas'); out.width=cw; out.height=ch;
  const ictx=out.getContext('2d', { alpha:true });
  ictx.clearRect(0,0,cw,ch);
  ictx.imageSmoothingEnabled=true; try{ ictx.imageSmoothingQuality='high'; }catch(e){}
  for(let i=0;i<8;i++){ const a=i*Math.PI/4; ictx.drawImage(src, minx,miny,cw,ch, Math.round(Math.cos(a)*o), Math.round(Math.sin(a)*o), cw,ch); }
  ictx.globalCompositeOperation='source-in'; ictx.fillStyle=INK; ictx.fillRect(0,0,cw,ch);
  ictx.globalCompositeOperation='source-over';
  ictx.drawImage(src, minx,miny,cw,ch, 0,0,cw,ch);
  return out;
}
function composeBall(id, spr, ch){
  const S=BALL_PX, c=document.createElement('canvas'); c.width=c.height=S;
  const x=c.getContext('2d'), h=S/2, col=hex(ch&&ch.color);
  x.imageSmoothingEnabled=true; try{ x.imageSmoothingQuality='high'; }catch(e){}
  x.beginPath(); x.arc(h,h,h-1,0,7); x.fillStyle=INK; x.fill();
  x.beginPath(); x.arc(h,h,h-S*0.06,0,7); x.fillStyle=col; x.fill();
  x.save(); x.beginPath(); x.arc(h,h,h-S*0.09,0,7); x.clip();
  x.fillStyle='#eef6ff'; x.fillRect(0,0,S,S);
  if(spr){
    const pad=S*0.12, aw=S-pad*2, ah=S-pad*2, sc=Math.min(aw/spr.width, ah/spr.height);
    const dw=spr.width*sc, dh=spr.height*sc;
    x.drawImage(spr, h-dw/2, h-dh/2+S*0.04, dw, dh);
  } else {
    x.fillStyle=col; x.fillRect(0,0,S,S);
    x.font=`${S*.42}px serif`; x.textAlign='center'; x.textBaseline='middle'; x.fillText((ch&&ch.em)||'🐠', h, h*1.06);
  }
  x.restore();
  const g=x.createLinearGradient(0,0,0,S*.6); g.addColorStop(0,'rgba(255,255,255,.55)'); g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g; x.beginPath(); x.ellipse(h*.78,h*.46,h*.42,h*.22,-.5,0,7); x.fill();
  return c;
}
function fallbackSpr(id){
  const ch=H.cmap[id]||{ id, color:0x4aa3df, em:'🐠' };
  const b=badge(H.opts, ch, BALL_PX);
  return b.canvas;
}
function bakeOne(id){
  if(H.ballsSpr.has(id)) return H.ballsSpr.get(id);
  const ch=H.cmap[id]||{ id, color:0x4aa3df, em:'🐠' };
  let spr=null;
  try{ spr=snapshotChar(id); }catch(e){ console.warn('ballsim bake failed', id, e); }
  if(!spr){ const fb=fallbackSpr(id); H.sprites.set(id, fb); const ball=composeBall(id, fb, ch); H.ballsSpr.set(id, ball); return ball; }
  H.sprites.set(id, spr);
  const ball=composeBall(id, spr, ch);
  H.ballsSpr.set(id, ball);
  return ball;
}
function bakeSome(n){
  let i=0;
  while(i<n && H.bakeQ.length){
    const id=H.bakeQ.shift();
    if(!H.ballsSpr.has(id)) bakeOne(id);
    i++;
  }
}
function ensureBakes(ids){
  for(const id of ids) if(!H.ballsSpr.has(id)) bakeOne(id);
}
function allRosterBaked(){ return H.roster.length>0 && H.roster.every(id=>H.ballsSpr.has(id)); }

/* ================= roster / round ================= */
function playableIds(){
  const kit=H.opts.kit, list=(H.opts.chars&&H.opts.chars.length)?H.opts.chars:Object.values(H.cmap);
  return list.map(c=>c.id||c).filter(id=>{
    if(!id) return false;
    try{ return !kit||!kit.isPlayable||kit.isPlayable(id); }catch(e){ return true; }
  });
}
function pickRoster(prefer){
  const pool=playableIds(), ids=[];
  const take=id=>{ if(id && pool.includes(id) && !ids.includes(id)) ids.push(id); };
  if(prefer && prefer.length){ prefer.forEach(take); if(ids.length>=Math.min(BS_COUNT, prefer.length)) return ids.slice(0, BS_COUNT); }
  take((H.opts.S&&H.opts.S.selChar)||null);
  const rest=pool.filter(id=>!ids.includes(id));
  for(let i=rest.length-1;i>0;i--){ const j=(Math.random()*(i+1))|0; [rest[i],rest[j]]=[rest[j],rest[i]]; }
  while(ids.length<BS_COUNT && rest.length) ids.push(rest.shift());
  return ids.slice(0, BS_COUNT);
}
function newRound(first){
  hideModal(H.root);
  H.fav=null; H.callout=null; H.balls=[]; H.fx=[]; H.ghosts=[]; H.frozen=false; H.fightT=0; H.paid=false;
  resetFightClock();
  H.roster=pickRoster();
  H.bakeQ=H.roster.filter(id=>!H.ballsSpr.has(id));
  H.screen='load'; H.t=0;
  if(!H.bakeQ.length) toPick();
}
function toPick(){
  H.screen='pick'; H.fav=null; H.callout=null; H.fx=[]; H.ghosts=[]; H.frozen=false;
  H.balls=placeRing(H.roster, true);
}
function placeRing(ids, parked){
  const n=ids.length, out=[];
  for(let i=0;i<n;i++){
    const a=-Math.PI/2+i*Math.PI*2/n, ring=BS_RING, ch=H.cmap[ids[i]]||{ id:ids[i], color:0x4aa3df, name:ids[i] };
    out.push({
      id:ids[i], ch, name:firstName(ch), col:hex(ch.color),
      x:Math.cos(a)*ring, y:Math.sin(a)*ring,
      vx:0, vy:0,
      r:BS_RADIUS, aim:a, strings:makeStrings(), live:true, popT:0, cutCd:0
    });
  }
  if(!parked) kickBalls(out);
  return out;
}
function kickBalls(balls){
  const list=balls||(H&&H.balls)||[];
  for(const b of list){
    const a=Math.atan2(b.y,b.x)+(Math.random()-0.5)*2*BS_HEADING_JITTER;
    const spd=BS_SPEED*(1-BS_SPEED_JITTER+Math.random()*2*BS_SPEED_JITTER);
    b.vx=-Math.sin(a)*spd; b.vy=Math.cos(a)*spd;
  }
}
function resetFightClock(){
  if(!H) return;
  H.inside=Object.create(null);
  H.acc=0;
  H.arenaWall=BS_WALL;
  H.spdMul=1;
  H.stuckT=0;
  H.lastLeft=(H.balls&&H.balls.length)||BS_COUNT;
  H.fightT=0;
}
function makeStrings(){
  const s=[];
  for(let i=0;i<BS_STRINGS;i++){
    const u=BS_STRINGS===1?0.5:i/(BS_STRINGS-1);
    s.push({ off:(u-0.5)*BS_SPREAD, live:true });
  }
  return s;
}
function pickFav(id){
  if(!H || (H.screen!=='pick' && H.screen!=='load')) return;
  if(!H.roster.includes(id)) return;
  H.fav=id; H.sfx.click(); H.sfx.ding(2);
  toast(H.root, 'Cheering for '+firstName(H.cmap[id]||{name:id})+'!', 1400);
  setTimeout(()=>{ if(H && H.fav===id && H.screen==='pick') startFight(); }, 700);
}
function startFight(){
  if(!H || !H.fav) return;
  if(H.screen==='play'||H.screen==='go'||H.screen==='win') return;
  H.P.plays=(H.P.plays|0)+1; writeSave(SAVE_KEY, H.P);
  const parked=placeRing(H.roster, true);
  // keep fav in the same slot if possible
  H.balls=parked;
  H.screen='go'; H.t=0; H.callout=null; H.fx=[]; H.ghosts=[]; H.frozen=false;
  H.sfx.ding(0);
}

/* ================= physics + strings ================= */
function liveBalls(){ return H.balls.filter(b=>b.live); }
function stringCount(b){ return b.strings.reduce((n,s)=>n+(s.live?1:0),0); }
function aimOf(b, dt){
  const sp=Math.hypot(b.vx,b.vy);
  const want=sp>.04 ? Math.atan2(-b.vy,-b.vx) : Math.atan2(b.y,b.x);
  let d=want-b.aim; while(d>Math.PI) d-=Math.PI*2; while(d<-Math.PI) d+=Math.PI*2;
  const k=sp>.04?BS_AIM_FAST:BS_AIM_SLOW;
  b.aim+=d*Math.min(1, k*dt);
  return b.aim;
}
function rayEnd(x,y,ang,R){
  const dx=Math.cos(ang), dy=Math.sin(ang);
  const b=2*(x*dx+y*dy), c=x*x+y*y-R*R, disc=Math.max(0,b*b-4*c);
  const t=(-b+Math.sqrt(disc))/2;
  return [x+dx*Math.max(t,0), y+dy*Math.max(t,0)];
}
function distSeg(px,py,x1,y1,x2,y2){
  const dx=x2-x1, dy=y2-y1, l=dx*dx+dy*dy;
  const t=l<.000001?0:clamp(((px-x1)*dx+(py-y1)*dy)/l,0,1);
  const x=x1+dx*t, y=y1+dy*t;
  return Math.hypot(px-x,py-y);
}
function tickFight(dt){
  if(!H || H.frozen || H.screen!=='play') return;
  const left=liveBalls().length;
  if(left!==H.lastLeft){ H.lastLeft=left; H.stuckT=0; }
  H.stuckT=(H.stuckT||0)+dt;
  let wall=BS_WALL, spdMul=1, rStart=1e9, rMax=1e9, rSpd=1, rSh=1;
  if(left<=2){ rStart=BS_DUEL_START; rMax=BS_DUEL_MAX; rSpd=BS_DUEL_SPEED; rSh=BS_DUEL_SHRINK; }
  else if(left<=4){ rStart=BS_THIN_START; rMax=BS_THIN_MAX; rSpd=BS_THIN_SPEED; rSh=BS_THIN_SHRINK; }
  else if(left<=6){ rStart=BS_MID_START; rMax=BS_MID_MAX; rSpd=BS_MID_SPEED; rSh=BS_MID_SHRINK; }
  const stuck=H.stuckT||0;
  if(stuck>rStart && rStart<1e8){
    const u=Math.max(0, Math.min(1, (stuck-rStart)/Math.max(0.01, rMax-rStart)));
    wall=BS_WALL*(1-u*(1-rSh));
    spdMul=1+u*(rSpd-1);
  }
  H.arenaWall=wall; H.spdMul=spdMul;
  if(stuck>=rMax && rMax<1e8 && left>1){
    const pair=liveBalls().slice().sort((a,b)=>stringCount(a)-stringCount(b)||String(a.id).localeCompare(String(b.id)));
    popOut(pair[0]);
    H.lastLeft=liveBalls().length; H.stuckT=0;
    H.fightT=(H.fightT||0)+dt;
    return;
  }
  stepPhysics(dt, wall, spdMul);
  H.fightT=(H.fightT||0)+dt;
}
function stepPhysics(dt, wall, spdMul){
  if(H.frozen || H.screen!=='play') return;
  if(wall==null) wall=H.arenaWall??BS_WALL;
  if(spdMul==null) spdMul=H.spdMul??1;
  const list=liveBalls();
  for(const b of list){
    b.x+=b.vx*dt*spdMul; b.y+=b.vy*dt*spdMul; b.cutCd=Math.max(0,b.cutCd-dt); aimOf(b, dt);
    const d=Math.hypot(b.x,b.y), lim=wall-b.r;
    if(d>lim && d>1e-6){
      const nx=b.x/d, ny=b.y/d, vn=b.vx*nx+b.vy*ny;
      if(vn>0){ b.vx-=2*vn*nx; b.vy-=2*vn*ny; if(!H.reduceMotion) H.sfx.bounce(); }
      b.x=nx*lim; b.y=ny*lim;
    }
  }
  const list2=liveBalls();
  for(let i=0;i<list2.length;i++) for(let j=i+1;j<list2.length;j++){
    const a=list2[i], b=list2[j], dx=b.x-a.x, dy=b.y-a.y, dist=Math.hypot(dx,dy), min=a.r+b.r;
    if(dist<min && dist>1e-6){
      const nx=dx/dist, ny=dy/dist, ov=min-dist;
      a.x-=nx*ov/2; a.y-=ny*ov/2; b.x+=nx*ov/2; b.y+=ny*ov/2;
      const va=a.vx*nx+a.vy*ny, vb=b.vx*nx+b.vy*ny, dv=vb-va;
      a.vx+=dv*nx; a.vy+=dv*ny; b.vx-=dv*nx; b.vy-=dv*ny;
    }
  }
  // Core rule: crossing a given opponent's fan cuts exactly one string per pass.
  // A cutter may cut that fan again only after fully exiting it (per-pair inside state).
  // The fan is the full geometric wedge around the owner's aim, not only the remaining live rays.
  if((H.fightT||0)<BS_GRACE) return;
  const owners=liveBalls();
  const inside=H.inside||(H.inside=Object.create(null));
  const half=BS_SPREAD/2, exitPad=BS_FAN_EXIT_PAD;
  for(const owner of owners){
    if(!owner.live) continue;
    for(const other of owners){
      if(other===owner || !other.live) continue;
      const key=other.id+'>'+owner.id;
      const dx=other.x-owner.x, dy=other.y-owner.y, dist=Math.hypot(dx,dy);
      let inWedge=false, outWedge=true, best=null, bestD=1e9, bestEnd=null;
      if(dist>1e-6){
        const ang=Math.atan2(dy,dx);
        let ad=ang-owner.aim; while(ad>Math.PI) ad-=Math.PI*2; while(ad<-Math.PI) ad+=Math.PI*2;
        const pad=Math.asin(Math.min(1, other.r/Math.max(dist, other.r)));
        const [ex,ey]=rayEnd(owner.x, owner.y, ang, wall);
        const fanLen=Math.hypot(ex-owner.x, ey-owner.y);
        const along=dist-other.r;
        inWedge=Math.abs(ad)<=half+pad && along<=fanLen+other.r*0.05;
        outWedge=Math.abs(ad)>half+pad+exitPad || along>fanLen+other.r*0.3;
      } else { inWedge=true; outWedge=false; }
      for(const st of owner.strings){
        if(!st.live) continue;
        const [x2,y2]=rayEnd(owner.x, owner.y, owner.aim+st.off, wall);
        const d=distSeg(other.x,other.y, owner.x,owner.y, x2,y2);
        if(d<bestD){ best=st; bestD=d; bestEnd=[x2,y2]; }
      }
      if(inWedge && !inside[key]){
        inside[key]=true;
        if(best){
          best.live=false;
          if(bestEnd) H.ghosts.push({ x1:owner.x, y1:owner.y, x2:bestEnd[0], y2:bestEnd[1], col:owner.col, t:0.35 });
          if(stringCount(owner)<=0) popOut(owner);
        }
      } else if(outWedge){
        inside[key]=false;
      }
    }
  }
}
function popOut(b){
  if(!b.live) return;
  b.live=false; b.popT=0; b.strings.forEach(s=>s.live=false);
  H.callout={ name:b.name, col:b.col, t:0, id:b.id };
  H.sfx.pop(H.balls.filter(x=>!x.live).length);
  const n=H.reduceMotion?8:16;
  for(let i=0;i<n;i++){
    const a=Math.random()*Math.PI*2, sp=rand(0.15,0.7);
    H.fx.push({ x:b.x, y:b.y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, col:b.col, t:0, life:rand(.35,.7) });
  }
  const left=liveBalls();
  if(left.length<=1) setTimeout(()=>{ if(H && H.screen==='play') finish(left[0]||null); }, 650);
}
function finish(winner){
  if(!H || H.screen==='win') return;
  H.screen='win'; H.frozen=true;
  const w=winner||null, fav=H.cmap[H.fav], wName=w?w.name:'Nobody', favName=firstName(fav||{name:'your friend'});
  const won=!!(w && H.fav===w.id);
  if(won){ H.P.favWins=(H.P.favWins|0)+1; writeSave(SAVE_KEY, H.P); }
  const secs=H.fightT||0, pay=bsPayout(won), countsWin=secs>=BS_WIN_MIN_SECONDS;
  let earned=0, win=null;
  if(!H.paid){ H.paid=true; ({ earned, win }=creditStarfish(H.opts, pay.total, countsWin)); }
  H.sfx.win(); confetti(H.root, 28);
  const spr=w?H.ballsSpr.get(w.id):null;
  showModal(H.root, `<div class="zm-card"><div class="zm-ribbon ${won?'':'pink'}">${won?'YOUR PICK!':'WINNER'}</div>
    ${spr?`<img class="bs-winball" alt="" src="${spr.toDataURL('image/png')}">`:''}
    <h2>${esc(wName.toUpperCase())} WINS!</h2>
    <p class="${won?'bs-fav':'bs-miss'}">${won?`${esc(wName)} lasted — you cheered for the winner! 🎉`:`${esc(favName)} popped out. ${esc(wName)} lasted!`}</p>
    ${payHtml([[ '⚪ Last ball standing', pay.finish ], won?['★ Your favorite lasted', pay.bonus, 'new']:null ], earned)}
    ${chestHtml(countsWin, win, `Last ${BS_WIN_MIN_SECONDS}+ seconds to count toward a chest.`)}
    <div class="zm-btns"><button class="zm-btn yellow big" data-act="again">PLAY AGAIN</button><button class="zm-btn blue" data-act="lobby">◀ LOBBY</button></div>
  </div>`, { again:()=>{ H.sfx.click(); newRound(false); }, lobby:()=>{ H.sfx.click(); exitToLobby(); } });
}

/* ================= input ================= */
function evXY(e){
  const r=H.cv.getBoundingClientRect();
  return { x:(e.clientX-r.left)*H.vw/r.width, y:(e.clientY-r.top)*H.vh/r.height };
}
function onDown(e){
  if(!H || H.screen!=='pick') return;
  const p=evXY(e), L=H.lay; if(!L) return;
  let best=null, bestD=1e9;
  for(const b of H.balls){
    const [sx,sy]=toS(b.x,b.y), d=Math.hypot(p.x-sx,p.y-sy);
    if(d<L.ballR*1.25 && d<bestD){ best=b; bestD=d; }
  }
  if(best) pickFav(best.id);
}

/* ================= layout + draw ================= */
function fit(){
  if(!H) return;
  const dpr=Math.min(2, window.devicePixelRatio||1);
  const w=H.root.clientWidth||innerWidth, h=H.root.clientHeight||innerHeight;
  H.vw=w; H.vh=h; H.dpr=dpr; H.cv.width=Math.round(w*dpr); H.cv.height=Math.round(h*dpr);
  H.cv.style.width=w+'px'; H.cv.style.height=h+'px';
  H.cx.setTransform(dpr,0,0,dpr,0,0);
  const safeT=Math.max(8, readSafe('top')), safeB=Math.max(12, readSafe('bottom'));
  const top=118+safeT, bot=64+safeB;
  let cx, cy, R;
  if(h>w){ R=Math.min(w*0.44, (h-top-bot)*0.48); cx=w/2; cy=top+(h-top-bot)*0.50; }
  else { R=Math.min(h*0.40, w*0.32); cx=w*0.60; cy=h*0.54; }
  H.lay={ cx, cy, R, ballR:R*0.086, top, bot, safeT, safeB, titleY:safeT+62, iconY:safeT+96 };
}
function readSafe(side){
  const v=getComputedStyle(H.root).getPropertyValue('padding-'+side) || getComputedStyle(document.documentElement).getPropertyValue('--unused');
  // env(safe-area) is already on the top bar; keep a small minimum
  return side==='top' ? 8 : 10;
}
function toS(x,y){ const L=H.lay; return [L.cx+x*L.R, L.cy+y*L.R]; }
function snap(v){ return Math.round(v*H.dpr)/H.dpr; }
function strokeText(ctx, s, x, y, size, col, align){
  ctx.font=`${size}px ${FONT}`; ctx.textAlign=align||'center'; ctx.textBaseline='middle';
  ctx.lineJoin='round'; ctx.miterLimit=2;
  ctx.lineWidth=Math.max(4, size*0.16); ctx.strokeStyle=INK; ctx.strokeText(s,x,y);
  ctx.fillStyle=col; ctx.fillText(s,x,y);
}
function loop(now){
  if(!H) return;
  const cw=H.root.clientWidth||innerWidth, ch=H.root.clientHeight||innerHeight;
  if(cw!==H.vw || ch!==H.vh) fit();
  const dt=Math.min(.05, Math.max(0, (now-H.last)/1000)); H.last=now; H.t+=dt;
  if(H.screen==='load'){
    bakeSome(2);
    if(allRosterBaked()) toPick();
  } else if(H.bakeQ.length) bakeSome(1);
  if(H.screen==='go'){
    const n=Math.ceil(3-H.t);
    if(H.t>=3){
      H.screen='play'; H.t=0; H.paid=false;
      resetFightClock();
      kickBalls();
      H.sfx.ding(4);
    } else if(n<=3 && (H._lastGo|0)!==n){ H._lastGo=n; if(n>0 && n<3) H.sfx.ding(3-n); }
  }
  if(H.screen==='play' && !H.frozen){
    H.acc=(H.acc||0)+dt;
    if(H.acc>BS_STEP*8) H.acc=BS_STEP*8;
    while(H.acc>=BS_STEP && H.screen==='play' && !H.frozen){
      H.acc-=BS_STEP;
      tickFight(BS_STEP);
    }
  }
  // fx
  for(const p of H.fx){ p.t+=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=0.98; p.vy*=0.98; }
  H.fx=H.fx.filter(p=>p.t<p.life);
  for(const g of H.ghosts) g.t-=dt;
  H.ghosts=H.ghosts.filter(g=>g.t>0);
  if(H.callout){ H.callout.t+=dt; if(H.callout.t>1.8) H.callout=null; }
  for(const b of H.balls) if(!b.live) b.popT+=dt;
  draw();
  H.raf=requestAnimationFrame(loop);
}
function draw(){
  const ctx=H.cx, w=H.vw, h=H.vh, L=H.lay; if(!ctx||!L) return;
  ctx.setTransform(H.dpr,0,0,H.dpr,0,0);
  // backdrop
  const bg=ctx.createRadialGradient(w*0.5,h*0.45,20, w*0.5,h*0.55, Math.max(w,h)*0.8);
  bg.addColorStop(0,'#0a2158'); bg.addColorStop(1,'#030610');
  ctx.fillStyle=bg; ctx.fillRect(0,0,w,h);
  drawArena(ctx, L);
  if(H.screen==='load'){ drawHud(ctx,w,h,L); strokeText(ctx,'Getting the friends ready…', w/2, L.cy, 26, '#ffe25a'); return; }
  drawStrings(ctx, L);
  drawBalls(ctx, L);
  drawHud(ctx,w,h,L);
}
function arenaR(L){
  return L.R * ((H && H.arenaWall!=null ? H.arenaWall : BS_WALL)/BS_WALL);
}
function drawArena(ctx,L){
  const R=arenaR(L);
  ctx.save();
  ctx.beginPath(); ctx.arc(L.cx,L.cy,R,0,7); ctx.clip();
  const ocean=ctx.createRadialGradient(L.cx, L.cy-R*0.15, R*0.05, L.cx, L.cy, R);
  ocean.addColorStop(0,'#1b6ebd'); ocean.addColorStop(.55,'#0b3a80'); ocean.addColorStop(1,'#06102a');
  ctx.fillStyle=ocean; ctx.fill();
  // soft rays
  const t=H.t||0;
  ctx.globalAlpha=H.reduceMotion?0.10:0.16;
  for(let i=0;i<8;i++){
    const a=t*0.12+i*Math.PI/4;
    ctx.fillStyle='#9fd8ff';
    ctx.beginPath(); ctx.moveTo(L.cx,L.cy);
    ctx.arc(L.cx,L.cy,R, a, a+0.18); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha=1;
  // a few bubbles
  ctx.globalAlpha=.35;
  for(let i=0;i<8;i++){
    const bx=L.cx+Math.sin(t*0.4+i*1.7)*R*0.55, by=L.cy+((i*37+t*18)%(R*2))-R;
    ctx.beginPath(); ctx.arc(bx,by, 3+(i%3)*2, 0,7); ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.lineWidth=1.4; ctx.stroke();
  }
  ctx.restore();
  // ring glow
  ctx.save();
  ctx.shadowColor='#9be7ff'; ctx.shadowBlur=H.reduceMotion?8:18;
  ctx.beginPath(); ctx.arc(L.cx,L.cy,R,0,7);
  ctx.strokeStyle='#e8fbff'; ctx.lineWidth=Math.max(4, R*0.022); ctx.stroke();
  ctx.shadowBlur=0;
  ctx.beginPath(); ctx.arc(L.cx,L.cy,R,0,7);
  ctx.strokeStyle=INK; ctx.lineWidth=Math.max(2, R*0.01); ctx.stroke();
  ctx.restore();
}
function drawStrings(ctx,L){
  const wall=H.arenaWall!=null?H.arenaWall:BS_WALL;
  // fading cut remnants
  for(const g of H.ghosts){
    const a=clamp(g.t/0.35,0,1), [x1,y1]=toS(g.x1,g.y1), [x2,y2]=toS(g.x2,g.y2);
    ctx.globalAlpha=a*0.7; ctx.strokeStyle=g.col; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  }
  ctx.globalAlpha=1;
  const moving=H.screen==='play'||H.screen==='go'||H.screen==='win'||H.screen==='pick';
  if(!moving) return;
  for(const b of H.balls){
    if(!b.live && b.popT>0.2) continue;
    const aim=b.aim;
    for(const st of b.strings){
      if(!st.live) continue;
      const ang=aim+st.off, [ex,ey]=rayEnd(b.x,b.y,ang,wall);
      const [x1,y1]=toS(b.x,b.y), [x2,y2]=toS(ex,ey);
      ctx.strokeStyle=b.col;
      ctx.globalAlpha=0.18; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
      ctx.globalAlpha=0.9; ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
    }
  }
  ctx.globalAlpha=1;
  // pop bits
  for(const p of H.fx){
    const a=1-p.t/p.life, [x,y]=toS(p.x,p.y);
    ctx.globalAlpha=a; ctx.fillStyle=p.col;
    ctx.beginPath(); ctx.arc(x,y, 3+a*3, 0,7); ctx.fill();
  }
  ctx.globalAlpha=1;
}
function drawBalls(ctx,L){
  ctx.imageSmoothingEnabled=true; try{ ctx.imageSmoothingQuality='high'; }catch(e){}
  const order=H.balls.slice().sort((a,b)=>a.y-b.y);
  for(const b of order){
    const [x,y]=toS(b.x,b.y);
    let sc=1;
    if(!b.live){ sc=clamp(1-b.popT/(POP_MS/1000),0,1); if(sc<=0.02) continue; }
    const rad=snap(L.ballR*sc);
    // aura
    ctx.globalAlpha=0.45*sc;
    const aura=ctx.createRadialGradient(x,y,rad*0.4,x,y,rad*2.1);
    aura.addColorStop(0,b.col); aura.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=aura; ctx.beginPath(); ctx.arc(x,y,rad*2.1,0,7); ctx.fill();
    ctx.globalAlpha=sc;
    const spr=H.ballsSpr.get(b.id);
    if(spr){ const d=rad*2; ctx.drawImage(spr, snap(x-rad), snap(y-rad), d, d); }
    else { ctx.beginPath(); ctx.arc(x,y,rad,0,7); ctx.fillStyle=b.col; ctx.fill(); ctx.strokeStyle=INK; ctx.lineWidth=3; ctx.stroke(); }
    if(H.fav===b.id && b.live){
      ctx.strokeStyle='#ffe25a'; ctx.lineWidth=Math.max(3, rad*0.12);
      ctx.beginPath(); ctx.arc(x,y,rad+3,0,7); ctx.stroke();
      strokeText(ctx,'★', x, y-rad-10, 16, '#ffe25a');
    }
    ctx.globalAlpha=1;
  }
  // names sit outside the ring so they do not cover the portraits
  if(H.screen==='pick' || H.screen==='go'){
    for(const b of H.balls){
      if(!b.live) continue;
      const d=Math.hypot(b.x,b.y)||1, [x,y]=toS(b.x+b.x/d*0.18, b.y+b.y/d*0.18);
      strokeText(ctx, b.name, x, y, 14, H.fav===b.id?'#ffe25a':'#fff');
    }
  }
}
function drawHud(ctx,w,h,L){
  const titleY=L.titleY||Math.max(56, L.safeT+54);
  strokeText(ctx, 'LAST BALL STANDING', w/2, titleY, Math.min(28, w*0.068), '#fff');
  // icon row
  const ids=H.roster, n=ids.length;
  if(n){
    const s=Math.min(28, (w-24)/n - 4), rowY=L.iconY||titleY+28, total=n*s+(n-1)*4, x0=w/2-total/2+s/2;
    for(let i=0;i<n;i++){
      const id=ids[i], spr=H.ballsSpr.get(id), b=H.balls.find(x=>x.id===id), live=!b||b.live;
      const x=x0+i*(s+4), y=rowY;
      ctx.globalAlpha=live?1:0.28;
      if(spr) ctx.drawImage(spr, x-s/2, y-s/2, s, s);
      if(H.fav===id){ ctx.strokeStyle='#ffe25a'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(x,y,s/2+1,0,7); ctx.stroke(); }
      ctx.globalAlpha=1;
    }
  }
  if(H.callout){
    const a=H.callout.t<0.12?H.callout.t/0.12:1;
    ctx.save(); ctx.globalAlpha=a; ctx.translate(w/2, Math.max((L.iconY||titleY+28)+24, L.cy-L.R-22));
    ctx.scale(1+(1-a)*0.3, 1+(1-a)*0.3);
    strokeText(ctx, H.callout.name.toUpperCase()+' POPS OUT!', 0, 0, Math.min(30,w*0.068), '#ffe25a');
    ctx.restore();
  }
  const left=liveBalls().length, bot=h-Math.max(22, L.safeB+18);
  if(H.screen==='pick'){
    strokeText(ctx, 'Tap your favorite to cheer!', w/2, bot, 22, '#ffe25a');
  } else if(H.screen==='go'){
    const n=Math.max(1, Math.ceil(3-H.t));
    strokeText(ctx, 'Cross a trail to cut it!', w/2, bot-28, 18, '#fff');
    strokeText(ctx, String(n), w/2, bot, 44, '#ffe25a');
  } else if(H.screen==='play'){
    strokeText(ctx, left+' left', w/2, bot-22, 20, '#fff');
    strokeText(ctx, 'Who lasts?', w/2, bot, 22, '#ffe25a');
  } else if(H.screen==='load'){
    strokeText(ctx, 'One moment…', w/2, bot, 20, '#fff');
  }
}

/* ================= pose hooks (screenshots / tests) ================= */
function posePick(opts={}){
  fit();
  if(!H) return;
  hideModal(H.root);
  if(opts.ids && opts.ids.length) H.roster=pickRoster(opts.ids);
  ensureBakes(H.roster);
  H.bakeQ=[]; H.fav=opts.fav||null; H.callout=null; H.fx=[]; H.ghosts=[]; H.frozen=true;
  H.balls=placeRing(H.roster, true); H.screen='pick'; H.t=1;
  H.arenaWall=BS_WALL; H.spdMul=1; H.inside=Object.create(null); H.acc=0;
}
function poseBattle(opts={}){
  fit();
  if(!H) return;
  hideModal(H.root);
  if(opts.ids && opts.ids.length) H.roster=pickRoster(opts.ids);
  ensureBakes(H.roster);
  H.bakeQ=[]; H.fav=opts.fav||H.roster[0]; H.frozen=true; H.screen='play'; H.t=4;
  H.arenaWall=opts.wall!=null?+opts.wall:BS_WALL; H.spdMul=1; H.inside=Object.create(null); H.acc=0;
  const src=opts.balls||[];
  if(src.length){
    H.balls=placeRing(H.roster, true);
    const map=Object.fromEntries(H.balls.map(b=>[b.id,b]));
    for(const s of src){
      const b=map[s.id]; if(!b) continue;
      if(s.x!=null) b.x=+s.x; if(s.y!=null) b.y=+s.y;
      if(s.vx!=null) b.vx=+s.vx; if(s.vy!=null) b.vy=+s.vy;
      if(s.aim!=null) b.aim=+s.aim;
      if(s.out){ b.live=false; b.popT=1; b.strings.forEach(st=>st.live=false); }
      if(s.strings!=null){
        const n=Math.max(0, s.strings|0);
        b.strings.forEach((st,i)=>st.live=i<n);
      }
      if(s.aim==null && (b.vx||b.vy)) b.aim=Math.atan2(-b.vy,-b.vx);
    }
  } else {
    H.balls=placeRing(H.roster, false);
  }
  H.callout=opts.callout?{ name:String(opts.callout.name||opts.callout), col:opts.callout.col||'#ffe25a', t:0.3, id:opts.callout.id||'' }:null;
  H.fx=[]; H.ghosts=[];
}
function poseWin(opts={}){
  fit();
  if(!H) return;
  if(opts.ids && opts.ids.length) H.roster=pickRoster(opts.ids);
  ensureBakes(H.roster);
  H.bakeQ=[];
  const winnerId=opts.winner||H.roster[0];
  H.fav=opts.fav||winnerId;
  H.balls=placeRing(H.roster, true);
  for(const b of H.balls){
    if(b.id!==winnerId){ b.live=false; b.popT=1; b.strings.forEach(s=>s.live=false); }
    else { b.x=0.15; b.y=-0.05; b.vx=0.2; b.vy=-0.05; b.aim=Math.PI; }
  }
  H.callout=null; H.fx=[]; H.ghosts=[]; H.frozen=true; H.screen='play'; H.t=8;
  H.paid=false;
  H.fightT=opts.seconds!=null?+opts.seconds:H.t;
  finish(H.balls.find(b=>b.id===winnerId)||null);
}
