/**
 * A board of hooked ropes (`hooked-ropes.ts`) as a planning game's layers:
 * the holes are the grid's cells, and two layers hold the rest. The pegs are
 * a layer of a value a hole, which a description's move carries from hole to
 * hole as any piece. The tangle, each rope's contacts in order and the
 * height order of each pair, is one layer no formula reads: a list of
 * numbers as long as it needs, which the rope board alone writes.
 */

import type { Point } from "../contract/types.ts";
import type { Hook, HookedBoard, Rope } from "./hooked-ropes.ts";

/** The sockets of a grid `w` wide of `size` holes, a unit apart, in reading
 * order. */
export const socketGrid = (w: number, size: number): Point[] =>
  Array.from({ length: size }, (_, s) => ({ x: s % w, y: Math.floor(s / w) }));

/** The peg of end `end` of rope `rope`, as the peg layer holds it: 0 is an
 * empty hole. */
const pegOf = (rope: number, end: 0 | 1): number => 2 * rope + end + 1;

/** The rope and end of a peg the layer holds, which is not 0. */
const endOfPeg = (peg: number): { rope: number; end: 0 | 1 } => ({
  rope: (peg - 1) >> 1,
  end: ((peg - 1) & 1) as 0 | 1,
});

/** The board the layers hold: `peg` a value a hole, and `tangle` the number
 * of ropes, then each rope's count of contacts and each contact's id, rope
 * and leg over, then each pair's height order, row by row. A rope with no
 * peg is off. */
export function hookedOf(w: number, peg: Int32Array, tangle: Int32Array): HookedBoard {
  const n = tangle[0];
  const ends: [number, number][] = Array.from({ length: n }, () => [-1, -1]);
  peg.forEach((v, s) => {
    if (v === 0) return;
    const { rope, end } = endOfPeg(v);
    ends[rope][end] = s;
  });
  let at = 1;
  const ropes: (Rope | null)[] = ends.map((e) => {
    const k = tangle[at++];
    const hooks: Hook[] = [];
    for (let i = 0; i < k; i++, at += 3)
      hooks.push({
        id: tangle[at],
        rope: tangle[at + 1],
        overLeg: tangle[at + 2] as 0 | 1,
      });
    if (e[0] === -1 || e[1] === -1) {
      if (e[0] !== e[1] || k > 0)
        throw new Error("hooked-ropes: a rope half off, or hooked and off");
      return null;
    }
    return { ends: e, hooks };
  });
  const above = ends.map((_, a) => ends.map((_, b) => tangle[at + a * n + b] === 1));
  return { sockets: socketGrid(w, peg.length), ropes, above };
}

/** The layers that hold `board` ({@link hookedOf}). */
export function hookedLayers(board: HookedBoard): {
  peg: Int32Array;
  tangle: Int32Array;
} {
  const peg = new Int32Array(board.sockets.length);
  const n = board.ropes.length;
  const tangle = [n];
  board.ropes.forEach((rope, a) => {
    tangle.push(rope?.hooks.length ?? 0);
    if (rope === null) return;
    peg[rope.ends[0]] = pegOf(a, 0);
    peg[rope.ends[1]] = pegOf(a, 1);
    for (const h of rope.hooks) tangle.push(h.id, h.rope, h.overLeg);
  });
  for (let a = 0; a < n; a++)
    for (let b = 0; b < n; b++) tangle.push(board.above[a][b] ? 1 : 0);
  return { peg, tangle: Int32Array.from(tangle) };
}
