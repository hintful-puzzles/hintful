/**
 * The planner `finishes`: a search for a line of a game's one move that
 * finishes a board of pieces that jump (peg solitaire), whether a position
 * can still finish, and the pieces nothing can ever reach again.
 *
 * The board is the layer `layer`, a value a cell: `piece`, `hole`, or `off` for
 * a square that is no part of the board. A move takes the piece on one square,
 * over the piece beside it, into the hole beyond, and takes the piece it
 * jumped off the board. The planner plays that jump in place, packed, and not
 * the compiled move: a proof of loss fed the compiled moves took 2.6 times as
 * long (229 ms against 87 ms over 272,603 jumps on a 6×6 Random board,
 * measured 2026-11-01). Its first move is played by the compiled one too,
 * which throws where the two boards differ (`agrees`).
 *
 * Two searches, kept apart because they are good at different things
 * (`add-pegs-hint` design D1): a beam keeps the most compact positions a
 * jump on from the last, and solved every opening and every soluble position
 * measured, and a depth-first search proves that none finishes.
 */

import { exhaustive, type FinishSearch, searchFinish } from "../hint/finish-search.ts";
import type { Allowance, Verdict } from "../hint/rival-judging.ts";
import { type SearchOutcome, searchVerdict } from "../hint/search-outcome.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";

/** The move `finishes` plans, the game's one; the binders that are the
 * square a piece jumps from, the one it jumps over and the one it lands on;
 * the layer and the values on it; and what the searches may spend. */
export interface FinishesMove {
  readonly finishes: string;
  readonly from: string;
  readonly over: string;
  readonly to: string;
  readonly layer: string;
  readonly piece: number;
  readonly hole: number;
  readonly off: number;
  readonly budget: {
    /** Positions the proof of loss may visit, counted as it expands them. */
    readonly proof: number;
    /** The widths of the beams tried, in order. */
    readonly beams: readonly number[];
  };
}

/** A jump as three grid indices: the piece that jumps, the one it takes, and
 * the hole it lands in. */
export interface Jump {
  readonly from: number;
  readonly over: number;
  readonly to: number;
}

const DIRECTIONS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/**
 * The board's geometry, fixed for a game: its squares, in search order, and
 * every jump a piece could ever make between them.
 */
export class JumpBoard {
  /** The grid index of each square, by its search index. */
  readonly squares: readonly number[];
  /** Every jump between squares, as search indices: from, over, to. */
  readonly jumps: Int32Array;
  /** Each square's neighbors on the board, by search index, -1 padded to
   * four. */
  private readonly nbrs: Int32Array;
  /** For each square, the jumps landing on it, as offsets into `jumps`. */
  private readonly landing: readonly number[][];

  constructor(
    values: ArrayLike<number>,
    readonly piece: number,
    off: number,
    w: number,
    h: number,
  ) {
    const indexOf = new Int32Array(w * h).fill(-1);
    const squares: number[] = [];
    for (let i = 0; i < w * h; i++)
      if (values[i] !== off) {
        indexOf[i] = squares.length;
        squares.push(i);
      }
    this.squares = squares;
    this.nbrs = new Int32Array(squares.length * 4).fill(-1);
    const jumps: number[] = [];
    squares.forEach((i, si) => {
      const x = i % w;
      const y = (i - x) / w;
      let found = 0;
      for (const [dx, dy] of DIRECTIONS) {
        const inside = (k: number) =>
          x + k * dx >= 0 && x + k * dx < w && y + k * dy >= 0 && y + k * dy < h;
        if (!inside(1)) continue;
        const over = indexOf[(y + dy) * w + x + dx];
        if (over < 0) continue;
        this.nbrs[si * 4 + found++] = over;
        if (!inside(2)) continue;
        const to = indexOf[(y + 2 * dy) * w + x + 2 * dx];
        if (to >= 0) jumps.push(si, over, to);
      }
    });
    this.jumps = Int32Array.from(jumps);
    this.landing = squares.map(() => []);
    for (let k = 0; k < jumps.length; k += 3) this.landing[jumps[k + 2]].push(k);
  }

  /** The pieces of `values`, by search index. */
  piecesOf(values: ArrayLike<number>): Uint8Array {
    return Uint8Array.from(this.squares, (i) => (values[i] === this.piece ? 1 : 0));
  }

  /** The jump at offset `k` into `jumps`, in grid indices. */
  jumpAt(k: number): Jump {
    const { squares, jumps } = this;
    return {
      from: squares[jumps[k]],
      over: squares[jumps[k + 1]],
      to: squares[jumps[k + 2]],
    };
  }

  /** The offsets of the jumps `pieces` can make now. */
  legal(pieces: Uint8Array): number[] {
    const { jumps } = this;
    const out: number[] = [];
    for (let k = 0; k < jumps.length; k += 3) {
      if (pieces[jumps[k]] && pieces[jumps[k + 1]] && !pieces[jumps[k + 2]])
        out.push(k);
    }
    return out;
  }

