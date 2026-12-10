/* ================= WORD REEF — PROPOSED rewards (draft for Zokenomics review) =================
   Pays through the shared mini path: creditStarfish -> ECO.ensureDay + ECO.cardsEarn, noteWin via opts.onWin.
   economy.js is not touched; every number is one of these constants.

   Rule:  1 starfish per word found  +  a finish bonus when the WHOLE board is found.
   Max per round:  Easy 6+3 = 9   |  Medium 8+5 = 13   |  Hard 10+8 = 18   (Last Ball pays 8-20, Reef Chess ~10-40).
   No pay for idling: there is no time pay at all; only found words count.
   No pay for replaying the same solved board: a solved "level:seed" is remembered (last WS_SOLVED_MEMORY boards)
   and pays 0 if it ever comes round again; every round also pays at most once (H.paid).
   Leaving early pays the words found only if at least half of the list was found (stops "find one, leave, reroll").
   noteWin (toward the 5-win bonus chest) only for a fully solved Medium or Hard board. */
export const WS_PER_WORD = 1;
export const WS_FINISH = { easy:3, medium:5, hard:8 };
export const WS_WIN_COUNTS = { easy:false, medium:true, hard:true };
export const WS_PARTIAL_MIN_FRAC = 0.5;
export const WS_SOLVED_MEMORY = 30;

/** found/total = words found / words on the board. finished = all found. alreadySolved = this exact board was paid before. */
export function wsPay({ level, found, total, finished, alreadySolved }){
  const none={ words:0, finish:0, total:0, countsWin:false };
  if(alreadySolved) return none;
  found=Math.max(0, Math.min(found|0, total|0));
  const enough = finished || found >= Math.ceil((total|0) * WS_PARTIAL_MIN_FRAC);
  if(!enough) return none;
  const words = found * WS_PER_WORD;
  const finish = finished ? (WS_FINISH[level]|0) : 0;
  return { words, finish, total:words+finish, countsWin: !!finished && !!WS_WIN_COUNTS[level] };
}
export function wsMax(level, total){ return (total|0)*WS_PER_WORD + (WS_FINISH[level]|0); }
