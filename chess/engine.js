/* ZKIDZ Reef Chess — pure rules + AI. No DOM. Start perft d3 must be 8902. */
export const W = 1, B = -1;
export const P = 1, N = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export const NAMES = { 1:'pawn', 2:'knight', 3:'bishop', 4:'rook', 5:'queen', 6:'king' };
export const GLYPH = {
  [P]: { [W]:'♙', [B]:'♟' }, [N]: { [W]:'♘', [B]:'♞' },
  [3]: { [W]:'♗', [B]:'♝' }, [4]: { [W]:'♖', [B]:'♜' },
  [5]: { [W]:'♕', [B]:'♛' }, [6]: { [W]:'♔', [B]:'♚' }
};
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const PIECE_CH = { p:P, n:N, b:BISHOP, r:ROOK, q:QUEEN, k:KING };
const CH_PIECE = { [P]:'p', [N]:'n', [3]:'b', [4]:'r', [5]:'q', [6]:'k' };

const N_OFF = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const K_OFF = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const B_DIR = [[1,1],[1,-1],[-1,1],[-1,-1]];
const R_DIR = [[1,0],[-1,0],[0,1],[0,-1]];
const Q_DIR = [...B_DIR, ...R_DIR];

export const fileOf = s => s & 7;
export const rankOf = s => s >> 3;
export const sqOf = (f, r) => (r << 3) | f;
export const inBoard = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
export const alg = s => 'abcdefgh'[fileOf(s)] + (1 + rankOf(s));

export function fresh(fen) {
  return parseFen(fen || START_FEN);
}

export function parseFen(fen) {
  const [place, stm, cas, ep, half, full] = fen.trim().split(/\s+/);
  const b = new Int8Array(64);
  let i = 0, wk = -1, bk = -1;
  for (const ch of place) {
    if (ch === '/') continue;
    if (ch >= '1' && ch <= '8') { i += ch.charCodeAt(0) - 48; continue; }
    const side = ch === ch.toUpperCase() ? W : B;
    const typ = PIECE_CH[ch.toLowerCase()];
    const r = 7 - ((i / 8) | 0), f = i % 8; // FEN starts at a8
    const s = sqOf(f, r);
    b[s] = typ * side;
    if (typ === KING) { if (side === W) wk = s; else bk = s; }
    i++;
  }
  let castle = 0;
  if (cas && cas !== '-') {
    if (cas.includes('K')) castle |= 1;
    if (cas.includes('Q')) castle |= 2;
    if (cas.includes('k')) castle |= 4;
    if (cas.includes('q')) castle |= 8;
  }
  let epSq = -1;
  if (ep && ep !== '-') epSq = sqOf(ep.charCodeAt(0) - 97, ep.charCodeAt(1) - 49);
  return {
    b, stm: stm === 'b' ? B : W, castle, ep: epSq,
    half: half ? +half : 0, full: full ? +full : 1, wk, bk
  };
}

export function toFen(st) {
  let out = '', i = 0;
  for (let r = 7; r >= 0; r--) {
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = st.b[sqOf(f, r)];
      if (!p) { empty++; continue; }
      if (empty) { out += empty; empty = 0; }
      const ch = CH_PIECE[Math.abs(p)];
      out += p > 0 ? ch.toUpperCase() : ch;
    }
    if (empty) out += empty;
    if (r) out += '/';
  }
  const cas = (st.castle & 1 ? 'K' : '') + (st.castle & 2 ? 'Q' : '') +
    (st.castle & 4 ? 'k' : '') + (st.castle & 8 ? 'q' : '');
  out += st.stm === W ? ' w ' : ' b ';
  out += cas || '-';
  out += ' ' + (st.ep < 0 ? '-' : alg(st.ep));
  out += ' ' + st.half + ' ' + st.full;
  return out;
}

export function clone(st) {
  return {
    b: Int8Array.from(st.b), stm: st.stm, castle: st.castle, ep: st.ep,
    half: st.half, full: st.full, wk: st.wk, bk: st.bk
  };
}

