/* Last Ball — ZKIDZ mini game.
 * Shipping variant (BS_VARIANT='ring'): roster friends bounce as round portraits
 * inside a glowing ring with a rotating gap. Fall out through the gap and you are
 * OUT. The last friend in the ring wins. Tap a favorite to cheer before the round.
 * Hidden variant (BS_VARIANT='strings' or window.__ballSimVariant='strings'): the
 * earlier fan-cut Last Ball Standing rules, kept in code to retune later. No kid-facing toggle.
 * Rotation: the LAST BALL tile cycles BS_ROTATION round by round (ring, grav, ring, ...).
 * 'grav' = heavy friends fall downward while the spinning ring wall drags them along.
 * Add a future variant by giving it a case in variant()-aware code and one entry in
 * BS_ROTATION. 'strings' is NOT in the rotation. The index lives in the save (P.rot).
 * window.__ballSimVariant / openBallSim({variant}) force one variant for previews.
 * Our own mechanics; no copied art.
 *   import { openBallSim } from './ballsim/ballsim.js';
 *   openBallSim({ ECO, S, save, artUrl, chars, kit, sfxOn, onWin, onExit });
 * Economy APPROVED by Zander: 8 starfish for a finish, +12 if the favorite lasts,
 * a Play-chest win (noteWin) only if the fight lasted >= 20 s.
 * Paid through ECO.ensureDay + ECO.cardsEarn. No leaderboard / submit_score.
 * Own save key: zkidz_ballsim_v1. */
import { INK, FONT, clamp, rand, hex, firstName, esc, injectCss, loadSave, writeSave, makeSfx, creditStarfish, payHtml, chestHtml, showModal, hideModal, toast, confetti, charMap, badge } from '../mini/mini.js?v=20261124-3';

export const BS_VARIANT = 'ring';    // fallback variant. 'strings' stays hidden (not in the rotation). Force one with openBallSim({variant}) or window.__ballSimVariant.
export const BS_ROTATION = ['ring','grav']; // ROTATION: one entry per Last Ball variant, played in order, round after round. Add a new variant here.
// Ring (shipping Last Ball) — tunables grouped here
export const BS_COUNT = 24;          // packed crowd (46 playable friends exist)
export const BS_SPEED = 0.35;        // arena-radii per second
export const BS_SPEED_JITTER = 0.32; // kick speed spread (± fraction)
export const BS_RADIUS = 0.118;      // ball radius (arena units)
export const BS_WALL = 0.995;        // bounce wall (arena units)
export const BS_STEP = 1/60;         // fixed physics step (frame-rate independent)
export const BS_GAP = 0.72;          // rotating exit width in radians (~41°)
export const BS_SPIN = 0.82;         // gap angular speed, rad/s (~7.7 s/rev)
export const BS_GAP_OPEN = 0.60;     // seconds to open the gap after GO
export const BS_GRACE = 0.55;        // seconds after GO before falling out counts
export const BS_FINAL = 10;          // show FINAL N / start the pink finale
export const BS_FINAL_GAP = 0.70;    // slightly tighter gap in the finale
export const BS_FINAL_SPIN = 0.70;
export const BS_OUTWARD = 0.17;      // gentle outward acceleration so friends keep finding the wall
export const BS_SPEED_FLOOR = 0.18;  // minimum speed
export const BS_DUEL_START = 5;      // 2 balls: start widening after this many stuck seconds
export const BS_DUEL_MAX = 14;       // 2 balls: hard cap
export const BS_DUEL_GAP = 1.20;
export const BS_DUEL_SPIN = 1.15;
export const BS_DUEL_SPEED = 1.5;
export const BS_THIN_START = 4.5;
export const BS_THIN_MAX = 8;
export const BS_THIN_GAP = 1.12;
export const BS_THIN_SPIN = 1.15;
export const BS_THIN_SPEED = 1.4;
export const BS_FINALE_START = 5;
export const BS_FINALE_MAX = 9;
export const BS_FINALE_STUCK_GAP = 1.08;
export const BS_FINALE_STUCK_SPIN = 1.15;
export const BS_FINALE_STUCK_SPEED = 1.35;
export const BS_STUCK_START = 10;
export const BS_STUCK_MAX = 16;
export const BS_STUCK_GAP = 1.02;
export const BS_STUCK_SPIN = 1.12;
export const BS_STUCK_SPEED = 1.25;
// Gravity ring (second Last Ball round in the rotation): heavy friends fall down; the spinning wall carries them
export const GR_COUNT = 24;          // same roster size as Last Ball
export const GR_RADIUS = 0.118;      // same portraits
export const GR_WALL = 0.995;
export const GR_GRAVITY = 2.6;       // downward accel (arena +y is down), units/s^2
export const GR_RESTITUTION = 0.22;  // soft wall bounce — they feel heavy, not springy
export const GR_FRICTION = 6.5;      // 1/s, how quickly contact tangent vel matches the spinning wall
export const GR_TANGENTIAL = 1.0;    // wall tangent speed = spin * radius * this
export const GR_DAMP = 0.22;         // light air drag so they do not skate forever
export const GR_COL_REST = 0.32;     // inelastic ball-ball so the pile settles
export const GR_KICK = 0.07;         // tiny jitter at GO — they mostly just fall
export const GR_GAP = 0.30;          // slightly narrower than the bounce ring so a bottom pile is not scooped all at once
export const GR_SPIN = 0.85;         // rad/s, ~7.4 s/rev
export const GR_GAP_OPEN = 0.60;
export const GR_GRACE = 0.55;
export const GR_FINAL = 10;
export const GR_FINAL_GAP = 0.30;
export const GR_FINAL_SPIN = 0.85;
export const GR_DUEL_GAP0 = 0.18;    // duel opening gap: too small to slip through, then it widens (tuned for a 10-15 s final duel)
export const GR_HOLD = 0.8;          // after a pop with GR_HOLD_LEFT or fewer friends left, the gap seals this many seconds (no back-to-back exits)
export const GR_HOLD_LEFT = 3;
export const GR_DUEL_START = 6;
export const GR_DUEL_MAX = 20;
export const GR_DUEL_GAP = 0.62;
export const GR_DUEL_SPIN = 1.0;
export const GR_DUEL_SPEED = 1.0;
export const GR_THIN_START = 6;
export const GR_THIN_MAX = 12;
export const GR_THIN_GAP = 0.52;
export const GR_THIN_SPIN = 1.05;
export const GR_THIN_SPEED = 1.0;
export const GR_FINALE_START = 6;
export const GR_FINALE_MAX = 12;
export const GR_FINALE_STUCK_GAP = 0.50;
export const GR_FINALE_STUCK_SPIN = 1.05;
export const GR_FINALE_STUCK_SPEED = 1.0;
export const GR_STUCK_START = 12;
export const GR_STUCK_MAX = 20;
export const GR_STUCK_GAP = 0.52;
export const GR_STUCK_SPIN = 1.05;
export const GR_STUCK_SPEED = 1.0;
export const GR_BOUNCE_SFX = 0.40;   // only play a bounce if the impact is this hard
// Hidden strings / fan-cut variation (not retuned; kept for a later re-release)
export const SC_COUNT = 10;
export const SC_STRINGS = 24;
export const SC_SPREAD = 1.00;
export const SC_SPEED = 0.30;
export const SC_SPEED_JITTER = 0.28;
export const SC_HEADING_JITTER = 0.55;
export const SC_GRACE = 2.0;
export const SC_RING = 0.58;
export const SC_RADIUS = 0.086;
export const SC_WALL = 0.995;
export const SC_AIM_FAST = 10.8;
export const SC_AIM_SLOW = 4.8;
export const SC_FAN_EXIT_PAD = 0.14;
export const SC_DUEL_START = 4;
export const SC_DUEL_MAX = 18;
export const SC_DUEL_SPEED = 2.4;
export const SC_DUEL_SHRINK = 0.58;
export const SC_THIN_START = 6;
export const SC_THIN_MAX = 16;
export const SC_THIN_SPEED = 1.7;
export const SC_THIN_SHRINK = 0.62;
export const SC_MID_START = 14;
export const SC_MID_MAX = 24;
export const SC_MID_SPEED = 1.35;
export const SC_MID_SHRINK = 0.75;
export const BS_FINISH = 8;          // starfish for finishing a round (APPROVED by Zander)
export const BS_FAV_BONUS = 12;      // extra if the kid's favorite lasted (APPROVED by Zander)
export const BS_WIN_MIN_SECONDS = 20;// Play-chest win only if the fight lasted >= 20 s (APPROVED by Zander)
export function bsPayout(favWon){
  const finish=BS_FINISH, bonus=favWon?BS_FAV_BONUS:0;
  return { finish, bonus, favWon:!!favWon, total:finish+bonus };
}

