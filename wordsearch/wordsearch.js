/* ZKIDZ WORD REEF — word search mini-game (sample). Built on the mini/ kit like Reef Chess / Last Ball.
 *   openWordReef({ ECO, S, save, artUrl, chars, kit, sfxOn, onWin, onExit });
 * Boards: engine.js (seeded, every word placed exactly once, kid-safe filler). Words: words.js. Pay: rewards.js (PROPOSED).
 * Own save key: zkidz_wordreef_v1. No leaderboard. */
import { INK, esc, injectCss, loadSave, writeSave, makeSfx, creditStarfish, payHtml, chestHtml, showModal, hideModal, toast, confetti, charMap, artSrc } from '../mini/mini.js?v=20261124-3';
import { LEVELS, LEVEL_LIST, generate, buildPool, newSeed, snapSelection, matchesWord } from './engine.js?v=20261210-2';
import { OCEAN, CHAR_WORDS, BLOCK } from './words.js?v=20261210-2';
import { WS_SOLVED_MEMORY, wsPay, wsMax } from './rewards.js?v=20261210-2';

const SAVE_KEY = 'zkidz_wordreef_v1';
const DEFAULTS = { v:1, plays:0, wins:0, level:'easy', best:{ easy:0, medium:0, hard:0 }, solved:[] };
const HINTS = 3;
const LV_LABEL = { easy:'EASY', medium:'MEDIUM', hard:'HARD' };
const LV_NOTE = { easy:'8×8 · across & down', medium:'10×10 · plus diagonals', hard:'12×12 · every way, even backwards' };
const PALETTE = ['#ff6b8b','#ffb000','#5be04a','#2bc0ff','#b07aff','#ff8a1f','#1fd0b0','#ff7ac8','#9bd13a','#6aa0ff'];
const CHEERS = ['Nice!','Splash!','Got it!','Great find!','Awesome!','Super!'];
const SVGNS = 'http://www.w3.org/2000/svg';