function pieceAt(st, s) { return st.b[s]; }

export function attacked(st, sq, by) {
  const f0 = fileOf(sq), r0 = rankOf(sq);
  // pawns
  const pr = r0 - by; // pawn of `by` sits one rank toward its own back (attacks forward onto sq)
  if (pr >= 0 && pr < 8) {
    if (f0 > 0 && st.b[sqOf(f0 - 1, pr)] === P * by) return true;
    if (f0 < 7 && st.b[sqOf(f0 + 1, pr)] === P * by) return true;
  }
  for (const [df, dr] of N_OFF) {
    const f = f0 + df, r = r0 + dr;
    if (inBoard(f, r) && st.b[sqOf(f, r)] === N * by) return true;
  }
  for (const [df, dr] of K_OFF) {
    const f = f0 + df, r = r0 + dr;
    if (inBoard(f, r) && st.b[sqOf(f, r)] === KING * by) return true;
  }
  for (const [df, dr] of B_DIR) {
    for (let s = 1; ; s++) {
      const f = f0 + df * s, r = r0 + dr * s;
      if (!inBoard(f, r)) break;
      const p = st.b[sqOf(f, r)];
      if (!p) continue;
      if (p === BISHOP * by || p === QUEEN * by) return true;
      break;
    }
  }
  for (const [df, dr] of R_DIR) {
    for (let s = 1; ; s++) {
      const f = f0 + df * s, r = r0 + dr * s;
      if (!inBoard(f, r)) break;
      const p = st.b[sqOf(f, r)];
      if (!p) continue;
      if (p === ROOK * by || p === QUEEN * by) return true;
      break;
    }
  }
  return false;
}

export function inCheck(st, side = st.stm) {
  const k = side === W ? st.wk : st.bk;
  return k >= 0 && attacked(st, k, -side);
}

function pushMove(list, from, to, typ, cap, flags, promo) {
  list.push({ from, to, typ, cap: cap || 0, flags: flags || 0, promo: promo || 0 });
}

/* flags: 1=double, 2=ep, 4=castleK, 8=castleQ, 16=promo */
export const F_DBL = 1, F_EP = 2, F_CK = 4, F_CQ = 8, F_PROMO = 16;

