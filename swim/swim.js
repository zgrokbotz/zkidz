/* Endless Swimmer — ZKIDZ mini game. An underwater runner (3 lanes, opening up to 5 as you swim): dodge rocks (jump), jellies (duck) and coral (switch lanes),
 * grab starfish, speed and obstacles ramp up (run-shape rules live in swimgen.js). The player's own 3D character (buildOllie + Zharacters' animateChar) is drawn by the
 * game's renderer into its own small reef scene (no second WebGL context, no new assets).
 *   import { openSwim } from './swim/swim.js';
 *   openSwim({ ECO, S, save, artUrl, chars, kit, sfxOn, onWin, onExit, lb });
 * Own save key: zkidz_swim_v1. Leaderboard mode: 'swim' (best distance, metres). */
import { clamp, rand, pick, firstName, injectCss, loadSave, writeSave, makeSfx, creditStarfish, payHtml, chestHtml, showModal, hideModal, toast, confetti, topBar, charMap, artSrc } from '../mini/mini.js?v=20261124-3';
import { SW_LANE_CAP, swLanesAt, swDifficulty, swPlanRow } from './swimgen.js?v=20261215-1';

/* ================= ECONOMY — APPROVED by Zander (Zokenomics' Endless Swimmer numbers) ================= */
export const SW_PICKUPS_PER_STARFISH = 2;    // every 2 starfish picked up = 1 Starfish
export const SW_METERS_PER_STARFISH  = 200;  // every 200 m swum = 1 Starfish
export const SW_RUN_CAP              = 50;   // pickups + distance pay never more than this per run
export const SW_NEW_BEST_BONUS       = 12;   // beat your best distance (paid on top of the cap)
export const SW_WIN_MIN_SECONDS      = 45;   // run counts toward the 5-win Play chest only if it lasted >= 45 s
export const SW_BEST_MIN_SECONDS     = 15;   // anti-farm guard, APPROVED by Zander (15 s): the new-best bonus only pays on runs >= 15 s,
                                             // so a kid can't stop at best+1 m every few seconds for +12. Set to 0 to drop the guard.
/* No flat finish pay. Paid through ECO.ensureDay + ECO.cardsEarn (no daily caps). No Treasure chests, no Legendary/Cosmic pity.
   The free "keep swimming" and every retry never cost Starfish. */
export function swPayout(pickups, meters, newBest){
  const fromPickups=Math.floor(pickups/SW_PICKUPS_PER_STARFISH), fromMeters=Math.floor(meters/SW_METERS_PER_STARFISH);
  const raw=fromPickups+fromMeters, run=Math.min(SW_RUN_CAP, raw), best=newBest? SW_NEW_BEST_BONUS : 0;
  return { fromPickups, fromMeters, capped:raw>SW_RUN_CAP, run, best, total:run+best };
}
const SAVE_KEY='zkidz_swim_v1';
const DEFAULTS={ v:1, best:0, runs:0, meters:0, pickups:0, tutorial:0 };
/* tuning */
const LANE=2.2, SPEED0=9, SPEED_UP=.08, SPEED_MAX=24, JUMP_V=7.6, GRAV=22, SHIELDS=3;
const JUMP_LIFT=2, ROCK_CLEAR=.35;   // the swimmer is DRAWN 2x as high as the jump physics (a big, clear arc over the rocks); a rock bonks only while the drawn body is still below its top (py < .35 -> .7 m up). Jump timing/airtime unchanged.
const FX_N=64, MIN_LANE=-2, MAX_LANE=2;
const PICKUP_EVERY=13, PICKUP_LINE=4;      // a line of 4 every ~13 s + a rare trio -> ~20-22 spawned, ~15-20 caught / minute
const ROCK_COLS=[0x6b6fa8,0x5a6b9a,0x7a6fa8,0x5f5a94], CORAL_COLS=[0xff5fa8,0xd25cff,0xff7ac6,0x8f3fe0,0xff9a3c,0x2ee6d6];

let H=null;
export function openSwim(opts={}){
  if(H) closeSwim();
  if(!opts.noCss){
    injectCss('zkMiniCss','../mini/mini.css', import.meta.url);
    if(!document.getElementById('oceanSwimCss')){
      const l=document.createElement('link'); l.id='oceanSwimCss'; l.rel='stylesheet';
      l.href=new URL('./swim.css?v=20261215-1', import.meta.url).href; document.head.appendChild(l);
    }
  }
  const root=document.createElement('div'); root.id='oceanSwim'; root.className='zmini';
  root.innerHTML=`${topBar({ badge:'METERS', badgeVal:'0', badgeCls:'blue' })}
    <div class="sw-hud2 hidden"><div class="zm-pill sw-shields"></div><div class="zm-pill sw-earn"><span class="zm-coin"></span><b>+0</b></div></div>
    <div class="sw-help hidden"></div><div class="sw-count hidden"></div><div class="sw-lane hidden"></div>
    <div class="zm-menu sw-menu hidden"></div><div class="zm-modal hidden"></div><div class="zm-toast"></div>`;
  document.body.appendChild(root);
  H={ opts, root, P:loadSave(SAVE_KEY, DEFAULTS), cmap:charMap(opts), muted:false, screen:'menu', raf:0, last:performance.now(), t:0, timeScale:1, auto:false };
  H.sfx=makeSfx(()=>!H.muted && (typeof opts.sfxOn==='function' ? opts.sfxOn() : !(opts.S && opts.S.music===false)));
  root.addEventListener('pointerdown', ()=>H&&H.sfx.unlock(), {passive:true, capture:true});
  root.querySelector('.zm-back').onclick=()=>{ H.sfx.click(); if(H.screen==='run') pause(); else if(H.screen==='menu') exitToLobby(); };
  root.querySelector('.zm-snd').onclick=e=>{ H.muted=!H.muted; e.currentTarget.textContent=H.muted?'🔇':'🔊'; if(!H.muted){ H.sfx.unlock(); H.sfx.click(); } };
  H._key=e=>onKey(e); addEventListener('keydown', H._key);
  root.addEventListener('pointerdown', onDown); root.addEventListener('pointermove', onMove); root.addEventListener('pointerup', onUp); root.addEventListener('pointercancel', onUp);
  H._rs=()=>frameCam(); addEventListener('resize', H._rs);
  buildWorld(); refreshCoins(); toMenu();
  H.raf=requestAnimationFrame(loop);
  window.__oceanSwim={ _owned:true, get H(){ return H; }, startRun, lane:d=>move(d), jump, duck, finishNow:()=>{ if(H&&H.run) endRun(); }, swPayout, poseSwim, swLanesAt, LANE, JUMP_LIFT, ROCK_CLEAR, addObs, spawnRow,
    consts:{ SW_PICKUPS_PER_STARFISH, SW_METERS_PER_STARFISH, SW_RUN_CAP, SW_NEW_BEST_BONUS, SW_WIN_MIN_SECONDS, SW_BEST_MIN_SECONDS } };
  return { close:closeSwim };
}
export function closeSwim(){
  if(!H) return; cancelAnimationFrame(H.raf); removeEventListener('keydown', H._key); removeEventListener('resize', H._rs);
  const k=H.opts.kit;
  if(H.scene){ if(H.char){ H.scene.remove(H.char); try{ k.disposeChar && k.disposeChar(H.char); }catch(e){} }
    H.owned.forEach(x=>{ try{ x.dispose(); }catch(e){} }); }
  if(H.root.parentNode) H.root.parentNode.removeChild(H.root);
  if(window.__oceanSwim && window.__oceanSwim._owned) window.__oceanSwim=null;
  H=null;
}
function exitToLobby(){ const cb=H&&H.opts.onExit; closeSwim(); if(typeof cb==='function') cb(); }
const $=s=>H.root.querySelector(s);
function refreshCoins(){ const S=H.opts.S; H.root.querySelectorAll('.zm-coins').forEach(e=>e.textContent=(S?S.coins:0).toLocaleString()); }
function isTouch(){ return matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window; }

