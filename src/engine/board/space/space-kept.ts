/**
 * What the runtime keeps on a space: the answers that hold for its whole life,
 * built as they are first asked for, and the arrays its searches reuse.
 *
 * A field on the space and not a `WeakMap` keyed by it: a technique reads
 * these for every cell it binds, and the hash lookup was 4% of Range's and
 * Rect's deals (2026-12-17). State kept over a set of marks goes in
 * `Marks.kept` instead, and no module keeps either in a variable of its own,
 * where two spaces or two marks read in turn would undo each other's.
 */

/** Every place on a space of one set's shapes, built at its first read. */
export interface Places {
  readonly cells: readonly (readonly number[])[];
  readonly shape: readonly number[];
  readonly inner: readonly (readonly number[])[];
  readonly rim: readonly (readonly number[])[];
  /** The places over a cell of a shape, by the cell and then the shape. */
  readonly over: readonly (readonly (readonly number[])[])[];
  /** The places whose first cell in reading order a cell is. */
  readonly from: readonly (readonly number[])[];
}

/** Elements a walk has reached, by the number of the walk that reached them. */
export interface WalkMarks {
  reached: Int32Array;
  walk: number;
}

/** The set and square `reaches` last searched, its answer, and the search's
 * arrays, a square each. */
export interface ReachSearch {
  set: readonly number[] | null;
  length: number;
  from: number;
  /** How many members `from` reaches with each square taken out, by square,
   * -1 where the square is not one it reaches. */
  readonly kept: Int32Array;
  readonly inSet: Uint8Array;
  readonly disc: Int32Array;
  readonly low: Int32Array;
  readonly size: Int32Array;
  readonly lost: Int32Array;
  readonly parent: Int32Array;
  readonly next: Int32Array;
}

export interface SpaceKept {
  /** `ray(c, n)`, by `c` and `n`. */
  readonly rays: Map<number, readonly number[]>;
  /** `straight(j, k)`, by `j` and `k`. */
  readonly straights: Map<number, readonly number[]>;
  /** `within(c, r)`, by `r` and then `c`. */
  readonly balls: (readonly (readonly number[])[])[];
  /** A rectangle's cells, inner edges and rim, each by the rectangle, sparse.
   * A field each: one array of the three costs a load more on every read. */
  readonly rectCells: (readonly number[])[];
  readonly rectInner: (readonly number[])[];
  readonly rectRim: (readonly number[])[];
  /** The places a pentomino and a tetromino can lie (`places.ts`). */
  pentominoes: Places | null;
  tetrominoes: Places | null;
  readonly cellWalk: WalkMarks;
  readonly pointWalk: WalkMarks;
  /** The edges one walk across edges may cross, clear between walks. */
  crossable: Uint8Array | null;
  reach: ReachSearch | null;
}

export function spaceKept(): SpaceKept {
  return {
    rays: new Map(),
    straights: new Map(),
    balls: [],
    rectCells: [],
    rectInner: [],
    rectRim: [],
    pentominoes: null,
    tetrominoes: null,
    cellWalk: { reached: new Int32Array(0), walk: 0 },
    pointWalk: { reached: new Int32Array(0), walk: 0 },
    crossable: null,
    reach: null,
  };
}

/** The next walk's number in `marks`, over `n` elements. */
export function nextWalk(marks: WalkMarks, n: number): number {
  if (marks.reached.length < n) marks.reached = new Int32Array(n);
  if (++marks.walk === 0x7fffffff) {
    marks.reached.fill(0);
    marks.walk = 1;
  }
  return marks.walk;
}
