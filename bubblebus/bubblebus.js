/* ZKIDZ BUBBLE BUS — seating logic puzzle mini-game (sample). Built on the mini/ kit like Reef Chess / Last Ball / Word Reef.
 *   openBubbleBus({ ECO, S, save, artUrl, chars, kit, sfxOn, onWin, onExit });
 * Seat the ZKIDZ friends so every clue is true. 18 hand-checked levels (levels.js), each with exactly one solution.
 * Rules/solver: engine.js. Pay: rewards.js (PROPOSED). Own save key: zkidz_bubblebus_v1. No leaderboard. */
import { INK, esc, injectCss, loadSave, writeSave, makeSfx, creditStarfish, payHtml, chestHtml, starsHtml, showModal, hideModal, toast, confetti, charMap, artSrc, firstName } from '../mini/mini.js?v=20261124-3';
import { SKINS, geom, brokenClues } from './engine.js?v=20261214-1';
import { LEVELS } from './levels.js?v=20261214-1';
import { BB_LEVEL_COUNT, BB_MILESTONES, bbPay, bbMax, bbStars } from './rewards.js?v=20261214-1';

const SAVE_KEY = 'zkidz_bubblebus_v1';
const DEFAULTS = { v:1, plays:0, stars:{} };   // stars: { "3": 2 }  best stars per cleared level number
const HINTS = 3;
const CHEERS = ['Nice seat!','Splash!','Cozy!','Perfect fit!','Aye aye!'];
let H = null;

const loadP = ()=>{ const P=loadSave(SAVE_KEY, DEFAULTS); if(!P.stars||typeof P.stars!=='object') P.stars={}; return P; };
const saveP = ()=>{ if(H) writeSave(SAVE_KEY, H.P); };
const clearedN = P=>Object.keys(P.stars).filter(k=>P.stars[k]>0).length;
const firstOpen = P=>{ for(let l=1;l<=BB_LEVEL_COUNT;l++) if(!(P.stars[l]>0)) return l; return BB_LEVEL_COUNT; };
const nm = id=>{ const c=H&&H.cmap[id]; return c ? firstName(c) : id; };

/* ================= open / close ================= */
export function openBubbleBus(opts={}){
  if(H) closeBubbleBus();
  if(!opts.noCss){
    injectCss('zkMiniCss','../mini/mini.css', import.meta.url);
    if(!document.getElementById('oceanBusCss')){ const l=document.createElement('link'); l.id='oceanBusCss'; l.rel='stylesheet'; l.href=new URL('./bubblebus.css?v=20261214-1', import.meta.url).href; document.head.appendChild(l); }
  }
  const root=document.createElement('div'); root.id='bubbleBus'; root.className='zmini';
  const coins=(opts.S&&opts.S.coins)|0;
  const snd=(opts.sfxOn?opts.sfxOn():opts.S?.music!==false)?'🔊':'🔇';
  root.innerHTML=`
    <div class="zm-top"><button class="zm-btn blue zm-back" aria-label="Back">◀</button><div class="bb-title-bar"><div class="zm-title bb-title">BUBBLE BUS</div><div class="bb-sub" id="bbSub">Seat everyone right!</div></div><div class="zm-right"><div class="zm-pill"><span class="zm-coin"></span><b class="zm-coins">${coins}</b></div><button class="zm-btn gray zm-snd" aria-label="Sound">${snd}</button></div></div>
    <div class="bb-main" id="bbMain"></div>
    <div class="zm-modal hidden"></div>
    <div class="zm-toast"></div>`;
  document.body.appendChild(root);
  const P=loadP();
  H={ opts, root, cmap:charMap(opts), P, sfx:makeSfx(opts.sfxOn), main:root.querySelector('#bbMain'),
      view:'play', n:0, L:null, g:null, pass:[], pos:{}, sel:null, locked:new Set(), hintsLeft:HINTS, hints:0, tries:0, status:null, focus:-1, over:false, paid:false, drag:null, ghost:null };
  bind();
  startLevel(opts.level||firstOpen(P));
  hook();
}
function closeBubbleBus(){
  if(!H) return;
  try{ delete window.__bubbleBus; }catch(e){}
  if(H.ghost) H.ghost.remove();
  window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
  H.root.remove(); H=null;
}
function exitToLobby(){ const cb=H&&H.opts&&H.opts.onExit; closeBubbleBus(); if(cb) try{ cb(); }catch(e){} }
const syncCoins=()=>{ const e=H.root.querySelector('.zm-coins'); if(e&&H.opts.S) e.textContent=(H.opts.S.coins|0).toLocaleString(); };