/* ================= world ================= */
function own(x){ H.owned.push(x); return x; }
function outlined(T, geo, mat, k=1.1){ const g=new T.Group(); const m=new T.Mesh(geo, mat); m.castShadow=true; const o=new T.Mesh(geo, H.inkMat); o.scale.setScalar(k); g.add(o, m); return g; }
function buildWorld(){
  const k=H.opts.kit; H.owned=[]; if(!k||!k.THREE||!k.renderer){ return; }
  const T=k.THREE, sc=new T.Scene(); H.scene=sc; H.T=T;
  const c=document.createElement('canvas'); c.width=2; c.height=256; const g=c.getContext('2d'); const gr=g.createLinearGradient(0,0,0,256); gr.addColorStop(0,'#6fdcff'); gr.addColorStop(1,'#0b56a8'); g.fillStyle=gr; g.fillRect(0,0,2,256);
  const bg=own(new T.CanvasTexture(c)); bg.colorSpace=T.SRGBColorSpace; sc.background=bg; sc.fog=new T.Fog(0x2a90d8, 22, 78);
  H.key = k.setupVisionScene ? k.setupVisionScene(sc, k.renderer) : (()=>{ const l=new T.DirectionalLight(0xffffff,2); sc.add(l, new T.HemisphereLight(0xd6f1ff,0xb48a5c,1.1)); return l; })();
  if(H.key && H.key.shadow){ const s=H.key.shadow.camera; s.left=-9; s.right=9; s.top=14; s.bottom=-14; s.updateProjectionMatrix(); }
  H.inkMat=own(new T.MeshBasicMaterial({ color:0x16163a, side:T.BackSide }));
  // sand (period 15 m so the floor can snap forward seamlessly)
  const fmat = k.sandMaterial ? own(k.sandMaterial(16)) : own(new T.MeshStandardMaterial({ color:0xe2b475, roughness:1 }));
  H.floor=new T.Mesh(own(new T.PlaneGeometry(60,240)), fmat); H.floor.rotation.x=-Math.PI/2; H.floor.receiveShadow=true; sc.add(H.floor);
  // lane path: one lighter strip per lane (-2..2) with dotted dividers; a strip for a lane that isn't open yet is collapsed to nothing and grows in when the lane opens
  const lc=document.createElement('canvas'); lc.width=128; lc.height=64; const lg=lc.getContext('2d');
  lg.fillStyle='rgba(255,240,200,.38)'; lg.fillRect(3,0,122,64); lg.fillStyle='rgba(255,255,255,.75)'; for(const x of [0,125]){ lg.fillRect(x,6,3,22); lg.fillRect(x,38,3,22); }
  const lt=own(new T.CanvasTexture(lc)); lt.wrapT=T.RepeatWrapping; lt.repeat.set(1,240/3); lt.colorSpace=T.SRGBColorSpace;
  H.path=new T.Group(); sc.add(H.path); H.strips=[]; const sgeo=own(new T.PlaneGeometry(LANE,240));
  for(let L=MIN_LANE;L<=MAX_LANE;L++){ const mat=own(new T.MeshBasicMaterial({ map:lt, transparent:true, depthWrite:false, opacity:0 })); const m=new T.Mesh(sgeo, mat);
    m.rotation.x=-Math.PI/2; m.position.y=.02; m.renderOrder=1; m.visible=false; H.path.add(m);
    const gmat=own(new T.MeshBasicMaterial({ color:0xffd84a, transparent:true, opacity:0, depthWrite:false })); const gm=new T.Mesh(sgeo, gmat); gm.position.z=.004; gm.renderOrder=1; m.add(gm);   // gold glow that flashes on a freshly opened lane
    H.strips.push({ lane:L, m, mat, gmat, vis:0 }); }
  // blob shadow on the sea floor (stays on the floor and shrinks while the swimmer is up), splash rings and a bubble-burst pool
  H.shadow=new T.Mesh(own(new T.CircleGeometry(.65,24)), own(new T.MeshBasicMaterial({ color:0x0a1a3a, transparent:true, opacity:.28, depthWrite:false })));
  H.shadow.rotation.x=-Math.PI/2; H.shadow.position.y=.035; H.shadow.renderOrder=2; sc.add(H.shadow);
  const rgeo=own(new T.RingGeometry(.55,.78,32)); H.rings=[0,1,2].map(()=>{ const mat=own(new T.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0, depthWrite:false })); const m=new T.Mesh(rgeo, mat); m.rotation.x=-Math.PI/2; m.position.y=.05; m.renderOrder=3; m.visible=false; sc.add(m); return { m, mat, age:-1, grow:5 }; });
  // shared obstacle / pickup parts
  const sh=new T.Shape(); for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, r=i%2?.22:.5; i?sh.lineTo(Math.cos(a)*r,Math.sin(a)*r):sh.moveTo(Math.cos(a)*r,Math.sin(a)*r); } sh.closePath();
  H.G={ star:own(new T.ExtrudeGeometry(sh,{ depth:.16, bevelEnabled:true, bevelThickness:.05, bevelSize:.05, bevelSegments:1 })), rock:own(new T.DodecahedronGeometry(.85,0)),
    dome:own(new T.SphereGeometry(.72,18,10,0,Math.PI*2,0,Math.PI/2)), tent:own(new T.CylinderGeometry(.05,.03,.62,5)), finger:own(new T.CapsuleGeometry(.3,1.6,4,8)),
    kelp:own(new T.CylinderGeometry(.08,.14,1,5)), cone:own(new T.ConeGeometry(.5,1.6,7)), bub:own(new T.BufferGeometry()) };
  H.G.star.center();
  H.M={ star:own(new T.MeshStandardMaterial({ color:0xff8a1f, emissive:0xff6a00, emissiveIntensity:.35, roughness:.45 })),
    jelly:own(new T.MeshStandardMaterial({ color:0xff8fd8, emissive:0xff4fc0, emissiveIntensity:.35, transparent:true, opacity:.82, roughness:.3 })),
    tent:own(new T.MeshStandardMaterial({ color:0xffc2ec, emissive:0xff8fd8, emissiveIntensity:.3 })),
    jellyD:own(new T.MeshStandardMaterial({ color:0x9a6bff, emissive:0x6a3dff, emissiveIntensity:.55, transparent:true, opacity:.9, roughness:.3 })),   // purple = the drifting jelly
    tentD:own(new T.MeshStandardMaterial({ color:0xc7a8ff, emissive:0x9a6bff, emissiveIntensity:.4 })),
    rock:ROCK_COLS.map(c=>own(new T.MeshStandardMaterial({ color:c, flatShading:true, roughness:.9 }))),
    coral:CORAL_COLS.map(c=>own(new T.MeshStandardMaterial({ color:c, roughness:.6 }))), kelp:own(new T.MeshStandardMaterial({ color:0x2fae4a, roughness:.8 })) };
  // side decor (recycled)
  H.decor=[]; for(let i=0;i<44;i++){ const side=i%2?1:-1, d=makeDecor(T); d.position.set(side*rand(6.4,13), 0, -i*4.5+10); d.userData.side=side; sc.add(d); H.decor.push(d); }
  // floating bubbles
  const n=90, p=new Float32Array(n*3); for(let i=0;i<n;i++){ p[i*3]=rand(-12,12); p[i*3+1]=rand(0,9); p[i*3+2]=rand(-60,8); }
  H.G.bub.setAttribute('position', new T.BufferAttribute(p,3)); const bc=document.createElement('canvas'); bc.width=bc.height=32; const bx=bc.getContext('2d'); bx.strokeStyle='rgba(255,255,255,.95)'; bx.lineWidth=3; bx.beginPath(); bx.arc(16,16,12,0,7); bx.stroke(); bx.fillStyle='rgba(220,245,255,.35)'; bx.fill(); bx.fillStyle='#fff'; bx.beginPath(); bx.arc(11,11,3,0,7); bx.fill();
  H.bubbles=new T.Points(H.G.bub, own(new T.PointsMaterial({ map:own(new T.CanvasTexture(bc)), size:.32, transparent:true, opacity:.85, depthWrite:false }))); sc.add(H.bubbles);
  const cp=new Float32Array(24); cp.fill(-99);
  H.charBub=new T.Points(own(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(cp,3))), H.bubbles.material);
  H.charBub.frustumCulled=false; sc.add(H.charBub);
  const fp=new Float32Array(FX_N*3); fp.fill(-99);
  H.fx={ pos:fp, vel:new Float32Array(FX_N*3), life:new Float32Array(FX_N), grav:new Float32Array(FX_N), i:0 };
  H.fxPts=new T.Points(own(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(fp,3))), own(new T.PointsMaterial({ map:H.bubbles.material.map, size:.42, transparent:true, opacity:.95, depthWrite:false })));
  H.fxPts.frustumCulled=false; sc.add(H.fxPts);
  H.cam=new T.PerspectiveCamera(60,1,.1,120); frameCam();
  const S=H.opts.S||{}; H.charId=S.selChar||'ollie';
  try{ H.char=k.buildChar(H.charId); }catch(e){ H.char=null; }
  if(H.char){ H.char.rotation.y=Math.PI; sc.add(H.char); }
}
function makeDecor(T){
  const g=new T.Group(), r=Math.random();
  if(r<.4){ const n=2+Math.floor(rand(0,3)); for(let i=0;i<n;i++){ const m=new T.Mesh(H.G.kelp, H.M.kelp); const h=rand(2.5,6); m.scale.set(1,h,1); m.position.set(rand(-.6,.6), h/2, rand(-.6,.6)); m.userData.sway=rand(0,6); g.add(m); } }
  else if(r<.8){ for(let i=0;i<3;i++){ const m=new T.Mesh(H.G.finger, pick(H.M.coral)); const s=rand(.6,1.2); m.scale.set(s,s*rand(.8,1.4),s); m.position.set(rand(-.7,.7), s*1.1, rand(-.7,.7)); m.rotation.z=rand(-.3,.3); g.add(m); } }
  else { const m=new T.Mesh(H.G.rock, pick(H.M.rock)); const s=rand(1,2.2); m.scale.set(s,s*.7,s); m.position.y=s*.3; g.add(m); }
  return g;
}
/* desktop-only (matches style.css: min-width 1100px, landscape, min-height 501px) */
function isDesk(w,h){ return w>=1100 && w>h && h>=501; }
function deskStage(w){ const stage=Math.min(w*.82,1400), left=Math.round((w-stage)/2); return { stage, left, charX:left+Math.round(stage*.20) }; }
function frameCam(){
  if(!H||!H.cam) return; const k=H.opts.kit, el=k.renderer.domElement; const W=el.clientWidth||innerWidth, Hh=el.clientHeight||innerHeight;
  H.cam.aspect=W/Hh; H.portrait=Hh>W; H.cam.fov=H.portrait?74:58; H.cam.updateProjectionMatrix();
}

