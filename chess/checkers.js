/* ZKIDZ Reef Checkers — pure rules + AI. No DOM. Standard American checkers (8x8, dark squares).
   Same square numbering as chess/engine.js (sq = rank*8+file, a1 = 0), so it sits on the Reef Chess board.
   Dark squares are the ones where (file+rank) is even. Coral (W) starts on ranks 1-3 and moves up; Deep Sea (B) the other way.
   Pieces on the board: 1 = Coral man, 2 = Coral king, -1 = Deep man, -2 = Deep king.
   Rules: men move one step diagonally forward; kings both ways; jumping is mandatory; multi-jumps must be completed;
   a man that reaches the far row becomes a king and its turn ends; the side with no pieces or no moves loses;
   draw after 40 moves each (CK_DRAW_PLIES) with no jump and no man moved (only kings shuffling). */
export const CK_W = 1, CK_B = -1;
export const MAN = 1, KING = 2;
export const CK_DRAW_PLIES = 80;   // 40 moves by each side
export const CK_PERFT_REF = [1, 7, 49, 302, 1469, 7361];

const K_DIRS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
const W_DIRS = [[1, 1], [-1, 1]];
const B_DIRS = [[1, -1], [-1, -1]];

export const ckAlg = s => 'abcdefgh'[s & 7] + (1 + (s >> 3));

export function ckFresh() {
  const b = new Int8Array(64);
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    if ((f + r) % 2) continue;
    if (r < 3) b[r * 8 + f] = 1; else if (r > 4) b[r * 8 + f] = -1;
  }
  return { b, stm: CK_W, quiet: 0, ply: 0 };
}
export function ckClone(st) { return { b: Int8Array.from(st.b), stm: st.stm, quiet: st.quiet, ply: st.ply }; }
/* build a position from rows (rank 8 first), chars: w W b B . ; handy for tests */
export function ckFromRows(rows, stm = CK_W) {
  const b = new Int8Array(64);
  rows.forEach((row, i) => { const r = 7 - i; for (let f = 0; f < 8; f++) {
    const c = row[f]; b[r * 8 + f] = c === 'w' ? 1 : c === 'W' ? 2 : c === 'b' ? -1 : c === 'B' ? -2 : 0; } });
  return { b, stm, quiet: 0, ply: 0 };
}

function jumpsFor(b, from, out) {
  const p = b[from], side = p > 0 ? 1 : -1, king = Math.abs(p) === KING;
  const dirs = king ? K_DIRS : (side > 0 ? W_DIRS : B_DIRS);
  const caps = [], path = [];
  const rec = sq => {
    let found = false;
    for (const [df, dr] of dirs) {
      const f = (sq & 7) + df, r = (sq >> 3) + dr, f2 = f + df, r2 = r + dr;
      if (f2 < 0 || f2 > 7 || r2 < 0 || r2 > 7) continue;
      const mid = r * 8 + f, land = r2 * 8 + f2, mp = b[mid];
      if (!mp || (mp > 0) === (side > 0) || caps.includes(mid)) continue;
      if (b[land] !== 0 && land !== from) continue;
      found = true;
      caps.push(mid); path.push(land);
      const crown = !king && (side > 0 ? r2 === 7 : r2 === 0);
      if (crown || !rec(land)) out.push({ from, to: land, path: path.slice(), caps: caps.slice(), jump: true, crown, king });
      caps.pop(); path.pop();
    }
    return found;
  };
  rec(from);
}

