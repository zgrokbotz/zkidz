/* Endless Swimmer — pure run-shape logic (no DOM, no three.js): the lane-widening schedule, the difficulty ramp and the obstacle-row planner.
 * Kept separate so node tests can prove the rules: every row has a free lane, the free lanes always connect from row to row
 * (one lane step at a time), and the lane count / density never pass their caps. swim.js does the drawing and the economy.
 *   const st={ path:0 }; const row=swPlanRow(st, lo, hi, d, t, Math.random);   // row.items = obstacles, row.blocked = lanes with something in them */
export const SW_START_LANES = 3;
export const SW_LANE_CAP    = 5;                       // never more than 5 lanes
/* a lane opens on one side at each distance: 3 lanes -> 4 (right) at 400 m -> 5 (left) at 900 m  (about 0:38 and 1:15 into a normal swim: speed starts at 9 m/s and gains .08 m/s each second) */
export const SW_LANE_STEPS  = [ { meters:400, side:1 }, { meters:900, side:-1 } ];
export const SW_RAMP_SECONDS = 180;                    // obstacle density reaches its cap after 3 minutes, then stays there
export const SW_DRIFT_FROM_SECONDS = 30;               // drifting jellies start showing up after 30 s
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

export function swLanesAt(meters){
  let lo=-1, hi=1;
  for(const s of SW_LANE_STEPS){ if(meters>=s.meters && hi-lo+1<SW_LANE_CAP){ if(s.side>0) hi++; else lo--; } }
  return { lo, hi, count:hi-lo+1 };
}
export const swDifficulty = t => clamp(t/SW_RAMP_SECONDS, 0, 1);
/* never more than this many blocked lanes in one row (so 1+ lane is always open, and 2 once there are 4+ lanes) */
export const swMaxBlocked = count => count<=3 ? Math.max(1,count-1) : count-2;
/* aim for this many blocked lanes per row (rounded up/down at random): 40% of the lanes at the start -> 62% at the cap */
export const swBlockShare = d => .40+.22*d;

function shuffle(a, rnd){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }

/* Plan one row. st.path is the "kid-fair" lane: it is always left free, and it only moves one lane per row, so the open lanes
 * of consecutive rows always connect. Returns { path, count, items:[{kind,lanes,cluster?,wall?,drift?}], blocked:[lane], free:[lane] }. */
export function swPlanRow(st, lo, hi, d, t, rnd=Math.random){
  const count=hi-lo+1, maxB=swMaxBlocked(count);
  let p=clamp(st.path|0, lo, hi); const r0=rnd(); p=clamp(p + (r0<.3?-1:r0<.6?1:0), lo, hi); st.path=p;
  const nB=clamp(Math.floor(count*swBlockShare(d)+rnd()), 1, maxB);
  const pool=shuffle([]. concat(Array.from({length:count},(_,i)=>lo+i)).filter(l=>l!==p), rnd);
  const used=new Set([p]), items=[], blocked=[]; let drifter=false;
  const nbr=l=>shuffle([l-1,l+1],rnd).find(n=>n>=lo&&n<=hi&&!used.has(n));
  while(blocked.length<nB && pool.length){
    const l=pool.shift(); if(used.has(l)) continue; const rem=nB-blocked.length; let it=null;
    if(rem>=2 && !drifter && t>=SW_DRIFT_FROM_SECONDS && rnd()<.14+.22*d){ const n=nbr(l); if(n!==undefined){ drifter=true; it={ kind:'jelly', drift:true, lanes:[Math.min(l,n),Math.max(l,n)] }; } }
    if(!it && rem>=2 && d>=.12 && rnd()<.12+.2*d){ const n=nbr(l); if(n!==undefined) it={ kind:'rock', wall:true, lanes:[Math.min(l,n),Math.max(l,n)] }; }
    if(!it){ const roll=rnd(); const kind=roll<.42?'rock':roll<.74?'jelly':'coral'; it={ kind, lanes:[l] }; if(kind==='rock' && rnd()<.2+.35*d) it.cluster=true; }
    it.lanes.forEach(x=>{ used.add(x); blocked.push(x); }); items.push(it);
  }
  const free=[]; for(let l=lo;l<=hi;l++) if(!used.has(l) || l===p) free.push(l);
  return { path:p, count, items, blocked, free };
}