/* ================= menu ================= */
function toMenu(){
  H.screen='menu'; H.run=null; hideModal(H.root); resetRun(true);
  ['.sw-hud2','.sw-help','.sw-count'].forEach(s=>$(s).classList.add('hidden'));
  $('.zm-bv').textContent=H.P.best|0;
  const S=H.opts.S||{}, me=H.cmap[H.charId]||{ id:H.charId, name:'Ollie' };
  const M=$('.sw-menu'); M.classList.remove('hidden');
  M.innerHTML=`<div class="sw-card"><div class="zm-title">ENDLESS SWIMMER</div>
    <div class="zm-hero"><img src="${artSrc(H.opts, me.id)}" alt=""><div>Swim with <b>${firstName(me)}</b>!<br><small>${isTouch()?'Swipe ⬅ ➡ to switch lanes · ⬆ jump rocks · ⬇ duck jellies':'⬅ ➡ / A D switch lanes · ⬆ W Space jump · ⬇ S duck'}</small></div></div>
    <p class="zm-sub">Dodge rocks, jellies and coral. New lanes open as you swim! Grab the starfish! You have 3 bubble shields 🫧.</p>
    <div class="sw-stats"><div class="zm-pill">🏆 Best <b>${(H.P.best|0).toLocaleString()} m</b></div></div>
    <div class="zm-btns"><button class="zm-btn blue sw-lobby">◀ LOBBY</button><button class="zm-btn green big sw-play">SWIM! ▶</button></div></div>`;
  M.querySelector('.sw-play').onclick=()=>{ H.sfx.unlock(); H.sfx.click(); startRun(); };
  M.querySelector('.sw-lobby').onclick=()=>{ H.sfx.click(); exitToLobby(); };
}
function resetRun(idle){
  if(!H.scene) return;
  (H.obs||[]).forEach(o=>H.scene.remove(o.g)); (H.picks||[]).forEach(p=>H.scene.remove(p.g));
  H.obs=[]; H.picks=[]; H.pz=0; H.px=0; H.lane=0; H.py=0; H.vy=0; H.duckT=0; H.nextRow=-34; H.pickT=4; H.inv=0; H.swT=0;
  H.lo=-1; H.hi=1; H.plan={ path:0 }; H.flash=0; H.wideF=0; H.pop=0; H.land=0; H.sqY=0; H.air=false; H.trailT=0; H.driftTold=false; H.laneIdx=0;
  if(H.strips) H.strips.forEach(q=>{ q.vis=(q.lane>=H.lo&&q.lane<=H.hi)?1:0; });
  if(H.fx){ H.fx.pos.fill(-99); H.fx.life.fill(0); H.fxPts.geometry.attributes.position.needsUpdate=true; H.rings.forEach(q=>{ q.age=-1; q.m.visible=false; }); H.shadow.visible=true; const lb=H.root.querySelector('.sw-lane'); if(lb) lb.classList.add('hidden'); }
  H.decor.forEach((d,i)=>d.position.z=-i*4.5+10);
  if(H.char){ H.char.position.set(0,0,0); H.char.scale.set(1,1,1); H.char.visible=true; const rig=H.char.userData.parts&&H.char.userData.parts.rig; if(rig) rig.position.z=0; }
}