/* ================= levels ================= */
function startLevel(n){
  n=Math.max(1,Math.min(BB_LEVEL_COUNT,n|0));
  const raw=LEVELS[n-1];
  const L={ skin:raw[0], rows:raw[1], pass:raw[2], clues:raw[3], sol:raw[4] };
  hideModal(H.root);
  Object.assign(H, { view:'play', n, L, g:geom(L.skin,L.rows), pass:[...L.pass], pos:Object.fromEntries(L.pass.map(id=>[id,-1])), sel:null, locked:new Set(), hintsLeft:HINTS, hints:0, tries:0, status:null, focus:-1, over:false, paid:false });
  buildPlay(); render();
}

function whoHtml(id){ return `<span class="bb-who" data-id="${esc(id)}"><img alt="" src="${esc(artSrc(H.opts,id))}"><b>${esc(nm(id))}</b></span>`; }
function zoneText(z){
  const sk=SKINS[H.L.skin];
  if(z==='edge') return sk.edge; if(z==='mid') return sk.mid; if(z==='front') return 'in the front row'; if(z==='back') return 'in the back row';
  if(z==='left') return 'on the left side'; if(z==='right') return 'on the right side';
  if(z.startsWith('row:')) return 'in row '+z.slice(4);
  if(z.startsWith('seat:')){ const [r,c]=z.slice(5).split(',').map(Number); return `in row ${r+1}, seat ${c+1}`; }
  return z;
}
function clueHtml(cl){
  const [k,a,b]=cl, A=whoHtml(a);
  switch(k){
    case 'at': return `${A} sits ${zoneText(b)}`;
    case 'notat': return `${A} does not sit ${zoneText(b)}`;
    case 'next': return `${A} sits next to ${whoHtml(b)}`;
    case 'apart': return `${A} does not sit next to ${whoHtml(b)}`;
    case 'behind': return `${A} sits right behind ${whoHtml(b)}`;
    case 'across': return `${A} sits across the aisle from ${whoHtml(b)}`;
    case 'row': return `${A} sits in the same row as ${whoHtml(b)}`;
    case 'ahead': return `${A} sits somewhere in front of ${whoHtml(b)}`;
    case 'alone': return `${A} wants space: nobody sits beside them`;
  }
  return '';
}

function buildPlay(){
  const { g, L, n } = H, sk=SKINS[L.skin];
  let rows='';
  for(let r=0;r<g.rows;r++){
    rows+=`<div class="bb-row"><i class="bb-rn">${r+1}</i>`;
    g.benches.forEach(b=>{ rows+=`<div class="bb-bench">${b.map(c=>`<div class="bb-seat" data-i="${r*g.cols+c}" role="button" aria-label="Seat row ${r+1}"></div>`).join('')}</div>`; });
    rows+='</div>';
  }
  const tip = n===1 ? '👆 Drag a friend to a seat — tap a clue to see who it is about!' : '';
  H.main.innerHTML=`
    <div class="bb-left">
      <div class="bb-head"><span class="bb-lvl">LEVEL ${n}</span><span class="bb-ride">${sk.emoji} ${esc(sk.name)}</span></div>
      <div class="bb-vehicle sk-${L.skin}" style="--cols:${g.cols};--rows:${g.rows}">
        <div class="bb-front"><span>${sk.front}</span></div>
        <div class="bb-rows" id="bbRows">${rows}</div>
      </div>
    </div>
    <div class="bb-right">
      <div class="bb-tray" id="bbTray" aria-label="Friends waiting"></div>
      ${tip?`<div class="bb-tip">${tip}</div>`:''}
      <div class="bb-clues" id="bbClues">${L.clues.map((cl,i)=>`<div class="bb-clue" data-i="${i}"><i class="bb-mark"></i><span>${clueHtml(cl)}</span></div>`).join('')}</div>
      <div class="bb-tools">
        <button class="zm-btn blue" data-act="levels" type="button">LEVELS</button>
        <button class="zm-btn yellow" data-act="hint" type="button" id="bbHint">HINT ${HINTS}</button>
        <button class="zm-btn green big" data-act="sail" type="button" id="bbSail">0/${H.pass.length} SEATED</button>
      </div>
    </div>`;
  H.root.querySelector('#bbSub').textContent=`${sk.name} · Level ${n}`;
  H.main.scrollTop=0;
}

