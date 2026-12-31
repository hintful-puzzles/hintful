/**
 * The fewest journeys that finish a board of pieces: a breadth-first search
 * over positions, a journey a step. Walked back from every finished position
 * instead, the same search finds the position furthest from finishing.
 *
 * Its steps come from the compiled rules, so no rule is written twice. They
 * are asked, of a piece alone on the board, which neighbor each of its places
 * can be left for, once a shape and place. The search itself checks only that
 * no other piece stands where the piece would. So it is right only where
 * other pieces do nothing but block, and where the board is finished by where
 * the main piece stands, whatever the others do: a game that plans by it is
 * compared with its rules on whole positions (`journey-search.test.ts`).
 *
 * Two pieces of one shape are interchangeable, except the main one, so two
 * positions that differ only by which is which are one. That is upstream's
 * `slide.c` (`solve_board`), as is a whole journey being one step.
 */

import type { GridSpace } from "../solve/describe-runtime.ts";
import type { CarryingMove, Journey } from "./journey.ts";
import { namedMove } from "./named-move.ts";
import type { Layers, PositionRules } from "./position-runtime.ts";
import type { SearchOutcome } from "./search/search-outcome.ts";

/** Where a search stops without an answer. */
export interface SearchBounds {
  /** The most journeys a line may have; none where absent. */
  readonly limit?: number;
  /** The most positions kept, the start included. Counted in positions and
   * never in time, so a board gets one answer on every machine. */
  readonly budget: number;
}

/** What a search established, and the positions it kept. One stopped by
 * either of its bounds is out of reach. */
export type JourneySearched = SearchOutcome<Journey> & { readonly positions: number };

/** What is searched of boards that differ only in their pieces. */
export interface JourneySearch<P> {
  /** The fewest journeys that finish `start`. */
  fewest(start: P, bounds: SearchBounds): JourneySearched;
  /**
   * Of the positions `start` reaches, one furthest from finishing, or
   * furthest within `limit`, and the fewest journeys that finish it; `null`
   * where none finishes or the budget ran out first. Only for rules whose
   * every journey can be taken back, which nothing here checks: what deals
   * from it checks the fewest by {@link fewest}.
   */
  furthest(
    start: P,
    bounds: SearchBounds,
  ): { readonly position: P; readonly journeys: number } | null;
}

/** What a walk kept: how many journeys each position is from a start, and
 * its codes. */
interface Walked {
  readonly outcome: JourneySearched;
  readonly depth: readonly number[];
  codes(i: number): Uint16Array;
}

/** A shape pieces have, or the main piece's own. */
interface Shape {
  /** What a position holds at the first cell of a piece of this shape. */
  readonly code: number;
  /** A piece that has it. */
  readonly piece: number;
  /** How far each of its cells is from its first. */
  readonly cells: readonly number[];
  /** The neighbors each place can be left for, where they have been asked. */
  readonly steps: (readonly number[] | null)[];
  /** Whether the piece alone there finishes the board, where that has been
   * asked. */
  readonly finishes: (boolean | null)[];
  /** What a piece of it adds to a position's hash, by its place. */
  readonly hash: Int32Array;
}

/** A well-spread 32-bit hash of `n` (MurmurHash3's finalizer). */
function spread(n: number): number {
  let h = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return h ^ (h >>> 16);
}

/** The positions a walk keeps, each with how it was reached, and the
 * position it is working on. */
class KeptPositions {
  /** Position `i` is the `size` codes from `i * size` on. */
  private kept: Uint16Array;
  /** The position being worked on. */
  readonly scratch: Uint16Array;
  readonly hashes: number[] = [];
  readonly depth: number[] = [];
  // The journey that reached each position, and the position it left.
  private readonly before: number[] = [];
  private readonly from: number[] = [];
  private readonly to: number[] = [];
  // The last position kept with each hash, and the one before each.
  private readonly latest = new Map<number, number>();
  private readonly earlier: number[] = [];

  constructor(private readonly size: number) {
    this.kept = new Uint16Array(size * 1024);
    this.scratch = new Uint16Array(size);
  }

  get count(): number {
    return this.hashes.length;
  }

  /** Whether the scratch position, of hash `hash`, is kept. */
  has(hash: number): boolean {
    const { size, kept, scratch } = this;
    for (let i = this.latest.get(hash) ?? -1; i >= 0; i = this.earlier[i]) {
      const base = i * size;
      let c = 0;
      while (c < size && kept[base + c] === scratch[c]) c++;
      if (c === size) return true;
    }
    return false;
  }

