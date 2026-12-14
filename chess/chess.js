/* Reef Chess — ZKIDZ ocean arcade chess (+ Reef Checkers on the same board, Dec 10: CHESS | CHECKERS toggle).
 *   import { openReefChess } from './chess/chess.js';
 *   openReefChess({ ECO, S, save, artUrl, chars, kit, sfxOn, onWin, onExit });
 * Own save key: zkidz_reefchess_v1. No leaderboard. */
import { INK, hex, firstName, esc, injectCss, loadSave, writeSave, makeSfx, creditStarfish, payHtml, chestHtml, showModal, hideModal, toast, confetti, charMap, badge } from '../mini/mini.js?v=20261124-3';
import {
  W, B, P, N, BISHOP, ROOK, QUEEN, KING, NAMES, GLYPH,
  fileOf, rankOf, sqOf, alg, fresh, legalMoves, makeMove, unmakeMove,
  findMove, outcome, winnerOf, inCheck, pickAi, capValue, F_EP, F_CK, F_CQ, F_PROMO
} from './engine.js';
import {
  RC_TIME_PER_MIN, RC_TIME_CAP, RC_CAP_PAWN, RC_CAP_KNIGHT, RC_CAP_BISHOP,
  RC_CAP_ROOK, RC_CAP_QUEEN, RC_WIN_EASY, RC_WIN_MEDIUM, RC_WIN_PRO, RC_ACTIVE_GAP_MS,
  RC_CAP_VALUE, reefMinutes, reefPay
} from './rewards.js';
import { FIG2D, FIG2D_H, FIG2D_A } from './pieces2d.js?v=20261208-1';
import { ckFresh, ckMoves, ckMake, ckUnmake, ckOutcome, ckWinner, ckAlg, ckPickAi, CK_DRAW_PLIES } from './checkers.js?v=20261215-1';
import { ckPay, ckMaxPay, CK_TIME_PER_MIN, CK_TIME_CAP, CK_CAP_PIECE, CK_KING_BONUS, CK_KING_CAP, CK_WIN_EASY, CK_WIN_MEDIUM, CK_WIN_PRO } from './checkers-rewards.js?v=20261215-1';

export {
  RC_TIME_PER_MIN, RC_TIME_CAP, RC_CAP_PAWN, RC_CAP_KNIGHT, RC_CAP_BISHOP,
  RC_CAP_ROOK, RC_CAP_QUEEN, RC_WIN_EASY, RC_WIN_MEDIUM, RC_WIN_PRO, reefPay
};

const SAVE_KEY = 'zkidz_reefchess_v1';
const DEFAULTS = { v:1, plays:0, wins:0, tutorial:0, board:'2d', boardPick:0, game:'chess', gamePick:0 }; // board default = 2D Zharacters (Dec 10); boardPick=1 only after the kid taps the style toggle; game='checkers' counts only with gamePick=1 (the kid tapped CHESS | CHECKERS)
const FIG_NAME = { king:'Ollie the Otter', queen:'Bubbles the Axolotl', bishop:'Squirt the Squid', knight:'Coco the Seahorse', rook:'Pinchy the Crab', pawn:'Pip the Penguin' };
const BAKE_MAX = 256, PAD = 0.12, PIECE_PX = 128;
const AI_PAUSE = 380;
const LEVELS = ['easy','medium','pro','2p'];
const CK_GUIDE = [
  ['Move','Friends step one square diagonally forward onto the dark squares.'],
  ['Jump!','Hop over a neighbor into the empty square behind it to take it. You MUST jump when you can — the glowing friends show who can.'],
  ['Keep going','If another jump is waiting after you land, keep hopping in the same turn.'],
  ['King','Reach the far row and your friend becomes a King 👑. Kings FLY: they slide any distance along a diagonal, and can jump an enemy from far away, landing on any open square behind it.'],
  ['Win','Take every enemy friend, or leave them with no move. 40 moves each with no jump and no new piece moved is a draw.']
];
const GUIDE_TEXT = {
  king:   'The friend you must keep safe. Walks one square in any direction, and can castle with a rook when the path is clear.',
  queen:  'The strongest friend on the reef. Zooms any number of squares in a straight line or on a diagonal, as long as the path is open.',
  rook:   'Charges in straight lanes — up, down, or sideways — as far as the path is clear.',
  bishop: 'Glides on the diagonals and always stays on the same color of square.',
  knight: 'The only friend who can leap! Jumps in an L: two squares one way and then one to the side.',
  pawn:   'Steps one square forward (two on the first splash) and captures one square diagonally. Reaches the far edge and becomes a Queen!'
};

const CORAL_SLOTS = [
  [4,KING],[3,QUEEN],[0,ROOK],[7,ROOK],[1,N],[6,N],[2,BISHOP],[5,BISHOP],
  [8,P],[9,P],[10,P],[11,P],[12,P],[13,P],[14,P],[15,P]
];
const DEEP_SLOTS = [
  [60,KING],[59,QUEEN],[56,ROOK],[63,ROOK],[57,N],[62,N],[58,BISHOP],[61,BISHOP],
  [48,P],[49,P],[50,P],[51,P],[52,P],[53,P],[54,P],[55,P]
];

let H = null;

function loadP(){ return loadSave(SAVE_KEY, DEFAULTS); }
function saveP(){ if(H) writeSave(SAVE_KEY, H.P); }