/* all legal moves for the side to move. If any jump exists, only jumps are returned (mandatory capture). */
export function ckMoves(st) {
  const b = st.b, side = st.stm, jumps = [];
  for (let s = 0; s < 64; s++) { const p = b[s]; if (p && (p > 0) === (side > 0)) jumpsFor(b, s, jumps); }
  if (jumps.length) return jumps;
  const out = [];
  for (let s = 0; s < 64; s++) {
    const p = b[s]; if (!p || (p > 0) !== (side > 0)) continue;
    const king = Math.abs(p) === KING, dirs = king ? K_DIRS : (side > 0 ? W_DIRS : B_DIRS);
    for (const [df, dr] of dirs) {
      const f = (s & 7) + df, r = (s >> 3) + dr;
      if (f < 0 || f > 7 || r < 0 || r > 7) continue;
      const to = r * 8 + f;
      if (b[to]) continue;
      out.push({ from: s, to, path: [to], caps: [], jump: false, crown: !king && (side > 0 ? r === 7 : r === 0), king });
    }
  }
  return out;
}

export function ckMake(st, m) {
  const b = st.b, p = b[m.from];
  const u = { m, p, quiet: st.quiet, capP: m.caps.map(s => b[s]) };
  b[m.from] = 0;
  for (const s of m.caps) b[s] = 0;
  b[m.to] = m.crown ? p * 2 : p;
  st.quiet = (m.caps.length || Math.abs(p) === MAN) ? 0 : st.quiet + 1;
  st.stm = -st.stm; st.ply++;
  return u;
}
export function ckUnmake(st, u) {
  const m = u.m, b = st.b;
  st.stm = -st.stm; st.ply--; st.quiet = u.quiet;
  b[m.to] = 0;
  m.caps.forEach((s, i) => { b[s] = u.capP[i]; });
  b[m.from] = u.p;
}

/* null while playing; 'win' (the side to move has no pieces or no moves, so the OTHER side won); 'draw' */
export function ckOutcome(st, moves) {
  const mv = moves || ckMoves(st);
  if (!mv.length) return 'win';
  if (st.quiet >= CK_DRAW_PLIES) return 'draw';
  return null;
}
export const ckWinner = (st, res) => res === 'win' ? -st.stm : 0;

export function ckFindPath(st, from, path) {
  return ckMoves(st).find(m => m.from === from && m.path.length === path.length && m.path.every((s, i) => s === path[i])) || null;
}
export function ckPerft(st, depth) {
  if (depth === 0) return 1;
  const mv = ckMoves(st); if (depth === 1) return mv.length;
  let n = 0;
  for (const m of mv) { const u = ckMake(st, m); n += ckPerft(st, depth - 1); ckUnmake(st, u); }
  return n;
}
export function ckCount(st) {
  let wm = 0, wk = 0, bm = 0, bk = 0;
  for (let s = 0; s < 64; s++) { const p = st.b[s]; if (p === 1) wm++; else if (p === 2) wk++; else if (p === -1) bm++; else if (p === -2) bk++; }
  return { wm, wk, bm, bk };
}

/* ---------------- AI ---------------- */
const MAN_V = 100, KING_V = 165;
export function ckEval(st) {           // from White's point of view
  const b = st.b; let sc = 0, wMat = 0, bMat = 0;
  const wk = [], bk = [], wAll = [], bAll = [];
  for (let s = 0; s < 64; s++) {
    const p = b[s]; if (!p) continue;
    const f = s & 7, r = s >> 3, centre = (f >= 2 && f <= 5 ? 3 : 0) + (r >= 2 && r <= 5 ? 2 : 0);
    if (p > 0) {
      wAll.push(s);
      if (p === 1) { wMat += MAN_V; sc += MAN_V + r * 5 + centre + (r === 0 ? 8 : 0); }
      else { wMat += KING_V; sc += KING_V + centre * 2; wk.push(s); }
    } else {
      bAll.push(s);
      if (p === -1) { bMat += MAN_V; sc -= MAN_V + (7 - r) * 5 + centre + (r === 7 ? 8 : 0); }
      else { bMat += KING_V; sc -= KING_V + centre * 2; bk.push(s); }
    }
  }
  // the side that is ahead brings its kings closer so a won ending actually finishes
  const closer = (ks, foes) => { let d = 0; for (const k of ks) { let m = 99; for (const e of foes) { const x = Math.abs((k & 7) - (e & 7)) + Math.abs((k >> 3) - (e >> 3)); if (x < m) m = x; } d += m; } return d; };
  if (wMat > bMat + 50 && wk.length && bAll.length) sc -= closer(wk, bAll) * 3;
  else if (bMat > wMat + 50 && bk.length && wAll.length) sc += closer(bk, wAll) * 3;
  return sc;
}

