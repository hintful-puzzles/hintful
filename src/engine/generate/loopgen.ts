/**
 * Random-loop generator (upstream `loopgen.c`, which Loopy and Pearl share).
 *
 * `generateLoop(grid, board, rng, bias?)` colors every face of `grid`
 * inside (WHITE) or outside (BLACK) so the white/black boundary is a single
 * closed loop, writing the coloring into `board`. It follows
 * `generate_loop`'s draws —
 *   1. a per-face 31-bit random score (`randomBits(rng, 31)`),
 *   2. a random seed face (`randomUpto(rng, numFaces)`),
 *   3. per main-loop iteration a random candidate color (`randomUpto(rng, 2)`),
 *   4. one shuffle of the face list, and
 *   5. a final random flip pass (`randomUpto(rng, 10)` per flippable face).
 * The candidate sets are ordered by (score desc, random asc, face index),
 * where the final **face-index** tie-break reproduces upstream's
 * pointer-order tie-break (see `grid/grid-core.ts`). Because the random field
 * is 31 bits the index tie-break is essentially never reached.
 */

import type { Grid, GridFace } from "../board/grid/index.ts";
import { shuffle } from "../board/shuffle.ts";
import { SortedMultiset } from "../board/sorted-multiset.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomBits, randomUpto } from "../random/index.ts";

/** Face colors (mirrors upstream `enum face_colour`). */
export const FACE_WHITE = 0;
export const FACE_GRAY = 1;
export const FACE_BLACK = 2;

/** What steers the growth toward the loops a game wants (upstream
 * `loopgen_bias_fn_t`, which colors a face, scores the board and puts it
 * back). It consumes **no** randomness, and keeps what it likes between
 * calls: the growth tells it of each face it colors, the seed face first. */
export interface LoopgenBias {
  /** `face` now holds its color on `board`, for good. */
  colored(board: Int8Array, face: number): void;
  /** How much the loop would be wanted were `face` of `board` colored
   * `color`. Neither the board nor what `colored` has told changes. */
  score(board: Int8Array, face: number, color: number): number;
}

/** Color of a face reference: the infinite exterior (null) is always
 * BLACK. Mirrors upstream `FACE_COLOR`. */
function faceColor(board: Int8Array, f: GridFace | null): number {
  return f === null ? FACE_BLACK : board[f.index];
}

/** Count the neighbors of `face` currently colored `color`. */
function faceNumNeighbors(board: Int8Array, face: GridFace, color: number): number {
  let count = 0;
  for (let i = 0; i < face.order; i++) {
    const e = face.edges[i];
    if (e === null) continue;
    const f = e.face1 === face ? e.face2 : e.face1;
    if (faceColor(board, f) === color) count++;
  }
  return count;
}

/** Desirability of coloring `face` with `color`: fewer same-colored
 * neighbors is better (`0 - num same-colored neighbors`). */
function faceScore(board: Int8Array, face: GridFace, color: number): number {
  return -faceNumNeighbors(board, face, color);
}

/**
 * Whether it is legal to color `faceIndex` with `color` — the
 * exactly-two-transitions topology test that avoids single-color loops and
 * corner-violations. Faithful port of `can_colour_face`.
 */
