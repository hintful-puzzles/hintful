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

import type { Relation } from "../../contract/hint-words.ts";
import {
  type Allowance,
  judgeRivals,
  type SaidOfRivals,
  saidOf,
  type Verdict,
} from "../../hint/rival-judging.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { PositionState } from "../board.ts";
import { binderOf, type NamedMove, namedMove } from "../named-move.ts";
import type { Layers, PositionRules } from "../position-runtime.ts";
import {
  exhaustive,
  type FinishSearch,
  searchFinish,
} from "../search/finish-search.ts";
import {
  type SearchOutcome,
  searchRefusal,
  searchVerdict,
  solveBySearch,
} from "../search/search-outcome.ts";
import type { Builder, Planner, PlannerContext } from "./planner.ts";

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
  /** The dead-end claim that holds of a piece nothing can ever reach again. */
  readonly frozen: string;
  /** The definition of one cell that holds of a piece with none beside it. */
  readonly alone: string;
  readonly budget: {
    /** Positions the proof of loss may visit, counted as it expands them. */
    readonly proof: number;
    /** The widths of the beams tried, in order. */
    readonly beams: readonly number[];
  };
  /** What judging the rivals may spend: an allowance of positions for all of
   * them, and a proof for each. */
  readonly rivals: { readonly allowance: number; readonly proof: number };
}

/** A jump as three grid indices: the piece that jumps, the one it takes, and
 * the hole it lands in. */
export interface Jump {
  readonly from: number;
  readonly over: number;
  readonly to: number;
}

/** What the planner says of one move of its line, as the facts of the
 * `finishes` planner (`planners.ts`) hold them. A jump is two cells in a set,
 * the piece's and the hole's, a set of jumps those pairs in turn. */
interface FinishesFacts {
  readonly left: number;
  /** A rival jump that cuts a piece off: at once, or whatever is jumped next. */
  readonly cut: "none" | "now" | "soon";
  /** Whether that rival, or the one that would strand a piece, is made by the
   * piece this move jumps. */
  readonly samePiece: boolean;
  /** The piece the rival cuts off or strands, or the one this move goes back
   * for, where there is one, else the move's own. */
  readonly victim: number;
  /** The rival: its piece's cell and its hole's. */
  readonly rival: readonly number[];
  readonly verdict: Exclude<SaidOfRivals<unknown>["verdict"], "none">;
  /** The jumps that can still finish, the move's own first, where those are
   * what the verdict names. */
  readonly goods: readonly number[];
  readonly kept: number;
  /** The rivals that lose, where the verdict names them. */
  readonly lost: readonly number[];
  /** The piece this move goes back for (`joins`) or that a rival would strand
   * (`leaves`), else `none`. */
  readonly stranded: "none" | "joins" | "leaves";
  /** The shape a run of jumps clears, the pieces it clears, and whether the
   * move goes on with the run before it. */
  readonly shape: "none" | "row" | "column" | "block";
  readonly pieces: readonly number[];
  readonly continues: boolean;
  readonly relation: Relation | null;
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
const jumpMove = <M extends NamedMove>(how: FinishesMove, j: Jump): M =>
  namedMove(how.finishes, { [how.from]: j.from, [how.over]: j.over, [how.to]: j.to });

/** The jump the compiled move `m` makes. */
const jumpOf = (how: FinishesMove, m: NamedMove): Jump => ({
  from: binderOf(m, how.from),
  over: binderOf(m, how.over),
  to: binderOf(m, how.to),
});

/** What the planner works from: the move it plans, the board's width, the
 * start position and its compiled rules, the cells a position leaves with
 * no piece beside them, and the search's own board. */
interface Jumping<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
> {
  readonly how: FinishesMove;
  readonly w: number;
  readonly base: P;
  readonly rules: PositionRules<P, M, D>;
  readonly alone: (p: P) => readonly number[];
  readonly board: JumpBoard;
}

/** The layer the search's `pieces` stand for, every square not off the
 * board a hole or a piece. */
function gridOf(
  {
    how,
    base,
    board,
  }: { readonly how: FinishesMove; readonly base: Layers; readonly board: JumpBoard },
  pieces: Uint8Array,
): Int32Array {
  const out = Int32Array.from(base[how.layer], (v) => (v === how.off ? v : how.hole));
  board.squares.forEach((c, i) => {
    if (pieces[i]) out[c] = how.piece;
  });
  return out;
}

/** A line from `values` that finishes, a proof that none does, or neither,
 * within the budget. */
function findLine(
  { how, board }: { readonly how: FinishesMove; readonly board: JumpBoard },
  values: ArrayLike<number>,
  proof: number,
): SearchOutcome<Jump> {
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
}

/** Whether `values` can still finish, from what searches costing at most
 * `proof` positions of their own, and no more than `allowance` holds, can
 * settle: a narrow beam first, since most positions that can finish are
 * easy to finish from; then the proof of loss. */
function judgeValues(
  board: JumpBoard,
  values: ArrayLike<number>,
  allowance: Allowance,
  proof: number,
): Verdict {
  const pieces = board.piecesOf(values);
  if (sum(pieces) === 1) return "finishes";
  for (const width of [30, 300])
    if (beam(board, pieces, width, allowance)) return "finishes";
  if (allowance.left <= 0) return "unknown";
  return searchVerdict(exhaust(board, pieces, proof, allowance));
}

/** The board after `j`, by the compiled move. */
const jumped = <
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  t: Jumping<P, M, D>,
  p: P,
  j: Jump,
): P => t.rules.play(p, jumpMove<M>(t.how, j));

