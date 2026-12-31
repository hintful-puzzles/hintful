/**
 * The finished board of a network whose moves only permute its wires, found
 * from any position of a game: a board from a game ID alone has no `aux`.
 *
 * A finished network is a spanning tree of the same wires, whose arms all
 * meet, so each wire placed says which arms its neighbors have. What the
 * search reads, the pieces, the barriers and the cells no move changes, is
 * the same on every position of a game, and so is the board it finds.
 */

import { Dsf } from "../board/dsf.ts";
import { D, DIRECTIONS, dirCount, opposite, R } from "../board/square-edges.ts";
import type { Size } from "../contract/types.ts";
import { offset } from "../mechanics/wires.ts";
import type { Across } from "./network.ts";

/** One more than the highest piece: a wire has an arm or none on each side. */
const PIECES = 16;

/** What a game's moves can do to its pieces, whatever the position. */
export interface Reach {
  /** Whether some move changes each cell. */
  readonly moves: readonly boolean[];
  /** Whether every move is an even permutation. */
  readonly even: boolean;
}

/** How many cycles `to` has among the cells `of` holds of, which it
 * permutes. */
function cyclesOf(to: Int32Array, of: readonly boolean[]): number {
  const seen = new Uint8Array(to.length);
  let cycles = 0;
  for (let c = 0; c < to.length; c++) {
    if (!of[c] || seen[c] === 1) continue;
    cycles++;
    for (let at = c; seen[at] === 0; at = to[at]) seen[at] = 1;
  }
  return cycles;
}

/** What moves that take each cell's piece from `srcs` can do, on a board of
 * `size` cells. */
export function reachOfMoves(srcs: readonly Int32Array[], size: number): Reach {
  const all = new Array<boolean>(size).fill(true);
  return {
    moves: all.map((_, c) => srcs.some((src) => src[c] !== c)),
    even: srcs.every((src) => (size - cyclesOf(src, all)) % 2 === 0),
  };
}

/** Whether parity lets moves of this `reach` take `from` to `to`, which holds
 * the same pieces, and the same one on each cell no move changes. Where two
 * pieces that move are alike, exchanging them changes the parity and not the
 * board. */
export function parityAllows(
  { moves, even }: Reach,
  from: Int32Array,
  to: Int32Array,
): boolean {
  if (!even) return true;
  const wanted = new Int32Array(PIECES).fill(-1);
  for (let c = 0; c < to.length; c++) {
    if (!moves[c]) continue;
    if (wanted[to[c]] >= 0) return true;
    wanted[to[c]] = c;
  }
  const goes = from.map((piece, c) => (moves[c] ? wanted[piece] : c));
  const moving = moves.filter((m) => m).length;
  return (moving - cyclesOf(goes, moves)) % 2 === 0;
}

/** The first cell not yet `placed` with the most neighbors that are, or -1
 * where all are. A cell's neighbors are round the edge and past any barrier:
 * the order the cells are filled in is the grid's alone. */
function fullestOf(placed: Uint8Array, w: number, h: number): () => number {
  const n = w * h;
  const beside = Array.from({ length: n }, (_, c) =>
    DIRECTIONS.map((d) => {
      const at = offset(c % w, Math.floor(c / w), d, w, h);
      return at.y * w + at.x;
    }),
  );
  return () => {
    let best = -1;
    let most = -1;
    for (let c = 0; c < n; c++) {
      if (placed[c] === 1) continue;
      const around = beside[c].reduce((sum, b) => sum + placed[b], 0);
      if (around > most) {
        most = around;
        best = c;
      }
    }
    return best;
  };
}

/** Makes `joined` the cells the pieces `placed` in `tree` join. */
function joinPlaced(
  joined: Dsf,
  across: Across,
  placed: Uint8Array,
  tree: Int32Array,
): void {
  joined.reinit();
  for (let c = 0; c < placed.length; c++)
    for (const d of [R, D]) {
      const to = across[c][d];
      if (placed[c] === 1 && tree[c] & d && to >= 0 && placed[to] === 1)
        joined.merge(c, to);
    }
}

/**
 * The first spanning tree of the pieces of `wires` that `accept` takes, or
 * `null` where there is none. The cells that do not `move` keep theirs.
 *
 * The cell with the most neighbors placed is filled first. In reading order,
 * a board that wraps would not meet itself until the end of each row, and the
 * search would build most of a board before it found that it did not fit.
 */
export function networkTree(
  wires: Int32Array,
  across: Across,
  moves: readonly boolean[],
  { w, h }: Size,
  accept: (tree: Int32Array) => boolean,
): Int32Array | null {
  const n = w * h;
  // Arms that all meet are this many on a spanning tree, so with no loop
  // closed they join every cell.
  const arms = wires.reduce((sum, piece) => sum + dirCount(piece), 0);
  if (arms !== 2 * (n - 1)) return null;

  const left = new Int32Array(PIECES);
  const placed = new Uint8Array(n);
  const tree = new Int32Array(n);
  wires.forEach((piece, c) => {
    if (moves[c]) left[piece]++;
    else {
      tree[c] = piece;
      placed[c] = 1;
    }
  });

  const fullest = fullestOf(placed, w, h);
  const joined = new Dsf(n);
  const rejoin = (): void => joinPlaced(joined, across, placed, tree);
  rejoin();

  /** Joins `piece` on `c` to the pieces placed beside it, and says how many
   * there are, or -1 where one closes a loop. */
  const join = (c: number, piece: number): number => {
    let joins = 0;
    for (const d of DIRECTIONS) {
      const to = across[c][d];
      if (!(piece & d) || placed[to] === 0) continue;
      if (joined.canonify(c) === joined.canonify(to)) return -1;
      joined.merge(c, to);
      joins++;
    }
    return joins;
  };

  const search = (): Int32Array | null => {
    const c = fullest();
    if (c < 0) {
      const found = tree.slice();
      return accept(found) ? found : null;
    }
    let required = 0;
    let barred = 0;
    for (const d of DIRECTIONS) {
      const to = across[c][d];
      if (to < 0) barred |= d;
      else if (placed[to] === 1) {
        if (tree[to] & opposite(d)) required |= d;
        else barred |= d;
      }
    }
    for (let piece = 0; piece < PIECES; piece++) {
      if (left[piece] === 0 || (piece & required) !== required || piece & barred)
        continue;
      const joins = join(c, piece);
      if (joins >= 0) {
        left[piece]--;
        tree[c] = piece;
        placed[c] = 1;
        const found = search();
        if (found !== null) return found;
        placed[c] = 0;
        left[piece]++;
      }
      // `Dsf` takes no join back.
      if (joins !== 0) rejoin();
    }
    return null;
  };
  return search();
}