function canColorFace(
  g: Grid,
  board: Int8Array,
  faceIndex: number,
  color: number,
): boolean {
  const testFace = g.faces[faceIndex];

  // Can only color a face adjacent to a face already of this color.
  let foundSame = false;
  for (let i = 0; i < testFace.order; i++) {
    const e = testFace.edges[i];
    if (e === null) continue;
    const f = e.face1 === testFace ? e.face2 : e.face1;
    if (faceColor(board, f) === color) {
      foundSame = true;
      break;
    }
  }
  if (!foundSame) return false;

  // Walk the inflated path around the test face, counting color/not-color
  // transitions. i indexes a dot around the test face; j indexes a face
  // around that dot; the current face is testFace.dots[i].faces[j].
  let i = 0;
  let j = 0;
  // biome-ignore lint/style/noNonNullAssertion: a built grid's faces have all their dots.
  let currentFace: GridFace | null = testFace.dots[0]!.faces[0];
  if (currentFace === testFace) {
    j = 1;
    // biome-ignore lint/style/noNonNullAssertion: as above.
    currentFace = testFace.dots[0]!.faces[1];
  }
  let transitions = 0;
  let currentState = faceColor(board, currentFace) === color;
  let startingDot: number | null = null; // dot index, or null before first step
  let startingFace: GridFace | null = null;

  while (true) {
    // Advance to the next face (may take several goes).
    while (true) {
      j++;
      // biome-ignore lint/style/noNonNullAssertion: dots around a face are set.
      const di = testFace.dots[i]!;
      if (j === di.order) j = 0;
      if (di.faces[j] === testFace) {
        // Advance to next dot round testFace, find currentFace around it,
        // then advance to the next face clockwise.
        i++;
        if (i === testFace.order) i = 0;
        // biome-ignore lint/style/noNonNullAssertion: dots around a face are set.
        const di2 = testFace.dots[i]!;
        let k = 0;
        for (; k < di2.order; k++) if (di2.faces[k] === currentFace) break;
        // Must find currentFace around the new dot.
        j = k;
        // Found; advance to next face and try again.
      } else {
        break;
      }
    }
    // biome-ignore lint/style/noNonNullAssertion: dots around a face are set.
    const di = testFace.dots[i]!;
    currentFace = di.faces[j];
    const s = faceColor(board, currentFace) === color;
    if (startingDot === null) {
      startingDot = di.index;
      startingFace = currentFace;
      currentState = s;
    } else {
      if (s !== currentState) {
        transitions++;
        currentState = s;
        if (transitions > 2) break;
      }
      if (di.index === startingDot && currentFace === startingFace) break;
    }
  }

  return transitions === 2;
}

/**
 * Generate a complete random closed loop for `grid`, writing FACE_WHITE /
 * FACE_BLACK into `board` (length `grid.numFaces`). See the file header for
 * the RNG contract.
 */
export function generateLoop(
  g: Grid,
  board: Int8Array,
  rng: RandomState,
  bias?: LoopgenBias,
): void {
  const numFaces = g.numFaces;

  // Start all gray.
  board.fill(FACE_GRAY, 0, numFaces);

  // Per-face score record: white/black score plus a fixed random field.
  const random = new Float64Array(numFaces); // 31-bit values fit exactly
  for (let i = 0; i < numFaces; i++) {
    random[i] = randomBits(rng, 31);
  }

  // Color a random finite face white; the infinite face is implicitly black.
  const seed = randomUpto(rng, numFaces);
  board[seed] = FACE_WHITE;
  bias?.colored(board, seed);

  const candidates = new LoopCandidates(g, board, random);
  // Initialize both candidate lists (needs the full colorability check —
  // the grid keeps no list of the infinite face's neighbors).
  for (let i = 0; i < numFaces; i++) if (board[i] === FACE_GRAY) candidates.rescore(i);
  growLoop(board, rng, candidates, bias);
  growTendrils(g, board, rng);
}

/**
 * The gray faces that may be colored white (`lightable`) and black
 * (`darkable`), each sorted by (score desc, random asc, index asc). The
 * comparator reads the *current* score arrays; the delete-before-rescore
 * discipline (mirroring del234/add234) keeps the invariant.
 */
class LoopCandidates {
  readonly lightable: SortedMultiset<number>;
  readonly darkable: SortedMultiset<number>;
  private readonly whiteScore: Int32Array;
  private readonly blackScore: Int32Array;

  constructor(
    private readonly g: Grid,
    private readonly board: Int8Array,
    random: Float64Array,
  ) {
    this.whiteScore = new Int32Array(g.numFaces);
    this.blackScore = new Int32Array(g.numFaces);
    const cmp =
      (score: Int32Array) =>
      (a: number, b: number): number => {
        const r = score[b] - score[a];
        if (r) return r;
        if (random[a] < random[b]) return -1;
        if (random[a] > random[b]) return 1;
        return a - b;
      };
    this.lightable = new SortedMultiset<number>(cmp(this.whiteScore));
    this.darkable = new SortedMultiset<number>(cmp(this.blackScore));
  }