/* ================= render ================= */
const occupant=i=>H.pass.find(id=>H.pos[id]===i)||null;
function tokHtml(id, where){
  const lk=H.locked.has(id);
  return `<button class="bb-tok${H.sel===id?' sel':''}${lk?' lock':''}${H.focusIds&&H.focusIds.has(id)?' hl':''}" data-id="${esc(id)}" data-where="${where}" type="button" aria-label="${esc(nm(id))}"><img alt="" draggable="false" src="${esc(artSrc(H.opts,id))}"><span>${esc(nm(id))}</span>${lk?'<em>🔒</em>':''}</button>`;
}
function render(){
  const m=H.main; if(!m) return;
  const cl=H.L.clues[H.focus];
  H.focusIds = cl ? new Set([cl[1], ...((['at','notat','alone'].includes(cl[0]))?[]:[cl[2]])]) : null;
  m.querySelectorAll('.bb-seat').forEach(el=>{
    const i=+el.dataset.i, id=occupant(i);
    el.innerHTML=id?tokHtml(id,'seat'):'';
    el.classList.toggle('full', !!id);
  });
  const waiting=H.pass.filter(id=>H.pos[id]<0);
  const tray=m.querySelector('#bbTray');
  tray.innerHTML=waiting.length?waiting.map(id=>tokHtml(id,'tray')).join(''):`<div class="bb-empty">Everyone is seated!</div>`;
  tray.classList.toggle('done', !waiting.length);
  const seated=H.pass.length-waiting.length;
  const sail=m.querySelector('#bbSail'); sail.textContent=seated===H.pass.length?'SET SAIL! ⚓':`${seated}/${H.pass.length} SEATED`; sail.classList.toggle('ready', seated===H.pass.length); sail.disabled=seated!==H.pass.length||H.over;
  const hb=m.querySelector('#bbHint'); hb.textContent=`HINT ${H.hintsLeft}`; hb.disabled=H.hintsLeft<=0||H.over;
  m.querySelectorAll('.bb-clue').forEach((el,i)=>{
    el.classList.toggle('focus', i===H.focus);
    const st=H.status?H.status[i]:null; el.classList.toggle('ok', st===true); el.classList.toggle('bad', st===false);
    el.querySelector('.bb-mark').textContent=st===true?'✓':st===false?'✗':'';
  });
}

/* ================= moves ================= */
function dirty(){ H.status=null; }
function place(id, i){
  if(H.over) return false;
  if(H.locked.has(id)){ toast(H.root,'That friend is already in the right seat 🔒',1300); return false; }
  const other=occupant(i);
  if(other===id) return false;
  if(other && H.locked.has(other)){ toast(H.root,'That seat is locked 🔒',1300); return false; }
  const prev=H.pos[id];
  H.pos[id]=i; if(other) H.pos[other]=prev>=0?prev:-1;
  H.sel=null; dirty(); H.sfx.plop(); render(); return true;
}
function unseat(id){ if(H.over||H.locked.has(id)||H.pos[id]<0) return; H.pos[id]=-1; H.sel=null; dirty(); H.sfx.click(); render(); }