function legal<P extends Layers, M extends { readonly move: string }, D extends string>(
  { how, rules }: Jumping<P, M, D>,
  p: P,
): Jump[] {
  return rules.moves(p).map((m) => jumpOf(how, m));
}

const frozen = <
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  { how, rules }: Jumping<P, M, D>,
  p: P,
): number[] => rules.witnesses(how.frozen as D, p);

/** How far apart two cells are by the grid's blocks. */
const apart = (w: number, a: number, b: number): number =>
  Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w));

const pair = (j: Jump): number[] => [j.from, j.to];
const sameJump = (a: Jump, b: Jump) => a.from === b.from && a.to === b.to;

/**
 * The piece rival jump `r` cuts off: one frozen as soon as `r` is made, or
 * else one that every jump after `r` leaves frozen. A board some reply
 * finishes from has no frozen piece, so it is never called a trap.
 */
function cutOff<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(t: Jumping<P, M, D>, p: P, r: Jump): { victim: number; soon: boolean } | null {
  const after = jumped(t, p, r);
  const now = frozen(t, after);
  if (now.length > 0) return { victim: now[0], soon: false };
  const replies = legal(t, after);
  if (replies.length === 0) return null;
  let common: number[] | null = null;
  for (const j of replies) {
    const f = frozen(t, jumped(t, after, j));
    common = common === null ? f : common.filter((c) => f.includes(c));
    if (common.length === 0) return null;
  }
  return common === null ? null : { victim: common[0], soon: true };
}

/** The shape the first jumps of `line` clear, if any: three jumps whose only
 * effect is to empty a line of three, or six that empty a block of two by
 * three. */
function packageAt<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  t: Jumping<P, M, D>,
  p: P,
  line: readonly Jump[],
): { pieces: number[]; shape: "row" | "column" | "block"; jumps: number } | null {
  const { how, w } = t;
  for (const n of [3, 6]) {
    if (line.length < n) continue;
    let end = p;
    for (const j of line.slice(0, n)) end = jumped(t, end, j);
    const pieces: number[] = [];
    let pure = true;
    t.base[how.layer].forEach((_, i) => {
      const [before, after] = [p[how.layer][i], end[how.layer][i]];
      if (after === how.piece && before !== how.piece) pure = false;
      if (before === how.piece && after !== how.piece) pieces.push(i);
    });
    if (!pure || pieces.length !== n) continue;
    const xs = pieces.map((i) => i % w);
    const ys = pieces.map((i) => Math.floor(i / w));
    const bw = Math.max(...xs) - Math.min(...xs) + 1;
    const bh = Math.max(...ys) - Math.min(...ys) + 1;
    if (n === 3 && bw * bh === 3)
      return { pieces, shape: bh === 1 ? "row" : "column", jumps: 3 };
    if (n === 6 && bw * bh === 6 && Math.min(bw, bh) === 2)
      return { pieces, shape: "block", jumps: 6 };
  }
  return null;
}

/** The facts of a first jump `j` of a line `left` jumps long after it, with
 * nothing yet said of its rivals. */
const plainFacts = (j: Jump, left: number): FinishesFacts => ({
  left,
  cut: "none",
  samePiece: false,
  victim: j.from,
  rival: [],
  verdict: "unsettled",
  goods: [],
  kept: 0,
  lost: [],
  stranded: "none",
  shape: "none",
  pieces: [],
  continues: false,
  relation: null,
});

