/* ================= BUBBLE BUS — PROPOSED rewards (draft for Zokenomics review) =================
   Pays through the shared mini path: creditStarfish -> ECO.ensureDay + ECO.cardsEarn, noteWin via opts.onWin.
   economy.js is not touched; every number below is a constant here.

   Rule:  a NEW level (never cleared before) pays a base amount for its tier  +  a 3-star bonus if it is cleared
          perfectly (first try, no hints) the first time.
   Tiers:  levels 1-6 pay 3  |  7-12 pay 4  |  13-18 pay 5     3-star bonus +3
   Max per level:  6 (L1-6)  /  7 (L7-12)  /  8 (L13-18)  — Last Ball pays 8-20 a round, Word Reef 9-18.
   Max for the whole game (all 18 levels, once): 6*6 + 6*7 + 6*8 = 126 starfish.
   Replaying a cleared level pays 0 (stars are still tracked as a personal best). Idling, hints and wrong tries pay nothing.
   noteWin (progress toward the 5-win bonus chest) only on the FIRST clear of the milestone levels 6, 12 and 18. */
export const BB_TIERS = [ { upTo:6, base:3 }, { upTo:12, base:4 }, { upTo:18, base:5 } ];
export const BB_STAR3_BONUS = 3;
export const BB_MILESTONES = [6, 12, 18];
export const BB_LEVEL_COUNT = 18;

export function bbBase(level){ for(const t of BB_TIERS) if(level<=t.upTo) return t.base; return BB_TIERS[BB_TIERS.length-1].base; }
/** level = 1-based number, stars = 1..3 for this run, alreadyCleared = this level was cleared before */
export function bbPay({ level, stars, alreadyCleared }){
  if(alreadyCleared) return { base:0, bonus:0, total:0, countsWin:false };
  const base=bbBase(level), bonus=stars>=3?BB_STAR3_BONUS:0;
  return { base, bonus, total:base+bonus, countsWin:BB_MILESTONES.includes(level) };
}
export const bbMax = level=>bbBase(level)+BB_STAR3_BONUS;
export const bbTotalMax = ()=>{ let t=0; for(let l=1;l<=BB_LEVEL_COUNT;l++) t+=bbMax(l); return t; };
/** stars for a run: 3 = first try with no hints, 2 = at most 2 wrong tries, 1 = otherwise */
export function bbStars({ tries, hints }){ return (tries===0&&hints===0)?3:(tries<=2?2:1); }
