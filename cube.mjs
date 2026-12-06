// Cubie model of the 3x3x3 cube, in the facelet convention of the contest: the 54-letter string lists the faces
// U, R, F, D, L, B, nine facelets each, row by row as the face is seen from outside (U up for R, F, L, B; F at the
// bottom of U's picture and at the top of D's). A move is a face letter, plus "2" for a half turn or "'" for a
// counter-clockwise quarter turn; in the half-turn metric each counts once. The cubie tables below are the standard
// ones of the Kociemba facelet definition (corners URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB; edges UR, UF, UL, UB,
// DR, DF, DL, DB, FR, FL, BL, BR).

export const FACES = 'URFDLB';

const [URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB] = [0, 1, 2, 3, 4, 5, 6, 7];
const [UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const at = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [at('U', 9), at('R', 1), at('F', 3)], [at('U', 7), at('F', 1), at('L', 3)],
  [at('U', 1), at('L', 1), at('B', 3)], [at('U', 3), at('B', 1), at('R', 3)],
  [at('D', 3), at('F', 9), at('R', 7)], [at('D', 1), at('L', 9), at('F', 7)],
  [at('D', 7), at('B', 9), at('L', 7)], [at('D', 9), at('R', 9), at('B', 7)],
];
const EDGE_FACELET = [
  [at('U', 6), at('R', 2)], [at('U', 8), at('F', 2)], [at('U', 4), at('L', 2)], [at('U', 2), at('B', 2)],
  [at('D', 6), at('R', 8)], [at('D', 2), at('F', 8)], [at('D', 4), at('L', 8)], [at('D', 8), at('B', 8)],
  [at('F', 6), at('R', 4)], [at('F', 4), at('L', 6)], [at('B', 6), at('L', 4)], [at('B', 4), at('R', 6)],
];
const CORNER_NAME = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_NAME = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

/** The six clockwise quarter turns as cubie permutations with orientation deltas, in face order U, R, F, D, L, B. */
export const BASIC = Object.freeze([
  { cp: [UBR, URF, UFL, ULB, DFR, DLF, DBL, DRB], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [UB, UR, UF, UL, DR, DF, DL, DB, FR, FL, BL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [DFR, UFL, ULB, URF, DRB, DLF, DBL, UBR], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [FR, UF, UL, UB, BR, DF, DL, DB, DR, FL, BL, UR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [UFL, DLF, ULB, UBR, URF, DFR, DBL, DRB], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [UR, FL, UL, UB, DR, FR, DL, DB, UF, DF, BL, BR], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [URF, UFL, ULB, UBR, DLF, DBL, DRB, DFR], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [UR, UF, UL, UB, DF, DL, DB, DR, FR, FL, BL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [URF, ULB, DBL, UBR, DFR, UFL, DLF, DRB], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [UR, UF, BL, UB, DR, DF, FL, DB, FR, UL, DL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [URF, UFL, UBR, DRB, DFR, DLF, ULB, DBL], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [UR, UF, UL, BR, DR, DF, DL, BL, FR, FL, UB, DB], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
]);

/** A cube as cubie permutation and orientation: cp/co for the 8 corners, ep/eo for the 12 edges. */
export class Cube {
  constructor(o) {
    this.cp = o ? o.cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = o ? o.co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = o ? o.ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = o ? o.eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }

  clone() {
    return new Cube(this);
  }

  cornerMultiply(m) {
    const cp = new Array(8);
    const co = new Array(8);
    for (let to = 0; to < 8; to++) {
      const from = m.cp[to];
      cp[to] = this.cp[from];
      co[to] = (this.co[from] + m.co[to]) % 3;
    }
    this.cp = cp;
    this.co = co;
    return this;
  }

  edgeMultiply(m) {
    const ep = new Array(12);
    const eo = new Array(12);
    for (let to = 0; to < 12; to++) {
      const from = m.ep[to];
      ep[to] = this.ep[from];
      eo[to] = (this.eo[from] + m.eo[to]) % 2;
    }
    this.ep = ep;
    this.eo = eo;
    return this;
  }

  /** Applies move number m: face * 3 + power (0 quarter, 1 half, 2 counter-quarter). */
  turn(m) {
    const face = BASIC[(m / 3) | 0];
    for (let k = 0; k <= m % 3; k++) this.cornerMultiply(face).edgeMultiply(face);
    return this;
  }

  apply(moves) {
    for (const m of moves) this.turn(m);
    return this;
  }

  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  toFacelets() {
    const out = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + this.co[i]) % 3]] = CORNER_NAME[this.cp[i]][n];
    for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + this.eo[i]) % 2]] = EDGE_NAME[this.ep[i]][n];
    return out.join('');
  }

  /** The cube a facelet string names, or null when the string names no reachable cube. */
  static fromFacelets(s) {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const c = new Cube();
    const seenC = new Set();
    for (let i = 0; i < 8; i++) {
      let ori = 0;
      while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
      if (ori === 3) return null;
      const j = CORNER_NAME.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === s[CORNER_FACELET[i][(ori + 1) % 3]] && cc[2] === s[CORNER_FACELET[i][(ori + 2) % 3]]);
      if (j < 0 || seenC.has(j)) return null;
      seenC.add(j);
      c.cp[i] = j;
      c.co[i] = ori;
    }
    const seenE = new Set();
    for (let i = 0; i < 12; i++) {
      const a = s[EDGE_FACELET[i][0]];
      const b = s[EDGE_FACELET[i][1]];
      let j = EDGE_NAME.findIndex((ec) => ec[0] === a && ec[1] === b);
      let o = 0;
      if (j < 0) {
        j = EDGE_NAME.findIndex((ec) => ec[0] === b && ec[1] === a);
        o = 1;
      }
      if (j < 0 || seenE.has(j)) return null;
      seenE.add(j);
      c.ep[i] = j;
      c.eo[i] = o;
    }
    return c.toFacelets() === s ? c : null;
  }
}