function forcedVariant(){
  if(H && H.opts && H.opts.variant) return H.opts.variant;
  try{ if(typeof window!=='undefined' && window.__ballSimVariant) return window.__ballSimVariant; }catch(e){}
  return null;
}
function variant(){ return forcedVariant() || (H && H.rv) || BS_VARIANT; }
function rotNow(){ const n=BS_ROTATION.length||1; return BS_ROTATION[(((H&&H.P&&H.P.rot)|0)%n+n)%n]||BS_VARIANT; }
function isStrings(){ return variant()==='strings'; }
function isGrav(){ return variant()==='grav'; }
function rosterCount(){ return isStrings()?SC_COUNT:BS_COUNT; }
function ballRadius(){ return isStrings()?SC_RADIUS:BS_RADIUS; }

const SAVE_KEY='zkidz_ballsim_v1';
const DEFAULTS={ v:1, plays:0, favWins:0, rot:0 };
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
    consts:{ BS_VARIANT, BS_ROTATION, BS_COUNT, BS_SPEED, BS_SPEED_JITTER, BS_RADIUS, BS_WALL, BS_STEP, BS_GAP, BS_SPIN, BS_GAP_OPEN, BS_GRACE, BS_FINAL, BS_FINAL_GAP, BS_FINAL_SPIN, BS_OUTWARD, BS_SPEED_FLOOR, BS_DUEL_START, BS_DUEL_MAX, BS_DUEL_GAP, BS_DUEL_SPIN, BS_DUEL_SPEED, BS_THIN_START, BS_THIN_MAX, BS_THIN_GAP, BS_THIN_SPIN, BS_THIN_SPEED, BS_FINALE_START, BS_FINALE_MAX, GR_COUNT, GR_GRAVITY, GR_FRICTION, GR_GAP, GR_SPIN, GR_DUEL_GAP0, GR_DUEL_SPIN, GR_HOLD, GR_RESTITUTION, GR_DAMP, GR_COL_REST, GR_KICK, GR_GAP_OPEN, GR_GRACE, GR_FINAL, SC_COUNT, SC_STRINGS, BAKE_MAX, BS_FINISH, BS_FAV_BONUS, BS_WIN_MIN_SECONDS },
    variant, isGrav, isStrings, setVariant(v){ try{ window.__ballSimVariant=v; }catch(e){} if(H){ H.opts=H.opts||{}; H.opts.variant=v; } } };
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
  if(prefer && prefer.length){ prefer.forEach(take); if(ids.length>=Math.min(rosterCount(), prefer.length)) return ids.slice(0, rosterCount()); }
  take((H.opts.S&&H.opts.S.selChar)||null);
  const rest=pool.filter(id=>!ids.includes(id));
  for(let i=rest.length-1;i>0;i--){ const j=(Math.random()*(i+1))|0; [rest[i],rest[j]]=[rest[j],rest[i]]; }
  const n=rosterCount();
  while(ids.length<n && rest.length) ids.push(rest.shift());
  return ids.slice(0, n);
}
function newRound(first){
  hideModal(H.root);
  H.fav=null; H.callout=null; H.balls=[]; H.fx=[]; H.frozen=false; H.fightT=0; H.paid=false;
  H.rv=rotNow();
  resetFightClock();
  H.roster=pickRoster();
  H.bakeQ=H.roster.filter(id=>!H.ballsSpr.has(id));
  H.screen='load'; H.t=0;
  if(!H.bakeQ.length) toPick();
}
function toPick(){
  H.screen='pick'; H.fav=null; H.callout=null; H.fx=[]; H.frozen=false;
  H.balls=isStrings()?placeRing(H.roster, true):placePacked(H.roster, true);
  H.gapW=0;
}
function placePacked(ids, parked){
  const n=ids.length, out=[];
  const r=BS_RADIUS, R=Math.max(0.2, BS_WALL-r-0.06);
  const golden=Math.PI*(3-Math.sqrt(5));
  for(let i=0;i<n;i++){
    const rad=R*Math.sqrt((i+0.5)/n), a=i*golden;
    const ch=H.cmap[ids[i]]||{ id:ids[i], color:0x4aa3df, name:ids[i] };
    out.push({
      id:ids[i], ch, name:firstName(ch), col:hex(ch.color),
      x:Math.cos(a)*rad, y:Math.sin(a)*rad,
      vx:0, vy:0, r, live:true, popT:0, exiting:false, strings:[]
    });
  }
  for(let k=0;k<12;k++) unstick(out, true);
  if(!parked) kickBalls(out);
  return out;
}
function unstick(list, packed){
  const wall=packed? BS_WALL-0.04 : (H.arenaWall||BS_WALL);
  for(let i=0;i<list.length;i++) for(let j=i+1;j<list.length;j++){
    const a=list[i], b=list[j];
    if(!a.live || !b.live) continue;
    const dx=b.x-a.x, dy=b.y-a.y, dist=Math.hypot(dx,dy), min=a.r+b.r;
    if(dist<min && dist>1e-6){
      const nx=dx/dist, ny=dy/dist, ov=min-dist;
      a.x-=nx*ov/2; a.y-=ny*ov/2; b.x+=nx*ov/2; b.y+=ny*ov/2;
    } else if(dist<=1e-6){ a.x-=min*0.5; }
  }
  for(const b of list){
    if(!b.live) continue;
    const d=Math.hypot(b.x,b.y), lim=wall-b.r-0.002;
    if(d>lim && d>1e-6 && !b.exiting){ b.x=b.x/d*lim; b.y=b.y/d*lim; }
  }
}
function kickBalls(balls){
  const list=balls||(H&&H.balls)||[];
  if(isStrings()){
    const sj=SC_SPEED_JITTER, hj=SC_HEADING_JITTER;
    for(const b of list){
      const a=Math.atan2(b.y,b.x)+(Math.random()-0.5)*2*hj;
      const spd=SC_SPEED*(1-sj+Math.random()*2*sj);
      b.vx=-Math.sin(a)*spd; b.vy=Math.cos(a)*spd; b.exiting=false;
    }
    return;
  }
  if(isGrav()){
    const k=GR_KICK;
    for(const b of list){
      b.vx=(Math.random()-0.5)*2*k;
      b.vy=(Math.random()-0.5)*k*0.4;
      b.exiting=false;
    }
    return;
  }
  for(const b of list){
    const a=Math.random()*Math.PI*2;
    const spd=BS_SPEED*(1-BS_SPEED_JITTER+Math.random()*2*BS_SPEED_JITTER);
    b.vx=Math.cos(a)*spd; b.vy=Math.sin(a)*spd; b.exiting=false;
  }
}
function resetFightClock(){
  if(!H) return;
  H.acc=0;
  H.arenaWall=isStrings()?SC_WALL:BS_WALL;
  H.spdMul=1;
  H.gapA=Math.random()*Math.PI*2;
  H.gapW=0;
  H.inside=Object.create(null);
  H.stuckT=0; H.holdT=0;
  H.lastLeft=(H.balls&&H.balls.length)||rosterCount();
  H.fightT=0;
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
  H.P.plays=(H.P.plays|0)+1;
  if(!forcedVariant()) H.P.rot=((H.P.rot|0)+1)%Math.max(1,BS_ROTATION.length); // next round plays the next variant
  writeSave(SAVE_KEY, H.P);
  H.balls=isStrings()?placeRing(H.roster, true):placePacked(H.roster, true);
  H.screen='go'; H.t=0; H.callout=null; H.fx=[]; H.frozen=false;
  H.gapW=0;
  H.sfx.ding(0);
}

