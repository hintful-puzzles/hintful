/** The `ropes` segment: ropes between the holes of a grid, over and under
 * each other (`hooked-ropes/board.ts`). */

import {
  DESC_MALFORMED,
  DESC_NO_SOLUTION,
  DESC_REPEATED,
} from "../../contract/desc-error.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";
import {
  bendPoint,
  crossed,
  GRAIN,
  type HookedBoard,
  type Rope,
} from "../hooked-ropes/board.ts";
import {
  hookedLayers,
  hookedOf,
  type RopeLayers,
  socketGrid,
  taskLayers,
  taskOf,
} from "../hooked-ropes/layers.ts";
import type { Homes, RopeTask } from "../hooked-ropes/task.ts";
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
 * Where the segment has a layer `fixed`, an end that cannot be moved has `f`
 * after its hole. Where it has a layer `homes` and that layer's most value on
 * the board is not 0, there is `/` once more and each rope's two sockets `a-b`,
 * split by `;`.
 *
 * A board is refused where a hole holds two ends or is two sockets, a rope has
 * two bends in one place or both ends fixed, or a fixed end is in no socket of its
 * rope where the ropes have them, as nothing could then finish it.
 */
export interface RopesSegment extends Pick<RopeLayers, "tangle" | "homes" | "fixed"> {
  readonly ropes: string;
}

/** What an end that cannot be moved has after its hole. */
const FIXED = "f";

/** Where the board's corner lies from its first hole's middle, in bends. */
const CORNER = GRAIN / 2;

/** Two holes `a-b`, refused where one is `taken`, `after` read after each. */
function readPair(
  r: DescReader,
  size: number,
  taken: Set<number>,
  after: (end: 0 | 1) => void = () => {},
): [number, number] {
  const hole = (end: 0 | 1) => {
    const s = r.int(0, size - 1);
    after(end);
    return s;
  };
  const first = hole(0);
  r.expect("-");
  const pair: [number, number] = [first, hole(1)];
  for (const s of pair) {
    if (taken.has(s)) r.fail(DESC_REPEATED);
    taken.add(s);
  }
  return pair;
}

/** Each hole's socket: the ropes' in turn, two each. */
function readHomes(r: DescReader, n: number, size: number): Homes {
  r.expect("/");
  const homes: number[] = new Array(size).fill(-1);
  const taken = new Set<number>();
  for (let a = 0; a < n; a++) {
    if (a > 0) r.expect(";");
    for (const s of readPair(r, size, taken)) homes[s] = a;
  }
  return homes;
}

/** One rope, the `a`th, refused where a hole is `taken`, `held` told of an end
 * that cannot be moved. */
function readRope(
  r: DescReader,
  a: number,
  w: number,
  size: number,
  taken: Set<number>,
  held: (end: 0 | 1) => void,
): Rope {
  const ends = readPair(r, size, taken, (end) => {
    if (r.accept(FIXED)) held(end);
  });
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
    const { homes, fixed } = taskOf({ ...seg, pegs: seg.ropes }, position);
    const written = board.ropes.map((rope, a) => {
      if (rope === null)
        throw new Error("position: a rope off, which a desc never starts");
      const bends = rope.bends.map(({ x, y }) => `:${place(x)}.${place(y)}`);
      const ends = rope.ends.map((s, end) => `${s}${fixed[a] === end ? FIXED : ""}`);
      return `${ends.join("-")}${bends.join("")}`;
    });
    const order = board.crossings.map(({ over }) => (over ? "1" : "0"));
    const sockets = board.ropes.map((_, a) =>
      (homes ?? []).flatMap((of, s) => (of === a ? [s] : [])).join("-"),
    );
    return `${written.join(";")}/${order.join("")}${homes === null ? "" : `/${sockets.join(";")}`}`;
  },
  decode(seg, { r, board: { w }, size, bounds, position }) {
    const taken = new Set<number>();
    const read: Rope[] = [];
    const fixed: (0 | 1 | null)[] = [];
    const n = bounds()[seg.ropes][1] >> 1;
    for (let a = 0; a < n; a++) {
      if (a > 0) r.expect(";");
      fixed.push(null);
      const held = (end: 0 | 1) => {
        if (seg.fixed === undefined || fixed[a] !== null) r.fail(DESC_MALFORMED);
        fixed[a] = end;
      };
      read.push(readRope(r, a, w, size, taken, held));
    }
    r.expect("/");
    const sockets = socketGrid(w, size);
    const crossings: HookedBoard["crossings"] = crossed(sockets, read).map((c) => ({
      ...c,
      over: r.char((v) => v === "0" || v === "1") === "1",
    }));
    const homed = seg.homes !== undefined && bounds()[seg.homes][1] > 0;
    const task: RopeTask = { homes: homed ? readHomes(r, n, size) : null, fixed };
    for (const [a, end] of fixed.entries())
      if (end !== null && task.homes !== null && task.homes[read[a].ends[end]] !== a)
        r.fail(DESC_NO_SOLUTION);
    const board = { sockets, ropes: read, crossings };
    const { peg, tangle } = hookedLayers(board);
    Object.assign(position, taskLayers(seg, board, task));
    position[seg.ropes] = peg;
    position[seg.tangle] = tangle;
  },
};