  /** Keep the scratch position, of hash `hash`, reached from position
   * `prev` by the journey of the piece at `hold` to `at`. */
  keep(hash: number, prev: number, hold: number, at: number): void {
    const { size } = this;
    const i = this.hashes.length;
    if ((i + 1) * size > this.kept.length) {
      const more = new Uint16Array(this.kept.length * 2);
      more.set(this.kept);
      this.kept = more;
    }
    this.kept.set(this.scratch, i * size);
    this.hashes.push(hash);
    this.depth.push(prev < 0 ? 0 : this.depth[prev] + 1);
    this.before.push(prev);
    this.from.push(hold);
    this.to.push(at);
    this.earlier.push(this.latest.get(hash) ?? -1);
    this.latest.set(hash, i);
  }

  /** The journeys that reach position `last`, then `journey`. */
  lineTo(last: number, journey: Journey): Journey[] {
    const line = [journey];
    for (let i = last; this.before[i] >= 0; i = this.before[i])
      line.push({ hold: this.from[i], to: this.to[i] });
    return line.reverse();
  }

  /** Position `i`'s codes. */
  codes(i: number): Uint16Array {
    return this.kept.slice(i * this.size, (i + 1) * this.size);
  }

  /** Work on position `i`. */
  load(i: number): void {
    this.scratch.set(this.kept.subarray(i * this.size, (i + 1) * this.size));
  }
}

/**
 * The search of the boards that differ from `board` in their pieces alone.
 * What the rules answer is kept by shape, so a deal that searches many such
 * boards asks them once.
 */
export function journeySearch<P extends Layers, M extends { readonly move: string }>(
  move: CarryingMove,
  main: number,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  board: P,
): JourneySearch<P> {
  return new Journeys(move, main, rules, sp, board);
}