/* ================= run ================= */
function startRun(){
  hideModal(H.root); resetRun(false); $('.sw-menu').classList.add('hidden'); $('.sw-hud2').classList.remove('hidden');
  H.run={ t:0, meters:0, pickups:0, speed:SPEED0, shields:SHIELDS, revived:false, paused:false, started:false, countdown:2.4 };
  H.screen='run'; updateHud();
  const help=$('.sw-help'); help.textContent=isTouch()?'Swipe ⬅ ➡ to switch lanes · ⬆ jump · ⬇ duck':'⬅ ➡ switch lanes · ⬆ jump · ⬇ duck';
  help.classList.remove('hidden'); clearTimeout(H._ht); H._ht=setTimeout(()=>H&&$('.sw-help').classList.add('hidden'), 4200);
  $('.sw-count').classList.remove('hidden'); H.sfx.whoosh();
}
function move(d){ if(!H||!H.run||H.run.paused||!H.run.started) return; const n=clamp(H.lane+d,H.lo,H.hi); if(n!==H.lane){ H.lane=n; H.sfx.bounce(); } }
function jump(){ if(!H||!H.run||H.run.paused||!H.run.started) return; if(H.py<=.001){ H.vy=JUMP_V; H.duckT=0; H.sfx.shoot(); H.air=true; H.pop=.13; fxSplash(false); } }
function duck(){ if(!H||!H.run||H.run.paused||!H.run.started) return; H.duckT=.75; if(H.py>0) H.vy=Math.min(H.vy,-9); H.sfx.plop(); }
function onKey(e){
  if(!H) return; const c=e.code;
  if(c==='Escape'||c==='KeyP'){ if(H.screen==='run'){ H.run.paused?resume():pause(); } return; }
  if(H.screen!=='run') return;
  if(c==='ArrowLeft'||c==='KeyA') move(-1); else if(c==='ArrowRight'||c==='KeyD') move(1);
  else if(c==='ArrowUp'||c==='KeyW'||c==='Space') jump(); else if(c==='ArrowDown'||c==='KeyS') duck(); else return;
  e.preventDefault();
}
function onDown(e){ if(!H||H.screen!=='run'||e.target.closest('button,.zm-modal')) return; H.sw={ x:e.clientX, y:e.clientY, id:e.pointerId, done:false }; }
function onMove(e){ const s=H&&H.sw; if(!s||s.done||s.id!==e.pointerId) return; const dx=e.clientX-s.x, dy=e.clientY-s.y, m=Math.max(24, Math.min(innerWidth,innerHeight)*.05);
  if(Math.abs(dx)>m && Math.abs(dx)>Math.abs(dy)){ s.done=true; move(dx>0?1:-1); } else if(Math.abs(dy)>m){ s.done=true; dy<0?jump():duck(); } }
function onUp(e){ const s=H&&H.sw; if(!s||s.id!==e.pointerId) return; if(!s.done && H.screen==='run'){ jump(); } H.sw=null; }   // a plain tap = jump
function pause(){ if(!H.run||H.run.paused) return; H.run.paused=true;
  showModal(H.root, `<div class="zm-card"><div class="zm-ribbon blue">PAUSED</div><p>Take a breather! 🫧<br>${Math.floor(H.run.meters)} m so far</p>
    <div class="zm-btns"><button class="zm-btn pink" data-act="end">END RUN &amp; COLLECT</button><button class="zm-btn green big" data-act="go">KEEP SWIMMING ▶</button></div></div>`,
    { go:()=>{ H.sfx.click(); resume(); }, end:()=>{ H.sfx.click(); hideModal(H.root); endRun(); } }); }
