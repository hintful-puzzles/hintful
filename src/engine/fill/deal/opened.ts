/**
 * First cells laid on what an opening leaves (`first.opened`): cells opened
 * one at a time in a random order until no two by two block lacks an open
 * cell and the open cells are joined, every cell left then laid, the cells
 * opened again where it never gets there. Upstream crossing.c's
 * `crossing_gen_walls`, whose walls are what it leaves.
 */

import { shuffle } from "../../board/shuffle.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import { orbitOf, type Symmetry } from "../../generate/symmetry.ts";
import type { RandomState } from "../../random/index.ts";

const UNSET = 0;
const LAID = 1;
const OPEN = 2;

/**
 * An opening's cells, with how many of each two by two block's cells are
 * open, so a cell opened reads only the blocks it is in rather than the
 * board, which made a 15x15 opening cost the square of its cells.
 */
class Pools {
  readonly cells: Uint8Array;
  /** Open cells in the block whose top left is the index. */
  private readonly open: Uint8Array;
  /** Blocks with no open cell. */
  private shut: number;
  /** Blocks a cell has opened in since they were last read. */
  private readonly touched: number[] = [];
  /** Open cells on the board. */
  private opened = 0;
  /** The flood's cells to visit, and the flood each cell was last seen by. */
  private readonly stack: Int32Array;
  private readonly seen: Uint32Array;
  private flood = 0;

  constructor(
    private readonly w: number,
    private readonly h: number,
    private readonly orbits: readonly (readonly number[])[],
  ) {
    this.cells = new Uint8Array(w * h);
    this.open = new Uint8Array(w * h);
    this.shut = (w - 1) * (h - 1);
    this.stack = new Int32Array(w * h);
    this.seen = new Uint32Array(w * h);
  }

  /** The blocks cell `c` is in, by their top left cell. */
  private blocksOf(c: number): number[] {
    const w = this.w;
    const h = this.h;
    const x = c % w;
    const y = (c - x) / w;
    const out: number[] = [];
    for (let by = Math.max(0, y - 1); by <= Math.min(y, h - 2); by++)
      for (let bx = Math.max(0, x - 1); bx <= Math.min(x, w - 2); bx++)
        out.push(by * w + bx);
    return out;
  }

  private set(c: number, v: number): void {
    const was = this.cells[c];
    if (was === v) return;
    this.cells[c] = v;
    if ((was === OPEN) === (v === OPEN)) return;
    this.opened += v === OPEN ? 1 : -1;
    for (const b of this.blocksOf(c)) {
      if (v === OPEN) {
        if (this.open[b]++ === 0) this.shut--;
        this.touched.push(b);
      } else if (--this.open[b] === 0) this.shut++;
    }
  }

  /** Opens cell `c` with its orbit, each where nothing is laid yet. */
  openOrbit(c: number): void {
    for (const o of this.orbits[c]) if (this.cells[o] === UNSET) this.set(o, OPEN);
  }

  /**
   * Whether every two by two block holds an open cell; and first, a cell
   * laid wherever its block's other three are open, so no block is open
   * whole, with its orbit. A lay only closes cells, so it never makes
   * another, and only a block a cell has opened in since can lay: those are
   * read in the board's order, the four corners of each in turn, each seeing
   * what the one before it laid, as upstream's `crossing_gen_walls_checkpool`
   * does. Upstream lays the cell alone, which on a board even in a side left
   * a tenth of its symmetric 7x6 layouts asymmetric (2026-11-28).
   */
  closed(): boolean {
    const w = this.w;
    const cells = this.cells;
    const touched = [...new Set(this.touched)].sort((a, b) => a - b);
    this.touched.length = 0;
    for (const b of touched) {
      if (this.open[b] < 3) continue;
      const block = [b, b + 1, b + w, b + w + 1];
      for (let i = 0; i < 4; i++)
        if (block.every((o, j) => j === i || cells[o] === OPEN))
          for (const o of this.orbits[block[i]]) this.set(o, LAID);
    }
    return this.shut === 0;
  }

  /** Whether the open cells are one piece, joined side to side; none open
   * is no piece. Asked before every cell opened once the blocks close, so
   * it allocates nothing. */
  joined(): boolean {
    const w = this.w;
    const cells = this.cells;
    const stack = this.stack;
    const seen = this.seen;
    const start = cells.indexOf(OPEN);
    if (start < 0) return false;
    const flood = ++this.flood;
    let top = 0;
    stack[top++] = start;
    seen[start] = flood;
    let reached = 0;
    const visit = (n: number): void => {
      if (seen[n] !== flood && cells[n] === OPEN) {
        seen[n] = flood;
        stack[top++] = n;
      }
    };
    while (top > 0) {
      const c = stack[--top];
      reached++;
      const x = c % w;
      if (x > 0) visit(c - 1);
      if (x < w - 1) visit(c + 1);
      if (c >= w) visit(c - w);
      if (c + w < cells.length) visit(c + w);
    }
    return reached === this.opened;
  }
}

/** Every cell of a `w` by `h` board, 1 where the opening leaves it to be
 * laid and 0 where it is open, each cell opened and laid with its orbit
 * under `symmetry`. */
export function opening(
  w: number,
  h: number,
  symmetry: Symmetry,
  rs: RandomState,
): Uint8Array {
  const attempt = retryLimit(`deal: an opening (${w}x${h})`);
  const orbits = Array.from({ length: w * h }, (_, c) => orbitOf(symmetry, w, h, c));
  for (;;) {
    attempt();
    const cells = opened(w, h, orbits, rs);
    if (cells !== null) return cells.map((v) => (v === OPEN ? 0 : 1));
  }
}

/** One opening's cells, or `null` where it tried every cell and never
 * stopped: a cell it lays is never opened, so the open cells may never join
 * (a fifth of 7x7 openings), and upstream deals such a board as it stands. */
function opened(
  w: number,
  h: number,
  orbits: readonly (readonly number[])[],
  rs: RandomState,
): Uint8Array | null {
  const order = Array.from({ length: w * h }, (_, i) => i);
  shuffle(order, rs);
  const pools = new Pools(w, h, orbits);
  for (const c of order) {
    // Tried before each opening, and it lays cells as it goes.
    if (pools.closed() && pools.joined()) return pools.cells;
    pools.openOrbit(c);
  }
  return pools.closed() && pools.joined() ? pools.cells : null;
}
