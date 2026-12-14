/* ZKIDZ Reef Checkers — pure rules + AI. No DOM. Men: standard American checkers. Kings: FLYING kings (Dec 15, Zander's request).
   Same square numbering as chess/engine.js (sq = rank*8+file, a1 = 0), so it sits on the Reef Chess board.
   Dark squares are the ones where (file+rank) is even. Coral (W) starts on ranks 1-3 and moves up; Deep Sea (B) the other way.
   Pieces on the board: 1 = Coral man, 2 = Coral king, -1 = Deep man, -2 = Deep king.
   Men: move one step diagonally forward; jump an adjacent opponent into the empty square behind it; multi-jumps continue;
        reaching the far row crowns the man and ends its turn.
   Kings fly: slide any distance along a diagonal through empty squares. A king captures an opponent at any distance along a
        diagonal when every square between is empty and the square directly beyond the opponent is empty; it may then land on ANY
        empty square beyond that opponent until something blocks the diagonal. Chains continue while another capture is possible.
        A captured piece stays on the board until the chain ends, blocks the diagonal, and can't be jumped twice in one chain.
   Jumping is mandatory (any jump, not necessarily the longest). The side with no pieces or no moves loses.
   Draw after 40 moves each (CK_DRAW_PLIES) with no jump and no man moved (only kings sliding). */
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

const step = (sq, df, dr, n = 1) => {
  const f = (sq & 7) + df * n, r = (sq >> 3) + dr * n;
  return (f < 0 || f > 7 || r < 0 || r > 7) ? -1 : r * 8 + f;
};

/* Men: unchanged American jumps (adjacent opponent, landing right behind it). */
function manJumps(b, from, out) {
  const side = b[from] > 0 ? 1 : -1, dirs = side > 0 ? W_DIRS : B_DIRS;
  const caps = [], path = [];
  const rec = sq => {
    let found = false;
    for (const [df, dr] of dirs) {
      const mid = step(sq, df, dr), land = step(sq, df, dr, 2);
      if (land < 0) continue;
      const mp = b[mid];
      if (!mp || (mp > 0) === (side > 0) || caps.includes(mid)) continue;
      if (b[land] !== 0 && land !== from) continue;
      found = true;
      caps.push(mid); path.push(land);
      const crown = side > 0 ? (land >> 3) === 7 : (land >> 3) === 0;
      if (crown || !rec(land)) out.push({ from, to: land, path: path.slice(), caps: caps.slice(), jump: true, crown, king: false });
      caps.pop(); path.pop();
    }
    return found;
  };
  rec(from);
}

/* Flying kings. caps = pieces captured earlier in this chain: still on the board, act as blockers, cannot be jumped again. */
function kingJumps(b, from, out) {
  const side = b[from] > 0 ? 1 : -1;
  const caps = [], path = [];
  const rec = sq => {
    let found = false;
    for (const [df, dr] of K_DIRS) {
      // slide over empty squares (the king's own start square is empty for it) until a piece
      let n = 1, s = step(sq, df, dr);
      while (s >= 0 && (b[s] === 0 || s === from) && !caps.includes(s)) { n++; s = step(sq, df, dr, n); }
      if (s < 0 || caps.includes(s)) continue;
      const p = b[s];
      if ((p > 0) === (side > 0)) continue;            // own piece blocks
      const beyond = step(sq, df, dr, n + 1);
      if (beyond < 0 || !((b[beyond] === 0) || beyond === from) || caps.includes(beyond)) continue;   // need an empty square right behind it
      // landings: every empty square from 'beyond' on, until blocked
      let k = n + 1, land = beyond;
      while (land >= 0 && (b[land] === 0 || land === from) && !caps.includes(land)) {
        found = true;
        caps.push(s); path.push(land);
        if (!rec(land)) out.push({ from, to: land, path: path.slice(), caps: caps.slice(), jump: true, crown: false, king: true });
        caps.pop(); path.pop();
        k++; land = step(sq, df, dr, k);
      }
    }
    return found;
  };
  rec(from);
}

/* all legal moves for the side to move. If any jump exists, only jumps are returned (mandatory capture). */
export function ckMoves(st) {
  const b = st.b, side = st.stm, jumps = [];
  for (let s = 0; s < 64; s++) {
    const p = b[s]; if (!p || (p > 0) !== (side > 0)) continue;
    if (Math.abs(p) === KING) kingJumps(b, s, jumps); else manJumps(b, s, jumps);
  }
  if (jumps.length) return jumps;
  const out = [];
  for (let s = 0; s < 64; s++) {
    const p = b[s]; if (!p || (p > 0) !== (side > 0)) continue;
    if (Math.abs(p) === KING) {
      for (const [df, dr] of K_DIRS) {
        for (let n = 1; ; n++) {
          const to = step(s, df, dr, n);
          if (to < 0 || b[to]) break;
          out.push({ from: s, to, path: [to], caps: [], jump: false, crown: false, king: true });
        }
      }
    } else {
      const dirs = side > 0 ? W_DIRS : B_DIRS;
      for (const [df, dr] of dirs) {
        const to = step(s, df, dr);
        if (to < 0 || b[to]) continue;
        out.push({ from: s, to, path: [to], caps: [], jump: false, crown: side > 0 ? (to >> 3) === 7 : (to >> 3) === 0, king: false });
      }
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
const MAN_V = 100, KING_V = 210;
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
