/* ================= REEF CHECKERS REWARDS — PROPOSAL (needs Zander's OK on the numbers) =================
   Same rules as Reef Chess pay: bot games only (2P pays 0), time counts only ACTIVE play (the RC_ACTIVE_GAP_MS
   logic in chess.js), and a session is always paid in the mode it STARTED in. Paid through creditStarfish at game end
   or when the player leaves mid-game (time + jumps + kings, no win bonus unless they won). noteWin only on Medium/Pro wins.
   Every number lives in a constant here. Chess pay lives in rewards.js and is untouched.
   Max per game: time 10 + jumps 12 + kings 4x2=8 + Pro win 20 = 50  (Easy win 35, Medium win 40). */
export const CK_TIME_PER_MIN = 1;   // starfish per full ACTIVE minute
export const CK_TIME_CAP     = 10;  // time pay never more than this per game
export const CK_CAP_PIECE    = 1;   // each opponent piece the player jumps (there are only 12)
export const CK_KING_BONUS   = 2;   // each king the player makes
export const CK_KING_CAP     = 4;   // kings that pay per game (so a long game cannot farm crowns)
export const CK_WIN_EASY     = 5;
export const CK_WIN_MEDIUM   = 10;
export const CK_WIN_PRO      = 20;

export function ckWinBonus(level, won){
  if(!won) return 0;
  return level==='easy'?CK_WIN_EASY : level==='medium'?CK_WIN_MEDIUM : level==='pro'?CK_WIN_PRO : 0;
}
export function ckMaxPay(level){
  return CK_TIME_CAP + 12*CK_CAP_PIECE + CK_KING_CAP*CK_KING_BONUS + ckWinBonus(level, true);
}
/** versus: 'bot' | '2p'. captures = opponent pieces the human jumped. kings = kings the human made. won: human won. */
export function ckPay({ versus, minutes, captures, kings, won, level }){
  if(versus!=='bot') return { time:0, captures:0, kings:0, win:0, total:0, countsWin:false, farm:false };
  const time = Math.min(CK_TIME_CAP, Math.max(0, minutes|0) * CK_TIME_PER_MIN);
  const cap = Math.min(12, Math.max(0, captures|0)) * CK_CAP_PIECE;
  const kg = Math.min(CK_KING_CAP, Math.max(0, kings|0)) * CK_KING_BONUS;
  const win = ckWinBonus(level, !!won);
  const countsWin = !!won && (level==='medium' || level==='pro');
  return { time, captures:cap, kings:kg, win, total:time+cap+kg+win, countsWin, farm:true };
}