  /** Recompute gray face `fi`'s colorability and scores: remove-then-add
   * (even if still colorable) to keep sort order. */
  rescore(fi: number): void {
    const { g, board } = this;
    const f = g.faces[fi];
    this.lightable.delete(fi);
    if (canColorFace(g, board, fi, FACE_WHITE)) {
      this.whiteScore[fi] = faceScore(board, f, FACE_WHITE);
      this.lightable.add(fi);
    }
    this.darkable.delete(fi);
    if (canColorFace(g, board, fi, FACE_BLACK)) {
      this.blackScore[fi] = faceScore(board, f, FACE_BLACK);
      this.darkable.add(fi);
    }
  }

  /** Take colored face `i` off both lists, and rescore every gray face
   * touching it (edge or corner): its corners, then each corner's faces. */
  colored(i: number): void {
    this.lightable.delete(i);
    this.darkable.delete(i);
    const curFace = this.g.faces[i];
    for (let ci = 0; ci < curFace.order; ci++) {
      const d = curFace.dots[ci];
      if (d === null) continue;
      for (let cj = 0; cj < d.order; cj++) {
        const f = d.faces[cj];
        if (f === null || f === curFace) continue;
        if (faceColor(this.board, f) !== FACE_GRAY) continue;
        this.rescore(f.index);
      }
    }
  }
}

/** Color faces one at a time until none is colorable. */
function growLoop(
  board: Int8Array,
  rng: RandomState,
  candidates: LoopCandidates,
  bias?: LoopgenBias,
): void {
  const { lightable, darkable } = candidates;
  while (lightable.size > 0 || darkable.size > 0) {
    const color = randomUpto(rng, 2) ? FACE_WHITE : FACE_BLACK;
    const facesToPick = color === FACE_WHITE ? lightable : darkable;
    const i = bias ? favoredFace(board, facesToPick, color, bias) : facesToPick.get(0);
    board[i] = color;
    bias?.colored(board, i);
    candidates.colored(i);
  }
}

/** The face of `faces` the bias likes best for `color`, breaking ties by the
 * sorted order (replace only on strictly-greater, matching C's
 * `> bestscore`). */
function favoredFace(
  board: Int8Array,
  faces: SortedMultiset<number>,
  color: number,
  bias: LoopgenBias,
): number {
  let i = faces.get(0);
  let bestScore = 0;
  for (let k = 0; k < faces.size; k++) {
    const fi = faces.get(k);
    const score = bias.score(board, fi, color);
    if (k === 0 || score > bestScore) {
      bestScore = score;
      i = fi;
    }
  }
  return i;
}

/** Grow 'tendrils' (flip a face adjacent to exactly one opposite-colored
 * face) until no flip occurs, then make one final random pass, over one
 * shuffled list of all faces. */
function growTendrils(g: Grid, board: Int8Array, rng: RandomState): void {
  const numFaces = g.numFaces;
  const faceList = Array.from({ length: numFaces }, (_, i) => i);
  shuffle(faceList, rng);
  let doRandomPass = false;
  const pass = retryLimit("loopgen: tendril passes");
  while (true) {
    pass();
    let flipped = false;
    for (let idx = 0; idx < numFaces; idx++) {
      const jf = faceList[idx];
      const opp = board[jf] === FACE_WHITE ? FACE_BLACK : FACE_WHITE;
      if (!canColorFace(g, board, jf, opp)) continue;
      if (doRandomPass) {
        if (randomUpto(rng, 10) === 0) board[jf] = opp;
      } else if (faceNumNeighbors(board, g.faces[jf], opp) === 1) {
        board[jf] = opp;
        flipped = true;
      }
    }
    if (doRandomPass) break;
    if (!flipped) doRandomPass = true;
  }
}