  /**
   * The pieces no jump can ever involve again, by search index: a piece with
   * none beside it, beside which none can ever arrive.
   *
   * "Can ever arrive" over-approximates the game: every piece stays where it
   * is while new ones appear wherever two in a line could jump in, until
   * nothing changes. A real game reaches no more than that, so a piece this
   * calls frozen really is, and with any other piece on the board the game can
   * no longer end with one.
   */
  frozen(pieces: Uint8Array): number[] {
    const { nbrs, jumps, landing } = this;
    const n = pieces.length;
    const reach = pieces.slice();
    for (let grew = true; grew; ) {
      grew = false;
      for (let c = 0; c < n; c++) {
        if (reach[c]) continue;
        if (landing[c].some((k) => reach[jumps[k]] && reach[jumps[k + 1]])) {
          reach[c] = 1;
          grew = true;
        }
      }
    }
    const out: number[] = [];
    for (let p = 0; p < n; p++) {
      if (!pieces[p]) continue;
      const touched = [0, 1, 2, 3].some((d) => {
        const q = nbrs[p * 4 + d];
        return q >= 0 && reach[q] === 1;
      });
      if (!touched) out.push(p);
    }
    return out;
  }

  /** How compact `pieces` is, lower being better: the sides of pieces that
   * face anything but another piece. A scattered board has many and an
   * isolated piece scores four, which is what a finish has to avoid. */
  spread(pieces: Uint8Array): number {
    const { nbrs } = this;
    let sides = 0;
    for (let p = 0; p < pieces.length; p++) {
      if (!pieces[p]) continue;
      for (let d = 0; d < 4; d++) {
        const q = nbrs[p * 4 + d];
        if (q < 0 || !pieces[q]) sides++;
      }
    }
    return sides;
  }
}

/** A board's exact key. Up to three sixteen-bit words it is a number, exact
 * below 2^53. */
function keyOf(pieces: Uint8Array): number | string {
  const words: number[] = [];
  for (let i = 0; i < pieces.length; i += 16) {
    let word = 0;
    for (let b = 0; b < 16 && i + b < pieces.length; b++) word |= pieces[i + b] << b;
    words.push(word);
  }
  if (words.length <= 3) return words.reduceRight((k, word) => k * 65536 + word, 0);
  return String.fromCharCode(...words);
}

/** Jump `k` in place, or take it back. */
function play(board: JumpBoard, pieces: Uint8Array, k: number, forward: boolean): void {
  const { jumps } = board;
  pieces[jumps[k]] = forward ? 0 : 1;
  pieces[jumps[k + 1]] = forward ? 0 : 1;
  pieces[jumps[k + 2]] = forward ? 1 : 0;
}

const sum = (pieces: Uint8Array): number => pieces.reduce((a, b) => a + b, 0);

/**
 * Each level keeps the `width` most compact positions one jump on from the
 * last, so a level is one piece fewer. Stable sort and insertion-ordered maps
 * keep it deterministic, which a hint needs: the same position must give the
 * same plan. `null` when no finish was found, which never means there is none;
 * an `allowance` that runs out ends the search the same way.
 */
function beam(
  board: JumpBoard,
  start: Uint8Array,
  width: number,
  allowance: Allowance = { left: Number.POSITIVE_INFINITY },
): number[] | null {
  interface Node {
    readonly pieces: Uint8Array;
    readonly parent: Node | null;
    readonly k: number;
    readonly spread: number;
  }
  let level: Node[] = [{ pieces: start, parent: null, k: -1, spread: 0 }];
  for (let left = sum(start); left > 1; left--) {
    const next = new Map<number | string, Node>();
    for (const node of level) {
      for (const k of board.legal(node.pieces)) {
        if (--allowance.left < 0) return null;
        const pieces = node.pieces.slice();
        play(board, pieces, k, true);
        const key = keyOf(pieces);
        if (!next.has(key))
          next.set(key, { pieces, parent: node, k, spread: board.spread(pieces) });
      }
    }
    if (next.size === 0) return null;
    level = [...next.values()].sort((a, b) => a.spread - b.spread).slice(0, width);
  }
  const path: number[] = [];
  for (let node = level[0]; node.parent; node = node.parent) path.push(node.k);
  return path.reverse();
}

/** A position as the proof holds it: one board, jumped in place and back, and
 * its count of pieces, kept since counting afresh at each position, or copying
 * the board a jump, made the search nearly a third slower (measured
 * 2026-10-20, `own-the-finishability-search`). */
interface Position {
  readonly pieces: Uint8Array;
  left: number;
}

function proofSearch(board: JumpBoard): FinishSearch<Position, number> {
  return {
    key: (p) => keyOf(p.pieces),
    finished: (p) => p.left === 1,
    lostAtAGlance: (p) => board.frozen(p.pieces).length > 0,
    *children(p) {
      for (const k of board.legal(p.pieces)) {
        play(board, p.pieces, k, true);
        p.left--;
        try {
          yield [k, p] as const;
        } finally {
          play(board, p.pieces, k, false);
          p.left++;
        }
      }
    },
  };
}

