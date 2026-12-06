// A two-phase solver after Herbert Kociemba's algorithm, written for this contest.
//
// Phase 1 brings the cube into the subgroup <U, D, R2, F2, L2, B2> (all edges oriented, the four middle-slice
// edges in the slice, all corners oriented); phase 2 solves inside that subgroup. Both phases are IDA* searches
// over coordinates — twist, flip and slice for phase 1; URFtoDLF, URtoDF and slice-plus-parity for phase 2 — with
// pruning tables that give each coordinate pair's exact distance in its projection. All tables are generated at
// startup from the move definitions; nothing is read from disk.
//
// On top of the plain algorithm (which is where the house baseline stops, at its first solution of at most 22
// moves) this solver keeps working, deterministically, by node count alone — never the clock:
//   * the search continues after its first solution, tightening the length bound, so it returns the shortest
//     solution its node budget reaches;
//   * each cube is attacked from six views — the three subgroup axes (the cube conjugated by whole-cube
//     rotations) times the cube and its inverse — and the shortest verified answer wins;
//   * every candidate is replayed on the original cube before it is accepted, so a wrong answer is impossible
//     unless the plain view itself fails, and the plain view is always tried first.
//
// The budget is a fixed number of search nodes per view, so two executions of the program on the same set spend
// the same work and write the same bytes.

import { BASIC, Cube, VIEWS, invert, uninvertMoves, unviewMove, viewFacelets } from './cube.mjs';

// ---------------------------------------------------------------- coordinates

const choose = (n, k) => {
  if (n < k) return 0;
  if (k > n / 2) k = n - k;
  let s = 1;
  for (let i = n, j = 1; i !== n - k; i--, j++) {
    s *= i;
    s /= j;
  }
  return s;
};
const factorial = (n) => {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};
const rotL = (a, l, r) => {
  const t = a[l];
  for (let i = l; i < r; i++) a[i] = a[i + 1];
  a[r] = t;
};
const rotR = (a, l, r) => {
  const t = a[r];
  for (let i = r; i > l; i--) a[i] = a[i - 1];
  a[l] = t;
};

/** Ranks the permutation of the cubies start..end among all positions (the Lehmer-style index cube solvers use). */
function permutationIndex(corners, start, end, fromEnd = false) {
  const span = end - start;
  const perms = factorial(span + 1);
  const last = corners ? 7 : 11;
  const key = corners ? 'cp' : 'ep';
  const ours = new Array(span + 1).fill(0);
  return {
    set(cube, index) {
      for (let i = 0; i <= span; i++) ours[i] = i + start;
      let b = index % perms;
      let a = (index / perms) | 0;
      const perm = cube[key];
      for (let i = 0; i <= last; i++) perm[i] = -1;
      for (let j = 1; j <= span; j++) {
        let k = b % (j + 1);
        b = (b / (j + 1)) | 0;
        while (k-- > 0) rotR(ours, 0, j);
      }
      let x = span;
      if (fromEnd) {
        for (let j = 0; j <= last; j++) {
          const c = choose(last - j, x + 1);
          if (a - c >= 0) {
            perm[j] = ours[span - x];
            a -= c;
            x--;
          }
        }
      } else {
        for (let j = last; j >= 0; j--) {
          const c = choose(j, x + 1);
          if (a - c >= 0) {
            perm[j] = ours[x];
            a -= c;
            x--;
          }
        }
      }
      return cube;
    },
    get(cube) {
      const perm = cube[key];
      for (let i = 0; i <= span; i++) ours[i] = -1;
      let a = 0;
      let b = 0;
      let x = 0;
      if (fromEnd) {
        for (let j = last; j >= 0; j--) {
          if (start <= perm[j] && perm[j] <= end) {
            a += choose(last - j, x + 1);
            ours[span - x] = perm[j];
            x++;
          }
        }
      } else {
        for (let j = 0; j <= last; j++) {
          if (start <= perm[j] && perm[j] <= end) {
            a += choose(j, x + 1);
            ours[x] = perm[j];
            x++;
          }
        }
      }
      for (let j = span; j >= 0; j--) {
        let k = 0;
        while (ours[j] !== start + j) {
          rotL(ours, 0, j);
          k++;
        }
        b = (j + 1) * b + k;
      }
      return a * perms + b;
    },
  };
}