/* ================= physics: rotating-gap arena ================= */
function liveBalls(){ return H.balls.filter(b=>b.live); }
function angDiff(a,b){ let d=a-b; while(d>Math.PI) d-=Math.PI*2; while(d<-Math.PI) d+=Math.PI*2; return d; }
function inGap(ang, halfPad){
  const gapA=H.gapA||0, gapW=H.gapW||0;
  if(gapW<=0.02) return false;
  return Math.abs(angDiff(ang, gapA)) < Math.max(0, gapW/2 - (halfPad||0));
}
function tickFight(dt){
  if(!H || H.frozen || H.screen!=='play') return;
  if(isStrings()){ tickStrings(dt); return; }
  if(isGrav()){ tickGrav(dt); return; }
  const left=liveBalls().length;
  if(left!==H.lastLeft){ H.lastLeft=left; H.stuckT=0; }
  H.stuckT=(H.stuckT||0)+dt;
  const openU=Math.min(1, (H.fightT||0)/Math.max(0.05, BS_GAP_OPEN));
  let gapW=BS_GAP*openU, spin=BS_SPIN, spdMul=1;
  if(left<=BS_FINAL && left>2){
    const u=Math.min(1, (BS_FINAL-left)/Math.max(1, BS_FINAL-3));
    gapW=BS_GAP+(BS_FINAL_GAP-BS_GAP)*u;
    spin=BS_SPIN+(BS_FINAL_SPIN-BS_SPIN)*u;
  }
  let rStart=BS_STUCK_START, rMax=BS_STUCK_MAX, rGap=BS_STUCK_GAP, rSpin=BS_STUCK_SPIN, rSpd=BS_STUCK_SPEED;
  if(left<=2){ rStart=BS_DUEL_START; rMax=BS_DUEL_MAX; rGap=BS_DUEL_GAP; rSpin=BS_DUEL_SPIN; rSpd=BS_DUEL_SPEED; }
  else if(left<=4){ rStart=BS_THIN_START; rMax=BS_THIN_MAX; rGap=BS_THIN_GAP; rSpin=BS_THIN_SPIN; rSpd=BS_THIN_SPEED; }
  else if(left<=BS_FINAL){ rStart=BS_FINALE_START; rMax=BS_FINALE_MAX; rGap=BS_FINALE_STUCK_GAP; rSpin=BS_FINALE_STUCK_SPIN; rSpd=BS_FINALE_STUCK_SPEED; }
  const stuck=H.stuckT||0;
  if(stuck>rStart && rStart<1e8){
    const u=Math.max(0, Math.min(1, (stuck-rStart)/Math.max(0.01, rMax-rStart)));
    gapW=gapW+(rGap-gapW)*u;
    spin=spin+(rSpin-spin)*u;
    spdMul=1+u*(rSpd-1);
  }
  H.gapW=gapW; H.spdMul=spdMul;
  H.gapA=(H.gapA||0)+spin*dt;
  H.arenaWall=BS_WALL;
  if(stuck>=rMax && rMax<1e8 && left>1){
    const pair=liveBalls().slice().sort((a,b)=>Math.hypot(b.x,b.y)-Math.hypot(a.x,a.y)||String(a.id).localeCompare(String(b.id)));
    popOut(pair[0]);
    H.lastLeft=liveBalls().length; H.stuckT=0;
    H.fightT=(H.fightT||0)+dt;
    return;
  }
  stepPhysics(dt);
  H.fightT=(H.fightT||0)+dt;
}
function stepPhysics(dt){
  if(H.frozen || H.screen!=='play') return;
  const wall=H.arenaWall||BS_WALL, list=liveBalls();
  const spdMul=H.spdMul||1, outA=BS_OUTWARD, floor=BS_SPEED_FLOOR;
  for(const b of list){
    if(outA){
      const d0=Math.hypot(b.x,b.y);
      if(d0>1e-6){ b.vx+=(b.x/d0)*outA*dt; b.vy+=(b.y/d0)*outA*dt; }
    }
    if(floor){
      const sp=Math.hypot(b.vx,b.vy);
      if(sp<floor && sp>1e-6){ b.vx*=floor/sp; b.vy*=floor/sp; }
    }
    b.x+=b.vx*dt*spdMul; b.y+=b.vy*dt*spdMul;
    const d=Math.hypot(b.x,b.y);
    if(d<=1e-6) continue;
    const ang=Math.atan2(b.y,b.x), lim=wall-b.r;
    const pad=Math.asin(Math.min(1, b.r/Math.max(d, b.r)));
    if(b.exiting || (d>lim && inGap(ang, pad*0.8))){
      b.exiting=true;
      if((H.fightT||0)<BS_GRACE){
        b.exiting=false;
        const nx=b.x/d, ny=b.y/d, vn=b.vx*nx+b.vy*ny;
        if(vn>0){ b.vx-=2*vn*nx; b.vy-=2*vn*ny; }
        b.x=nx*lim; b.y=ny*lim;
        continue;
      }
      if(d>wall+b.r*0.4){ popOut(b); }
      continue;
    }
    if(d>lim){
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
}

/* ================= gravity-ring sample: fall down + spinning-wall carry ================= */
function tickGrav(dt){
  if(!H || H.frozen || H.screen!=='play') return;
  const left=liveBalls().length;
  if(left!==H.lastLeft){ H.lastLeft=left; H.stuckT=0; if(left<=GR_HOLD_LEFT) H.holdT=GR_HOLD; }
  H.stuckT=(H.stuckT||0)+dt; H.holdT=Math.max(0,(H.holdT||0)-dt);
  const openU=Math.min(1, (H.fightT||0)/Math.max(0.05, GR_GAP_OPEN));
  let gapW=GR_GAP*openU, spin=GR_SPIN, spdMul=1;
  if(left<=GR_FINAL && left>2){
    const u=Math.min(1, (GR_FINAL-left)/Math.max(1, GR_FINAL-3));
    gapW=GR_GAP+(GR_FINAL_GAP-GR_GAP)*u;
    spin=GR_SPIN+(GR_FINAL_SPIN-GR_SPIN)*u;
  }
  if(left<=2){ gapW=GR_DUEL_GAP0*openU; spin=GR_DUEL_SPIN; }
  let rStart=GR_STUCK_START, rMax=GR_STUCK_MAX, rGap=GR_STUCK_GAP, rSpin=GR_STUCK_SPIN, rSpd=GR_STUCK_SPEED;
  if(left<=2){ rStart=GR_DUEL_START; rMax=GR_DUEL_MAX; rGap=GR_DUEL_GAP; rSpin=GR_DUEL_SPIN; rSpd=GR_DUEL_SPEED; }
  else if(left<=4){ rStart=GR_THIN_START; rMax=GR_THIN_MAX; rGap=GR_THIN_GAP; rSpin=GR_THIN_SPIN; rSpd=GR_THIN_SPEED; }
  else if(left<=GR_FINAL){ rStart=GR_FINALE_START; rMax=GR_FINALE_MAX; rGap=GR_FINALE_STUCK_GAP; rSpin=GR_FINALE_STUCK_SPIN; rSpd=GR_FINALE_STUCK_SPEED; }
  const stuck=H.stuckT||0;
  if(stuck>rStart && rStart<1e8){
    const u=Math.max(0, Math.min(1, (stuck-rStart)/Math.max(0.01, rMax-rStart)));
    gapW=gapW+(rGap-gapW)*u;
    spin=spin+(rSpin-spin)*u;
    spdMul=1+u*(rSpd-1);
  }
  if(H.holdT>0) gapW=0;
  H.gapW=gapW; H.spdMul=spdMul; H.gapSpin=spin;
  H.gapA=(H.gapA||0)+spin*dt;
  H.arenaWall=GR_WALL;
  if(stuck>=rMax && rMax<1e8 && left>1){
    const gapA=H.gapA||0;
    const pair=liveBalls().slice().sort((a,b)=>{
      const da=Math.abs(angDiff(Math.atan2(a.y,a.x), gapA));
      const db=Math.abs(angDiff(Math.atan2(b.y,b.x), gapA));
      return da-db || String(a.id).localeCompare(String(b.id));
    });
    popOut(pair[0]);
    H.lastLeft=liveBalls().length; H.stuckT=0;
    H.fightT=(H.fightT||0)+dt;
    return;
  }
  stepGrav(dt);
  H.fightT=(H.fightT||0)+dt;
}
function applyGravWall(b, d, lim, spin, dt){
  const nx=b.x/d, ny=b.y/d;
  const tx=-ny, ty=nx; // clockwise tangent in y-down arena space (matches gapA += spin)
  const vn0=b.vx*nx+b.vy*ny;
  let vn=vn0, vt=b.vx*tx+b.vy*ty;
  const wallVt=(spin||0)*d*GR_TANGENTIAL;
  if(vn>0) vn=-vn*GR_RESTITUTION;
  const k=1-Math.exp(-GR_FRICTION*dt);
  vt=vt+(wallVt-vt)*k;
  b.vx=vn*nx+vt*tx;
  b.vy=vn*ny+vt*ty;
  b.x=nx*lim; b.y=ny*lim;
  if(vn0>GR_BOUNCE_SFX && H.sfx && !H.reduceMotion) H.sfx.bounce();
}
function stepGrav(dt){
  if(H.frozen || H.screen!=='play') return;
  const wall=H.arenaWall||GR_WALL, list=liveBalls();
  const spdMul=H.spdMul||1, spin=H.gapSpin||GR_SPIN;
  const grace=(H.fightT||0)<GR_GRACE;
  for(const b of list){
    b.vy+=GR_GRAVITY*dt;
    b.vx-=b.vx*GR_DAMP*dt;
    b.vy-=b.vy*GR_DAMP*dt;
    b.x+=b.vx*dt*spdMul; b.y+=b.vy*dt*spdMul;
    const d=Math.hypot(b.x,b.y);
    if(d<=1e-6) continue;
    const ang=Math.atan2(b.y,b.x), lim=wall-b.r;
    const pad=Math.asin(Math.min(1, b.r/Math.max(d, b.r)));
    if(b.exiting && (H.gapW||0)<=0.02 && d<=wall) b.exiting=false; // a sealed gap pushes a half-out friend back in
    if(b.exiting || (d>lim && inGap(ang, pad*0.8))){
      b.exiting=true;
      if(grace){
        b.exiting=false;
        applyGravWall(b, d, lim, spin, dt);
        continue;
      }
      if(d>wall+b.r*0.4){ popOut(b); }
      continue;
    }
    if(d>lim) applyGravWall(b, d, lim, spin, dt);
  }
  const list2=liveBalls(), e=GR_COL_REST;
  for(let i=0;i<list2.length;i++) for(let j=i+1;j<list2.length;j++){
    const a=list2[i], b=list2[j], dx=b.x-a.x, dy=b.y-a.y, dist=Math.hypot(dx,dy), min=a.r+b.r;
    if(dist<min && dist>1e-6){
      const nx=dx/dist, ny=dy/dist, ov=min-dist;
      a.x-=nx*ov/2; a.y-=ny*ov/2; b.x+=nx*ov/2; b.y+=ny*ov/2;
      const va=a.vx*nx+a.vy*ny, vb=b.vx*nx+b.vy*ny;
      const j=(1+e)/2*(va-vb);
      a.vx-=j*nx; a.vy-=j*ny; b.vx+=j*nx; b.vy+=j*ny;
    }
  }
}

/* ================= hidden strings / fan-cut variation ================= */
function placeRing(ids, parked){
  const n=ids.length, out=[];
  for(let i=0;i<n;i++){
    const a=-Math.PI/2+i*Math.PI*2/n, ring=SC_RING, ch=H.cmap[ids[i]]||{ id:ids[i], color:0x4aa3df, name:ids[i] };
    out.push({
      id:ids[i], ch, name:firstName(ch), col:hex(ch.color),
      x:Math.cos(a)*ring, y:Math.sin(a)*ring,
      vx:0, vy:0, r:SC_RADIUS, aim:a, strings:makeStrings(), live:true, popT:0, cutCd:0, exiting:false
    });
  }
  if(!parked) kickBalls(out);
  return out;
}
function makeStrings(){
  const s=[];
  for(let i=0;i<SC_STRINGS;i++){
    const u=SC_STRINGS===1?0.5:i/(SC_STRINGS-1);
    s.push({ off:(u-0.5)*SC_SPREAD, live:true });
  }
  return s;
}
function stringCount(b){ return (b.strings||[]).reduce((n,s)=>n+(s.live?1:0),0); }
function aimOf(b, dt){
  const sp=Math.hypot(b.vx,b.vy);
  const want=sp>.04 ? Math.atan2(-b.vy,-b.vx) : Math.atan2(b.y,b.x);
  let d=want-b.aim; while(d>Math.PI) d-=Math.PI*2; while(d<-Math.PI) d+=Math.PI*2;
  const k=sp>.04?SC_AIM_FAST:SC_AIM_SLOW;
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
  return Math.hypot(px-(x1+dx*t), py-(y1+dy*t));
}
function tickStrings(dt){
  if(!H || H.frozen || H.screen!=='play') return;
  const left=liveBalls().length;
  if(left!==H.lastLeft){ H.lastLeft=left; H.stuckT=0; }
  H.stuckT=(H.stuckT||0)+dt;
  let wall=SC_WALL, spdMul=1, rStart=1e9, rMax=1e9, rSpd=1, rSh=1;
  if(left<=2){ rStart=SC_DUEL_START; rMax=SC_DUEL_MAX; rSpd=SC_DUEL_SPEED; rSh=SC_DUEL_SHRINK; }
  else if(left<=4){ rStart=SC_THIN_START; rMax=SC_THIN_MAX; rSpd=SC_THIN_SPEED; rSh=SC_THIN_SHRINK; }
  else if(left<=6){ rStart=SC_MID_START; rMax=SC_MID_MAX; rSpd=SC_MID_SPEED; rSh=SC_MID_SHRINK; }
  const stuck=H.stuckT||0;
  if(stuck>rStart && rStart<1e8){
    const u=Math.max(0, Math.min(1, (stuck-rStart)/Math.max(0.01, rMax-rStart)));
    wall=SC_WALL*(1-u*(1-rSh));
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
  stepStrings(dt, wall, spdMul);
  H.fightT=(H.fightT||0)+dt;
}
function stepStrings(dt, wall, spdMul){
  if(H.frozen || H.screen!=='play') return;
  if(wall==null) wall=H.arenaWall??SC_WALL;
  if(spdMul==null) spdMul=H.spdMul??1;
  const list=liveBalls();
  for(const b of list){
    b.x+=b.vx*dt*spdMul; b.y+=b.vy*dt*spdMul; b.cutCd=Math.max(0,(b.cutCd||0)-dt); aimOf(b, dt);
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
  // One cut per pass through a given opponent's fan; recut only after a full exit.
  if((H.fightT||0)<SC_GRACE) return;
  const owners=liveBalls();
  const inside=H.inside||(H.inside=Object.create(null));
  const half=SC_SPREAD/2, exitPad=SC_FAN_EXIT_PAD;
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
      for(const st of (owner.strings||[])){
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
  b.live=false; b.popT=0; b.exiting=true;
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
    <p class="${won?'bs-fav':'bs-miss'}">${won?`${esc(wName)} lasted — you cheered for the winner! 🎉`:`${esc(favName)} is out. ${esc(wName)} lasted!`}</p>
    ${payHtml([[ '⚪ Last friend standing', pay.finish ], won?['★ Your favorite lasted', pay.bonus, 'new']:null ], earned)}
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
    if(d<L.ballR*1.35 && d<bestD){ best=b; bestD=d; }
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
  else { R=Math.min(h*0.34, w*0.30); cx=w*0.58; cy=Math.max(h*0.56, top+R+10); }
  H.lay={ cx, cy, R, ballR:R*ballRadius(), top, bot, safeT, safeB, titleY:safeT+62, iconY:safeT+96 };
}
function readSafe(side){
  const v=getComputedStyle(H.root).getPropertyValue('padding-'+side) || getComputedStyle(document.documentElement).getPropertyValue('--unused');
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
  for(const p of H.fx){ p.t+=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=0.98; p.vy*=0.98; }
  H.fx=H.fx.filter(p=>p.t<p.life);
  if(H.ghosts){ for(const g of H.ghosts) g.t-=dt; H.ghosts=H.ghosts.filter(g=>g.t>0); }
  if(H.callout){ H.callout.t+=dt; if(H.callout.t>1.8) H.callout=null; }
  for(const b of H.balls) if(!b.live && !H.frozen) b.popT+=dt;
  draw();
  H.raf=requestAnimationFrame(loop);
}
function draw(){
  const ctx=H.cx, w=H.vw, h=H.vh, L=H.lay; if(!ctx||!L) return;
  ctx.setTransform(H.dpr,0,0,H.dpr,0,0);
  const bg=ctx.createRadialGradient(w*0.5,h*0.45,20, w*0.5,h*0.55, Math.max(w,h)*0.8);
  bg.addColorStop(0,'#0a2158'); bg.addColorStop(1,'#030610');
  ctx.fillStyle=bg; ctx.fillRect(0,0,w,h);
  drawArena(ctx, L);
  if(H.screen==='load'){ drawHud(ctx,w,h,L); strokeText(ctx,'Getting the friends ready…', w/2, L.cy, 26, '#ffe25a'); return; }
  if(isStrings()) drawStrings(ctx, L);
  drawBalls(ctx, L);
  drawFx(ctx, L);
  drawHud(ctx,w,h,L);
}
function ringRgb(){
  const left=liveBalls().length;
  const u=clamp((BS_FINAL-left)/(BS_FINAL-2),0,1);
  const a=[155,231,255], b=[255,94,200];
  return [a[0]+(b[0]-a[0])*u, a[1]+(b[1]-a[1])*u, a[2]+(b[2]-a[2])*u];
}
function rgbCss(c, a){ return `rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a==null?1:a})`; }
function arenaR(L){
  if(!isStrings()) return L.R;
  return L.R * ((H && H.arenaWall!=null ? H.arenaWall : SC_WALL)/SC_WALL);
}
function drawStrings(ctx,L){
  const wall=H.arenaWall!=null?H.arenaWall:SC_WALL;
  for(const g of (H.ghosts||[])){
    const a=clamp(g.t/0.35,0,1), [x1,y1]=toS(g.x1,g.y1), [x2,y2]=toS(g.x2,g.y2);
    ctx.globalAlpha=a*0.7; ctx.strokeStyle=g.col; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  }
  ctx.globalAlpha=1;
  for(const b of H.balls){
    if(!b.live && b.popT>0.2) continue;
    if(!b.strings) continue;
    const aim=b.aim||0;
    for(const st of b.strings){
      if(!st.live) continue;
      const [ex,ey]=rayEnd(b.x,b.y,aim+st.off,wall);
      const [x1,y1]=toS(b.x,b.y), [x2,y2]=toS(ex,ey);
      ctx.strokeStyle=b.col;
      ctx.globalAlpha=0.18; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
      ctx.globalAlpha=0.9; ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
    }
  }
  ctx.globalAlpha=1;
}
function drawArena(ctx,L){
  const R=isStrings()?arenaR(L):L.R, col=isStrings()?[155,231,255]:ringRgb();
  ctx.save();
  ctx.beginPath(); ctx.arc(L.cx,L.cy,R,0,7); ctx.clip();
  const ocean=ctx.createRadialGradient(L.cx, L.cy-R*0.15, R*0.05, L.cx, L.cy, R);
  ocean.addColorStop(0,'#1b6ebd'); ocean.addColorStop(.55,'#0b3a80'); ocean.addColorStop(1,'#06102a');
  ctx.fillStyle=ocean; ctx.fill();
  const t=H.t||0;
  ctx.globalAlpha=H.reduceMotion?0.10:0.16;
  for(let i=0;i<8;i++){
    const a=t*0.12+i*Math.PI/4;
    ctx.fillStyle='#9fd8ff';
    ctx.beginPath(); ctx.moveTo(L.cx,L.cy);
    ctx.arc(L.cx,L.cy,R, a, a+0.18); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha=1;
  ctx.globalAlpha=.35;
  for(let i=0;i<8;i++){
    const bx=L.cx+Math.sin(t*0.4+i*1.7)*R*0.55, by=L.cy+((i*37+t*18)%(R*2))-R;
    ctx.beginPath(); ctx.arc(bx,by, 3+(i%3)*2, 0,7); ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.lineWidth=1.4; ctx.stroke();
  }
  ctx.restore();
  const gapA=H.gapA||0, gapW=H.gapW||0;
  const a0=gapA+gapW/2, a1=gapA-gapW/2+Math.PI*2;
  ctx.save();
  ctx.shadowColor=rgbCss(col,1); ctx.shadowBlur=H.reduceMotion?8:18;
  ctx.beginPath();
  if(gapW<0.02) ctx.arc(L.cx,L.cy,R,0,7);
  else ctx.arc(L.cx,L.cy,R, a0, a1, false);
  ctx.strokeStyle=rgbCss(col,1); ctx.lineWidth=Math.max(5, R*0.028); ctx.lineCap='round'; ctx.stroke();
  ctx.shadowBlur=0;
  ctx.beginPath();
  if(gapW<0.02) ctx.arc(L.cx,L.cy,R,0,7);
  else ctx.arc(L.cx,L.cy,R, a0, a1, false);
  ctx.strokeStyle=INK; ctx.lineWidth=Math.max(2, R*0.01); ctx.stroke();
  ctx.restore();
}
function drawFx(ctx,L){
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
}
function drawHud(ctx,w,h,L){
  const titleY=L.titleY||Math.max(56, L.safeT+54);
  strokeText(ctx, 'LAST BALL', w/2, titleY, Math.min(28, w*0.068), '#fff');
  const ids=H.roster, n=ids.length;
  if(n){
    const cols=n>16?Math.ceil(n/2):n;
    const rows=n>16?2:1;
    const s=Math.min(26, (w-24)/cols - 3);
    const rowY=L.iconY||titleY+28, total=cols*s+(cols-1)*3, x0=w/2-total/2+s/2;
    for(let i=0;i<n;i++){
      const id=ids[i], spr=H.ballsSpr.get(id), b=H.balls.find(x=>x.id===id), live=!b||b.live;
      const col=i%cols, row=(i/cols)|0;
      const x=x0+col*(s+3), y=rowY+row*(s+3);
      ctx.globalAlpha=live?1:0.28;
      if(spr) ctx.drawImage(spr, x-s/2, y-s/2, s, s);
      if(H.fav===id){ ctx.strokeStyle='#ffe25a'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(x,y,s/2+1,0,7); ctx.stroke(); }
      ctx.globalAlpha=1;
    }
  }
  if(H.callout){
    const a=H.callout.t<0.12?H.callout.t/0.12:1;
    ctx.save(); ctx.globalAlpha=a; ctx.translate(w/2, Math.max((L.iconY||titleY+28)+40, L.cy-L.R-22));
    ctx.scale(1+(1-a)*0.3, 1+(1-a)*0.3);
    strokeText(ctx, H.callout.name.toUpperCase()+' IS OUT!', 0, 0, Math.min(30,w*0.068), '#ffe25a');
    ctx.restore();
  }
  const left=liveBalls().length, bot=h-Math.max(22, L.safeB+18);
  if(H.screen==='pick'){
    if(isGrav()) strokeText(ctx, 'Heavy round! Friends fall down', w/2, bot-28, 16, '#9be7ff');
    strokeText(ctx, 'Tap your favorite to cheer!', w/2, bot, 22, '#ffe25a');
  } else if(H.screen==='go'){
    const n=Math.max(1, Math.ceil(3-H.t));
    strokeText(ctx, isGrav()?'Heavy friends! Hold on tight!':'Stay inside the ring!', w/2, bot-28, 18, '#fff');
    strokeText(ctx, String(n), w/2, bot, 44, '#ffe25a');
  } else if(H.screen==='play'){
    if(left<=2){
      const pair=liveBalls();
      strokeText(ctx, 'FINAL 2', w/2, bot-36, 18, '#ff8ad8');
      strokeText(ctx, (pair[0]?pair[0].name.toUpperCase():'?')+'  VS  '+(pair[1]?pair[1].name.toUpperCase():'?'), w/2, bot-16, 18, '#fff');
      strokeText(ctx, 'Who lasts?', w/2, bot, 20, '#ffe25a');
    } else if(left<=BS_FINAL){
      strokeText(ctx, 'FINAL '+left, w/2, bot-22, 20, '#ff8ad8');
      strokeText(ctx, 'Who lasts?', w/2, bot, 22, '#ffe25a');
    } else {
      strokeText(ctx, left+' left', w/2, bot-22, 20, '#fff');
      strokeText(ctx, 'Who lasts?', w/2, bot, 22, '#ffe25a');
    }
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
  H.bakeQ=[]; H.fav=opts.fav||null; H.callout=null; H.fx=[]; H.frozen=true;
  H.balls=isStrings()?placeRing(H.roster, true):placePacked(H.roster, true); H.screen='pick'; H.t=1;
  H.gapW=0; H.gapA=opts.gapA!=null?+opts.gapA:-0.4; H.acc=0;
}
function poseBattle(opts={}){
  fit();
  if(!H) return;
  hideModal(H.root);
  if(opts.ids && opts.ids.length) H.roster=pickRoster(opts.ids);
  ensureBakes(H.roster);
  H.bakeQ=[]; H.fav=opts.fav||H.roster[0]; H.frozen=true; H.screen='play'; H.t=8;
  H.gapA=opts.gapA!=null?+opts.gapA:(isGrav()?2.35:2.4); H.gapW=opts.gapW!=null?+opts.gapW:(isGrav()?GR_GAP:BS_GAP); H.acc=0;
  const src=opts.balls||[];
  if(src.length){
    H.balls=isStrings()?placeRing(H.roster, true):placePacked(H.roster, true);
    const map=Object.fromEntries(H.balls.map(b=>[b.id,b]));
    for(const s of src){
      const b=map[s.id]; if(!b) continue;
      if(s.x!=null) b.x=+s.x; if(s.y!=null) b.y=+s.y;
      if(s.vx!=null) b.vx=+s.vx; if(s.vy!=null) b.vy=+s.vy;
      if(s.out){ b.live=false; b.popT=1; b.exiting=true; }
      if(s.exiting){ b.exiting=true; }
    }
  } else if(isGrav()){
    H.balls=placePacked(H.roster, true);
    H.arenaWall=GR_WALL; H.spdMul=1; H.gapSpin=0; H.gapW=0; H.fightT=10;
    const holdFrozen=H.frozen; H.frozen=false;
    for(let i=0;i<Math.round(1.5/BS_STEP);i++) stepGrav(BS_STEP);
    H.frozen=holdFrozen;
    H.gapA=opts.gapA!=null?+opts.gapA:2.35;
    H.gapW=opts.gapW!=null?+opts.gapW:GR_GAP;
  } else {
    H.balls=isStrings()?placeRing(H.roster, false):placePacked(H.roster, false);
  }
  H.callout=opts.callout?{ name:String(opts.callout.name||opts.callout), col:opts.callout.col||'#ffe25a', t:0.3, id:opts.callout.id||'' }:null;
  H.fx=[];
  H.lastLeft=liveBalls().length;
}
function poseWin(opts={}){
  fit();
  if(!H) return;
  if(opts.ids && opts.ids.length) H.roster=pickRoster(opts.ids);
  ensureBakes(H.roster);
  H.bakeQ=[];
  const winnerId=opts.winner||H.roster[0];
  H.fav=opts.fav||winnerId;
  H.balls=isStrings()?placeRing(H.roster, true):placePacked(H.roster, true);
  for(const b of H.balls){
    if(b.id!==winnerId){ b.live=false; b.popT=1; b.exiting=true; }
    else { b.x=0.15; b.y=-0.05; b.vx=0; b.vy=0; }
  }
  H.callout=null; H.fx=[]; H.frozen=true; H.screen='play'; H.t=8;
  H.gapW=BS_GAP; H.gapA=1.2;
  H.paid=false;
  H.fightT=opts.seconds!=null?+opts.seconds:H.t;
  finish(H.balls.find(b=>b.id===winnerId)||null);
}
