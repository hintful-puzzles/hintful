/** The `ropes` segment: ropes between the holes of a grid, over and under
 * each other (`hooked-ropes/board.ts`). */

import { DESC_REPEATED } from "../../contract/desc-error.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";
import {
  bendPoint,
  crossed,
  GRAIN,
  type HookedBoard,
  type Rope,
} from "../hooked-ropes/board.ts";
import { hookedLayers, hookedOf, socketGrid } from "../hooked-ropes/layers.ts";
import type { SegmentKind } from "./segment.ts";

/**
 * Each rope of layer `ropes`, the pegs, as its two holes `a-b`, then its bends
 * in order from its first end, each `:x.y`, in hundredths of a hole from the
 * board's top left corner. Ropes are split by `;`. Then `/`, and for each
 * place two ropes cross, or one crosses itself, `1` where the earlier rope
 * (or the earlier stretch of the one) lies over and `0` where it lies under,
 * by the earlier rope, the later, then along each. The board's ropes are as
 * many as the pegs' most value says, and `tangle` is the layer of their bends
 * and crossings (`hooked-ropes/layers.ts`).
 *
 * A board is refused where a hole holds two ends, or a rope has two bends in
 * one place.
 */
export interface RopesSegment {
  readonly ropes: string;
  readonly tangle: string;
}

/** Where the board's corner lies from its first hole's middle, in bends. */
const CORNER = GRAIN / 2;

/** One rope, the `a`th, refused where a hole is `taken`. */
function readRope(
  r: DescReader,
  a: number,
  w: number,
  size: number,
  taken: Set<number>,
): Rope {
  const ends: [number, number] = [r.int(0, size - 1), -1];
  r.expect("-");
  ends[1] = r.int(0, size - 1);
  for (const s of ends) {
    if (taken.has(s)) r.fail(DESC_REPEATED);
    taken.add(s);
  }
  const bends: Rope["bends"][number][] = [];
  while (r.accept(":")) {
    const x = r.int(0, w * GRAIN - 1);
    r.expect(".");
    const y = r.int(0, (size / w) * GRAIN - 1);
    const at = bendPoint(a, { x: (x - CORNER) / GRAIN, y: (y - CORNER) / GRAIN });
    if (bends.some((p) => p.x === at.x && p.y === at.y)) r.fail(DESC_REPEATED);
    bends.push(at);
  }
  return { ends, bends };
}

export const ropes: SegmentKind<RopesSegment> = {
  encode(seg, { w, position }) {
    const board = hookedOf(w, position[seg.ropes], position[seg.tangle]);
    const place = (v: number) => Math.round(v * GRAIN) + CORNER;
    const written = board.ropes.map((rope) => {
      if (rope === null)
        throw new Error("position: a rope off, which a desc never starts");
      const bends = rope.bends.map(({ x, y }) => `:${place(x)}.${place(y)}`);
      return `${rope.ends[0]}-${rope.ends[1]}${bends.join("")}`;
    });
    const order = board.crossings.map(({ over }) => (over ? "1" : "0"));
    return `${written.join(";")}/${order.join("")}`;
  },
  decode(seg, { r, board: { w }, size, bounds, position }) {
    const taken = new Set<number>();
    const read: Rope[] = [];
    for (let a = 0; a < bounds()[seg.ropes][1] >> 1; a++) {
      if (a > 0) r.expect(";");
      read.push(readRope(r, a, w, size, taken));
    }
    r.expect("/");
    const sockets = socketGrid(w, size);
    const crossings: HookedBoard["crossings"] = crossed(sockets, read).map((c) => ({
      ...c,
      over: r.char((v) => v === "0" || v === "1") === "1",
    }));
    const { peg, tangle } = hookedLayers({ sockets, ropes: read, crossings });
    position[seg.ropes] = peg;
    position[seg.tangle] = tangle;
  },
};