function doHint(){
  if(H.over||H.hintsLeft<=0) return;
  const wrong=H.pass.filter(id=>H.pos[id]!==H.L.sol[id]&&!H.locked.has(id));
  if(!wrong.length){ toast(H.root,'Everybody is already in the right seat!',1500); return; }
  const id=wrong[Math.floor(Math.random()*wrong.length)], i=H.L.sol[id], other=occupant(i), prev=H.pos[id];
  if(other){ H.pos[other]=-1; }
  H.pos[id]=i; H.locked.add(id); H.hintsLeft--; H.hints++; H.sel=null; dirty(); H.sfx.ding(3); render();
  toast(H.root,`${nm(id)} belongs right here!`,1600);
}

function sail(){
  if(H.over) return;
  if(H.pass.some(id=>H.pos[id]<0)){ toast(H.root,'Seat everyone first!',1300); return; }
  const bad=brokenClues(H.g, H.L.clues, H.pos);
  if(bad.some(Boolean)){
    H.tries++; H.status=bad.map(b=>!b); H.sfx.wrong(); render();
    H.main.querySelectorAll('.bb-clue.bad').forEach(el=>{ el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); });
    const k=bad.filter(Boolean).length;
    toast(H.root, k===1?'Almost! 1 clue is not true yet.':`Not yet — ${k} clues are not true.`, 2200);
    const bc=H.main.querySelector('.bb-clue.bad'); if(bc&&bc.scrollIntoView) try{ bc.scrollIntoView({block:'nearest',behavior:'smooth'}); }catch(e){}
    return;
  }
  win();
}

/* ================= win / pay ================= */
function settle(){
  if(!H||H.paid) return null;
  H.paid=true;
  const stars=bbStars({ tries:H.tries, hints:H.hints });
  const already=(H.P.stars[H.n]|0)>0;
  const pay=bbPay({ level:H.n, stars, alreadyCleared:already });
  let earned=0, winInfo=null;
  if(pay.total>0||pay.countsWin) ({ earned, win:winInfo }=creditStarfish(H.opts, pay.total, pay.countsWin));
  H.P.plays=(H.P.plays|0)+1;
  const prevBest=H.P.stars[H.n]|0;
  if(stars>prevBest) H.P.stars[H.n]=stars;
  saveP(); syncCoins();
  return { pay, earned, win:winInfo, stars, already, prevBest };
}
function win(){
  H.over=true; H.sfx.win(); confetti(H.root, 44);
  H.main.querySelectorAll('.bb-tok').forEach((t,i)=>{ t.style.animationDelay=(i*60)+'ms'; t.classList.add('cheer'); });
  const res=settle(); render();
  setTimeout(()=>{ if(H&&H.over&&H.L) showPayModal(res); }, 1100);
}
function showPayModal(res){
  const { pay, earned, win:winInfo, stars, already, prevBest }=res;
  const nextN=H.n<BB_LEVEL_COUNT?H.n+1:0;
  let body=starsHtml(stars);
  body+=`<div class="bb-friends">${H.pass.map(id=>`<img alt="${esc(nm(id))}" title="${esc(nm(id))}" src="${esc(artSrc(H.opts,id))}">`).join('')}</div>`;
  if(already){
    body+=`<p>You already cleared this level — no starfish this time!</p>`+(stars>prevBest?`<p class="bb-new">New best: ${'★'.repeat(stars)}</p>`:`<p>Best: ${'★'.repeat(Math.max(prevBest,stars))}</p>`);
  } else {
    body+=payHtml([['Level cleared', pay.base], pay.bonus?['3-star bonus', pay.bonus]:null], earned|0);
    body+=chestHtml(pay.countsWin, winInfo, `Clear levels ${BB_MILESTONES.join(', ')} to count toward a chest.`);
    if(stars<3) body+=`<p class="bb-hintline">3 stars = no wrong tries and no hints.</p>`;
  }
  const ribbon=stars===3?'PERFECT!':'ALL SEATED!';
  const btns=(nextN?`<button class="zm-btn yellow big" data-act="next">NEXT ▶</button>`:`<button class="zm-btn yellow big" data-act="again">AGAIN</button>`)+
    `<button class="zm-btn blue" data-act="levels">LEVELS</button><button class="zm-btn gray" data-act="lobby">◀ LOBBY</button>`;
  showModal(H.root, `<div class="zm-card bb-pay"><div class="zm-ribbon">${ribbon}</div>${body}<div class="zm-btns">${btns}</div></div>`, {
    next:()=>{ H.sfx.click(); startLevel(nextN); },
    again:()=>{ H.sfx.click(); startLevel(H.n); },
    levels:()=>{ H.sfx.click(); hideModal(H.root); showSelect(); },
    lobby:()=>{ H.sfx.click(); exitToLobby(); }
  });
}