const COORD = {
  twist: {
    set(cube, v) {
      let parity = 0;
      for (let i = 6; i >= 0; i--) {
        const o = v % 3;
        v = (v / 3) | 0;
        cube.co[i] = o;
        parity += o;
      }
      cube.co[7] = (3 - (parity % 3)) % 3;
      return cube;
    },
    get(cube) {
      let v = 0;
      for (let i = 0; i <= 6; i++) v = 3 * v + cube.co[i];
      return v;
    },
  },
  flip: {
    set(cube, v) {
      let parity = 0;
      for (let i = 10; i >= 0; i--) {
        const o = v % 2;
        v = (v / 2) | 0;
        cube.eo[i] = o;
        parity += o;
      }
      cube.eo[11] = (2 - (parity % 2)) % 2;
      return cube;
    },
    get(cube) {
      let v = 0;
      for (let i = 0; i <= 10; i++) v = 2 * v + cube.eo[i];
      return v;
    },
  },
  URFtoDLF: permutationIndex(true, 0, 5),
  URtoUL: permutationIndex(false, 0, 2),
  UBtoDF: permutationIndex(false, 3, 5),
  URtoDF: permutationIndex(false, 0, 5),
  FRtoBR: permutationIndex(false, 8, 11, true),
};

const cornerParity = (cube) => {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (cube.cp[j] > cube.cp[i]) s++;
  return s % 2;
};

// ---------------------------------------------------------------- tables

const N_TWIST = 2187;
const N_FLIP = 2048;
const N_SLICE1 = 495; // the slice coordinate of phase 1: FRtoBR / 24
const N_SLICE2 = 24; // the full FRtoBR permutation inside the subgroup
const N_PERM = 20160; // URFtoDLF and URtoDF
const N_HALF = 1320; // URtoUL and UBtoDF