function genPseudo(st, list) {
  const side = st.stm, enemy = -side;
  const b = st.b;
  for (let s = 0; s < 64; s++) {
    const p = b[s];
    if (!p || (p > 0 ? W : B) !== side) continue;
    const typ = Math.abs(p);
    const f0 = fileOf(s), r0 = rankOf(s);
    if (typ === P) {
      const dir = side === W ? 1 : -1;
      const start = side === W ? 1 : 6;
      const last = side === W ? 7 : 0;
      const r1 = r0 + dir;
      if (inBoard(f0, r1) && !b[sqOf(f0, r1)]) {
        const to = sqOf(f0, r1);
        if (r1 === last) pushMove(list, s, to, typ, 0, F_PROMO, QUEEN);
        else {
          pushMove(list, s, to, typ, 0, 0, 0);
          const r2 = r0 + 2 * dir;
          if (r0 === start && inBoard(f0, r2) && !b[sqOf(f0, r2)])
            pushMove(list, s, sqOf(f0, r2), typ, 0, F_DBL, 0);
        }
      }
      for (const df of [-1, 1]) {
        const f = f0 + df, r = r0 + dir;
        if (!inBoard(f, r)) continue;
        const to = sqOf(f, r);
        const cap = b[to];
        if (cap && (cap > 0 ? W : B) === enemy) {
          if (r === last) pushMove(list, s, to, typ, cap, F_PROMO, QUEEN);
          else pushMove(list, s, to, typ, cap, 0, 0);
        } else if (to === st.ep) {
          pushMove(list, s, to, typ, P * enemy, F_EP, 0);
        }
      }
    } else if (typ === N) {
      for (const [df, dr] of N_OFF) {
        const f = f0 + df, r = r0 + dr;
        if (!inBoard(f, r)) continue;
        const to = sqOf(f, r), cap = b[to];
        if (!cap || (cap > 0 ? W : B) === enemy) pushMove(list, s, to, typ, cap, 0, 0);
      }
    } else if (typ === KING) {
      for (const [df, dr] of K_OFF) {
        const f = f0 + df, r = r0 + dr;
        if (!inBoard(f, r)) continue;
        const to = sqOf(f, r), cap = b[to];
        if (!cap || (cap > 0 ? W : B) === enemy) pushMove(list, s, to, typ, cap, 0, 0);
      }
    } else {
      const dirs = typ === BISHOP ? B_DIR : typ === ROOK ? R_DIR : Q_DIR;
      for (const [df, dr] of dirs) {
        for (let step = 1; ; step++) {
          const f = f0 + df * step, r = r0 + dr * step;
          if (!inBoard(f, r)) break;
          const to = sqOf(f, r), cap = b[to];
          if (!cap) { pushMove(list, s, to, typ, 0, 0, 0); continue; }
          if ((cap > 0 ? W : B) === enemy) pushMove(list, s, to, typ, cap, 0, 0);
          break;
        }
      }
    }
  }
  // castling
  if (side === W) {
    if ((st.castle & 1) && !b[5] && !b[6])
      pushMove(list, 4, 6, KING, 0, F_CK, 0);
    if ((st.castle & 2) && !b[3] && !b[2] && !b[1])
      pushMove(list, 4, 2, KING, 0, F_CQ, 0);
  } else {
    if ((st.castle & 4) && !b[61] && !b[62])
      pushMove(list, 60, 62, KING, 0, F_CK, 0);
    if ((st.castle & 8) && !b[59] && !b[58] && !b[57])
      pushMove(list, 60, 58, KING, 0, F_CQ, 0);
  }
}

const CASTLE_MASK = new Int8Array(64);
CASTLE_MASK[0] = 2;  // a1
CASTLE_MASK[4] = 3;  // e1
CASTLE_MASK[7] = 1;  // h1
CASTLE_MASK[56] = 8; // a8
CASTLE_MASK[60] = 12;// e8
CASTLE_MASK[63] = 4; // h8

export function makeMove(st, m) {
  const undo = {
    from: m.from, to: m.to, typ: m.typ, cap: m.cap, flags: m.flags, promo: m.promo,
    castle: st.castle, ep: st.ep, half: st.half, full: st.full,
    wk: st.wk, bk: st.bk, capturedSq: -1, rookFrom: -1, rookTo: -1, rookPiece: 0
  };
  const side = st.stm, b = st.b;
  const piece = b[m.from];
  b[m.from] = 0;
  let dest = m.to;
  if (m.flags & F_EP) {
    const capSq = m.to + (side === W ? -8 : 8);
    undo.capturedSq = capSq;
    undo.cap = b[capSq];
    b[capSq] = 0;
    b[dest] = piece;
  } else if (m.flags & F_CK) {
    b[dest] = piece;
    const rf = side === W ? 7 : 63, rt = side === W ? 5 : 61;
    undo.rookFrom = rf; undo.rookTo = rt; undo.rookPiece = b[rf];
    b[rt] = b[rf]; b[rf] = 0;
  } else if (m.flags & F_CQ) {
    b[dest] = piece;
    const rf = side === W ? 0 : 56, rt = side === W ? 3 : 59;
    undo.rookFrom = rf; undo.rookTo = rt; undo.rookPiece = b[rf];
    b[rt] = b[rf]; b[rf] = 0;
  } else {
    b[dest] = (m.flags & F_PROMO) ? (m.promo * side) : piece;
  }
  if (Math.abs(piece) === KING) {
    if (side === W) st.wk = dest; else st.bk = dest;
  }
  st.castle &= ~(CASTLE_MASK[m.from] | CASTLE_MASK[m.to]);
  st.ep = (m.flags & F_DBL) ? (m.from + m.to) >> 1 : -1;
  if (Math.abs(piece) === P || m.cap || (m.flags & F_EP)) st.half = 0;
  else st.half++;
  if (side === B) st.full++;
  st.stm = -side;
  return undo;
}

