/* WORD REEF — pure board generator + checks. No DOM, no imports (Node can run it for fuzz tests).
 * Same seed + same pool => same board. Every listed word appears EXACTLY once in the grid when you read all
 * 8 directions, no filler can spell a listed word a second time, and filler never spells a BLOCK word. */

export const LEVEL_LIST = ['easy','medium','hard'];
const R=[0,1], D=[1,0], DR=[1,1], UR=[-1,1];                 // [dRow, dCol] — forward readings
const L=[0,-1], U=[-1,0], UL=[-1,-1], DL=[1,-1];             // backwards readings
export const ALL8 = [R,D,DR,UR,L,U,UL,DL];
export const LEVELS = {
  easy:   { n:8,  words:6,  chars:2, minLen:3, maxLen:6,  dirs:[R,D],            minBack:0 },
  medium: { n:10, words:8,  chars:3, minLen:3, maxLen:8,  dirs:[R,D,DR,UR],      minBack:0 },
  hard:   { n:12, words:10, chars:4, minLen:4, maxLen:10, dirs:ALL8,             minBack:3 }
};
export const isBackwards = (dr,dc)=> dc<0 || (dc===0 && dr<0);

/* ---------- seeded RNG (mulberry32) ---------- */
export function makeRng(seed){
  let a=(seed>>>0)||0x9e3779b9;
  const f=function(){ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^(t>>>15), t|1); t^=t+Math.imul(t^(t>>>7), t|61); return ((t^(t>>>14))>>>0)/4294967296; };
  f.int=n=>Math.floor(f()*n);
  f.pick=a=>a[Math.floor(f()*a.length)];
  f.shuffle=a=>{ for(let i=a.length-1;i>0;i--){ const j=Math.floor(f()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
  return f;
}
export function newSeed(){
  let s=0;
  try{ const u=new Uint32Array(1); (globalThis.crypto||{}).getRandomValues(u); s=u[0]; }catch(e){}
  if(!s) s=(Math.random()*4294967296)>>>0;
  return (s ^ (Date.now()>>>0))>>>0;
}

/* ---------- word pool ----------
 * ocean: array of strings. charWords: CHAR_WORDS table. charIds: ids that really exist in the game.
 * Returns { ocean:[{w}], chars:[{w,id,kind:'name'|'animal'}], block:[...] } */
export function buildPool(ocean, charWords, charIds, block){
  const have=new Set(charIds||[]);
  const chars=[];
  for(const id of Object.keys(charWords||{})){
    if(!have.has(id)) continue;
    const [nm,an]=charWords[id];
    if(nm) chars.push({ w:nm, id, kind:'name' });
    if(an) chars.push({ w:an, id, kind:'animal' });
  }
  return { ocean:(ocean||[]).map(w=>({ w, id:null, kind:'ocean' })), chars, block:block||[] };
}

const rev=s=>s.split('').reverse().join('');
const isPal=s=>s===rev(s);
function conflicts(a,b){ const x=a.w, y=b.w; return x===y || x.includes(y) || y.includes(x) || x.includes(rev(y)) || y.includes(rev(x)) || (a.id&&a.id===b.id); }

export function pickWords(level, seed, pool, salt=0){
  const cfg=LEVELS[level], rng=makeRng((seed ^ 0xA5A5A5A5) + salt*7919);
  const fit=e=>e.w.length>=cfg.minLen && e.w.length<=cfg.maxLen && e.w.length<=cfg.n && !isPal(e.w);
  const chars=rng.shuffle(pool.chars.filter(fit)), ocean=rng.shuffle(pool.ocean.filter(fit));
  const out=[], ok=e=>!out.some(o=>conflicts(o,e));
  for(const e of chars){ if(out.length>=cfg.chars) break; if(ok(e)) out.push(e); }
  for(const e of ocean){ if(out.length>=cfg.words) break; if(ok(e)) out.push(e); }
  for(const e of chars){ if(out.length>=cfg.words) break; if(ok(e) && !out.includes(e)) out.push(e); }
  return out.slice(0,cfg.words);
}

/* ---------- board ---------- */
export function cellsOf(wd){ const a=[]; for(let i=0;i<wd.w.length;i++) a.push([wd.r+wd.dr*i, wd.c+wd.dc*i]); return a; }

function readAt(rows,n,r,c,dr,dc,len){ let s=''; for(let i=0;i<len;i++){ const rr=r+dr*i, cc=c+dc*i; if(rr<0||cc<0||rr>=n||cc>=n) return null; s+=rows[rr][cc]; } return s; }

/* every occurrence of `word` in the grid, all 8 directions */
export function occurrences(rows, n, word){
  const out=[];
  for(let r=0;r<n;r++) for(let c=0;c<n;c++) for(const [dr,dc] of ALL8){ if(readAt(rows,n,r,c,dr,dc,word.length)===word) out.push({ r, c, dr, dc }); }
  return out;
}

function tryPlace(cfg, words, rng){
  const n=cfg.n, g=Array.from({length:n},()=>Array(n).fill(''));
  const order=words.map((e,i)=>i).sort((a,b)=>words[b].w.length-words[a].w.length);
  // hard mode: guarantee some backwards words
  const back=new Set(); if(cfg.minBack){ const ix=rng.shuffle(words.map((e,i)=>i)); for(let i=0;i<cfg.minBack&&i<ix.length;i++) back.add(ix[i]); }
  const backDirs=cfg.dirs.filter(d=>isBackwards(d[0],d[1])), fwdDirs=cfg.dirs.filter(d=>!isBackwards(d[0],d[1]));
  const placed=new Array(words.length);
  for(const i of order){
    const e=words[i], len=e.w.length; let done=false;
    const dirs=back.has(i)?backDirs:cfg.dirs;
    for(let t=0;t<400 && !done;t++){
      const d=rng.pick(dirs), dr=d[0], dc=d[1];
      const r0=dr>=0 ? rng.int(n-dr*(len-1)) : (len-1)+rng.int(n-(len-1)), c0=dc>=0 ? rng.int(n-dc*(len-1)) : (len-1)+rng.int(n-(len-1));
      if(r0<0||c0<0||r0>=n||c0>=n) continue;
      let ok=true, overlap=0;
      for(let k=0;k<len;k++){ const rr=r0+dr*k, cc=c0+dc*k; if(rr<0||cc<0||rr>=n||cc>=n){ ok=false; break; } const ch=g[rr][cc]; if(ch){ if(ch!==e.w[k]){ ok=false; break; } overlap++; } }
      if(!ok || overlap>2) continue;
      for(let k=0;k<len;k++) g[r0+dr*k][c0+dc*k]=e.w[k];
      placed[i]={ w:e.w, id:e.id, kind:e.kind, r:r0, c:c0, dr, dc }; done=true;
    }
    if(!done) return null;
  }
  return { g, placed };
}

function fill(cfg, g, placed, rng){
  const n=cfg.n, mine=placed.map(p=>p.w).join('');
  const owner=Array.from({length:n},()=>Array(n).fill(-1));
  placed.forEach((p,i)=>cellsOf(p).forEach(([r,c])=>{ owner[r][c]=owner[r][c]===-1?i:-2; })); // -2 = shared by 2 words
  const isFill=(r,c)=>owner[r][c]===-1;
  const rand=()=> rng()<.5 ? mine[rng.int(mine.length)] : String.fromCharCode(65+rng.int(26));
  for(let r=0;r<n;r++) for(let c=0;c<n;c++) if(!g[r][c]) g[r][c]=rand();
  return { owner, isFill, rand };
}

/* Return problems: [{cells:[[r,c]...], fatal:bool}] — extra listed-word copies and BLOCK words that touch filler */
function scan(cfg, rows, placed, owner, block){
  const n=cfg.n, probs=[];
  const placedKey=new Set(placed.map(p=>p.w+'@'+p.r+','+p.c+','+p.dr+','+p.dc));
  for(const p of placed){
    for(const o of occurrences(rows,n,p.w)){
      if(placedKey.has(p.w+'@'+o.r+','+o.c+','+o.dr+','+o.dc)) continue;
      const cells=cellsOf({ w:p.w, r:o.r, c:o.c, dr:o.dr, dc:o.dc });
      probs.push({ cells, fatal: !cells.some(([r,c])=>owner[r][c]===-1) });
    }
  }
  const blockSet=new Set(block);
  const maxB=block.reduce((m,w)=>Math.max(m,w.length),0);
  for(let r=0;r<n;r++) for(let c=0;c<n;c++) for(const [dr,dc] of ALL8) for(let len=3;len<=maxB;len++){
    const s=readAt(rows,n,r,c,dr,dc,len); if(s===null) break;
    if(!blockSet.has(s)) continue;
    const cells=cellsOf({ w:s, r, c, dr, dc });
    const o0=owner[cells[0][0]][cells[0][1]];
    if(o0>=0 && cells.every(([rr,cc])=>owner[rr][cc]===o0)) continue;           // inside ONE listed word (e.g. HELL in SHELL): intended
    probs.push({ cells, fatal: !cells.some(([rr,cc])=>owner[rr][cc]===-1) });
  }
  return probs;
}

function build(level, seed, pool, salt){
  const cfg=LEVELS[level], rng=makeRng((seed>>>0)+salt*104729);
  const words=pickWords(level, seed, pool, salt);
  if(words.length<cfg.words) return null;
  const pl=tryPlace(cfg, words, rng); if(!pl) return null;
  const { owner, isFill, rand }=fill(cfg, pl.g, pl.placed, rng);
  for(let it=0; it<300; it++){
    const rows=pl.g.map(r=>r.join(''));
    const probs=scan(cfg, rows, pl.placed, owner, pool.block||[]);
    if(!probs.length) return { level, seed:seed>>>0, n:cfg.n, rows, words:pl.placed.map(p=>({ ...p })) };
    for(const p of probs){
      if(p.fatal) return null;
      const cand=p.cells.filter(([r,c])=>isFill(r,c)); const [r,c]=rng.pick(cand);
      let ch; do{ ch=rand(); }while(ch===pl.g[r][c]); pl.g[r][c]=ch;
    }
  }
  return null;
}

export function generate(level, seed, pool){
  if(!LEVELS[level]) level='easy';
  for(let salt=0; salt<60; salt++){ const b=build(level, seed, pool, salt); if(b) return b; }
  throw new Error('wordsearch: could not build a board for '+level+' seed '+seed);
}

/* Independent checker used by the fuzz tests (and a dev assertion): returns [] when the board is good. */
export function verifyBoard(b, pool){
  const bad=[], cfg=LEVELS[b.level], n=b.n;
  if(!cfg) return ['unknown level']; if(n!==cfg.n) bad.push('size '+n); if(b.rows.length!==n||b.rows.some(r=>r.length!==n)) bad.push('rows shape');
  if(b.words.length!==cfg.words) bad.push('word count '+b.words.length);
  const seen=new Set();
  let back=0, chars=0;
  for(const wd of b.words){
    if(seen.has(wd.w)) bad.push('dup word '+wd.w); seen.add(wd.w);
    if(wd.w.length<cfg.minLen||wd.w.length>cfg.maxLen) bad.push('length '+wd.w);
    if(!cfg.dirs.some(d=>d[0]===wd.dr&&d[1]===wd.dc)) bad.push('dir not allowed '+wd.w);
    if(isBackwards(wd.dr,wd.dc)) back++;
    if(wd.id) chars++;
    const read=readAt(b.rows,n,wd.r,wd.c,wd.dr,wd.dc,wd.w.length);
    if(read!==wd.w) bad.push('not placed '+wd.w+' read '+read);
    const occ=occurrences(b.rows,n,wd.w);
    if(occ.length!==1) bad.push('occurrences '+wd.w+'='+occ.length);
    for(const o of b.words) if(o!==wd && conflicts(o,wd)) bad.push('conflict '+o.w+'/'+wd.w);
  }
  if(cfg.minBack && back<cfg.minBack) bad.push('backwards '+back);
  if(chars<Math.min(cfg.chars, (pool&&pool.chars||[]).length?cfg.chars:0)) bad.push('char words '+chars);
  // blocklist: nothing offensive unless it sits inside one listed word
  const cellsOwner=new Map(); b.words.forEach((wd,i)=>cellsOf(wd).forEach(([r,c])=>{ const k=r+','+c; cellsOwner.set(k, cellsOwner.has(k)?-2:i); }));
  const blk=new Set((pool&&pool.block)||[]), mx=[...blk].reduce((m,w)=>Math.max(m,w.length),0);
  for(let r=0;r<n;r++) for(let c=0;c<n;c++) for(const [dr,dc] of ALL8) for(let len=3;len<=mx;len++){
    const s=readAt(b.rows,n,r,c,dr,dc,len); if(s===null) break; if(!blk.has(s)) continue;
    const cl=cellsOf({ w:s, r, c, dr, dc }).map(([rr,cc])=>cellsOwner.get(rr+','+cc));
    if(cl[0]>=0 && cl.every(x=>x===cl[0])) continue;
    bad.push('blocked '+s);
  }
  return bad;
}

/* ---------- selection helpers (used by the UI, tested in Node) ---------- */
/* dir snapped from a pointer vector in cell units (x=col, y=row). Returns { dr, dc, steps } with steps>=0. */
export function snapSelection(sr, sc, fx, fy, n){
  const vx=fx-(sc+.5), vy=fy-(sr+.5);
  if(Math.hypot(vx,vy)<.55) return { dr:0, dc:0, steps:0 };
  const k=((Math.round(Math.atan2(vy,vx)/(Math.PI/4))%8)+8)%8;
  const T=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]][k]; // [dr,dc] by screen angle, 0 = right
  const dr=T[0], dc=T[1];
  let steps=Math.round((vx*dc+vy*dr)/(dr*dr+dc*dc));
  const maxR= dr>0 ? n-1-sr : dr<0 ? sr : 1e9, maxC= dc>0 ? n-1-sc : dc<0 ? sc : 1e9;
  steps=Math.max(0, Math.min(steps, maxR, maxC));
  return steps? { dr, dc, steps } : { dr:0, dc:0, steps:0 };
}
/* does the selection (start,end) match this placed word? either direction */
export function matchesWord(wd, r1, c1, r2, c2){
  const er=wd.r+wd.dr*(wd.w.length-1), ec=wd.c+wd.dc*(wd.w.length-1);
  return (r1===wd.r&&c1===wd.c&&r2===er&&c2===ec) || (r2===wd.r&&c2===wd.c&&r1===er&&c1===ec);
}