function resume(){ if(!H.run) return; hideModal(H.root); H.run.paused=false; }
function spawnRow(z){
  const r=H.run, d=swDifficulty(r.t);                          // difficulty 0..1 over 3 minutes, then it stays at its cap
  const row=swPlanRow(H.plan, H.lo, H.hi, d, r.t, Math.random);   // always at least one open lane, and the open lanes of neighbouring rows connect
  H.lastRow=row;
  for(const it of row.items) addItem(it, z);
  if(Math.random()<.07 && row.blocked.length===1){ const free=row.free; const lane=free[Math.floor(Math.random()*free.length)]; for(let i=0;i<3;i++) addPick(lane, z+2-i*1.6, .9); }   // bonus trio in an open lane (counts in the ~20/min)
}
function addItem(it, z){
  if(it.drift){ addObs('jelly', it.lanes[0], z, { drift:it.lanes }); if(!H.driftTold){ H.driftTold=true; toast(H.root, 'Purple jellies drift side to side! 🪼', 2200); } }
  else it.lanes.forEach((l,i)=>addObs(it.kind, l, z, { cluster:it.cluster, wall:it.wall, bridge:it.wall && i===0 }));
}
function addObs(kind, lane, z, o={}){
  const T=H.T; let g;
  if(kind==='rock'){
    if(o.cluster){ g=new T.Group(); [[0,0,1.1,.78,.42],[-.62,.3,.62,.5,.24],[.6,-.3,.55,.46,.2]].forEach(([x,zz,sx,sy,y],i)=>{ const m=outlined(T, H.G.rock, H.M.rock[(i+Math.floor(rand(0,4)))%4]); m.scale.set(sx,sy,sx*.9); m.position.set(x,y,zz); m.rotation.y=rand(0,3); g.add(m); }); }
    else { g=outlined(T, H.G.rock, pick(H.M.rock)); g.scale.set(1.05,.78,.9); g.position.y=.42; }
    if(o.bridge){ const b=outlined(T, H.G.rock, pick(H.M.rock)); b.scale.set(.7,.5,.7); b.position.set(LANE/2,.2,0); const wg=new T.Group(); wg.add(g,b); g=wg; }   // a small rock fills the gap, so a 2-lane rock wall looks like one wall
  }
  else if(kind==='jelly'){ const dr=!!o.drift; g=new T.Group(); const dome=outlined(T, H.G.dome, dr?H.M.jellyD:H.M.jelly, 1.08); g.add(dome); for(let i=0;i<5;i++){ const t=new T.Mesh(H.G.tent, dr?H.M.tentD:H.M.tent); const a=i/5*6.28; t.position.set(Math.cos(a)*.38,-.3,Math.sin(a)*.38); g.add(t); } g.position.y=1.85; g.userData.bob=rand(0,6); }
  else { g=new T.Group(); [[-.45,1.35,.9],[.05,1.05,1.15],[.45,1.25,.85]].forEach(([x,s,h],i)=>{ const m=outlined(T, H.G.finger, H.M.coral[(i+Math.floor(rand(0,6)))%6], 1.1); m.position.set(x, 1.15*h, rand(-.2,.2)); m.scale.set(s*.9,h,s*.9); g.add(m); }); }
  g.position.x=lane*LANE; g.position.z=z; H.scene.add(g); H.obs.push({ kind, lane, lanes:o.drift?o.drift.slice():[lane], drift:o.drift||null, ph:rand(0,6.28), z, g, hit:false });
}
function addPick(lane, z, y){ const T=H.T; const g=outlined(T, H.G.star, H.M.star, 1.14); g.position.set(lane*LANE, y, z); H.scene.add(g); H.picks.push({ lane, z, y, g, got:false }); }
function openLanes(){ const a=[]; for(let l=H.lo;l<=H.hi;l++) a.push(l); return a; }
function spawnPickLine(){
  const z=H.pz-46, busy=new Set(); H.obs.filter(o=>Math.abs(o.z-(z-3))<10).forEach(o=>o.lanes.forEach(l=>busy.add(l)));
  const all=openLanes(), free=all.filter(l=>!busy.has(l)); const lane=free.length?pick(free):pick(all);
  for(let i=0;i<PICKUP_LINE;i++){ const pz=z-i*2.6, blocked=H.obs.some(o=>o.lanes.includes(lane)&&Math.abs(o.z-pz)<1.6); if(!blocked) addPick(lane, pz, .9); }
}
function step(dt){
  const r=H.run, k=H.opts.kit;
  if(!r.started){ r.countdown-=dt; const n=Math.ceil(r.countdown-0.4); $('.sw-count').textContent=n>0?n:'GO!'; if(r.countdown<=0){ r.started=true; $('.sw-count').classList.add('hidden'); H.sfx.coin(); } return; }
  r.t+=dt; H.swT=(H.swT||0)+dt; r.speed=Math.min(SPEED_MAX, r.speed+SPEED_UP*dt); if(H.inv>0) H.inv-=dt;
  const ds=r.speed*dt; H.pz-=ds; r.meters+=ds;
  { const w=swLanesAt(r.meters); if(w.hi>H.hi||w.lo<H.lo){ const right=w.hi>H.hi; H.lo=w.lo; H.hi=w.hi; newLaneCue(right); } }   // a lane opens at each distance in SW_LANE_STEPS
  // lanes, jump, duck
  H.px+= (H.lane*LANE-H.px)*Math.min(1, dt*12);
  if(H.py>0||H.vy>0){ H.vy-=GRAV*dt; H.py+=H.vy*dt; if(H.py<=0){ H.py=0; H.vy=0; if(H.air){ H.air=false; H.land=.17; fxSplash(true); H.sfx.plop(); } } }
  if(H.air){ H.trailT-=dt; if(H.trailT<=0){ H.trailT=.045; fxTrail(); } }
  for(const o of H.obs) if(o.drift) o.g.position.x=(o.drift[0]+(Math.sin(r.t*1.3+o.ph)*.5+.5)*(o.drift[1]-o.drift[0]))*LANE;   // drifting jelly sweeps between its two lanes (never into the open one)
  H.duckT=Math.max(0,H.duckT-dt);
  // spawn
  while(H.nextRow > H.pz-60){ spawnRow(H.nextRow); H.nextRow -= Math.max(11, 22 - r.speed*.45) * rand(.9,1.25); }
  H.pickT-=dt; if(H.pickT<=0){ H.pickT=PICKUP_EVERY*rand(.85,1.15); spawnPickLine(); }
  if(H.auto) autopilot();
  // collisions
  const ducking=H.duckT>0 && H.py<.05;
  for(const o of H.obs){ if(o.hit) continue; const dz=Math.abs(o.z-H.pz); if(dz>.8 || Math.abs(o.g.position.x-H.px)>1.1) continue;
    const hit = o.kind==='rock' ? H.py<ROCK_CLEAR : o.kind==='jelly' ? !ducking : true;
    if(hit){ o.hit=true; if(H.inv<=0) bonk(o); } }
  for(const p of H.picks){ if(p.got) continue; if(Math.abs(p.z-H.pz)<1 && Math.abs(p.lane*LANE-H.px)<1 && Math.abs(p.y-(H.py+.9))<1.3){ p.got=true; r.pickups++; H.sfx.star(r.pickups); p.g.visible=false; } }
  // recycle
  H.obs=H.obs.filter(o=>{ if(o.z>H.pz+8){ H.scene.remove(o.g); return false; } return true; });
  H.picks=H.picks.filter(p=>{ if(p.z>H.pz+8||p.got){ H.scene.remove(p.g); return false; } return true; });
  updateHud();
}
function bonk(o){
  const r=H.run; r.shields--; H.inv=1.6; r.speed=Math.max(SPEED0, r.speed*.8); H.sfx.bonk(); const k=H.opts.kit; try{ k.triggerAnim(H.char,'tap'); }catch(e){}
  toast(H.root, o.kind==='jelly'?'Squish! Duck under jellies ⬇':o.kind==='rock'?'Bonk! Jump over rocks ⬆':'Oops! Swim around coral ⬅ ➡', 1500);
  if(r.shields<=0){
    if(!r.revived){ r.paused=true; showModal(H.root, `<div class="zm-card"><div class="zm-ribbon pink">OOPS!</div><p>Out of bubble shields — but you can keep going!<br><b>${Math.floor(r.meters)} m</b> so far</p>
      <div class="zm-btns"><button class="zm-btn blue" data-act="end">FINISH</button><button class="zm-btn green big" data-act="go">🫧 KEEP SWIMMING (free)</button></div></div>`,
      { go:()=>{ H.sfx.click(); r.revived=true; r.shields=1; H.inv=2; resume(); }, end:()=>{ H.sfx.click(); hideModal(H.root); endRun(); } }); }
    else endRun();
  }
}
function autopilot(){   // test hook only (window.__oceanSwim.H.auto = true): reads the lanes ahead like a careful kid
  const ahead=H.obs.filter(o=>!o.hit && o.z<H.pz && o.z>H.pz-H.run.speed*.9);
  const blocked=l=>ahead.some(o=>o.lanes.includes(l));
  const mine=ahead.filter(o=>o.lanes.includes(H.lane)).sort((a,b)=>b.z-a.z)[0];
  if(!mine) return;
  const free=openLanes().filter(l=>!blocked(l)).sort((a,b)=>Math.abs(a-H.lane)-Math.abs(b-H.lane))[0];
  if(free!==undefined) return move(Math.sign(free-H.lane));
  if(mine.kind==='rock' && H.pz-mine.z<H.run.speed*.32) jump(); else if(mine.kind==='jelly') duck();
}
function updateHud(){
  const r=H.run; if(!r) return; const m=Math.floor(r.meters);
  if(m!==H._m){ H._m=m; $('.zm-bv').textContent=m.toLocaleString(); }
  const sh='🫧'.repeat(Math.max(0,r.shields))+'<i>'+'🫧'.repeat(Math.max(0,SHIELDS-r.shields))+'</i>'; if(sh!==H._sh){ H._sh=sh; $('.sw-shields').innerHTML=sh; }
  const live=swPayout(r.pickups, r.meters, false).run; if(live!==H._live){ H._live=live; $('.sw-earn b').textContent='+'+live; if(live) $('.sw-earn').classList.remove('pulse'), void $('.sw-earn').offsetWidth, $('.sw-earn').classList.add('pulse'); }
}

