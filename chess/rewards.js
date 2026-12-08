/* ================= REWARDS — Zander t66u =================
   "starfish earned by time played and win and eating the opponent pieces"
   All three parts are given only in bot games. 2P pays nothing so kids can't farm it.
   Paid at game end, or when the player leaves mid-game: time plus captures,
   with no win bonus unless they won. noteWin stays limited to wins against Medium or Pro.
   Every number lives in a clearly marked constant. Paid through ECO.ensureDay +
   ECO.cardsEarn / creditStarfish. No leaderboard / submit_score. */
export const RC_TIME_PER_MIN = 1;  // starfish per full minute played
export const RC_TIME_CAP     = 10; // time pay never more than this per game
export const RC_CAP_PAWN     = 1;  // each opponent pawn the player captures
export const RC_CAP_KNIGHT   = 3;
export const RC_CAP_BISHOP   = 3;
export const RC_CAP_ROOK     = 5;
export const RC_CAP_QUEEN    = 9;
export const RC_WIN_EASY     = 5;
export const RC_WIN_MEDIUM   = 10;
export const RC_WIN_PRO      = 20;
export const RC_ACTIVE_GAP_MS = 60000; // active-play rule (not a reward amount): after each human move, at most this many ms of visible time count

export const RC_CAP_VALUE = {
  pawn:   RC_CAP_PAWN,
  knight: RC_CAP_KNIGHT,
  bishop: RC_CAP_BISHOP,
  rook:   RC_CAP_ROOK,
  queen:  RC_CAP_QUEEN
};

export function reefMinutes(ms){
  return Math.max(0, Math.floor((Math.max(0, ms)|0) / 60000));
}

export function reefTimePay(minutes){
  return Math.min(RC_TIME_CAP, Math.max(0, minutes|0) * RC_TIME_PER_MIN);
}

export function reefWinBonus(level, won){
  if(!won) return 0;
  if(level==='easy') return RC_WIN_EASY;
  if(level==='medium') return RC_WIN_MEDIUM;
  if(level==='pro') return RC_WIN_PRO;
  return 0;
}

/** versus: 'bot' | '2p'. won: true only if the human (Team Coral) checkmated the bot. */
export function reefPay({ versus, minutes, captureSum, won, level }){
  if(versus!=='bot') return { time:0, captures:0, win:0, total:0, countsWin:false, farm:false };
  const time = reefTimePay(minutes);
  const captures = Math.max(0, captureSum|0);
  const win = reefWinBonus(level, !!won);
  const countsWin = !!won && (level==='medium' || level==='pro');
  return { time, captures, win, total:time+captures+win, countsWin, farm:true };
}