/* ================= level select ================= */
function showSelect(){
  H.view='select';
  const open=firstOpen(H.P), cleared=clearedN(H.P);
  let cells='';
  for(let l=1;l<=BB_LEVEL_COUNT;l++){
    const st=H.P.stars[l]|0, locked=l>open;
    const sk=SKINS[LEVELS[l-1][0]];
    cells+=`<button class="bb-lv${st?' done':''}${locked?' locked':''}${l===open&&!st?' now':''}" data-l="${l}" ${locked?'disabled':''} type="button" aria-label="Level ${l}">
      <i class="bb-lvn">${locked?'🔒':l}</i><span class="bb-lvs">${[1,2,3].map(k=>`<s class="${k<=st?'on':''}">★</s>`).join('')}</span><em>${sk.emoji}</em></button>`;
  }
  H.main.innerHTML=`<div class="bb-select"><div class="bb-selhead">PICK A RIDE</div><div class="bb-selsub">${cleared} of ${BB_LEVEL_COUNT} cleared</div><div class="bb-lvgrid">${cells}</div>
    <div class="bb-selbtns"><button class="zm-btn yellow big" data-act="cont" type="button">${cleared?'CONTINUE':'PLAY'} ▶</button></div></div>`;
  H.root.querySelector('#bbSub').textContent='Pick a level';
  H.main.querySelectorAll('.bb-lv').forEach(b=>b.onclick=()=>{ H.sfx.click(); startLevel(+b.dataset.l); });
  H.main.querySelector('[data-act="cont"]').onclick=()=>{ H.sfx.click(); startLevel(firstOpen(H.P)); };
}