/* ================= end of run: pay + results ================= */
function endRun(){
  const r=H.run; if(!r||H.screen!=='run') return; H.screen='results'; r.paused=true;
  const P=H.P, meters=Math.floor(r.meters), newBest=meters>0 && meters>(P.best|0), bestPays=newBest && r.t>=SW_BEST_MIN_SECONDS;
  P.runs=(P.runs|0)+1; P.meters=(P.meters|0)+meters; P.pickups=(P.pickups|0)+r.pickups; if(newBest) P.best=meters; P.tutorial=1; writeSave(SAVE_KEY, P);
  const pay=swPayout(r.pickups, meters, bestPays), countsWin=r.t>=SW_WIN_MIN_SECONDS;
  const { earned, win }=creditStarfish(H.opts, pay.total, countsWin);
  refreshCoins();
  if(typeof H.opts.lb==='function' && P.best>0){ try{ H.opts.lb('swim', P.best|0); }catch(e){} }
  try{ H.opts.kit.triggerAnim(H.char, 'happy'); }catch(e){}
  $('.sw-hud2').classList.add('hidden'); $('.sw-help').classList.add('hidden');
  const secs=Math.floor(r.t);
  showModal(H.root, `<div class="zm-card"><div class="zm-ribbon">GREAT SWIM!</div>
    <div class="zm-big">${meters.toLocaleString()} m</div>
    <p>${newBest?'<b style="color:#2fb33a">NEW BEST DISTANCE!</b>':`Best ${(P.best|0).toLocaleString()} m`} · ${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')} swim</p>
    ${payHtml([[ `⭐ ${r.pickups} starfish picked up ÷ ${SW_PICKUPS_PER_STARFISH}`, pay.fromPickups ], [ `📏 ${meters.toLocaleString()} m ÷ ${SW_METERS_PER_STARFISH}`, pay.fromMeters ], pay.capped?[ `Run max is ${SW_RUN_CAP}`, '✔' ]:null, bestPays?[ '🏆 New best distance', pay.best, 'new' ]:newBest?[ `🏆 New best! (bonus on ${SW_BEST_MIN_SECONDS}s+ swims)`, '—' ]:null], earned)}
    ${chestHtml(countsWin, win, `Swim ${SW_WIN_MIN_SECONDS}+ seconds to count toward a chest.`)}
    <div class="zm-btns"><button class="zm-btn blue" data-act="lobby">◀ LOBBY</button><button class="zm-btn green big" data-act="again">SWIM AGAIN ▶</button></div></div>`,
    { lobby:()=>{ H.sfx.click(); exitToLobby(); }, again:()=>{ H.sfx.click(); startRun(); } });
  H.sfx.win(); if(earned) confetti(H.root);
  H.lastResult={ meters, pickups:r.pickups, secs:r.t, newBest, bestPays, pay, earned, countsWin, win };
}


/* Swim pose (sample): flutter-kick legs, alternating arm strokes, body pitched
   horizontal-ish, gentle bob. Called after animateChar('idle') so blinks/tails still tick.
   No new assets — a few exhaled bubbles reuse the scene Points material. */