/** Whether any line of jumps from `start` leaves one piece, searched to
 * exhaustion within `budget` positions and the `allowance`: the line as
 * offsets into `jumps`. */
function exhaust(
  board: JumpBoard,
  start: Uint8Array,
  budget: number,
  allowance?: Allowance,
): SearchOutcome<number> {
  const p = { pieces: start.slice(), left: sum(start) };
  return searchFinish(p, proofSearch(board), exhaustive(budget), allowance);
}

/** The jump `j` as the compiled move `how` plans names it. */
export const jumpMove = <M>(how: FinishesMove, j: Jump): M =>
  ({
    move: how.finishes,
    [how.from]: j.from,
    [how.over]: j.over,
    [how.to]: j.to,
  }) as unknown as M;

/** The search and its judging on one board, from the start position `base`,
 * which every other layer is read from. */
export function jumper<P extends Layers, M extends { readonly move: string }>(
  how: FinishesMove,
  sp: GridSpace,
  base: P,
) {
  const board = new JumpBoard(base[how.layer], how.piece, how.off, sp.w, sp.h);
  const gridOf = (pieces: Uint8Array): Int32Array => {
    const out = Int32Array.from(base[how.layer], (v) => (v === how.off ? v : how.hole));
    board.squares.forEach((c, i) => {
      if (pieces[i]) out[c] = how.piece;
    });
    return out;
  };

  /** A line from `values` that finishes, a proof that none does, or neither,
   * within the budget. */
  const find = (
    values: ArrayLike<number> = base[how.layer],
    proof = how.budget.proof,
  ): SearchOutcome<Jump> => {
    const pieces = board.piecesOf(values);
    const found = (path: readonly number[]): SearchOutcome<Jump> => ({
      kind: "found",
      line: path.map((k) => board.jumpAt(k)),
    });
    if (sum(pieces) === 1) return { kind: "found", line: [] };
    // The one loss that needs no search, asked before the beams spend theirs.
    if (board.frozen(pieces).length > 0) return { kind: "lost" };
    for (const width of how.budget.beams) {
      const path = beam(board, pieces, width);
      if (path) return found(path);
    }
    const r = exhaust(board, pieces, proof);
    return r.kind === "found" ? found(r.line) : r;
  };

  /** Whether `values` can still finish, from what searches costing at most
   * `proof` positions of their own, and no more than `allowance` holds, can
   * settle: a narrow beam first, since most positions that can finish are
   * easy to finish from; then the proof of loss. */
  const judge = (
    values: ArrayLike<number>,
    allowance: Allowance,
    proof: number,
  ): Verdict => {
    const pieces = board.piecesOf(values);
    if (sum(pieces) === 1) return "finishes";
    for (const width of [30, 300])
      if (beam(board, pieces, width, allowance)) return "finishes";
    if (allowance.left <= 0) return "unknown";
    return searchVerdict(exhaust(board, pieces, proof, allowance));
  };

  /** Every jump `values` allows. */
  const jumpsOf = (values: ArrayLike<number>): Jump[] => {
    const pieces = board.piecesOf(values);
    return board.legal(pieces).map((k) => board.jumpAt(k));
  };

  /** The compiled move agrees with the jump this planner plays, on the board
   * `p`: the same board after it, and the same jumps. */
  const agrees = (p: P, j: Jump, rules: PositionRules<P, M>): void => {
    const compiled = rules.play(p, jumpMove<M>(how, j))[how.layer];
    const pieces = board.piecesOf(p[how.layer]);
    const k = board.legal(pieces).find((o) => {
      const o3 = board.jumpAt(o);
      return o3.from === j.from && o3.over === j.over && o3.to === j.to;
    });
    if (k === undefined)
      throw new Error(
        `position: ${how.finishes} plays a jump the board does not allow`,
      );
    play(board, pieces, k, true);
    const own = gridOf(pieces);
    if (own.length !== compiled.length || own.some((v, i) => v !== compiled[i]))
      throw new Error(
        `position: ${how.finishes} leaves another board than the jump it plans, from ${j.from} over ${j.over} to ${j.to}`,
      );
    const mine = jumpsOf(p[how.layer])
      .map((o) => `${o.from},${o.over},${o.to}`)
      .sort();
    const theirs = rules
      .moves(p)
      .map((m) => {
        const r = m as unknown as Record<string, number>;
        return `${r[how.from]},${r[how.over]},${r[how.to]}`;
      })
      .sort();
    if (mine.length !== theirs.length || mine.some((m, i) => m !== theirs[i]))
      throw new Error(
        `position: ${how.finishes} allows other jumps than the compiled move does`,
      );
  };

  return { find, judge, agrees };
}