/** The inverse cube: solving it and inverting the answer (reverse order, each move inverted) solves the original. */
export function invert(c) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[c.cp[i]] = i;
    inv.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[c.ep[i]] = i;
    inv.eo[c.ep[i]] = c.eo[i];
  }
  return inv;
}

/** Move number of the inverse of move m. */
export const inverseMove = (m) => m - (m % 3) + [2, 1, 0][m % 3];

/** Turns a solution of the inverse cube into a solution of the cube itself. */
export const uninvertMoves = (moves) => moves.slice().reverse().map(inverseMove);

/** The name of move number m: U, U2, U', R, ... */
export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

// ---------------------------------------------------------------- whole-cube views
// A two-phase search is tied to one axis (here U-D). Solving the same cube under a relabelled view — the cube
// conjugated by a whole-cube rotation, so the centres stay put — points the search at another axis and often finds
// a shorter split. The views are built on the facelet string: rotate every sticker in 3D (x: R+, y: U+, z: F+),
// then rename each colour by where the rotation took its face, which restores the canonical centres.

const NORMAL = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const FACE_OF_NORMAL = new Map(Object.entries(NORMAL).map(([k, v]) => [v.join(','), k]));

function faceletPN(idx) {
  const face = (idx / 9) | 0;
  const r = ((idx % 9) / 3) | 0;
  const c = idx % 3;
  switch (face) {
    case 0: return [[c - 1, 1, r - 1], NORMAL.U];
    case 1: return [[1, 1 - r, 1 - c], NORMAL.R];
    case 2: return [[c - 1, 1 - r, 1], NORMAL.F];
    case 3: return [[c - 1, -1, 1 - r], NORMAL.D];
    case 4: return [[-1, 1 - r, c - 1], NORMAL.L];
    default: return [[1 - c, 1 - r, -1], NORMAL.B];
  }
}

function pnIndex([x, y, z], n) {
  let face, r, c;
  if (n[1] === 1) { face = 0; r = z + 1; c = x + 1; }
  else if (n[1] === -1) { face = 3; r = 1 - z; c = x + 1; }
  else if (n[2] === 1) { face = 2; r = 1 - y; c = x + 1; }
  else if (n[2] === -1) { face = 5; r = 1 - y; c = 1 - x; }
  else if (n[0] === 1) { face = 1; r = 1 - y; c = 1 - z; }
  else { face = 4; r = 1 - y; c = z + 1; }
  return face * 9 + r * 3 + c;
}

/** A rotation of the cube in space, with its inverse; fwd turns the U axis to another face. */
export const VIEWS = [
  { name: 'UD', fwd: ([x, y, z]) => [x, y, z], back: ([x, y, z]) => [x, y, z] },
  { name: 'FB', fwd: ([x, y, z]) => [x, z, -y], back: ([x, y, z]) => [x, -z, y] },
  { name: 'RL', fwd: ([x, y, z]) => [y, -x, z], back: ([x, y, z]) => [-y, x, z] },
];

/** The facelet string of the cube seen under `view` (a conjugation: the solved cube maps to itself). */
export function viewFacelets(s, view) {
  const rot = new Array(54);
  for (let i = 0; i < 54; i++) {
    const [p, n] = faceletPN(i);
    rot[pnIndex(view.fwd(p), view.fwd(n))] = s[i];
  }
  return rot.map((ch) => FACE_OF_NORMAL.get(view.fwd(NORMAL[ch]).join(','))).join('');
}

/** Maps a move made in the view back to the original cube: its face normal goes by the inverse rotation. */
export function unviewMove(m, view) {
  const face = FACE_OF_NORMAL.get(view.back(NORMAL[FACES[(m / 3) | 0]]).join(','));
  return FACES.indexOf(face) * 3 + (m % 3);
}