function poseSwim(o, t, duck, air){
  const p=o&&o.userData&&o.userData.parts, rig=p&&p.rig; if(!rig) return;
  const a=t*2.8, k=t*14, tilt=1.15, mid=((p.head&&p.head.position.y)||1.5)*.55;
  const y=1.05+Math.sin(t*2.2)*.05-(duck?.4:0)+(air?.15:0);
  rig.rotation.set(tilt+Math.sin(a)*.05, 0, Math.sin(a)*.1);
  rig.position.set(0, y-mid*Math.cos(tilt), -mid*Math.sin(tilt));
  p['sh-1'].rotation.set(Math.sin(a)*1.35-.2, Math.cos(a)*.25, -.55);
  p.sh1.rotation.set(Math.sin(a+Math.PI)*1.35-.2, Math.cos(a+Math.PI)*.25, .55);
  const B=o.userData.zkAnim&&o.userData.zkAnim.base, fl=p['foot-1'], fr=p.foot1, kL=Math.sin(k), kR=-kL;
  if(fl){ fl.position.z=(B?B.fLz:0)+kL*.14; fl.position.y=(B?B.fLy:.07)+Math.abs(kL)*.04; fl.rotation.x=(B?B.fLr:0)+kL*.7; }
  if(fr){ fr.position.z=(B?B.fRz:0)+kR*.14; fr.position.y=(B?B.fRy:.07)+Math.abs(kR)*.04; fr.rotation.x=(B?B.fRr:0)+kR*.7; }
  if(p.head) p.head.rotation.x-=.35;
}
function tickCharBubs(dt, on){
  if(!H.charBub) return; const bp=H.charBub.geometry.attributes.position, a=bp.array;
  for(let i=0;i<a.length;i+=3){ if(a[i+1]>-50){ a[i+1]+=dt*1.6; if(a[i+1]>(H.py||0)+2.8) a[i+1]=-99; } }
  if(on){ H._cbT=(H._cbT||0)-dt; if(H._cbT<=0){ H._cbT=.2+Math.random()*.25; const i=(H._cbI=(H._cbI|0)+1)%8;
    a[i*3]=(H.px||0)+rand(-.18,.18); a[i*3+1]=(H.py||0)+1.15; a[i*3+2]=(H.pz||0)-.55; } }
  bp.needsUpdate=true;
}

/* ================= jump effects: splash rings + bubble bursts at takeoff / landing, bubble trail in the air, lane cue ================= */
function fxEmit(x,y,z,vx,vy,vz,life,g){ const f=H.fx; if(!f) return; const i=(f.i=(f.i+1)%FX_N), k=i*3; f.pos[k]=x; f.pos[k+1]=y; f.pos[k+2]=z; f.vel[k]=vx; f.vel[k+1]=vy; f.vel[k+2]=vz; f.life[i]=life; f.grav[i]=g; }
function fxSplash(land){
  if(!H.fx) return; const x=H.px, z=H.pz, n=land?18:12;
  for(let i=0;i<n;i++){ const a=i/n*6.283+rand(-.2,.2), sp=land?rand(2.2,4.4):rand(1.2,2.6), c=Math.cos(a), s=Math.sin(a);
    fxEmit(x+c*.3, .12, z+s*.3, c*sp, land?rand(1.8,3.8):rand(.6,1.8), s*sp, land?rand(.5,.85):rand(.5,.8), land?-7:2.5); }
  const q=H.rings.find(q=>q.age<0) || H.rings.reduce((a,b)=>a.age>b.age?a:b); q.age=0; q.grow=land?5.5:3.6; q.m.position.set(x,.05,z); q.m.scale.setScalar(1); q.m.visible=true; q.mat.opacity=.8;
}
function fxTrail(){ fxEmit(H.px+rand(-.3,.3), H.py*JUMP_LIFT+rand(.5,1.4), H.pz+rand(.2,.9), rand(-.3,.3), rand(.1,.5), rand(-.2,.2), rand(.45,.7), 1.2); }
function tickFx(dt){
  const f=H.fx; if(!f) return; const p=f.pos;
  for(let i=0;i<FX_N;i++){ if(f.life[i]<=0) continue; const k=i*3; f.life[i]-=dt;
    if(f.life[i]<=0){ p[k+1]=-99; continue; }
    f.vel[k+1]+=f.grav[i]*dt; const d=Math.max(0,1-2*dt); f.vel[k]*=d; f.vel[k+2]*=d;
    p[k]+=f.vel[k]*dt; p[k+1]+=f.vel[k+1]*dt; p[k+2]+=f.vel[k+2]*dt; if(p[k+1]<.05 && f.grav[i]<0){ p[k+1]=.05; f.vel[k+1]=0; } }
  H.fxPts.geometry.attributes.position.needsUpdate=true;
  for(const q of H.rings){ if(q.age<0) continue; q.age+=dt; if(q.age>=.55){ q.age=-1; q.m.visible=false; continue; } q.m.scale.setScalar(1+q.age*q.grow); q.mat.opacity=.8*(1-q.age/.55); }
}
function newLaneCue(right){
  H.flash=1; H.flashLane=right?H.hi:H.lo; H.sfx.coin();
  toast(H.root, 'New lane! '+(right?'➡':'⬅'), 2200);
  const b=$('.sw-lane'); if(b){ b.innerHTML='<b>NEW LANE!</b><span>'+(right?'➡':'⬅')+'</span>'; b.classList.remove('hidden','go'); void b.offsetWidth; b.classList.add('go'); clearTimeout(H._lt); H._lt=setTimeout(()=>{ if(H){ const e=$('.sw-lane'); e&&e.classList.add('hidden'); } }, 2000); }
}