/* ================= input ================= */
function tokFromEvent(e){ const t=e.target.closest&&e.target.closest('.bb-tok'); return t&&H.main.contains(t)?t:null; }
function onDown(e){
  if(!H||H.view!=='play'||H.over||(e.button!=null&&e.button>0)) return;
  const t=tokFromEvent(e); if(!t) return;
  H.sfx.unlock();
  if(H.locked.has(t.dataset.id)){ toast(H.root,'That friend is already in the right seat 🔒',1300); return; }
  H.drag={ id:t.dataset.id, x0:e.clientX, y0:e.clientY, moved:false, pid:e.pointerId };
  window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
}
function ghostAt(x,y){
  const d=H.drag;
  if(!H.ghost){ const gh=document.createElement('div'); gh.className='bb-ghost'; gh.innerHTML=`<img alt="" src="${esc(artSrc(H.opts,d.id))}"><span>${esc(nm(d.id))}</span>`; H.root.appendChild(gh); H.ghost=gh; }
  H.ghost.style.transform=`translate(${x}px,${y}px) translate(-50%,-62%)`;
}
function dropTarget(x,y){
  const el=document.elementFromPoint(x,y); if(!el) return null;
  const seat=el.closest('.bb-seat'); if(seat) return { seat:+seat.dataset.i };
  if(el.closest('#bbTray')) return { tray:true };
  return null;
}
function onMove(e){
  const d=H&&H.drag; if(!d||e.pointerId!==d.pid) return;
  if(!d.moved && Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<8) return;
  if(!d.moved){ d.moved=true; H.sel=null; H.root.classList.add('bb-dragging'); H.main.querySelectorAll(`.bb-tok[data-id="${d.id}"]`).forEach(t=>t.classList.add('lift')); }
  e.preventDefault&&e.preventDefault();
  ghostAt(e.clientX,e.clientY);
  H.main.querySelectorAll('.bb-seat.over').forEach(s=>s.classList.remove('over'));
  const t=dropTarget(e.clientX,e.clientY); if(t&&t.seat!=null){ const s=H.main.querySelector(`.bb-seat[data-i="${t.seat}"]`); if(s) s.classList.add('over'); }
}
function onUp(e){
  const d=H&&H.drag; if(!d||(e.pointerId!=null&&e.pointerId!==d.pid)) return;
  window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
  H.drag=null; H.root.classList.remove('bb-dragging');
  if(H.ghost){ H.ghost.remove(); H.ghost=null; }
  H.main.querySelectorAll('.bb-seat.over').forEach(s=>s.classList.remove('over'));
  if(d.moved){
    if(e.type==='pointercancel'){ render(); return; }
    const t=dropTarget(e.clientX,e.clientY);
    if(t&&t.seat!=null) place(d.id,t.seat); else if(t&&t.tray) unseat(d.id); else render();
    return;
  }
  tapToken(d.id);
}
function tapToken(id){
  if(H.sel&&H.sel!==id&&H.pos[id]>=0){ place(H.sel, H.pos[id]); return; }   // select a friend, tap a seated one: swap
  H.sel=(H.sel===id)?null:id; H.sfx.click(); render();
}
function onMainClick(e){
  if(H.view!=='play'||H.over) return;
  if(e.target.closest('.bb-tok')) return;
  const seat=e.target.closest('.bb-seat');
  if(seat){ if(H.sel) place(H.sel, +seat.dataset.i); return; }
  const clue=e.target.closest('.bb-clue');
  if(clue){ const i=+clue.dataset.i; H.focus=(H.focus===i)?-1:i; H.sfx.click(); render(); return; }
  if(e.target.closest('#bbTray')){ if(H.sel&&H.pos[H.sel]>=0) unseat(H.sel); return; }
}

function bind(){
  const r=H.root;
  r.querySelector('.zm-back').onclick=()=>{ H.sfx.click(); exitToLobby(); };
  r.querySelector('.zm-snd').onclick=()=>{
    H.sfx.unlock();
    if(H.opts.S){ H.opts.S.music=H.opts.S.music===false; H.opts.save&&H.opts.save(); }
    r.querySelector('.zm-snd').textContent=(H.opts.sfxOn?H.opts.sfxOn():H.opts.S?.music!==false)?'🔊':'🔇';
    H.sfx.click();
  };
  H.main.addEventListener('pointerdown', onDown);
  H.main.addEventListener('click', onMainClick);
  H.main.addEventListener('dragstart', e=>e.preventDefault());
  H.main.addEventListener('contextmenu', e=>{ if(e.target.closest('.bb-tok')) e.preventDefault(); });
  H.main.addEventListener('click', e=>{
    const b=e.target.closest('[data-act]'); if(!b||!H.main.contains(b)) return;
    const a=b.dataset.act;
    if(a==='hint'){ H.sfx.unlock(); doHint(); }
    else if(a==='sail'){ H.sfx.unlock(); sail(); }
    else if(a==='levels'){ H.sfx.click(); showSelect(); }
  });
}

function hook(){
  window.__bubbleBus = {
    get H(){ return H; },
    ready:()=>!!(H&&H.L),
    level:n=>startLevel(n),
    solution:()=>H&&H.L.sol,
    place:(id,i)=>place(id,i),
    sail:()=>sail(),
    seatCenter:i=>{ const el=H.main.querySelector(`.bb-seat[data-i="${i}"]`).getBoundingClientRect(); return { x:el.left+el.width/2, y:el.top+el.height/2, w:el.width }; },
    tokCenter:id=>{ const el=H.main.querySelector(`.bb-tok[data-id="${id}"]`); if(!el) return null; const q=el.getBoundingClientRect(); return { x:q.left+q.width/2, y:q.top+q.height/2 }; },
    max:()=>H&&bbMax(H.n),
    seatAll:()=>{ for(const id of H.pass){ H.pos[id]=H.L.sol[id]; } render(); }
  };
}
