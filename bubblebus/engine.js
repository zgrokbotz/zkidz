/* BUBBLE BUS — pure puzzle engine (no DOM, no imports; Node runs it for the solver tests).
 * A level = a vehicle layout (rows x cols with benches), the passengers (character ids) and a list of clues.
 * Clue = [kind, a, b?]  kinds:
 *   at     [a, zone]   a sits in zone            notat  [a, zone]  a does NOT sit in zone
 *   next   [a, b]      a and b share a bench, side by side     apart [a, b]  they do NOT sit side by side
 *   behind [a, b]      a sits directly behind b (same column, one row back)
 *   across [a, b]      same row, on different benches (across the aisle)
 *   row    [a, b]      same row                  ahead  [a, b]  a is in a row in front of b's row
 *   alone  [a]         nobody sits right beside a (empty seat or the aisle/window on both sides)
 * zone: 'edge' (outer column / window), 'mid' (not an outer column), 'front', 'back', 'left', 'right', 'row:N' (N from 1 = front), 'seat:r,c' (0-based)
 * Every level is checked: exactly ONE seating satisfies all clues, and a simple deduction pass solves it. */

export const LAYOUTS = {
  bus:     { cols:4, benches:[[0,1],[2,3]] },        // 2 + 2 with an aisle
  boat:    { cols:3, benches:[[0],[1,2]] },          // 1 + 2 with an aisle
  sub:     { cols:3, benches:[[0,1,2]] },            // one long bench per row
  theater: { cols:4, benches:[[0,1,2,3]] }           // one long row of 4
};
export const SKINS = {
  bus:     { name:'Reef Bus',           emoji:'🚌', front:'FRONT', edge:'by a window',            mid:'on the aisle' },
  boat:    { name:'Glass-Bottom Boat',  emoji:'⛵', front:'BOW',   edge:'by a window',            mid:'on the aisle' },
  sub:     { name:'Sub Cabin',          emoji:'🫧', front:'NOSE',  edge:'by a porthole',          mid:'in the middle' },
  theater: { name:'Shell Theater',      emoji:'🎭', front:'STAGE', edge:'at the end of the row',  mid:'in the middle' }
};
export const CLUE_KINDS = ['at','notat','next','apart','behind','across','row','ahead','alone'];

export function geom(layoutKey, rows){
  const L=LAYOUTS[layoutKey], cols=L.cols, benchOf=[]; L.benches.forEach((b,i)=>b.forEach(c=>benchOf[c]=i));
  const seats=[]; for(let r=0;r<rows;r++) for(let c=0;c<cols;c++) seats.push({ i:r*cols+c, r, c, bench:benchOf[c] });
  return { key:layoutKey, rows, cols, benches:L.benches, benchOf, seats, n:rows*cols };
}
const seatOf=(g,i)=>g.seats[i];
export function adjacent(g,i,j){ const a=g.seats[i], b=g.seats[j]; return a.r===b.r && Math.abs(a.c-b.c)===1 && a.bench===b.bench; }
export function inZone(g, i, zone){
  const s=g.seats[i];
  if(zone==='edge') return s.c===0||s.c===g.cols-1;
  if(zone==='mid') return !(s.c===0||s.c===g.cols-1);
  if(zone==='front') return s.r===0;
  if(zone==='back') return s.r===g.rows-1;
  if(zone==='left') return g.benches.length>1 ? s.bench===0 : s.c<(g.cols-1)/2;
  if(zone==='right') return g.benches.length>1 ? s.bench===g.benches.length-1 : s.c>(g.cols-1)/2;
  if(zone.startsWith('row:')) return s.r===(+zone.slice(4))-1;
  if(zone.startsWith('seat:')){ const [r,c]=zone.slice(5).split(',').map(Number); return s.r===r&&s.c===c; }
  return false;
}
export function zonesFor(g){
  const z=['edge','front'];
  if(g.cols>2) z.push('mid');
  if(g.rows>1){ z.push('back'); for(let r=1;r<=g.rows;r++) z.push('row:'+r); }
  z.push('left','right');
  return z;
}

/* does seating pos (char -> seat index, or -1/undefined if not seated) satisfy clue? `partial` allows unassigned chars (returns true if undecided) */
export function clueOk(g, clue, pos, occ){
  const [k,a,b]=clue, pa=pos[a];
  const need=(k==='alone')?[a]:(k==='at'||k==='notat')?[a]:[a,b];
  const pb=(k==='at'||k==='notat'||k==='alone')?0:pos[b];
  if(pa==null||pa<0||pb==null||pb<0) return null;           // undecided
  const A=g.seats[pa], B=(k==='at'||k==='notat'||k==='alone')?null:g.seats[pb];
  switch(k){
    case 'at': return inZone(g,pa,b);
    case 'notat': return !inZone(g,pa,b);
    case 'next': return adjacent(g,pa,pb);
    case 'apart': return !adjacent(g,pa,pb);
    case 'behind': return A.c===B.c && A.r===B.r+1;
    case 'across': return A.r===B.r && A.bench!==B.bench;
    case 'row': return A.r===B.r;
    case 'ahead': return A.r<B.r;
    case 'alone': { for(const s of g.seats){ if(s.i!==pa && adjacent(g,pa,s.i) && occ[s.i]!=null) return false; } return true; }
  }
  return false;
}
// clue text order: for 'at'/'notat' the 2nd entry is the zone string, for 'alone' there is only the char
export function allOk(g, clues, pos){
  const occ={}; for(const c in pos) if(pos[c]>=0) occ[pos[c]]=c;
  return clues.every(cl=>clueOk(g,cl,pos,occ)===true);
}
export function brokenClues(g, clues, pos){
  const occ={}; for(const c in pos) if(pos[c]>=0) occ[pos[c]]=c;
  return clues.map(cl=>clueOk(g,cl,pos,occ)!==true);
}