/** A trap the player can see among `rivals`, said in place of the jump's
 * own facts: a cut-off at once before one a move later, and the rival
 * nearest the suggested jump. */
function trapFacts<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  t: Jumping<P, M, D>,
  p: P,
  j: Jump,
  rivals: readonly Jump[],
  plain: FinishesFacts,
): FinishesFacts | null {
  const [trap] = rivals
    .map((r) => ({ r, cut: cutOff(t, p, r) }))
    .filter((x) => x.cut !== null)
    .sort(
      (a, b) =>
        Number(a.cut?.soon) - Number(b.cut?.soon) ||
        apart(t.w, a.r.from, j.from) - apart(t.w, b.r.from, j.from),
    );
  if (!trap?.cut) return null;
  return {
    ...plain,
    cut: trap.cut.soon ? "soon" : "now",
    samePiece: trap.r.from === j.from,
    victim: trap.cut.victim,
    rival: pair(trap.r),
  };
}

/** The run of a package `line` opens with, a fact for each of its jumps. */
function packageFacts<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  t: Jumping<P, M, D>,
  p: P,
  line: readonly Jump[],
  plain: FinishesFacts,
): FinishesFacts[] | null {
  const pkg = packageAt(t, p, line);
  if (!pkg) return null;
  const out: FinishesFacts[] = [];
  for (let i = 0; i < pkg.jumps; i++)
    out.push({
      ...plain,
      left: line.length - 1 - i,
      shape: pkg.shape,
      pieces: pkg.pieces,
      continues: i > 0,
      relation: {
        kind: "sequence",
        at: i === 0 ? "first" : i === pkg.jumps - 1 ? "last" : "next",
      },
    });
  return out;
}

/** What judging `rivals` settled of `j`, or null where it settled nothing.
 * No rival at all is no claim about one: the game falls back on what the
 * player can see, as it does where nothing was settled. */
function judgedFacts<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  t: Jumping<P, M, D>,
  p: P,
  j: Jump,
  rivals: readonly Jump[],
  plain: FinishesFacts,
): FinishesFacts | null {
  const { how, board } = t;
  const { claim } = judgeRivals(rivals, how.rivals.allowance, (r, allowance) =>
    judgeValues(board, jumped(t, p, r)[how.layer], allowance, how.rivals.proof),
  );
  const { verdict, goods, lost, relation } = saidOf(claim);
  if (verdict === "unsettled" || verdict === "none") return null;
  return {
    ...plain,
    verdict,
    goods: goods.length === 0 ? [] : [j, ...goods].flatMap(pair),
    kept: goods.length + 1,
    lost: lost.flatMap(pair),
    relation,
  };
}

/**
 * With nothing settled to contrast, a fact the player can see instead.
 * First, a piece alone now that this jump lands beside; then a rival that
 * would newly leave a piece with none beside it, where this jump would not.
 * Neither is a proof about winning, and the words claim none.
 */
function strandedFacts<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  t: Jumping<P, M, D>,
  p: P,
  j: Jump,
  rivals: readonly Jump[],
  plain: FinishesFacts,
): FinishesFacts {
  const { how, alone } = t;
  const now = new Set(alone(p));
  const mine = new Set(alone(jumped(t, p, j)));
  const joined = [...now].find((c) => !mine.has(c) && c !== j.from && c !== j.over);
  if (joined !== undefined) return { ...plain, stranded: "joins", victim: joined };
  const lone = rivals
    .map((r) => {
      const after = jumped(t, p, r);
      return {
        r,
        c: alone(after).find(
          (c) =>
            !mine.has(c) && !now.has(c) && c !== r.to && p[how.layer][c] === how.piece,
        ),
      };
    })
    .filter((x) => x.c !== undefined)
    .sort((a, b) => apart(t.w, a.r.from, j.from) - apart(t.w, b.r.from, j.from))[0];
  return lone?.c === undefined
    ? plain
    : {
        ...plain,
        stranded: "leaves",
        samePiece: lone.r.from === j.from,
        victim: lone.c,
        rival: pair(lone.r),
      };
}

/** What the planner says of each of the first jumps of `line`: one, or a
 * package's run. Where more than one jump is left, the first is set against
 * its rivals, the other jumps from the same position. */