/* ================= loop ================= */
function loop(now){
  if(!H) return; H.raf=requestAnimationFrame(loop);
  let dt=Math.min(.05,(now-H.last)/1000)*H.timeScale; H.last=now; H.t+=dt;
  const r=H.run;
  if(r && H.screen==='run' && !r.paused){ while(dt>0 && H.run && H.screen==='run' && !H.run.paused){ const s=Math.min(dt,1/60); step(s); dt-=s; } }
  render(Math.min(.05,(now-(H._lr||now))/1000)); H._lr=now;
}
function render(dt){
  const k=H.opts.kit; if(!k||!H.scene) return; const t=H.t, r=H.run;
  // floor + path snap forward (texture period 15 m / 3 m)
  H.floor.position.z=Math.round(H.pz/15)*15-70; H.path.position.z=Math.round(H.pz/3)*3-70;
  // lane strips: grow in / out toward their target, brief gold flash on a new lane; the camera widens with the animated lane count
  let sv=0, sx=0; H.flash=Math.max(0,(H.flash||0)-dt*.5);
  for(const q of H.strips){ const on=q.lane>=H.lo&&q.lane<=H.hi; q.vis+=((on?1:0)-q.vis)*Math.min(1,dt*3.2); if(Math.abs((on?1:0)-q.vis)<.01) q.vis=on?1:0;
    const v=q.vis; q.m.visible=v>.005; q.m.scale.x=Math.max(.001,v); q.mat.opacity=Math.min(1,v*1.4);
    const dir=q.lane>0?1:q.lane<0?-1:0, inner=dir? q.lane*LANE-dir*LANE/2 : 0;    // grow outward from the neighbouring lane's edge
    q.m.position.x=dir? inner+dir*v*LANE/2 : 0;
    const fl=q.lane===H.flashLane? H.flash:0; q.gmat.opacity=fl*.5*(.7+.3*Math.sin(t*14));
    sv+=v; sx+=v*q.lane; }
  H.wideF=clamp((sv-3)/(SW_LANE_CAP-3),0,1); H.ctrX=sv>0? sx/sv*LANE : 0;
  for(const d of H.decor){ if(d.position.z>H.pz+12){ d.position.z-=44*4.5; d.position.x=d.userData.side*rand(6.4,13); } d.children.forEach(m=>{ if(m.userData.sway!=null) m.rotation.z=Math.sin(t*1.4+m.userData.sway)*.12; }); }
  for(const o of H.obs) if(o.kind==='jelly'){ o.g.position.y=1.85+Math.sin(t*2.4+o.g.userData.bob)*.12; o.g.scale.y=1+Math.sin(t*4+o.g.userData.bob)*.08; }
  for(const p of H.picks){ p.g.rotation.y=t*3+p.z; p.g.position.y=p.y+Math.sin(t*3+p.z)*.08; }
  const bp=H.bubbles.geometry.attributes.position, a=bp.array; for(let i=0;i<a.length;i+=3){ a[i+1]+=dt*1.2; if(a[i+1]>9) a[i+1]=0; if(a[i+2]>H.pz+8) a[i+2]-=68; } bp.needsUpdate=true;
  if(H.char){ const o=H.char, inRun=H.screen==='run';
    o.position.set(H.px, H.py*JUMP_LIFT, H.pz); o.rotation.z=(H.lane*LANE-H.px)*-.12; o.rotation.y=Math.PI;
    if(inRun){   // squash & stretch: squash at takeoff and landing, stretch while rising / falling fast
      H.pop=Math.max(0,(H.pop||0)-dt); H.land=Math.max(0,(H.land||0)-dt);
      const tg = H.pop>0 ? -.2*(H.pop/.13) : H.land>0 ? -.24*(H.land/.17) : H.py>0 ? .16*clamp(Math.abs(H.vy)/JUMP_V,0,1) : 0;
      H.sqY=(H.sqY||0)+(tg-(H.sqY||0))*Math.min(1,dt*24); o.scale.set(1-H.sqY*.5, 1+H.sqY, 1-H.sqY*.5);
    } else { o.scale.x=o.scale.z=1;  const sq = H.duckT>0&&H.py<.05 ? .55 : 1; o.scale.y += (sq-o.scale.y)*Math.min(1,dt*18); }
    o.visible = !(H.inv>0 && Math.floor(H.inv*10)%2===0);
    try{ k.animateChar(o, H.screen==='results'?'happy':'idle', 0, dt, t); k.tickAccessories && k.tickAccessories(o, dt, t); }catch(e){}
    if(inRun){ poseSwim(o, H.swT||0, H.duckT>0&&H.py<.05, H.py>0); const rig=o.userData.parts&&o.userData.parts.rig; if(rig&&H.py>0) rig.rotation.x-=clamp(H.vy*.035,-.3,.3); }   // nose up on the way up, down on the way down
    else { const rig=o.userData.parts&&o.userData.parts.rig; if(rig) rig.position.z=0; }
    if(H.screen==='menu') o.rotation.y=Math.sin(t*.6)*.35;   // menu: face the camera and sway
  }
  tickCharBubs(dt, !!(r&&r.started&&H.screen==='run'));
  tickFx(dt);
  { const lift=H.py*JUMP_LIFT, k2=1/(1+lift*.55); H.shadow.position.set(H.px,.035,H.pz); H.shadow.scale.set(k2*1.15, k2*1.15, 1); H.shadow.material.opacity=.34*k2*k2; H.shadow.visible=!!H.char && H.screen!=='results'; }   // the shadow stays on the floor and shrinks as the swimmer rises
  if(H.key){ H.key.position.set(H.px+5, 14, H.pz+9); H.key.target.position.set(H.px, 0, H.pz-3); H.key.target.updateMatrixWorld(); }
  const c=H.cam, menu=H.screen==='menu';
  if(menu){ const el=k.renderer.domElement, W=el.clientWidth||innerWidth, Hh=el.clientHeight||innerHeight, desk=!H.portrait && isDesk(W,Hh);
    c.fov=H.portrait?74:58; c.position.set(0, 2.1, H.pz+(H.portrait?6.6:(desk?5.8:5.2))); c.lookAt(H.portrait?0:(desk?0:1.7), H.portrait?.35:1.15, H.pz);
    if(desk){ const st=deskStage(W); c.setViewOffset(W, Hh, W*.5-st.charX, Hh*.5-Hh*.52, W, Hh); }
    else if(c.clearViewOffset) c.clearViewOffset();
    c.updateProjectionMatrix(); }
  else { if(c.clearViewOffset) c.clearViewOffset();
    const w=H.wideF||0, back=(H.portrait?7.4:6.2)*(1+(H.portrait?.62:.1)*w), up=(H.portrait?4.4:3.4)*(1+(H.portrait?.5:.1)*w);   // with more lanes the camera pulls back / up (and, on a phone, widens) so every lane stays on screen
    const cx=(H.ctrX||0)+(H.px-(H.ctrX||0))*(.55+.12*w); c.fov=(H.portrait?74+8*w:58);
    c.position.set(cx, up+H.py*JUMP_LIFT*.3, H.pz+back); c.lookAt(cx, 1.1, H.pz-7); c.updateProjectionMatrix(); }
  try{ k.renderer.render(H.scene, c); }catch(e){ if(!H._warned){ H._warned=true; console.warn('swim render', e); } }
}