let H = null;
const loadP = ()=>{ const P=loadSave(SAVE_KEY, DEFAULTS); if(!LEVEL_LIST.includes(P.level)) P.level='easy'; if(!Array.isArray(P.solved)) P.solved=[]; return P; };
const saveP = ()=>{ if(H) writeSave(SAVE_KEY, H.P); };
const now = ()=>(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
const fmt = ms=>{ const s=Math.floor(Math.max(0,ms)/1000); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; };
const charName = id=>{ const c=H&&H.cmap[id]; return c ? c.name : ''; };

/* ================= open / close ================= */
export function openWordReef(opts={}){
  if(H) closeWordReef();
  if(!opts.noCss){
    injectCss('zkMiniCss','../mini/mini.css', import.meta.url);
    if(!document.getElementById('oceanWordCss')){ const l=document.createElement('link'); l.id='oceanWordCss'; l.rel='stylesheet'; l.href=new URL('./wordsearch.css?v=20261210-2', import.meta.url).href; document.head.appendChild(l); }
  }
  const root=document.createElement('div'); root.id='wordReef'; root.className='zmini';
  const coins=(opts.S&&opts.S.coins)|0;
  const snd=(opts.sfxOn?opts.sfxOn():opts.S?.music!==false)?'🔊':'🔇';
  root.innerHTML=`
    <div class="zm-top"><button class="zm-btn blue zm-back" aria-label="Back">◀</button><div class="wr-title-bar"><div class="zm-title wr-title">WORD REEF</div><div class="wr-sub">Find the hidden words</div></div><div class="zm-right"><div class="zm-pill"><span class="zm-coin"></span><b class="zm-coins">${coins}</b></div><button class="zm-btn gray zm-snd" aria-label="Sound">${snd}</button></div></div>
    <div class="wr-main">
      <div class="wr-boardcol">
        <div class="wr-frame">
          <div class="wr-board"><div class="wr-grid" id="wrGrid" role="grid" aria-label="Word search letters"></div></div>
          <div class="wr-banner" id="wrBanner"></div>
        </div>
      </div>
      <div class="wr-panel">
        <div class="wr-ptitle"><div class="zm-title wr-title">WORD REEF</div><div class="wr-sub">Find the hidden words</div></div>
        <div class="wr-tabs">${LEVEL_LIST.map(lv=>`<button class="wr-tab" data-lv="${lv}" type="button" title="${LV_NOTE[lv]}">${LV_LABEL[lv]}</button>`).join('')}</div>
        <div class="wr-stats"><span class="wr-stat" id="wrTime">0:00</span><span class="wr-stat" id="wrCount">0 / 0</span></div>
        <div class="wr-list" id="wrList"></div>
        <div class="wr-tools">
          <button class="zm-btn yellow" data-act="hint" type="button" id="wrHint">HINT 3</button>
          <button class="zm-btn pink" data-act="new" type="button">NEW BOARD</button>
        </div>
      </div>
    </div>
    <div class="zm-modal hidden"></div>
    <div class="zm-toast"></div>`;
  document.body.appendChild(root);
  const P=loadP();
  const cmap=charMap(opts);
  H={ opts, root, cmap, P, sfx:makeSfx(opts.sfxOn), pool:buildPool(OCEAN, CHAR_WORDS, Object.keys(cmap), BLOCK),
      level:P.level, board:null, found:new Set(), order:[], hintsLeft:HINTS, lastHint:-1, started:false, ms:0, tLast:0, timer:0,
      over:false, paid:false, sel:null, grid:root.querySelector('#wrGrid'), svg:null, fg:null, sg:null };
  bind();
  newGame(opts.seed);
  hook();
}

function closeWordReef(){
  if(!H) return;
  clearInterval(H.timer);
  document.removeEventListener('visibilitychange', H.onVis);
  try{ delete window.__wordReef; }catch(e){}
  H.root.remove();
  H=null;
}
function exitToLobby(){
  const cb=H&&H.opts&&H.opts.onExit;
  closeWordReef();
  if(cb) try{ cb(); }catch(e){}
}

/* ================= board ================= */
function newGame(seed){
  if(!H) return;
  clearInterval(H.timer);
  hideModal(H.root);
  const b=generate(H.level, seed==null?newSeed():(seed>>>0), H.pool);
  Object.assign(H, { board:b, found:new Set(), order:[], hintsLeft:HINTS, lastHint:-1, started:false, ms:0, tLast:0, timer:0, over:false, paid:false, sel:null });
  H.P.level=H.level; saveP();
  buildGrid(); buildList(); markTabs(); updateStats();
}

function buildGrid(){
  const b=H.board, n=b.n, g=H.grid;
  g.style.setProperty('--n', n);
  let html='';
  for(let r=0;r<n;r++) for(let c=0;c<n;c++) html+=`<i class="wr-cell" data-r="${r}" data-c="${c}">${b.rows[r][c]}</i>`;
  html+=`<svg class="wr-svg" viewBox="0 0 ${n} ${n}" preserveAspectRatio="none" aria-hidden="true"><g class="wr-fg"></g><g class="wr-sg"></g></svg>`;
  g.innerHTML=html;
  H.svg=g.querySelector('.wr-svg'); H.fg=g.querySelector('.wr-fg'); H.sg=g.querySelector('.wr-sg');
}

function buildList(){
  const el=H.root.querySelector('#wrList');
  el.innerHTML=H.board.words.map((w,i)=>`<div class="wr-chip" data-i="${i}"><i class="wr-sw"></i><span>${esc(w.w)}</span></div>`).join('');
}

function line(g, r1,c1,r2,c2, stroke, w, cls, op){
  const l=document.createElementNS(SVGNS,'line');
  l.setAttribute('x1',c1+.5); l.setAttribute('y1',r1+.5); l.setAttribute('x2',c2+.5); l.setAttribute('y2',r2+.5);
  l.setAttribute('stroke',stroke); l.setAttribute('stroke-width',w); l.setAttribute('stroke-linecap','round');
  if(op!=null) l.setAttribute('stroke-opacity',op);
  if(cls) l.setAttribute('class',cls);
  g.appendChild(l); return l;
}
function capsule(g, r1,c1,r2,c2, color, cls, op){
  line(g, r1,c1,r2,c2, INK, .94, cls);
  line(g, r1,c1,r2,c2, color, .74, cls, op);
}

/* ================= selection (drag with 8-way snapping) ================= */
function pt(e){
  const rect=H.grid.getBoundingClientRect(), n=H.board.n;
  return { fx:(e.clientX-rect.left)/rect.width*n, fy:(e.clientY-rect.top)/rect.height*n };
}
function onDown(e){
  if(!H||H.over||H.paid||(e.button!=null&&e.button>0)) return;
  e.preventDefault(); H.sfx.unlock();
  const n=H.board.n, p=pt(e);
  const sr=Math.max(0,Math.min(n-1,Math.floor(p.fy))), sc=Math.max(0,Math.min(n-1,Math.floor(p.fx)));
  H.sel={ sr, sc, dr:0, dc:0, steps:0, id:e.pointerId };
  try{ H.grid.setPointerCapture(e.pointerId); }catch(err){}
  startTimer(); drawSel();
}
function onMove(e){
  if(!H||!H.sel||e.pointerId!==H.sel.id) return;
  e.preventDefault();
  const p=pt(e), s=snapSelection(H.sel.sr, H.sel.sc, p.fx, p.fy, H.board.n);
  if(s.dr!==H.sel.dr||s.dc!==H.sel.dc||s.steps!==H.sel.steps){ Object.assign(H.sel, s); drawSel(); }
}
function onUp(e){
  if(!H||!H.sel||(e&&e.pointerId!==H.sel.id)) return;
  const s=H.sel; H.sel=null;
  try{ H.grid.releasePointerCapture(s.id); }catch(err){}
  const er=s.sr+s.dr*s.steps, ec=s.sc+s.dc*s.steps;
  let hit=-1;
  if(s.steps>=2) hit=H.board.words.findIndex((w,i)=>!H.found.has(i)&&matchesWord(w, s.sr,s.sc, er,ec));
  if(hit>=0){ clearSel(); markFound(hit); return; }
  if(s.steps>=2){
    const already=H.board.words.findIndex((w,i)=>H.found.has(i)&&matchesWord(w, s.sr,s.sc, er,ec));
    if(already<0){ H.sfx.wrong(); flashBad(s.sr,s.sc,er,ec); return; }
  }
  clearSel();
}
function onCancel(){ if(H&&H.sel){ H.sel=null; clearSel(); } }
function clearSel(){ if(H&&H.sg) H.sg.innerHTML=''; }
function drawSel(){
  const s=H.sel; H.sg.innerHTML='';
  if(!s) return;
  capsule(H.sg, s.sr,s.sc, s.sr+s.dr*s.steps, s.sc+s.dc*s.steps, '#ffe25a', 'wr-selline', .9);
}
function flashBad(r1,c1,r2,c2){
  H.sg.innerHTML=''; capsule(H.sg, r1,c1,r2,c2, '#ff5470', 'wr-badline', .85);
  const g=H.sg; setTimeout(()=>{ if(H&&H.sg===g && !H.sel) g.innerHTML=''; }, 360);
}

function markFound(i){
  const w=H.board.words[i], n=w.w.length;
  H.found.add(i); H.order.push(i);
  const er=w.r+w.dr*(n-1), ec=w.c+w.dc*(n-1), col=PALETTE[i%PALETTE.length];
  capsule(H.fg, w.r,w.c, er,ec, col, 'wr-foundline', .82);
  H.sfx.star(H.found.size);
  const chip=H.root.querySelector(`.wr-chip[data-i="${i}"]`);
  if(chip){
    chip.classList.add('done'); chip.style.setProperty('--col', col);
    if(w.id){ const sw=chip.querySelector('.wr-sw'); sw.outerHTML=`<img class="wr-pt" alt="" src="${esc(artSrc(H.opts,w.id))}">`; }
  }
  banner(w);
  updateStats();
  if(H.found.size===H.board.words.length) finish();
}

function banner(w){
  const el=H.root.querySelector('#wrBanner');
  const img=w.id?`<img alt="" src="${esc(artSrc(H.opts,w.id))}">`:'';
  const txt=w.id?`You found <b>${esc(charName(w.id)||w.w)}</b>!`:`<b>${esc(w.w)}</b> — ${CHEERS[H.found.size%CHEERS.length]}`;
  el.innerHTML=`${img}<span>${txt}</span>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(H.bannerT); H.bannerT=setTimeout(()=>{ el&&el.classList.remove('on'); }, 2100);
}

/* ================= timer / stats ================= */
function startTimer(){
  if(H.started||H.over) return;
  H.started=true; H.tLast=now();
  H.timer=setInterval(tick, 250);
}
function tick(){
  if(!H) return;
  const t=now(); if(!document.hidden) H.ms+=t-H.tLast; H.tLast=t;
  updateStats();
}
function updateStats(){
  const total=H.board.words.length;
  H.root.querySelector('#wrTime').textContent=`TIME ${fmt(H.ms)}`;
  H.root.querySelector('#wrCount').textContent=`FOUND ${H.found.size} / ${total}`;
  const hb=H.root.querySelector('#wrHint'); hb.textContent=`HINT ${H.hintsLeft}`; hb.disabled=H.hintsLeft<=0||H.over;
}
function markTabs(){
  H.root.querySelectorAll('.wr-tab').forEach(b=>b.classList.toggle('on', b.dataset.lv===H.level));
  H.root.classList.remove('wr-easy','wr-medium','wr-hard'); H.root.classList.add('wr-'+H.level);
}
function syncCoins(){ const el=H.root.querySelector('.zm-coins'); if(el&&H.opts.S) el.textContent=H.opts.S.coins|0; }

/* ================= hint ================= */
function doHint(){
  if(!H||H.over||H.paid) return;
  if(H.hintsLeft<=0){ toast(H.root,'No hints left!',1100); return; }
  const left=H.board.words.map((w,i)=>i).filter(i=>!H.found.has(i));
  if(!left.length) return;
  let pool=left.filter(i=>i!==H.lastHint); if(!pool.length) pool=left;
  const i=pool[Math.floor(Math.random()*pool.length)], w=H.board.words[i];
  H.lastHint=i; H.hintsLeft--; startTimer();
  const cell=H.grid.querySelector(`.wr-cell[data-r="${w.r}"][data-c="${w.c}"]`);
  if(cell){ cell.classList.remove('flash'); void cell.offsetWidth; cell.classList.add('flash'); setTimeout(()=>cell.classList.remove('flash'), 2000); }
  const chip=H.root.querySelector(`.wr-chip[data-i="${i}"]`);
  if(chip){ chip.classList.remove('pulse'); void chip.offsetWidth; chip.classList.add('pulse'); setTimeout(()=>chip.classList.remove('pulse'), 2000); }
  H.sfx.ding(2);
  toast(H.root, `A word starts with ${w.w[0]}!`, 1500);
  updateStats();
}

/* ================= pay / lifecycle ================= */
function settle(reason){
  if(!H||H.paid) return null;
  H.paid=true;
  const total=H.board.words.length, found=H.found.size, finished=found===total;
  const key=`${H.level}:${H.board.seed}`, already=H.P.solved.includes(key);
  const pay=wsPay({ level:H.level, found, total, finished, alreadySolved:already });
  let earned=0, win=null;
  if(pay.total>0||pay.countsWin) ({ earned, win }=creditStarfish(H.opts, pay.total, pay.countsWin));
  H.P.plays=(H.P.plays|0)+1;
  let newBest=false;
  if(finished && !already){   // a board that was already solved changes nothing: no pay, no win, no record
    H.P.wins=(H.P.wins|0)+1; H.P.solved.push(key); H.P.solved=H.P.solved.slice(-WS_SOLVED_MEMORY);
    const best=H.P.best[H.level]|0; if(!best||H.ms<best){ H.P.best[H.level]=Math.round(H.ms); newBest=true; }
  }
  saveP(); syncCoins();
  return { pay, earned, win, finished, already, found, total, reason, newBest };
}

function finish(){
  H.over=true; clearInterval(H.timer); tick(); clearInterval(H.timer);
  H.sfx.win(); confetti(H.root, 44);
  const res=settle('win');
  setTimeout(()=>{ if(H&&H.board&&H.over) showPayModal(res); }, 1100);
  updateStats();
}

function showPayModal(res){
  const { pay, earned, win, finished, already, found, total, reason, newBest }=res;
  const leave=reason==='leave'&&!finished;
  const ribbon=finished?'ALL FOUND!':'SEE YOU LATER!';
  const best=H.P.best[H.level]|0;
  let body='';
  if(finished){
    const friends=H.board.words.filter(w=>w.id).map(w=>w.id).filter((id,i,a)=>a.indexOf(id)===i);
    body+=`<p class="wr-time">Time <b>${fmt(H.ms)}</b>${newBest?' · <b class="wr-new">NEW BEST!</b>':best?` · Best <b>${fmt(best)}</b>`:''}</p>`;
    if(friends.length) body+=`<div class="wr-friends">${friends.map(id=>`<img alt="${esc(charName(id))}" title="${esc(charName(id))}" src="${esc(artSrc(H.opts,id))}">`).join('')}</div>`;
  } else {
    body+=`<p>You found <b>${found}</b> of <b>${total}</b> words.</p>`;
  }
  if(already) body+=`<p>You already solved this board — no starfish this time!</p>`;
  else if(pay.total>0||finished) body+=payHtml([['Words found', pay.words], finished?['Finish bonus', pay.finish]:null], earned|0);
  else body+=`<p>Find at least ${Math.ceil(total*.5)} words to earn starfish.</p>`;
  if(finished&&!already) body+=chestHtml(pay.countsWin, win, 'Win on Medium or Hard to count toward a chest.');
  showModal(H.root, `<div class="zm-card wr-pay"><div class="zm-ribbon ${finished?'':'blue'}">${ribbon}</div>${body}
    <div class="zm-btns">${leave?`<button class="zm-btn blue big" data-act="lobby">◀ LOBBY</button><button class="zm-btn yellow" data-act="again">PLAY AGAIN</button>`
      :`<button class="zm-btn yellow big" data-act="again">PLAY AGAIN</button><button class="zm-btn blue" data-act="lobby">◀ LOBBY</button>`}</div></div>`, {
    again:()=>{ H.sfx.click(); newGame(); },
    lobby:()=>{ H.sfx.click(); exitToLobby(); }
  });
}

/* leave the current board for a new one (level switch / NEW BOARD): partial pay is settled first */
function askNext(level){
  const lv=level||H.level;
  if(H.over||H.paid||H.found.size===0){ H.level=lv; H.sfx.click(); newGame(); return; }
  const need=Math.ceil(H.board.words.length*.5);
  showModal(H.root, `<div class="zm-card"><div class="zm-ribbon blue">NEW BOARD?</div>
    <p>${H.found.size>=need?'You keep the starfish for the words you found.':`Find ${need} words to earn starfish — you have ${H.found.size}.`}</p>
    <div class="zm-btns"><button class="zm-btn yellow big" data-act="ok">NEW BOARD</button><button class="zm-btn blue" data-act="no">KEEP PLAYING</button></div></div>`, {
    ok:()=>{ H.sfx.click(); const r=settle('leave'); H.level=lv; newGame(); if(r&&r.earned>0) toast(H.root, `+${r.earned} starfish!`, 1600); },
    no:()=>{ H.sfx.click(); hideModal(H.root); }
  });
}

function onBack(){
  if(H.over||H.paid||H.found.size===0){ exitToLobby(); return; }
  const res=settle('leave'); showPayModal(res);
}
function onVisibility(){ if(H) H.tLast=now(); }

/* ================= wiring ================= */
function bind(){
  const r=H.root;
  r.querySelector('.zm-back').onclick=()=>{ H.sfx.click(); onBack(); };
  r.querySelector('.zm-snd').onclick=()=>{
    H.sfx.unlock();
    if(H.opts.S){ H.opts.S.music=H.opts.S.music===false; H.opts.save&&H.opts.save(); }
    r.querySelector('.zm-snd').textContent=(H.opts.sfxOn?H.opts.sfxOn():H.opts.S?.music!==false)?'🔊':'🔇';
    H.sfx.click();
  };
  r.querySelectorAll('.wr-tab').forEach(b=>b.onclick=()=>{ if(b.dataset.lv===H.level&&H.found.size===0) return; askNext(b.dataset.lv); });
  r.querySelector('[data-act="hint"]').onclick=()=>{ H.sfx.unlock(); doHint(); };
  r.querySelector('[data-act="new"]').onclick=()=>askNext(H.level);
  const g=H.grid;
  g.addEventListener('pointerdown', onDown);
  g.addEventListener('pointermove', onMove);
  g.addEventListener('pointerup', onUp);
  g.addEventListener('pointercancel', onCancel);
  g.addEventListener('lostpointercapture', ()=>{ if(H&&H.sel) onUp({ pointerId:H.sel.id }); });
  g.addEventListener('contextmenu', e=>e.preventDefault());
  H.onVis=onVisibility; document.addEventListener('visibilitychange', H.onVis);
}

function hook(){
  window.__wordReef = {
    get H(){ return H; },
    ready:()=>!!(H&&H.board),
    newGame:seed=>newGame(seed),
    setLevel:lv=>{ if(H&&LEVELS[lv]){ H.level=lv; newGame(); markTabs(); } },
    board:()=>H&&H.board,
    cellCenter:(r,c)=>{ const q=H.grid.getBoundingClientRect(), n=H.board.n; return { x:q.left+(c+.5)/n*q.width, y:q.top+(r+.5)/n*q.height, cell:q.width/n }; },
    max:()=>H&&wsMax(H.level, H.board.words.length),
    finishPay:()=>H&&wsPay({ level:H.level, found:H.board.words.length, total:H.board.words.length, finished:true, alreadySolved:false })
  };
}