/** Whether each of the 18 moves flips the permutation parity. */
const PARITY_MOVE = [
  [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
  [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
];

/** Phase 2's moves: U, U2, U', R2, F2, D, D2, D', L2, B2. */
const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;

/** Moves that may follow a move of face `last` (6 = none yet): never the same face twice, and opposite faces only
 *  in the order U before D, R before L, F before B, which loses no solution. */
const NEXT1 = Array.from({ length: 7 }, (_, last) => {
  const out = [];
  for (let face = 0; face < 6; face++) {
    if (last === 6 || (face !== last && face !== last - 3)) for (let p = 0; p < 3; p++) out.push(face * 3 + p);
  }
  return Int8Array.from(out);
});
const NEXT2 = Array.from({ length: 7 }, (_, last) =>
  Int8Array.from(MOVES2.filter((m) => last === 6 || (((m / 3) | 0) !== last && ((m / 3) | 0) !== last - 3))));

const T = {};

function moveTable(corners, coordName, size) {
  const table = new Int32Array(size * 18);
  const cube = new Cube();
  const coord = COORD[coordName];
  const mult = corners ? 'cornerMultiply' : 'edgeMultiply';
  for (let i = 0; i < size; i++) {
    coord.set(cube, i);
    for (let j = 0; j < 6; j++) {
      for (let k = 0; k < 3; k++) {
        cube[mult](BASIC[j]);
        table[i * 18 + j * 3 + k] = coord.get(cube);
      }
      cube[mult](BASIC[j]);
    }
  }
  return table;
}

/** Breadth-first distances over a coordinate graph: the exact distance of every projected state. */
function pruningTable(size, moves, step) {
  const table = new Uint8Array(size).fill(255);
  table[0] = 0;
  let done = 1;
  for (let depth = 0; done < size; depth++) {
    for (let i = 0; i < size; i++) {
      if (table[i] !== depth) continue;
      for (const m of moves) {
        const j = step(i, m);
        if (table[j] === 255) {
          table[j] = depth + 1;
          done++;
        }
      }
    }
  }
  return table;
}

let tablesReady = false;

/** Builds every move and pruning table once (about a second). */
export function initTables() {
  if (tablesReady) return;
  T.twist = moveTable(true, 'twist', N_TWIST);
  T.flip = moveTable(false, 'flip', N_FLIP);
  T.FRtoBR = moveTable(false, 'FRtoBR', 11880);
  T.URFtoDLF = moveTable(true, 'URFtoDLF', N_PERM);
  T.URtoDF = moveTable(false, 'URtoDF', N_PERM);
  T.URtoUL = moveTable(false, 'URtoUL', N_HALF);
  T.UBtoDF = moveTable(false, 'UBtoDF', N_HALF);
  // URtoDF from URtoUL and UBtoDF: merge the two halves of the six U/D edges, -1 where they clash.
  T.merge = new Int32Array(336 * 336);
  const a = new Cube();
  const b = new Cube();
  for (let x = 0; x < 336; x++) {
    for (let y = 0; y < 336; y++) {
      COORD.URtoUL.set(a, x);
      COORD.UBtoDF.set(b, y);
      let clash = false;
      for (let i = 0; i < 8; i++) {
        if (a.ep[i] !== -1) {
          if (b.ep[i] !== -1) {
            clash = true;
            break;
          }
          b.ep[i] = a.ep[i];
        }
      }
      T.merge[x * 336 + y] = clash ? -1 : COORD.URtoDF.get(b);
    }
  }
  const all = Array.from({ length: 18 }, (_, m) => m);
  T.sliceTwist = pruningTable(N_SLICE1 * N_TWIST, all, (i, m) => {
    const slice = i % N_SLICE1;
    const twist = (i / N_SLICE1) | 0;
    return T.twist[twist * 18 + m] * N_SLICE1 + ((T.FRtoBR[slice * 24 * 18 + m] / 24) | 0);
  });
  T.sliceFlip = pruningTable(N_SLICE1 * N_FLIP, all, (i, m) => {
    const slice = i % N_SLICE1;
    const flip = (i / N_SLICE1) | 0;
    return T.flip[flip * 18 + m] * N_SLICE1 + ((T.FRtoBR[slice * 24 * 18 + m] / 24) | 0);
  });
  T.sliceURFtoDLFParity = pruningTable(N_SLICE2 * N_PERM * 2, MOVES2, (i, m) => {
    const parity = i % 2;
    const slice = ((i / 2) | 0) % N_SLICE2;
    const c = (i / 2 / N_SLICE2) | 0;
    return (T.URFtoDLF[c * 18 + m] * N_SLICE2 + T.FRtoBR[slice * 18 + m]) * 2 + PARITY_MOVE[parity][m];
  });
  T.sliceURtoDFParity = pruningTable(N_SLICE2 * N_PERM * 2, MOVES2, (i, m) => {
    const parity = i % 2;
    const slice = ((i / 2) | 0) % N_SLICE2;
    const c = (i / 2 / N_SLICE2) | 0;
    return (T.URtoDF[c * 18 + m] * N_SLICE2 + T.FRtoBR[slice * 18 + m]) * 2 + PARITY_MOVE[parity][m];
  });
  tablesReady = true;
}

// ---------------------------------------------------------------- the two-phase search on one view

/**
 * The shortest solution of `cube` the search reaches within `nodeBudget` search nodes and `maxLength` moves, or
 * null. Phase 1 deepens from 0; every phase-1 solution is finished by a phase-2 search inside the moves the best
 * solution so far leaves, so later solutions are strictly shorter. Deterministic: the budget counts nodes.
 */
function searchView(cube, nodeBudget, maxLength) {
  const flipT = T.flip, twistT = T.twist, frT = T.FRtoBR;
  const urfT = T.URFtoDLF, udfT = T.URtoDF, uulT = T.URtoUL, ubdT = T.UBtoDF, merge = T.merge;
  const sF = T.sliceFlip, sT = T.sliceTwist, sUDF = T.sliceURtoDFParity, sURF = T.sliceURFtoDLFParity;

  const flip0 = COORD.flip.get(cube);
  const twist0 = COORD.twist.get(cube);
  const fr0 = COORD.FRtoBR.get(cube);
  const slice0 = (fr0 / 24) | 0;
  const parity0 = cornerParity(cube);
  const urf0 = COORD.URFtoDLF.get(cube);
  const uul0 = COORD.URtoUL.get(cube);
  const ubd0 = COORD.UBtoDF.get(cube);

  const path = new Int8Array(64);
  let best = null;
  let bestLen = maxLength + 1;
  let spent = 0;
  let stop = false;

  const dist1 = (flip, twist, slice) => Math.max(sF[N_SLICE1 * flip + slice], sT[N_SLICE1 * twist + slice]);
  const dist2 = (udf, urf, fr, parity) => Math.max(sUDF[(N_SLICE2 * udf + fr) * 2 + parity], sURF[(N_SLICE2 * urf + fr) * 2 + parity]);

  function phase2(depth, togo, udf, urf, fr, parity, last) {
    if (++spent > nodeBudget) {
      stop = true;
      return false;
    }
    if (togo === 0) return dist2(udf, urf, fr, parity) === 0;
    if (dist2(udf, urf, fr, parity) > togo) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (phase2(depth + 1, togo - 1, udfT[udf * 18 + m], urfT[urf * 18 + m], frT[fr * 18 + m], PARITY_MOVE[parity][m], (m / 3) | 0)) return true;
      if (stop) return false;
    }
    return false;
  }

  function startPhase2(d1) {
    let urf = urf0;
    let fr = fr0;
    let parity = parity0;
    let uul = uul0;
    let ubd = ubd0;
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      urf = urfT[urf * 18 + m];
      fr = frT[fr * 18 + m];
      parity = PARITY_MOVE[parity][m];
      uul = uulT[uul * 18 + m];
      ubd = ubdT[ubd * 18 + m];
    }
    const udf = merge[uul * 336 + ubd];
    const last = d1 === 0 ? 6 : (path[d1 - 1] / 3) | 0;
    for (let d2 = dist2(udf, urf, fr, parity); d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, udf, urf, fr, parity, last)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, last) {
    if (++spent > nodeBudget) {
      stop = true;
      return;
    }
    if (togo === 0) {
      // A phase-1 word ending in a phase-2 move is the same solution found one step earlier; skip it.
      if (dist1(flip, twist, slice) === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) startPhase2(depth);
      return;
    }
    if (dist1(flip, twist, slice) > togo) return;
    const next = NEXT1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(depth + 1, togo - 1, flipT[flip * 18 + m], twistT[twist * 18 + m], (frT[slice * 24 * 18 + m] / 24) | 0, (m / 3) | 0);
      if (stop) return;
    }
  }

  for (let d1 = 0; d1 < bestLen && !stop; d1++) phase1(0, d1, flip0, twist0, slice0, 6);
  return best;
}

