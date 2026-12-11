/**
 * Where a search stops on a board whose mark is an arrow aimed at a clue at
 * a center (`aimedKind`), it assumes an arrow before a value: the square
 * with the fewest clues it could still aim at, each clue a branch, with the
 * square's mirror about it marked too where the arrow is mirrored. A square
 * holds its region's clue in every answer, so the branches hold every
 * answer between them. Galaxies' hand-written search branched so, and the
 * engine's branch on the edges alone ran 6 of 100 of its 10x10 Unreasonable
 * boards out of positions.
 */

import { shuffle } from "../board/shuffle.ts";
import type { RandomState } from "../random/index.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import { type ClueList, type GridSpace, opp } from "../solve/describe-runtime.ts";
import { wallGroups } from "../solve/described-rules.ts";
import type { FillBoard } from "./board.ts";
import { aimedKind } from "./game-id.ts";
import type { FillPlay } from "./play.ts";

/** What the branch reads of a module: its play, which names the arrow's
 * clue and whether it is mirrored, and its deal, which places the clue. */
type AimedModule = Parameters<typeof aimedKind>[0] & { readonly play?: FillPlay };

/** The order a search tries the branches in, as it tries a value's: the
 * answer's value at each edge `last`, so that another answer is met before
 * it; or at random. */
export interface AimOrder {
  readonly last?: (e: number) => number;
  readonly random?: RandomState;
}

/**
 * The branch of a module whose mark is an arrow, or `null` where it has
 * none. `fork` copies a position for a branch to change. The branch
 * returns the positions a stuck one divides into, or `null` where every
 * square open to an arrow has one, and the search branches on a value.
 * Under `order.last`, the clue whose region holds the square in that answer
 * is tried last: a search that proves an answer the only one by meeting it
 * first and no other is sound only so.
 */
export function aimBranch<C>(
  module: AimedModule,
  board: FillBoard<C>,
  sp: GridSpace,
  fork: (m: CellMarks) => CellMarks,
  order: AimOrder = {},
): ((m: CellMarks) => CellMarks[] | null) | null {
  const kind = aimedKind(module);
  if (kind === null) return null;
  const mirrored = module.play?.links?.mirrored === true;
  const at = (board.dealt[kind as keyof C] as ClueList).at;
  const lastOwner = ownersIn(module, sp, at, order.last);
  // The clue each square lies under, `-1` for none: a square under a clue
  // is that clue's, which the ladder marks, and no other's.
  const under = new Int32Array(sp.cells.length).fill(-1);
  at.forEach((p, q) => {
    for (const c of sp.centerCells[p]) under[c] = q;
  });

  /** The squares clue `q`'s region can still take on marks `m`: joined to
   * the clue through squares that are open or `q`'s, each with its mirror. */
  function reach(m: CellMarks, q: number): Uint8Array {
    const p = at[q];
    const ok = (c: number): boolean =>
      c >= 0 &&
      (under[c] === -1 || under[c] === q) &&
      (m.markOf(c) < 0 || m.markOf(c) === q);
    const reached = new Uint8Array(sp.cells.length);
    const queue: number[] = [];
    for (const c of sp.centerCells[p]) {
      reached[c] = 1;
      queue.push(c);
    }
    for (let i = 0; i < queue.length; i++)
      for (const n of sp.adj4[queue[i]]) {
        if (reached[n] || !ok(n)) continue;
        const o = mirrored ? opp(sp, n, p) : n;
        if (!ok(o)) continue;
        reached[n] = 1;
        reached[o] = 1;
        queue.push(n, o);
      }
    return reached;
  }

  return (m) => {
    const reaches = Array.from(at, (_, q) => reach(m, q));
    let best = -1;
    let fewest: number[] = [];
    for (const c of sp.cells) {
      if (m.markOf(c) >= 0 || under[c] >= 0) continue;
      const K: number[] = [];
      for (let q = 0; q < at.length; q++) if (reaches[q][c]) K.push(q);
      if (best < 0 || K.length < fewest.length) {
        best = c;
        fewest = K;
        if (K.length === 0) break;
      }
    }
    if (best < 0) return null;
    if (order.random !== undefined) shuffle(fewest, order.random);
    const last = lastOwner?.[best] ?? -1;
    if (fewest.includes(last)) fewest = [...fewest.filter((q) => q !== last), last];
    return fewest.map((q) => {
      const next = fork(m);
      next.markAt(best, q);
      if (mirrored) next.markAt(opp(sp, best, at[q]), q);
      return next;
    });
  };
}

/** Per square, the clue whose region holds it in the answer `last` gives
 * each edge's value of: the walls' group holding the clue's squares. `null`
 * where there is no such answer. */
function ownersIn(
  module: AimedModule,
  sp: GridSpace,
  at: ArrayLike<number>,
  last?: (e: number) => number,
): Int32Array | null {
  const wall = module.play?.primary;
  if (last === undefined || wall === undefined) return null;
  const values = new Uint8Array(sp.edges.length === 0 ? 0 : Math.max(...sp.edges) + 1);
  for (const e of sp.edges) values[e] = last(e);
  const { of } = wallGroups(values, sp, wall);
  const ownerOfGroup = new Map<number, number>();
  for (let q = 0; q < at.length; q++) ownerOfGroup.set(of[sp.centerCells[at[q]][0]], q);
  return Int32Array.from(sp.cells, (c) => ownerOfGroup.get(of[c]) ?? -1);
}