/** {@link journeySearch}'s search, with the shapes it has met. */
class Journeys<P extends Layers, M extends { readonly move: string }>
  implements JourneySearch<P>
{
  private readonly size: number;
  private readonly shapes: Shape[] = [];
  private readonly byKey = new Map<string, Shape>();

  constructor(
    private readonly move: CarryingMove,
    private readonly main: number,
    private readonly rules: PositionRules<P, M>,
    private readonly sp: GridSpace,
    private readonly board: P,
  ) {
    this.size = sp.cells.length;
  }

  // Arrows, so a caller may take one off the search and call it alone.
  readonly fewest = (start: P, bounds: SearchBounds): JourneySearched => {
    const codes = this.codesOf(start);
    if (this.isFinished(codes)) return { kind: "found", line: [], positions: 0 };
    return this.walk([codes], bounds, true).outcome;
  };

  readonly furthest = (
    start: P,
    { limit, budget }: SearchBounds,
  ): { readonly position: P; readonly journeys: number } | null => {
    const all = this.walk([this.codesOf(start)], { budget }, false);
    if (all.outcome.kind !== "lost") return null;
    const finished = all.depth.flatMap((_, i) => {
      const codes = all.codes(i);
      return this.isFinished(codes) ? [codes] : [];
    });
    if (finished.length === 0) return null;
    // Every journey can be taken back, so this walks from the finished
    // positions to each the start reaches.
    const bounds = { budget, ...(limit === undefined ? {} : { limit }) };
    const back = this.walk(finished, bounds, false);
    const last = back.depth.length - 1;
    return { position: this.positionOf(back.codes(last)), journeys: back.depth[last] };
  };

  /** The shape of `piece`, which stands on `from`. */
  private shapeOf(piece: number, from: readonly number[]): Shape {
    const { size } = this;
    const cells = from.map((c) => c - from[0]);
    const key = `${piece === this.main ? "main " : ""}${cells.join(" ")}`;
    const had = this.byKey.get(key);
    if (had !== undefined) return had;
    const code = this.shapes.length + 1;
    const made: Shape = {
      code,
      piece,
      cells,
      steps: new Array(size).fill(null),
      finishes: new Array(size).fill(null),
      hash: Int32Array.from({ length: size }, (_, c) => spread(code * size + c)),
    };
    this.shapes.push(made);
    this.byKey.set(key, made);
    return made;
  }

  /** The position with a piece of `shape` at `at`, and no other. */
  private alone({ piece, cells }: Shape, at: number): P {
    const layer = new Int32Array(this.size);
    for (const d of cells) layer[at + d] = piece;
    return { ...this.board, [this.move.pieces]: layer };
  }

  private stepsFrom(shape: Shape, at: number): readonly number[] {
    const had = shape.steps[at];
    if (had !== null) return had;
    const p = this.alone(shape, at);
    const { carries, hold, toward } = this.move;
    const steps = this.sp.adj4[at].filter((to) =>
      this.rules.legal(p, namedMove<M>(carries, { [hold]: at, [toward]: to })),
    );
    shape.steps[at] = steps;
    return steps;
  }

  private finishesAt(shape: Shape, at: number): boolean {
    if (shape.piece !== this.main) return false;
    shape.finishes[at] ??= this.rules.finished(this.alone(shape, at));
    return shape.finishes[at];
  }

  /** `p` as the search keeps it: at each piece's first cell, its shape's
   * code, and 0 elsewhere. */
  private codesOf(p: P): Uint16Array {
    const cellsOf = new Map<number, number[]>();
    p[this.move.pieces].forEach((piece, c) => {
      if (piece === 0) return;
      const cells = cellsOf.get(piece);
      if (cells === undefined) cellsOf.set(piece, [c]);
      else cells.push(c);
    });
    const codes = new Uint16Array(this.size);
    for (const [piece, cells] of cellsOf)
      codes[cells[0]] = this.shapeOf(piece, cells).code;
    return codes;
  }

  /** The position kept as `codes`, its pieces but `main` numbered from one
   * more than it in the order of their first cells. */
  private positionOf(codes: Uint16Array): P {
    const { main } = this;
    const layer = new Int32Array(this.size);
    let next = main + 1;
    codes.forEach((code, c) => {
      if (code === 0) return;
      const { piece, cells } = this.shapes[code - 1];
      const number = piece === main ? main : next++;
      for (const d of cells) layer[c + d] = number;
    });
    return { ...this.board, [this.move.pieces]: layer };
  }

  private isFinished(codes: Uint16Array): boolean {
    return codes.some(
      (code, c) => code !== 0 && this.finishesAt(this.shapes[code - 1], c),
    );
  }

  private hashOf(codes: Uint16Array): number {
    let hash = 0;
    codes.forEach((code, c) => {
      if (code !== 0) hash ^= this.shapes[code - 1].hash[c];
    });
    return hash;
  }

  /** Keeps the positions journeys reach from `starts`, the nearest first,
   * until they run out or a bound stops it, or, where it is `finishing`, at
   * the first journey that finishes the board. */
  private walk(
    starts: readonly Uint16Array[],
    { limit = Number.POSITIVE_INFINITY, budget }: SearchBounds,
    finishing: boolean,
  ): Walked {
    const kept = new KeptPositions(this.size);
    const { scratch } = kept;
    const ended = (outcome: SearchOutcome<Journey>): Walked => ({
      outcome: { ...outcome, positions: kept.count },
      depth: kept.depth,
      codes: (i) => kept.codes(i),
    });

    for (const start of starts) {
      scratch.set(start);
      kept.keep(this.hashOf(start), -1, -1, -1);
    }

    // One more than the first cell of the piece on each cell, or 0.
    const owner = new Int32Array(this.size);
    // The last piece, by its turn, to reach each cell.
    const reached = new Int32Array(this.size);
    const queue = new Int32Array(this.size);
    let turn = 0;

    /** Whether the piece of `cells` whose first cell is `a` fits with its
     * first cell at `at`: no other piece owns a cell it would cover. */
    const fits = (cells: readonly number[], a: number, at: number): boolean => {
      for (const d of cells) {
        const other = owner[at + d];
        if (other !== 0 && other !== a + 1) return false;
      }
      return true;
    };

    /** Keep every position position `i` reaches by a journey of the piece
     * whose first cell is `a`; why the walk stops, where it does. */
    const journeysOf = (i: number, a: number): SearchOutcome<Journey> | null => {
      const code = scratch[a];
      const shape = this.shapes[code - 1];
      const { cells, hash } = shape;
      const without = kept.hashes[i] ^ hash[a];
      reached[a] = ++turn;
      queue[0] = a;
      let tail = 1;
      for (let head = 0; head < tail; head++)
        for (const at of this.stepsFrom(shape, queue[head])) {
          if (reached[at] === turn || !fits(cells, a, at)) continue;
          reached[at] = turn;
          queue[tail++] = at;
          if (finishing && this.finishesAt(shape, at))
            return { kind: "found", line: kept.lineTo(i, { hold: a, to: at }) };
          const changed = without ^ hash[at];
          scratch[a] = 0;
          scratch[at] = code;
          if (!kept.has(changed)) {
            if (kept.count >= budget) return { kind: "out-of-reach" };
            kept.keep(changed, i, a, at);
          }
          scratch[at] = 0;
          scratch[a] = code;
        }
      return null;
    };

    for (let i = 0; i < kept.count; i++) {
      if (kept.depth[i] >= limit) return ended({ kind: "out-of-reach" });
      kept.load(i);
      owner.fill(0);
      for (let a = 0; a < this.size; a++)
        if (scratch[a] !== 0)
          for (const d of this.shapes[scratch[a] - 1].cells) owner[a + d] = a + 1;
      for (let a = 0; a < this.size; a++) {
        if (scratch[a] === 0) continue;
        const stop = journeysOf(i, a);
        if (stop !== null) return ended(stop);
      }
    }
    return ended({ kind: "lost" });
  }
}