class Budget { constructor(nodes, ms) { this.nodes = nodes; this.left = nodes; this.t1 = ms ? now() + ms : 0; this.out = false; } }
const now = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

function order(mv) { mv.sort((a, b) => (b.caps.length * 10 + (b.crown ? 5 : 0)) - (a.caps.length * 10 + (a.crown ? 5 : 0))); return mv; }

function search(st, depth, a, bt, ext, bud) {
  const moves = ckMoves(st);
  if (!moves.length) return -9000 + st.ply;
  if (bud.out) return 0;
  if (--bud.left <= 0 || (bud.t1 && (bud.left & 255) === 0 && now() > bud.t1)) { bud.out = true; return 0; }
  if (depth <= 0) {
    if (!moves[0].jump || ext >= 6) return ckEval(st) * st.stm;   // keep playing out forced jumps so the score is not a mid-capture guess
    ext++;
  }
  order(moves);
  let best = -1e9;
  for (const m of moves) {
    const u = ckMake(st, m);
    const sc = -search(st, depth - 1, -bt, -a, ext, bud);
    ckUnmake(st, u);
    if (bud.out) return 0;
    if (sc > best) best = sc;
    if (sc > a) a = sc;
    if (a >= bt) break;
  }
  return best;
}

function rootSearch(st, moves, depth, bud, jitter) {
  let best = null, bestSc = -1e9; const scored = [];
  order(moves);
  for (const m of moves) {
    const u = ckMake(st, m);
    const sc = -search(st, depth - 1, -1e9, 1e9, 0, bud);
    ckUnmake(st, u);
    if (bud.out) return null;
    scored.push([m, sc]);
    if (sc > bestSc) { bestSc = sc; best = m; }
  }
  if (jitter) { const near = scored.filter(x => x[1] >= bestSc - jitter); return near[(Math.random() * near.length) | 0][0]; }
  return best;
}

export const CK_PRO_MS = 350;       // wall-clock cap so Pro stays snappy on a phone
export const CK_PRO_NODES = 90000;  // and a node cap so the cost does not depend on the device
export const CK_PRO_DEPTH = 12;
export const CK_MED_DEPTH = 4;

export function ckPickEasy(st, rng = Math.random) {
  const mv = ckMoves(st); if (!mv.length) return null;
  if (mv.length === 1) return mv[0];
  if (rng() < 0.3) return rootSearch(st, mv, 2, new Budget(2000, 0), 0) || mv[0];   // now and then it sees one move ahead
  return mv[(rng() * mv.length) | 0];
}
export function ckPickMedium(st) {
  const mv = ckMoves(st); if (!mv.length) return null;
  if (mv.length === 1) return mv[0];
  return rootSearch(st, mv, CK_MED_DEPTH, new Budget(20000, 0), 6) || mv[0];
}
export function ckPickPro(st, ms = CK_PRO_MS, nodes = CK_PRO_NODES) {
  const mv = ckMoves(st); if (!mv.length) return null;
  if (mv.length === 1) return mv[0];
  const bud = new Budget(nodes, ms); let best = mv[0];
  const stats = { depth: 0 };
  for (let d = 2; d <= CK_PRO_DEPTH; d++) {
    const r = rootSearch(st, mv.slice(), d, bud, 0);
    if (!r) break;
    best = r; stats.depth = d;
    if (bud.left < nodes * 0.02) break;
  }
  ckPickPro.last = stats;
  return best;
}
export function ckPickAi(st, level) {
  if (level === 'easy') return ckPickEasy(st);
  if (level === 'medium') return ckPickMedium(st);
  return ckPickPro(st);
}