export function unmakeMove(st, u) {
  const b = st.b;
  st.stm = -st.stm;
  st.castle = u.castle; st.ep = u.ep; st.half = u.half; st.full = u.full;
  st.wk = u.wk; st.bk = u.bk;
  const side = st.stm;
  if (u.flags & F_EP) {
    b[u.from] = P * side;
    b[u.to] = 0;
    b[u.capturedSq] = u.cap;
  } else if (u.flags & (F_CK | F_CQ)) {
    b[u.from] = KING * side;
    b[u.to] = 0;
    b[u.rookFrom] = u.rookPiece;
    b[u.rookTo] = 0;
  } else {
    b[u.from] = (u.flags & F_PROMO) ? (P * side) : ((u.promo ? u.typ : u.typ) * side);
    // typ is always the moving piece type (pawn even when promo)
    b[u.from] = ((u.flags & F_PROMO) ? P : u.typ) * side;
    b[u.to] = u.cap || 0;
  }
}

export function legalMoves(st, buf) {
  const list = buf || [];
  list.length = 0;
  genPseudo(st, list);
  const side = st.stm;
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (m.flags & (F_CK | F_CQ)) {
      const kFrom = m.from;
      const mid = m.flags & F_CK ? kFrom + 1 : kFrom - 1;
      if (attacked(st, kFrom, -side) || attacked(st, mid, -side) || attacked(st, m.to, -side))
        continue;
    }
    const u = makeMove(st, m);
    const ok = !inCheck(st, side);
    unmakeMove(st, u);
    if (ok) out.push(m);
  }
  return out;
}

export function moveKey(m) {
  return alg(m.from) + alg(m.to) + (m.promo ? 'q' : '');
}

export function findMove(st, from, to) {
  return legalMoves(st).find(m => m.from === from && m.to === to) || null;
}

export function outcome(st, moves) {
  const mv = moves || legalMoves(st);
  if (mv.length) {
    if (st.half >= 100) return 'draw';
    return null;
  }
  return inCheck(st) ? 'mate' : 'stalemate';
}

export function winnerOf(st, result) {
  // result mate: the side that just moved won (st.stm is the one in mate)
  if (result === 'mate') return -st.stm;
  return 0;
}

export function perft(st, depth) {
  if (depth === 0) return 1;
  const mv = legalMoves(st);
  if (depth === 1) return mv.length;
  let n = 0;
  for (const m of mv) {
    const u = makeMove(st, m);
    n += perft(st, depth - 1);
    unmakeMove(st, u);
  }
  return n;
}

/* —— eval + AI —— */
const MAT = { [P]: 100, [N]: 320, [3]: 330, [4]: 500, [5]: 900, [6]: 0 };
// compact PST, white's rank 0 at bottom
const PST = {
  [P]: [
     0, 0, 0, 0, 0, 0, 0, 0,
     5,10,10,-20,-20,10,10, 5,
     5,-5,-10, 0, 0,-10,-5, 5,
     0, 0, 0,20,20, 0, 0, 0,
     5, 5,10,25,25,10, 5, 5,
    10,10,20,30,30,20,10,10,
    50,50,50,50,50,50,50,50,
     0, 0, 0, 0, 0, 0, 0, 0
  ],
  [N]: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50
  ],
  [3]: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -20,-10,-10,-10,-10,-10,-10,-20
  ],
  [4]: [
     0, 0, 0, 5, 5, 0, 0, 0,
    -5, 0, 0, 0, 0, 0, 0,-5,
    -5, 0, 0, 0, 0, 0, 0,-5,
    -5, 0, 0, 0, 0, 0, 0,-5,
    -5, 0, 0, 0, 0, 0, 0,-5,
    -5, 0, 0, 0, 0, 0, 0,-5,
     5,10,10,10,10,10,10, 5,
     0, 0, 0, 0, 0, 0, 0, 0
  ],
  [5]: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -10,  5,  5,  5,  5,  5,  0,-10,
      0,  0,  5,  5,  5,  5,  0, -5,
     -5,  0,  5,  5,  5,  5,  0, -5,
    -10,  0,  5,  5,  5,  5,  0,-10,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20
  ],
  [6]: [
     20, 30, 10,  0,  0, 10, 30, 20,
     20, 20,  0,  0,  0,  0, 20, 20,
    -10,-20,-20,-20,-20,-20,-20,-10,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30
  ]
};