// ---------------------------------------------------------------- the driver: six views

/** Search nodes spent per view and cube. Fixed, so the work — and the output — is the same on every execution. */
export const NODES_PER_VIEW = 3_000_000;
/** The first view searches to this length; every later view only has to beat the best solution so far. */
const FIRST_MAX = 22;
/** A solution this short is not chased further: at most one move over the best possible par gain left. */
const GOOD_ENOUGH = 15;

/**
 * The shortest solution of the cube named by `facelets` that the six views find, as move numbers, or null when
 * no view finds one (which the first view, run like the house baseline, prevents for any legal cube).
 */
export function solveCube(facelets) {
  initTables();
  const original = Cube.fromFacelets(facelets);
  if (original === null) return null;
  let best = null;
  for (const view of VIEWS) {
    for (const inverted of [false, true]) {
      if (best !== null && best.length <= GOOD_ENOUGH) return best;
      const seen = Cube.fromFacelets(viewFacelets(facelets, view));
      if (seen === null) continue;
      const target = inverted ? invert(seen) : seen;
      const cap = best === null ? FIRST_MAX : best.length - 1;
      const found = searchView(target, NODES_PER_VIEW, cap);
      if (found === null) continue;
      let moves = inverted ? uninvertMoves(found) : found;
      if (view !== VIEWS[0]) moves = moves.map((m) => unviewMove(m, view));
      // Replay on the original cube: a candidate that does not solve it is dropped, never written.
      if (original.clone().apply(moves).isSolved() && (best === null || moves.length < best.length)) best = moves;
    }
  }
  return best;
}