/* count seatings (up to cap) that satisfy all clues. chars = array of ids. */
export function countSolutions(g, chars, clues, cap=2, onSol){
  const n=chars.length, pos={}, occ=new Array(g.n).fill(null); let count=0, nodes=0;
  // order chars: most-clued first
  const w={}; chars.forEach(c=>w[c]=0); clues.forEach(cl=>{ w[cl[1]]++; if(cl[0]!=='at'&&cl[0]!=='notat'&&cl[0]!=='alone'&&w[cl[2]]!=null) w[cl[2]]++; });
  const order=[...chars].sort((x,y)=>w[y]-w[x]);
  const byChar={}; chars.forEach(c=>byChar[c]=[]); clues.forEach(cl=>{ byChar[cl[1]].push(cl); if(cl[0]!=='at'&&cl[0]!=='notat'&&cl[0]!=='alone') byChar[cl[2]].push(cl); });
  const alones=clues.filter(c=>c[0]==='alone');
  function consistent(c){
    for(const cl of byChar[c]){ const r=clueOk(g,cl,pos,occ); if(r===false) return false; }
    // 'alone' of already seated chars vs the newcomer (monotone)
    for(const cl of alones) if(cl[1]!==c && pos[cl[1]]!=null){ if(clueOk(g,cl,pos,occ)===false) return false; }
    return true;
  }
  function rec(k){
    if(count>=cap) return;
    if(k===n){ count++; if(onSol) onSol({...pos}); return; }
    const c=order[k];
    for(let s=0;s<g.n;s++){ if(occ[s]) continue; pos[c]=s; occ[s]=c; nodes++; if(consistent(c)) rec(k+1); occ[s]=null; delete pos[c]; if(count>=cap) return; }
  }
  rec(0);
  return count;
}

/* ---------- deduction check: domains + arc consistency + all-different, optional one-step probing ---------- */
export function deduce(g, chars, clues, probe=true){
  const dom={}; chars.forEach(c=>dom[c]=new Set(Array.from({length:g.n},(_,i)=>i)));
  const holds=(cl,pa,pb)=>{ const pos={[cl[1]]:pa}; if(cl[0]!=='at'&&cl[0]!=='notat'&&cl[0]!=='alone') pos[cl[2]]=pb; return clueOk(g,cl,pos,{})===true; };
  function propagate(D){
    let changed=true;
    while(changed){ changed=false;
      for(const cl of clues){
        const k=cl[0], a=cl[1];
        if(k==='at'||k==='notat'){ for(const s of [...D[a]]) if(!holds(cl,s)){ D[a].delete(s); changed=true; } }
        else if(k==='alone'){
          for(const s of [...D[a]]){ // s is impossible when a neighbour seat is forced to someone else
            for(const t of g.seats) if(t.i!==s && adjacent(g,s,t.i)){ const forced=chars.some(c=>c!==a && D[c].size===1 && D[c].has(t.i)); if(forced){ D[a].delete(s); changed=true; break; } }
          }
        } else {
          const b=cl[2];
          for(const s of [...D[a]]){ let ok=false; for(const t of D[b]) if(t!==s && holds(cl,s,t)){ ok=true; break; } if(!ok){ D[a].delete(s); changed=true; } }
          for(const t of [...D[b]]){ let ok=false; for(const s of D[a]) if(s!==t && holds(cl,s,t)){ ok=true; break; } if(!ok){ D[b].delete(t); changed=true; } }
        }
      }
      for(const c of chars){ if(D[c].size===0) return false; if(D[c].size===1){ const v=[...D[c]][0]; for(const d of chars) if(d!==c && D[d].has(v)){ D[d].delete(v); changed=true; } } }
      if(chars.length===g.n){ // every seat is filled: hidden singles
        for(let s=0;s<g.n;s++){ const who=chars.filter(c=>D[c].has(s)); if(who.length===0) return false; if(who.length===1 && D[who[0]].size>1){ D[who[0]]=new Set([s]); changed=true; } }
      }
    }
    return true;
  }
  const clone=D=>Object.fromEntries(chars.map(c=>[c,new Set(D[c])]));
  const solved=D=>chars.every(c=>D[c].size===1);
  let ok=propagate(dom); if(!ok) return { level:-1 };
  if(solved(dom)) return { level:0, dom };
  if(!probe) return { level:null };
  let progress=true;
  while(progress && !solved(dom)){ progress=false;
    for(const c of chars){ for(const v of [...dom[c]]){ if(dom[c].size===1) break;
      const T=clone(dom); T[c]=new Set([v]);
      if(!propagate(T)){ dom[c].delete(v); progress=true; if(!propagate(dom)) return { level:-1 }; } } }
  }
  return solved(dom)?{ level:1, dom }:{ level:null };
}

/* ---------- reading the answer ---------- */
export function solve(g, chars, clues){ let sol=null; countSolutions(g, chars, clues, 2, s=>{ if(!sol) sol=s; }); return sol; }

/* ---------- seeded rng ---------- */
export function makeRng(seed){ let a=(seed>>>0)||0x9e3779b9; const f=()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^(t>>>15), t|1); t^=t+Math.imul(t^(t>>>7), t|61); return ((t^(t>>>14))>>>0)/4294967296; }; f.int=n=>Math.floor(f()*n); f.shuffle=a=>{ for(let i=a.length-1;i>0;i--){ const j=Math.floor(f()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }; return f; }