/* ================= bake (same portrait technique as Last Ball) ================= */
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
function composePiece(spr, ch, team){
  const S=PIECE_PX, c=document.createElement('canvas'); c.width=c.height=S;
  const x=c.getContext('2d'), h=S/2, col=hex(ch&&ch.color);
  const coral=team!=='deep';
  x.imageSmoothingEnabled=true; try{ x.imageSmoothingQuality='high'; }catch(e){}
  x.beginPath(); x.arc(h,h,h-1,0,7); x.fillStyle=INK; x.fill();
  x.beginPath(); x.arc(h,h,h-S*0.055,0,7);
  x.fillStyle=coral?'#ff9a4a':'#24305a'; x.fill();
  x.save(); x.beginPath(); x.arc(h,h,h-S*0.10,0,7); x.clip();
  x.fillStyle=coral?'#eef6ff':'#1a2448'; x.fillRect(0,0,S,S);
  if(spr){
    const pad=S*0.10, aw=S-pad*2, ah=S-pad*2, sc=Math.min(aw/spr.width, ah/spr.height);
    const dw=spr.width*sc, dh=spr.height*sc;
    x.drawImage(spr, h-dw/2, h-dh/2+S*0.04, dw, dh);
  } else {
    x.fillStyle=col; x.fillRect(0,0,S,S);
    x.font=`${S*.42}px serif`; x.textAlign='center'; x.textBaseline='middle';
    x.fillText((ch&&ch.em)||'🐠', h, h*1.06);
  }
  if(!coral){
    x.fillStyle='rgba(8,14,48,.42)';
    x.fillRect(0,0,S,S);
  }
  x.restore();
  const g=x.createLinearGradient(0,0,0,S*.55);
  g.addColorStop(0, coral?'rgba(255,255,255,.55)':'rgba(180,210,255,.35)');
  g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g; x.beginPath(); x.ellipse(h*.78,h*.46,h*.42,h*.22,-.5,0,7); x.fill();
  return c.toDataURL('image/png');
}
function bakeOne(id){
  if(H.portraits.has(id)) return;
  const ch=H.cmap[id]||{ id, color:0x4aa3df, em:'🐠' };
  let spr=null;
  try{ spr=snapshotChar(id); }catch(e){ console.warn('reefchess bake failed', id, e); }
  if(!spr){
    try{ const b=badge(H.opts, ch, PIECE_PX); spr=b&&b.canvas; }catch(e){}
  }
  H.portraits.set(id, {
    coral: composePiece(spr, ch, 'coral'),
    deep:  composePiece(spr, ch, 'deep')
  });
}
function playableIds(){
  const kit=H.opts.kit, list=(H.opts.chars&&H.opts.chars.length)?H.opts.chars:Object.values(H.cmap);
  return list.map(c=>c.id||c).filter(id=>{
    if(!id) return false;
    try{ return !kit||!kit.isPlayable||kit.isPlayable(id); }catch(e){ return true; }
  });
}
function shuffle(a){
  for(let i=a.length-1;i>0;i--){ const j=(Math.random()*(i+1))|0; [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}
function assignTeams(){
  const pool=playableIds().slice();
  const sel=(H.opts.S&&H.opts.S.selChar)||'ollie';
  const take=id=>{
    const i=pool.indexOf(id);
    if(i>=0){ pool.splice(i,1); return id; }
    return pool.shift()||id||'ollie';
  };
  const coral={}, deep={};
  coral[4]=take(sel); // selected friend is the Coral King
  shuffle(pool);
  for(const [sq] of CORAL_SLOTS){ if(coral[sq]==null) coral[sq]=take(pool[0]); }
  for(const [sq] of DEEP_SLOTS){ if(deep[sq]==null) deep[sq]=take(pool[0]); }
  H.coral0=coral; H.deep0=deep;
}

function pieceUrl(id, side){
  const p=H.portraits.get(id);
  if(!p) return '';
  return side===W ? p.coral : p.deep;
}

/* ================= open / close ================= */
export function openReefChess(opts={}){
  if(H) closeReefChess();
  if(!opts.noCss){ injectCss('zkMiniCss','../mini/mini.css', import.meta.url); if(!document.getElementById('oceanChessCss')){ const _l=document.createElement('link'); _l.id='oceanChessCss'; _l.rel='stylesheet'; _l.href=new URL('./chess.css?v=20261215-1', import.meta.url).href; document.head.appendChild(_l); } } // own cache tag for chess.css (mini's injectCss stamps its shared V); skips if already present (standalone inlines it)
  const root=document.createElement('div'); root.id='oceanChess'; root.className='zmini';
  const coins=(opts.S&&opts.S.coins)|0;
  const snd=(opts.sfxOn?opts.sfxOn():opts.S?.music!==false)?'🔊':'🔇';
  root.innerHTML=`
    <div class="zm-top"><button class="zm-btn blue zm-back" aria-label="Back">◀</button><div class="rc-title-bar"><div class="zm-title rc-title">REEF CHESS</div><div class="rc-sub">Coral Reef vs Deep Sea</div></div><div class="zm-right"><div class="zm-pill"><span class="zm-coin"></span><b class="zm-coins">${coins}</b></div><button class="zm-btn gray zm-snd" aria-label="Sound">${snd}</button></div></div>
    <div class="rc-modes"><div class="rc-gwrap"><span class="rc-gstyle" role="group" aria-label="Game"><button type="button" data-game="chess">CHESS</button><button type="button" data-game="checkers">CHECKERS</button></span></div>${LEVELS.map(lv=>`<button class="rc-mode" data-lv="${lv}" type="button">${lv==='2p'?'2P':lv.toUpperCase()}</button>`).join('')}</div>
    <div class="rc-status" id="rcStatus">Gathering the reef friends…</div>
    <div class="rc-main">
      <div class="rc-frame">
        <div class="rc-board-wrap">
          <div class="rc-board" id="rcBoard" role="grid" aria-label="Chess board"></div>
          <div class="rc-files" id="rcFiles"></div>
          <div class="rc-ranks" id="rcRanks"></div>
        </div>
      </div>
      <div class="rc-side">
        <div class="rc-benches">
          <div class="rc-bench" id="rcCapDeep"><b>⚓ Deep</b></div>
          <div class="rc-bench" id="rcCapCoral"><b>🪸 Coral</b></div>
        </div>
        <div class="rc-legend">
          <span><i class="lg-pearl"></i>safe move</span>
          <span><i class="lg-cap"></i>capture</span>
          <span><i class="lg-last"></i>last move</span>
          <span><i class="lg-hint"></i>coach hint</span>
          <span class="rc-lg-ck"><i class="lg-must"></i>must jump</span>
        </div>
        <div class="rc-tools">
          <button class="zm-btn yellow" data-act="hint" type="button">💡 HINT</button>
          <button class="zm-btn blue" data-act="undo" type="button">↩ UNDO</button>
          <button class="zm-btn pink" data-act="new" type="button">✦ NEW</button>
          <button class="zm-btn gray" data-act="icons" type="button">♞ ICONS</button>
          <span class="rc-bstyle" role="group" aria-label="Board style"><button type="button" data-board="2d">2D</button><button type="button" data-board="3d">3D</button></span>
          <button class="zm-btn green" data-act="guide" type="button">📖 GUIDE</button>
        </div>
      </div>
    </div>
    <div class="zm-modal hidden"></div>
    <div class="zm-toast"></div>`;
  document.body.appendChild(root);
  const coinEl=root.querySelector('.zm-coins'); if(coinEl) coinEl.textContent=coins;
  H={
    opts, root, cmap:charMap(opts), P:loadP(), sfx:makeSfx(opts.sfxOn),
    portraits:new Map(), bakeScene:null, bakeCam:null, ready:false, baking:false,
    level:'easy', st:null, who:new Array(64).fill(null), hist:[],
    sel:-1, legal:[], last:null, hint:null, icons:false,
    t0:0, paid:false, over:false, thinking:false, aiTimer:0,
    coral0:{}, deep0:{}, flipped:false, ckPath:[], pendingGame:null
  };
  H.board=savedBoard(H.P);
  H.game=savedGame(H.P);
  bind();
  markBoard();
  markGame();
  markMode();
  syncCoins();
  assignTeams();
  hook();
  startBake();
}

function bind(){
  const r=H.root;
  r.querySelector('.zm-back').onclick=()=>{ H.sfx.click(); onBack(); };
  r.querySelector('.zm-snd').onclick=()=>{
    H.sfx.unlock();
    if(H.opts.S){ H.opts.S.music=H.opts.S.music===false; H.opts.save&&H.opts.save(); }
    r.querySelector('.zm-snd').textContent=(H.opts.sfxOn?H.opts.sfxOn():H.opts.S?.music!==false)?'🔊':'🔇';
    H.sfx.click();
  };
  r.querySelectorAll('.rc-mode').forEach(b=>b.onclick=()=>{ H.sfx.click(); requestLevel(b.dataset.lv); });
  r.querySelectorAll('.rc-gstyle [data-game]').forEach(b=>b.onclick=()=>{ H.sfx.click(); requestGame(b.dataset.game); });
  r.querySelectorAll('.rc-bstyle [data-board]').forEach(b=>b.onclick=()=>{ H.sfx.click(); setBoard(b.dataset.board); });
  r.querySelectorAll('.rc-tools [data-act]').forEach(b=>b.onclick=()=>{
    const a=b.dataset.act;
    if(a==='hint'){ H.sfx.click(); doHint(); }
    else if(a==='undo'){ H.sfx.click(); doUndo(); }
    else if(a==='new'){ H.sfx.click(); requestNew(); }
    else if(a==='icons'){ H.sfx.click(); toggleIcons(); }
    else if(a==='guide'){ H.sfx.click(); openGuide(); }
  });
  r.addEventListener('pointerdown', ()=>H.sfx.unlock(), { once:true });
  H.onVis=onVisibility;
  document.addEventListener('visibilitychange', H.onVis);
}

function hook(){
  window.__reefChess = {
    get H(){ return H; },
    ready:()=>!!(H&&H.ready),
    setLevel:lv=>{ if(H){ H.level=LEVELS.includes(lv)?lv:H.level; if(H.ready) newGame(true); markMode(); } },
    newGame:()=>H&&newGame(true),
    selectSq:s=>H&&onTap(s|0),
    openGuide,
    setBoard:b=>setBoard(b),
    closeGuide:()=>H&&hideModal(H.root),
    posePearls:()=>{
      if(!H||!H.ready) return;
      clearTimeout(H.aiTimer); H.thinking=false;
      newGame(true);
      quietPlay(12,28); // e2-e4
      quietPlay(52,36); // e7-e5
      H.sel=5; // bishop f1 — a diagonal of seafoam pearls
      H.legal=legalMoves(H.st).filter(m=>m.from===5);
      H.hint=null;
      render();
    },
    playLan:(a,b)=>{ if(!H||!H.st) return false; const m=findMove(H.st, a|0, b|0); if(!m) return false; playMove(m); return true; },
    setGame:g=>H&&requestGame(g),
    game:()=>H&&H.game,
    ckPlayPath:(from,path)=>{ if(!H||H.game!=='checkers') return false; const m=ckMoves(H.st).find(x=>x.from===from&&x.path.length===path.length&&x.path.every((q,i)=>q===path[i])); if(!m) return false; playMove(m); return true; },
    ckPose:rows=>{ // test/screenshot helper: put a checkers position on the board (rows: rank 8 first; w W b B .)
      if(!H||!H.ready||H.game!=='checkers') return false;
      clearTimeout(H.aiTimer); H.thinking=false; newGame(true);
      const ids=ckIds(), used={ [W]:0, [B]:0 };
      H.st.b.fill(0); H.who=new Array(64).fill(null);
      rows.forEach((row,i)=>{ const r=7-i; for(let f=0;f<8;f++){ const c=row[f], sq=r*8+f; if(!c||!'wWbB'.includes(c)) continue;
        const side=(c==='w'||c==='W')?W:B, king=(c==='W'||c==='B'); H.st.b[sq]=side*(king?2:1); H.who[sq]={ id:ids[side][used[side]++%12], typ:P, side, king }; } });
      H.st.stm=W; H.st.quiet=0; H.hist=[]; H.sel=-1; ckReset(); H.last=null; H.hint=null; render(); return true;
    },
    ckMax:lv=>ckMaxPay(lv),
    payPreview:()=>H&&previewPay(false),
    activeMs:()=>H&&activeMs(),
    sessionLevel:()=>H&&H.sessLevel
  };
}

function startBake(){
  H.baking=true;
  const ids=[];
  const add=id=>{ if(id&&!ids.includes(id)) ids.push(id); };
  Object.values(H.coral0).forEach(add);
  Object.values(H.deep0).forEach(add);
  H.bakeQ=ids;
  const tick=()=>{
    if(!H) return;
    let n=0;
    while(n<2 && H.bakeQ.length){ bakeOne(H.bakeQ.shift()); n++; }
    setStatus(`Gathering the reef friends… ${ids.length-H.bakeQ.length}/${ids.length}`);
    if(H.bakeQ.length){ requestAnimationFrame(tick); return; }
    H.baking=false; H.ready=true; newGame(true);
  };
  requestAnimationFrame(tick);
}

function closeReefChess(){
  if(!H) return;
  clearTimeout(H.aiTimer);
  if(H.onVis) document.removeEventListener('visibilitychange', H.onVis);
  try{ delete window.__reefChess; }catch(e){}
  H.root.remove();
  H=null;
}

function exitToLobby(){
  const cb=H&&H.opts&&H.opts.onExit;
  closeReefChess();
  if(cb) try{ cb(); }catch(e){}
}

/* ================= game lifecycle ================= */
function isBot(){ return H.level!=='2p'; }
function sessionIsBot(){ return (H.sessLevel||H.level)!=='2p'; }
function nowMs(){ return (typeof performance!=='undefined'&&performance.now)?performance.now():Date.now(); }
function tabVisible(){ return typeof document==='undefined' || document.visibilityState!=='hidden'; }

/* ---- active-play clock: time counts only while the tab is visible, and only within
   RC_ACTIVE_GAP_MS after the last HUMAN move (each gap between moves is capped). No move yet = no time. ---- */
function actFlush(){
  if(!H) return;
  const now=nowMs();
  if(H.actAnchor!=null && H.actVis){
    const end=Math.min(now, H.actAnchor+RC_ACTIVE_GAP_MS);
    if(end>H.actTick) H.actMs+=end-H.actTick;
  }
  H.actTick=now;
}
function actHumanMove(){
  if(!H) return;
  actFlush();
  H.actAnchor=nowMs(); H.actTick=H.actAnchor;
}
function activeMs(){ actFlush(); return H.actMs||0; }
function onVisibility(){ if(!H) return; actFlush(); H.actVis=tabVisible(); H.actTick=nowMs(); }

function newGame(skipPay){
  if(!H) return;
  clearTimeout(H.aiTimer);
  H.pendingLevel=null;
  hideModal(H.root);
  H.who=new Array(64).fill(null);
  if(H.game==='checkers'){
    H.st=ckFresh();
    const ids=ckIds(), used={ [W]:0, [B]:0 };
    for(let s=0;s<64;s++){ const p=H.st.b[s]; if(!p) continue; const side=p>0?W:B; H.who[s]={ id:ids[side][used[side]++], typ:P, side, king:false }; }
  } else {
    H.st=fresh();
    for(const [sq,typ] of CORAL_SLOTS) H.who[sq]={ id:H.coral0[sq], typ, side:W };
    for(const [sq,typ] of DEEP_SLOTS) H.who[sq]={ id:H.deep0[sq], typ, side:B };
  }
  H.hist=[]; H.sel=-1; H.legal=[]; ckReset(); H.last=null; H.hint=null;
  H.t0=Date.now(); H.paid=false; H.over=false; H.thinking=false;
  H.sessLevel=H.level;            // the mode this session STARTED in; pay always uses it (2P sessions never pay)
  H.actMs=0; H.actAnchor=null; H.actTick=nowMs(); H.actVis=tabVisible(); // active-play clock
  H.flipped=false;
  H.P.plays=(H.P.plays|0)+1; saveP();
  markMode();
  render();
  setStatus(statusText());
}

function requestLevel(lv){
  if(!LEVELS.includes(lv)) return;
  if(lv===H.level && !H.over && H.hist.length===0){ markMode(); return; }
  if(H.hist.length && !H.over && !H.paid){
    showModal(H.root, `<div class="zm-card"><div class="zm-ribbon">SWITCH MODE?</div>
      <p>Start a new ${lv==='2p'?'pass & play':'bot'} game? This game will be scored as a leave.</p>
      <div class="zm-btns"><button class="zm-btn yellow big" data-act="ok">SWITCH</button><button class="zm-btn blue" data-act="no">KEEP PLAYING</button></div></div>`,
      { ok:()=>{ hideModal(H.root); settle('leave'); H.pendingLevel=lv; }, no:()=>hideModal(H.root) });
    return;
  }
  H.level=lv; markMode(); newGame(true);
}

function requestNew(){
  if(H.hist.length && !H.over && !H.paid){ settle('leave'); return; }
  newGame(true);
}

function onBack(){
  if(H.baking){ exitToLobby(); return; }
  if(!H.paid && H.st && (H.hist.length || H.over)){
    settle('leave', !H.over, true);
    return;
  }
  if(H.over){ exitToLobby(); return; }
  exitToLobby();
}

function markMode(){
  H.root.querySelectorAll('.rc-mode').forEach(b=>b.classList.toggle('on', b.dataset.lv===H.level));
  const bv=H.root.querySelector('.zm-bv');
  if(bv) bv.textContent=H.level==='2p'?'2P':H.level.toUpperCase();
}

function syncCoins(){
  const el=H.root.querySelector('.zm-coins');
  if(el && H.opts.S) el.textContent=H.opts.S.coins|0;
}

function setStatus(t, cls){
  const el=H.root.querySelector('#rcStatus');
  if(!el) return;
  el.textContent=t;
  el.className='rc-status'+(cls?(' '+cls):'');
}

/* one result shape for both games: 'mate' = somebody won (checkers: the side to move has no pieces or no moves), 'draw'/'stalemate' = a draw */
function gOutcome(){
  if(H.game==='checkers'){ const r=ckOutcome(H.st); return r==='win'?'mate':r; }
  return outcome(H.st);
}
function gWinner(res){
  if(H.game==='checkers') return res==='mate'?ckWinner(H.st,'win'):0;
  return winnerOf(H.st, res);
}
function statusText(){
  if(!H.st) return '';
  if(H.thinking) return 'Team Deep Sea is thinking…';
  if(H.game==='checkers') return ckStatus();
  const res=gOutcome();
  if(res==='mate'){
    const w=gWinner(res);
    return w===W ? 'Checkmate! Team Coral Reef wins!' : 'Checkmate! Team Deep Sea wins!';
  }
  if(res==='stalemate' || res==='draw') return res==='draw' ? 'Draw — 50-move rule.' : 'Stalemate — it\'s a draw!';
  const turn=H.st.stm===W?'Team Coral Reef':'Team Deep Sea';
  if(inCheck(H.st)) return H.st.stm===W ? 'Your king is in check!' : `${turn} is in check!`;
  return `${turn} to move`;
}

function currentFlip(){
  return H.level==='2p' && H.st && H.st.stm===B;
}

/* ================= render ================= */
function render(){
  const board=H.root.querySelector('#rcBoard');
  if(!board) return;
  H.flipped=currentFlip();
  const order=[];
  if(H.flipped){ for(let r=0;r<8;r++) for(let f=7;f>=0;f--) order.push(sqOf(f,r)); }
  else { for(let r=7;r>=0;r--) for(let f=0;f<8;f++) order.push(sqOf(f,r)); }
  const ck=H.game==='checkers', ckv=ck?ckViewInfo():null;
  const legalTo=new Map();
  if(ck){ for(const [q,v] of ckv.next) legalTo.set(q, v); }
  else for(const m of H.legal) legalTo.set(m.to, m);
  let html='';
  for(const s of order){
    const dark=(fileOf(s)+rankOf(s))%2===0;
    const who=ck?ckv.who[s]:H.who[s];
    const isLast=H.last && (s===H.last.from || s===H.last.to);
    const isHint=H.hint && (s===H.hint.from || s===H.hint.to || (H.hint.path && H.hint.path.includes(s)));
    const cls=['rc-sq', dark?'dark':'', s===(ck?ckv.cur:H.sel)?'sel':'', isLast?'last':'', isHint?'hint':'', ck&&ckv.must.has(s)?'must':'', ck&&ckv.victims.has(s)?'victim':'', ck&&ckv.jumped.has(s)?'jumped':''].filter(Boolean).join(' ');
    const mv=legalTo.get(s);
    let marks='';
    if(mv){
      if(mv.cap || (mv.flags&F_EP)) marks+='<i class="rc-cap"></i>';
      else marks+='<i class="rc-pearl"></i>';
    }
    let piece='';
    if(who){
      const typ=who.typ, side=who.side;
      const url=pieceUrl(who.id, side);
      const gl=ck?(who.king?(side===W?'♔':'♚'):(side===W?'○':'●')):(GLYPH[typ]?.[side]||'');
      const kc=ck&&who.king?'<i class="rc-crown">♛</i>':'', pc='rc-piece'+(kc?' rc-king':'');
      piece=H.board==='2d'
        ? `<span class="${pc}">${figHtml(typ, side)}${kc}<i class="rc-glyph">${gl}</i></span>`
        : `<span class="${pc}">${url?`<img alt="" src="${url}">`:''}${kc}<i class="rc-glyph">${gl}</i></span>`;
    }
    html+=`<button type="button" class="${cls}" data-sq="${s}" aria-label="${alg(s)}">${marks}${piece}</button>`;
  }
  board.innerHTML=html;
  board.querySelectorAll('.rc-sq').forEach(b=>b.onclick=()=>onTap(+b.dataset.sq));
  const files=H.flipped?'hgfedcba':'abcdefgh';
  H.root.querySelector('#rcFiles').innerHTML=[...files].map(ch=>`<span>${ch}</span>`).join('');
  const ranks=H.flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1];
  H.root.querySelector('#rcRanks').innerHTML=ranks.map(n=>`<span>${n}</span>`).join('');
  renderBenches();
  setStatus(statusText(), H.over?(gWinner(gOutcome())===W?'win':''):(ck?(ckv.mustNow?'warn':''):(inCheck(H.st)?'warn':'')));
}

function renderBenches(){
  if(H.game==='checkers') return ckBenches();
  const coral=[], deep=[];
  for(const rec of H.hist){
    const cap=rec.m.cap;
    if(!cap) continue;
    const typ=Math.abs(cap), side=cap>0?W:B;
    const id=rec.capturedId;
    const url=H.board==='2d'?FIG2D[side===W?'white':'black'][FIG_KEY[typ]||'pawn']:(id?pieceUrl(id, side):'');
    const tag=`<img alt="${NAMES[typ]||''}" src="${url}">`;
    if(side===W) coral.push(tag); else deep.push(tag);
  }
  H.root.querySelector('#rcCapDeep').innerHTML=`<b>⚓ Deep taken</b>${deep.join('')}`;
  H.root.querySelector('#rcCapCoral').innerHTML=`<b>🪸 Coral taken</b>${coral.join('')}`;
}

/* ================= moves ================= */
function onTap(sq){
  if(!H||!H.ready||H.over||H.thinking||H.baking) return;
  if(isBot() && H.st.stm!==W) return;
  if(H.game==='checkers') return ckTap(sq);
  const piece=H.st.b[sq];
  if(H.sel>=0){
    const m=H.legal.find(x=>x.to===sq);
    if(m){ playMove(m); return; }
    if(sq===H.sel){ H.sel=-1; H.legal=[]; render(); return; }
  }
  if(piece && (piece>0?W:B)===H.st.stm){
    H.sel=sq;
    H.legal=legalMoves(H.st).filter(m=>m.from===sq);
    H.hint=null;
    H.sfx.click();
    render();
    return;
  }
  H.sel=-1; H.legal=[]; render();
}

function applyWho(m){
  const mover=H.who[m.from];
  let capturedId=null;
  if(m.flags&F_EP){
    const cs=m.to+(mover.side===W? -8:8);
    capturedId=H.who[cs]&&H.who[cs].id;
    H.who[cs]=null;
  } else if(H.who[m.to]){
    capturedId=H.who[m.to].id;
  }
  H.who[m.to]=mover?{ ...mover, typ:(m.flags&F_PROMO)?QUEEN:mover.typ }:null;
  H.who[m.from]=null;
  if(m.flags&F_CK){
    const rf=mover.side===W?7:63, rt=mover.side===W?5:61;
    H.who[rt]=H.who[rf]; H.who[rf]=null;
  } else if(m.flags&F_CQ){
    const rf=mover.side===W?0:56, rt=mover.side===W?3:59;
    H.who[rt]=H.who[rf]; H.who[rf]=null;
  }
  return capturedId;
}

function revertWho(rec){
  H.who=rec.whoBefore.map(p=>p?{...p}:null);
}

function snapshotWho(){ return H.who.map(p=>p?{...p}:null); }

function quietPlay(from,to){
  const m=findMove(H.st, from, to);
  if(!m) return false;
  const whoBefore=snapshotWho();
  const u=makeMove(H.st, m);
  const capturedId=applyWho(m);
  H.hist.push({ m, u, whoBefore, capturedId, side:-H.st.stm });
  H.last={ from:m.from, to:m.to };
  return true;
}

function playMove(m){
  if(H.game==='checkers') return ckPlay(m);
  const whoBefore=snapshotWho();
  const u=makeMove(H.st, m);
  const capturedId=applyWho(m);
  H.hist.push({ m, u, whoBefore, capturedId, side:-H.st.stm });
  if(-H.st.stm===W) actHumanMove();   // only the human's (Team Coral) moves refresh the active-play clock
  H.sel=-1; H.legal=[]; H.last={ from:m.from, to:m.to }; H.hint=null;
  if(m.cap || (m.flags&F_EP)) H.sfx.pop();
  else if(m.flags&(F_CK|F_CQ)) H.sfx.whoosh();
  else if(m.flags&F_PROMO) H.sfx.star(2);
  else H.sfx.ding(H.hist.length);
  render();
  const res=gOutcome();
  if(res){ endGame(res); return; }
  if(isBot() && H.st.stm===B){
    H.thinking=true; setStatus(statusText());
    H.aiTimer=setTimeout(runAi, AI_PAUSE);
  } else if(H.level==='2p'){
    toast(H.root, H.st.stm===W?"Team Coral Reef's turn — pass the device!":"Team Deep Sea's turn — pass the device!", 1600);
  }
}

function runAi(){
  if(!H||H.over) return;
  const m=H.game==='checkers'?ckPickAi(H.st, H.level):pickAi(H.st, H.level);
  H.thinking=false;
  if(!m){ endGame(gOutcome()||'stalemate'); return; }
  playMove(m);
}

function endGame(res){
  H.over=true; H.thinking=false; H.sel=-1; H.legal=[];
  render();
  const won=res==='mate' && gWinner(res)===W;
  const lost=res==='mate' && gWinner(res)===B;
  if(won){ H.sfx.win(); confetti(H.root, 40); H.P.wins=(H.P.wins|0)+1; saveP(); }
  else if(lost) H.sfx.soft();
  else H.sfx.ding(3);
  settle('end', false);
}

function playerCaptureSum(){
  let sum=0;
  for(const rec of H.hist){
    if(rec.side!==W) continue;
    if(rec.m.cap) sum+=capValue(rec.m.cap, RC_CAP_VALUE);
  }
  return sum;
}

function previewPay(won){
  if(H.game==='checkers'){
    let caps=0, kings=0;
    for(const rec of H.hist){ if(rec.side!==W) continue; caps+=rec.m.caps.length; if(rec.m.crown) kings++; }
    return ckPay({ versus:sessionIsBot()?'bot':'2p', minutes:reefMinutes(activeMs()), captures:caps, kings,
      won:!!won && sessionIsBot(), level:H.sessLevel||H.level });
  }
  return reefPay({
    versus:sessionIsBot()?'bot':'2p',
    minutes:reefMinutes(activeMs()),
    captureSum:playerCaptureSum(),
    won:!!won && sessionIsBot(),
    level:H.sessLevel||H.level
  });
}

function settle(reason, stayForModal, fromBack){
  if(!H || H.paid){
    if(fromBack) showPayModal(previewPay(false), reason, true);
    return;
  }
  const res=gOutcome();
  const won=res==='mate' && gWinner(res)===W;
  // mid-game leave never includes a win bonus; a finished game pays the win only if Coral won
  const pay=previewPay(reason==='end' && won);
  H.paid=true;
  let earned=0, win=null;
  if(pay.total>0 || pay.countsWin){
    ({ earned, win }=creditStarfish(H.opts, pay.total, pay.countsWin));
    pay.earned=earned;
  } else {
    pay.earned=0;
  }
  pay.winInfo=win;
  syncCoins();
  showPayModal(pay, reason, fromBack);
}

function showPayModal(pay, reason, fromBack){
  const res=gOutcome();
  const won=res==='mate' && gWinner(res)===W;
  const lost=res==='mate' && gWinner(res)===B;
  const draw=res==='stalemate'||res==='draw';
  const leave=reason==='leave' && !H.over;
  let ribbon='GAME OVER', cls='';
  if(leave) ribbon='SEE YOU LATER!';
  else if(won) ribbon='TEAM CORAL WINS!';
  else if(lost){ ribbon='TEAM DEEP SEA WINS'; cls='pink'; }
  else if(draw) ribbon="IT'S A DRAW!";
  const lines=sessionIsBot()?(H.game==='checkers'?[
    ['⏱ Time played', pay.time],
    ['🍴 Jumps', pay.captures],
    ['👑 Kings made', pay.kings],
    ['★ Win bonus', pay.win]
  ]:[
    ['⏱ Time played', pay.time],
    ['🍴 Captures', pay.captures],
    ['★ Win bonus', pay.win]
  ]):[];
  const farmNote=sessionIsBot()?'':`<p>Pass &amp; play doesn't earn starfish — try a bot game!</p>`;
  const mins=reefMinutes(activeMs());
  const sub=leave&&sessionIsBot()?`You played ${mins} full minute${mins===1?'':'s'}.`:''; // 2P: no minutes line (it would suggest pay)
  showModal(H.root, `<div class="zm-card rc-pay"><div class="zm-ribbon ${cls}">${ribbon}</div>
    ${sub?`<p>${esc(sub)}</p>`:''}
    ${sessionIsBot()?payHtml(lines, (pay.earned!=null?pay.earned:pay.total)|0):farmNote}
    ${sessionIsBot()?chestHtml(pay.countsWin, pay.winInfo, 'Win on Medium or Pro to count toward a chest.'):''}
    <div class="zm-btns">
      ${fromBack||leave?`<button class="zm-btn blue big" data-act="lobby">◀ LOBBY</button><button class="zm-btn yellow" data-act="again">PLAY AGAIN</button>`
        :`<button class="zm-btn yellow big" data-act="again">PLAY AGAIN</button><button class="zm-btn blue" data-act="lobby">◀ LOBBY</button>`}
    </div></div>`, {
    again:()=>{ H.sfx.click(); hideModal(H.root); if(H.pendingLevel){ H.level=H.pendingLevel; H.pendingLevel=null; markMode(); } if(H.pendingGame) applyGame(H.pendingGame); newGame(true); },
    lobby:()=>{ H.sfx.click(); exitToLobby(); }
  });
}

function doHint(){
  if(!H.ready||H.over||H.thinking) return;
  const lv=H.level==='pro'?'pro':'medium', ck=H.game==='checkers';
  const m=ck?ckPickAi(H.st, lv):pickAi(H.st, lv);
  if(!m){ toast(H.root, 'No moves left!', 1200); return; }
  H.hint={ from:m.from, to:m.to };
  if(ck){ H.hint.path=m.path; H.sel=-1; H.ckPath=[]; }
  toast(H.root, ck?`Coach hint: ${[m.from,...m.path].map(ckAlg).join(' → ')}${m.jump?' (jump!)':''}`:`Coach hint: ${alg(m.from)} → ${alg(m.to)}`, 1800);
  render();
}

function doUndo(){
  if(!H.ready||H.thinking) return;
  if(H.over && H.paid){
    toast(H.root, 'This game is already scored.', 1400);
    return;
  }
  if(!H.hist.length){ toast(H.root, 'Nothing to undo.', 1000); return; }
  const pop=()=>{
    const rec=H.hist.pop();
    if(!rec) return;
    if(H.game==='checkers') ckUnmake(H.st, rec.u); else unmakeMove(H.st, rec.u);
    revertWho(rec);
  };
  pop();
  if(isBot() && H.hist.length && H.st.stm===B) pop(); // undo the bot reply too, back to the player's turn
  H.over=false; H.paid=false; H.sel=-1; H.legal=[]; ckReset(); H.hint=null;
  const last=H.hist[H.hist.length-1];
  H.last=last?{ from:last.m.from, to:last.m.to }:null;
  hideModal(H.root);
  render();
}

/* board style: '2d' = Zharacters chess-piece characters, black & white (default since Dec 10), '3d' = reef-friend token portraits.
   A saved style counts only if the kid tapped the toggle (boardPick=1). Saves from before the flag existed are
   treated as unpicked and get the new default, because the old code stored board:'3d' even when nobody chose it. */
function savedBoard(Pp){
  if(Pp && Pp.boardPick===1 && (Pp.board==='2d'||Pp.board==='3d')) return Pp.board;
  return '2d';
}
function setBoard(b){
  if(!H) return;
  H.board=b==='2d'?'2d':'3d';
  H.P.board=H.board; H.P.boardPick=1; saveP();
  markBoard();
  if(H.ready) render();
}
function markBoard(){
  H.root.classList.toggle('rc-2d', H.board==='2d');
  H.root.querySelectorAll('.rc-bstyle [data-board]').forEach(b=>b.classList.toggle('on', b.dataset.board===H.board));
}
const FIG_KEY = { [P]:'pawn', [N]:'knight', [BISHOP]:'bishop', [ROOK]:'rook', [QUEEN]:'queen', [KING]:'king' };
function figHtml(typ, side){
  const k=FIG_KEY[typ]||'pawn', set=side===W?'white':'black';
  return `<i class="rc-base ${set}"></i><img class="rc-fig" alt="" src="${FIG2D[set][k]}" style="--fh:${FIG2D_H[k]};--fa:${FIG2D_A[k]}">`;
}

function toggleIcons(){
  H.icons=!H.icons;
  H.root.classList.toggle('rc-icons', H.icons);
}

function openGuide(){
  if(H.game==='checkers') return ckGuide();
  const typOrder=[[KING,'king'],[QUEEN,'queen'],[ROOK,'rook'],[BISHOP,'bishop'],[N,'knight'],[P,'pawn']];
  const findId=(map, typ)=>{
    const slots=map===H.coral0?CORAL_SLOTS:DEEP_SLOTS;
    const hit=slots.find(([,t])=>t===typ);
    return hit?map[hit[0]]:null;
  };
  const valOf=t=>t===P?RC_CAP_PAWN:t===N?RC_CAP_KNIGHT:t===BISHOP?RC_CAP_BISHOP:t===ROOK?RC_CAP_ROOK:t===QUEEN?RC_CAP_QUEEN:0;
  let rows='';
  for(const [typ,key] of typOrder){
    const cid=findId(H.coral0, typ), did=findId(H.deep0, typ);
    const cn=firstName(H.cmap[cid]||{name:'Friend'});
    const dn=firstName(H.cmap[did]||{name:'Friend'});
    let cu=cid?pieceUrl(cid,W):'', du=did?pieceUrl(did,B):'';
    if(H.board==='2d'){ cu=FIG2D.white[key]; du=FIG2D.black[key]; }
    const pts=valOf(typ);
    const ptsLine=typ===KING?'Keep this friend safe!':`Capture value: ${pts} starfish`;
    rows+=`<div class="rc-g-row">
      <div class="rc-g-pics">${cu?`<img alt="${esc(cn)}" src="${cu}">`:''}${du?`<img alt="${esc(dn)}" src="${du}">`:''}</div>
      <div><h3>${GLYPH[typ][W]} ${key[0].toUpperCase()+key.slice(1)}</h3>
        <div class="rc-g-val">${H.board==='2d'?esc(FIG_NAME[key]):`${esc(cn)} · ${esc(dn)}`} · ${ptsLine}</div>
        <p>${GUIDE_TEXT[key]}</p>
      </div></div>`;
  }
  showModal(H.root, `<div class="zm-card rc-guide"><h2>CRITTER GUIDE</h2>
    <p style="text-align:center;margin:0 0 6px">Team Coral Reef vs Team Deep Sea</p>
    <div class="rc-g-list">${rows}</div>
    <div class="zm-btns"><button class="zm-btn yellow big" data-act="ok">GOT IT</button></div></div>`,
    { ok:()=>hideModal(H.root) });
}

/* ================= REEF CHECKERS =================
   Same board, frame, layout, bots (Easy/Medium/Pro/2P), hint, undo, pearls, 2D/3D styles and active-play pay clock as chess.
   Rules + bot: chess/checkers.js (pure). Pay proposal: chess/checkers-rewards.js. Chess code paths are untouched when H.game==='chess'.
   A turn is a whole jump chain: tap the friend, tap each landing pearl in turn (the half-finished jump is shown on the board). */
function savedGame(Pp){ return (Pp && Pp.gamePick===1 && Pp.game==='checkers') ? 'checkers' : 'chess'; }
function ckReset(){ if(H) H.ckPath=[]; }
function ckIds(){
  const take=(slots,map)=>slots.map(([sq])=>map[sq]).filter(Boolean);
  return { [W]:take(CORAL_SLOTS,H.coral0).slice(0,12), [B]:take(DEEP_SLOTS,H.deep0).slice(0,12) };
}
function markGame(){
  const ck=H.game==='checkers';
  H.root.classList.toggle('rc-ck', ck);
  H.root.querySelectorAll('.rc-gstyle [data-game]').forEach(b=>b.classList.toggle('on', b.dataset.game===H.game));
  const t=H.root.querySelector('.rc-title'); if(t) t.textContent=ck?'REEF CHECKERS':'REEF CHESS';
  const bd=H.root.querySelector('#rcBoard'); if(bd) bd.setAttribute('aria-label', ck?'Checkers board':'Chess board');
  const ic=H.root.querySelector('[data-act=icons]'); if(ic) ic.textContent=ck?'● ICONS':'♞ ICONS';
}
function applyGame(g){
  H.game=g==='checkers'?'checkers':'chess'; H.pendingGame=null;
  H.P.game=H.game; H.P.gamePick=1; saveP();   // explicit pick, like boardPick
  markGame();
}
function requestGame(g){
  if(!H||(g!=='chess'&&g!=='checkers')) return;
  if(g===H.game && !H.pendingGame) return;
  if(H.hist.length && !H.over && !H.paid){
    showModal(H.root, `<div class="zm-card"><div class="zm-ribbon">SWITCH GAME?</div>
      <p>Start a new ${g==='checkers'?'Checkers':'Chess'} game? This game will be scored as a leave.</p>
      <div class="zm-btns"><button class="zm-btn yellow big" data-act="ok">SWITCH</button><button class="zm-btn blue" data-act="no">KEEP PLAYING</button></div></div>`,
      { ok:()=>{ hideModal(H.root); settle('leave'); H.pendingGame=g; }, no:()=>hideModal(H.root) });   // settles in the game it was played in; the switch happens on PLAY AGAIN
    return;
  }
  clearTimeout(H.aiTimer); H.thinking=false;
  applyGame(g); newGame(true);
}
function ckViewInfo(){
  const all=ckMoves(H.st), k=H.ckPath.length;
  const humanTurn=!H.over && !H.thinking && !H.baking && !(isBot() && H.st.stm!==W);
  const mustNow=humanTurn && all.length>0 && all[0].jump;
  const must=new Set(); if(mustNow && H.sel<0) for(const m of all) must.add(m.from);
  const next=new Map(), victims=new Set(), jumped=new Set();
  let who=H.who, cur=H.sel;
  if(humanTurn && H.sel>=0){
    const cands=all.filter(m=>m.from===H.sel && H.ckPath.every((q,i)=>m.path[i]===q));
    for(const m of cands) if(m.path.length>k){ next.set(m.path[k], { cap:m.jump, flags:0 }); if(m.jump) victims.add(m.caps[k]); }
    if(k && cands.length){   // show the half-finished jump: the friend stands on its last landing, jumped friends are gone
      who=H.who.slice(); const mover=who[H.sel]; who[H.sel]=null;
      for(let i=0;i<k;i++) jumped.add(cands[0].caps[i]);   // jumped friends stay on the board (marked) until the chain ends
      cur=H.ckPath[k-1]; who[cur]=mover;
    }
  }
  return { who, next, victims, must, cur, mustNow, jumped };
}
function ckTap(sq){
  const all=ckMoves(H.st), must=all.length>0 && all[0].jump;
  if(H.sel>=0){
    const k=H.ckPath.length;
    const cands=all.filter(m=>m.from===H.sel && H.ckPath.every((q,i)=>m.path[i]===q));
    const next=cands.filter(m=>m.path[k]===sq);
    if(next.length){
      H.ckPath.push(sq);
      const full=next.find(m=>m.path.length===H.ckPath.length);
      if(full){ playMove(full); return; }
      H.sfx.pop(); render(); return;
    }
    if(k>0){ H.ckPath=[]; H.sel=-1; render(); return; }   // tapped away mid-chain: put the friend back
    if(sq===H.sel){ H.sel=-1; render(); return; }
  }
  const p=H.st.b[sq];
  if(p && (p>0?W:B)===H.st.stm){
    if(!all.some(m=>m.from===sq)){
      toast(H.root, must?'You must jump! Tap a glowing friend.':'That friend has no move.', 1600);
      H.sel=-1; render(); return;
    }
    H.sel=sq; H.ckPath=[]; H.hint=null; H.sfx.click(); render(); return;
  }
  H.sel=-1; H.ckPath=[]; render();
}
function ckPlay(m){
  const whoBefore=snapshotWho();
  const mover=H.who[m.from];
  const capList=m.caps.map(q=>H.who[q]).filter(Boolean).map(w=>({ ...w }));
  const u=ckMake(H.st, m);
  for(const q of m.caps) H.who[q]=null;
  H.who[m.from]=null;
  H.who[m.to]={ ...mover, king:!!(mover.king||m.crown) };
  H.hist.push({ m, u, whoBefore, capList, side:-H.st.stm });
  if(-H.st.stm===W) actHumanMove();   // only the human's (Team Coral) moves refresh the active-play clock
  H.sel=-1; H.legal=[]; H.ckPath=[]; H.last={ from:m.from, to:m.to }; H.hint=null;
  if(m.caps.length) H.sfx.pop(); else H.sfx.ding(H.hist.length);
  if(m.crown) H.sfx.star(2);
  render();
  const res=gOutcome();
  if(res){ endGame(res); return; }
  if(isBot() && H.st.stm===B){
    H.thinking=true; setStatus(statusText());
    H.aiTimer=setTimeout(runAi, AI_PAUSE);
  } else if(H.level==='2p'){
    toast(H.root, H.st.stm===W?"Team Coral Reef's turn — pass the device!":"Team Deep Sea's turn — pass the device!", 1600);
  }
}
function ckStatus(){
  const res=ckOutcome(H.st);
  if(res==='win') return ckWinner(H.st,res)===W ? 'Team Coral Reef wins!' : 'Team Deep Sea wins!';
  if(res==='draw') return `Draw — ${CK_DRAW_PLIES/2} moves each with no jump!`;
  const turn=H.st.stm===W?'Team Coral Reef':'Team Deep Sea';
  const all=ckMoves(H.st), must=all.length>0 && all[0].jump;
  const mine=!(isBot() && H.st.stm!==W);
  if(H.sel>=0 && H.ckPath.length) return 'Keep jumping!';
  if(must) return mine?(isBot()?'You must jump! Tap a glowing friend.':`${turn} must jump!`):`${turn} must jump`;
  return `${turn} to move`;
}
function ckBenches(){
  const coral=[], deep=[];
  for(const rec of H.hist) for(const w of (rec.capList||[])){
    const url=H.board==='2d'?FIG2D[w.side===W?'white':'black'].pawn:pieceUrl(w.id, w.side);
    (w.side===W?coral:deep).push(`<img alt="" src="${url}">`);
  }
  H.root.querySelector('#rcCapDeep').innerHTML=`<b>⚓ Deep taken</b>${deep.join('')}`;
  H.root.querySelector('#rcCapCoral').innerHTML=`<b>🪸 Coral taken</b>${coral.join('')}`;
}
function ckGuide(){
  const img=side=>{ const id=ckIds()[side][0], u=H.board==='2d'?FIG2D[side===W?'white':'black'].pawn:pieceUrl(id, side); return u?`<img alt="" src="${u}">`:''; };
  const pics=[img(W), img(W)+img(B), img(W), '<b style="font-size:26px">👑</b>', '<b style="font-size:26px">🏆</b>'];
  let rows=CK_GUIDE.map(([h,t],i)=>`<div class="rc-g-row"><div class="rc-g-pics">${pics[i]}</div><div><h3>${esc(h)}</h3><p>${esc(t)}</p></div></div>`).join('');
  rows+=`<div class="rc-g-row"><div class="rc-g-pics"><b style="font-size:26px">★</b></div><div><h3>Starfish</h3><p>Bot games only: +${CK_CAP_PIECE} per friend you jump, +${CK_KING_BONUS} per king (up to ${CK_KING_CAP}), +${CK_TIME_PER_MIN} per minute of play (up to ${CK_TIME_CAP}), and a win bonus: Easy ${CK_WIN_EASY}, Medium ${CK_WIN_MEDIUM}, Pro ${CK_WIN_PRO}.</p></div></div>`;
  showModal(H.root, `<div class="zm-card rc-guide"><h2>CHECKERS GUIDE</h2>
    <p style="text-align:center;margin:0 0 6px">Team Coral Reef vs Team Deep Sea</p>
    <div class="rc-g-list">${rows}</div>
    <div class="zm-btns"><button class="zm-btn yellow big" data-act="ok">GOT IT</button></div></div>`,
    { ok:()=>hideModal(H.root) });
}

export function closeReefChessPublic(){ if(H) closeReefChess(); }