function factsOf<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(t: Jumping<P, M, D>, p: P, line: readonly Jump[]): FinishesFacts[] {
  const [j] = line;
  const plain = plainFacts(j, line.length - 1);
  if (line.length === 1) return [plain];
  const rivals = legal(t, p).filter((r) => !sameJump(r, j));
  const trap = trapFacts(t, p, j, rivals, plain);
  if (trap) return [trap];
  const run = packageFacts(t, p, line, plain);
  if (run) return run;
  const judged = judgedFacts(t, p, j, rivals, plain);
  if (judged) return [judged];
  return [strandedFacts(t, p, j, rivals, plain)];
}

/** The compiled move agrees with the jump this planner plays, on the board
 * `p`: the same board after it, and the same jumps. */
function agrees<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(t: Jumping<P, M, D>, p: P, j: Jump, rules: PositionRules<P, M>): void {
  const { how, board } = t;
  const compiled = rules.play(p, jumpMove<M>(how, j))[how.layer];
  const pieces = board.piecesOf(p[how.layer]);
  const k = board.legal(pieces).find((o) => {
    const o3 = board.jumpAt(o);
    return o3.from === j.from && o3.over === j.over && o3.to === j.to;
  });
  if (k === undefined)
    throw new Error(`position: ${how.finishes} plays a jump the board does not allow`);
  play(board, pieces, k, true);
  const own = gridOf(t, pieces);
  if (own.length !== compiled.length || own.some((v, i) => v !== compiled[i]))
    throw new Error(
      `position: ${how.finishes} leaves another board than the jump it plans, from ${j.from} over ${j.over} to ${j.to}`,
    );
  const mine = board
    .legal(board.piecesOf(p[how.layer]))
    .map((o) => board.jumpAt(o))
    .map((o) => `${o.from},${o.over},${o.to}`)
    .sort();
  const theirs = rules
    .moves(p)
    .map((m) => jumpOf(how, m))
    .map((o) => `${o.from},${o.over},${o.to}`)
    .sort();
  if (mine.length !== theirs.length || mine.some((m, i) => m !== theirs[i]))
    throw new Error(
      `position: ${how.finishes} allows other jumps than the compiled move does`,
    );
}

/** The search and its judging on one board, from the start position `base`,
 * which every other layer is read from. */
export function jumper<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  how: FinishesMove,
  sp: GridSpace,
  base: P,
  rules: PositionRules<P, M, D>,
  alone: (p: P) => readonly number[],
) {
  const board = new JumpBoard(base[how.layer], how.piece, how.off, sp.w, sp.h);
  const t: Jumping<P, M, D> = { how, w: sp.w, base, rules, alone, board };
  return {
    find: (values: ArrayLike<number> = base[how.layer], proof = how.budget.proof) =>
      findLine(t, values, proof),
    judge: (values: ArrayLike<number>, allowance: Allowance, proof: number): Verdict =>
      judgeValues(board, values, allowance, proof),
    agrees: (p: P, j: Jump, compiled: PositionRules<P, M>) => agrees(t, p, j, compiled),
    factsOf: (p: P, line: readonly Jump[]) => factsOf(t, p, line),
  };
}

function build<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: PlannerContext<P, M, B, D>, how: FinishesMove): Planner<PositionState<P, B>, M> {
  const { views, rulesOf, spaceOf } = cx;
  if (views === undefined)
    throw new Error("position: finishes, and the module reads no view");
  const on = (s: PositionState<P, B>) =>
    jumper<P, M, D>(how, spaceOf(s), s.position, rulesOf(s), (p) =>
      views(spaceOf(s), s.board.dealt, s.board.variations)[how.alone](p),
    );
  return {
    finds: true,
    // Every jump takes one piece, so every line to the finish is as long.
    aims: "fewest",
    plan(s) {
      const planner = on(s);
      const found = planner.find();
      if (found.kind !== "found") return searchRefusal(found);
      const [j] = found.line;
      // A finished board, which the midend answers before asking.
      if (j === undefined) return [];
      planner.agrees(s.position, j, rulesOf(s) as unknown as PositionRules<P, M>);
      return planner
        .factsOf(s.position, found.line)
        .map((facts, i) => ({ move: jumpMove<M>(how, found.line[i]), facts }));
    },
    solve: (start, s) =>
      solveBySearch(
        start,
        s,
        (from) => on(from).find(),
        (from, line) => {
          const moves = line.map((j) => jumpMove<M>(how, j));
          return from === s ? { line: moves } : { line: moves, restart: true };
        },
      ),
  };
}

export const finishesPlanner: Builder<FinishesMove> = build;