export function evaluate(st) {
  let sc = 0;
  const b = st.b;
  for (let s = 0; s < 64; s++) {
    const p = b[s];
    if (!p) continue;
    const typ = Math.abs(p), side = p > 0 ? W : B;
    const idx = side === W ? s : ((7 - rankOf(s)) << 3) | fileOf(s);
    sc += side * (MAT[typ] + (PST[typ] ? PST[typ][idx] : 0));
  }
  return sc;
}

function mvvLva(m) {
  const cap = Math.abs(m.cap);
  if (!cap && !(m.flags & F_EP)) return 0;
  return 10 * (MAT[cap] || 100) - (MAT[m.typ] || 0);
}

function orderMoves(mv) {
  mv.sort((a, b) => mvvLva(b) - mvvLva(a));
  return mv;
}

function search(st, depth, a, b, deadline) {
  if (deadline && Date.now() >= deadline) return { score: evaluate(st) * st.stm, timed: true };
  const moves = legalMoves(st);
  if (!moves.length) {
    if (inCheck(st)) return { score: -20000 + (4 - depth), move: null };
    return { score: 0, move: null };
  }
  if (depth <= 0) return { score: evaluate(st) * st.stm, move: null };
  orderMoves(moves);
  let best = moves[0], bestSc = -99999, timed = false;
  for (const m of moves) {
    const u = makeMove(st, m);
    const r = search(st, depth - 1, -b, -a, deadline);
    unmakeMove(st, u);
    if (r.timed) timed = true;
    const sc = -r.score;
    if (sc > bestSc) { bestSc = sc; best = m; }
    if (sc > a) a = sc;
    if (a >= b) break;
    if (timed) break;
  }
  return { score: bestSc, move: best, timed };
}

export function pickEasy(st, rng = Math.random) {
  const mv = legalMoves(st);
  if (!mv.length) return null;
  let best = mv[0], bestSc = -1e9;
  for (const m of mv) {
    const cap = Math.abs(m.cap);
    const sc = (cap ? 80 + (MAT[cap] || 0) / 10 : 0) + rng() * 40
      + (m.flags & F_PROMO ? 50 : 0);
    if (sc > bestSc) { bestSc = sc; best = m; }
  }
  return best;
}

export function pickMedium(st) {
  return search(st, 2, -99999, 99999, 0).move || pickEasy(st);
}

export const AI_PRO_MS = 500; // move-time budget so Pro stays snappy on a phone
export const AI_PRO_DEPTH = 3;

export function pickPro(st, budgetMs = AI_PRO_MS) {
  const deadline = Date.now() + budgetMs;
  const r = search(st, AI_PRO_DEPTH, -99999, 99999, deadline);
  return r.move || pickEasy(st);
}

export function pickAi(st, level) {
  if (level === 'easy') return pickEasy(st);
  if (level === 'medium') return pickMedium(st);
  return pickPro(st);
}

export function capValue(cap, values) {
  const typ = Math.abs(cap);
  if (typ === P) return values.pawn;
  if (typ === N) return values.knight;
  if (typ === BISHOP) return values.bishop;
  if (typ === ROOK) return values.rook;
  if (typ === QUEEN) return values.queen;
  return 0;
}
