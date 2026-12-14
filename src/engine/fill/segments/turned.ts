/** The `turned` segment: a board of turned pieces (`play.turns`) as upstream
 * net.c writes it, each square's wires as dealt and the walls
 * (`engine/mechanics/wires.ts`). The pieces and the walled sides are clues;
 * the way each piece is turned is the board's start. */

import { D, R } from "../../board/square-edges.ts";
import { encodeWireDesc, readWires } from "../../mechanics/wires.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import { pieceOf, START, turnedGeometry } from "../turning.ts";
import type { SegmentKind } from "./segment.ts";

export type TurnedSegment = {
  readonly turned: string;
  readonly wall: string;
  /** The size of 0 and 1 at which the sides meet round the edge, which the
   * compiler writes from `play.turns`. */
  readonly wraps?: string;
};

const wrapsBy = (seg: TurnedSegment): string => {
  if (seg.wraps === undefined) throw new Error("id: turned, with no size it wraps by");
  return seg.wraps;
};

export const turned: SegmentKind<TurnedSegment> = {
  encode(seg, { sp, squares, dealt, listOf }) {
    // A tiling's space counts no rows, so the size is the board's own.
    const { w, h } = squares ?? sp;
    const wraps = (dealt as Readonly<Record<string, number>>)[wrapsBy(seg)] === 1;
    const g = turnedGeometry(w, h, wraps);
    const start = listOf(START);
    const tiles = Uint8Array.from(start.valueAt, (v) => Math.max(v, 0));
    const barriers = new Uint8Array(w * h);
    for (const e of listOf(seg.wall).at) barriers[g.edgeSquare[e]] |= g.edgeSide[e];
    return encodeWireDesc(tiles, barriers, w, h, wraps);
  },
  decode(seg, { r, sizes, squares, sp, out }) {
    const { w, h } = squares ?? sp;
    const wraps = sizes[wrapsBy(seg)] === 1;
    const g = turnedGeometry(w, h, wraps);
    const { tiles, barriers } = readWires(r, w, h, wraps);
    const all = [...tiles.keys()];
    const walled: number[] = [];
    for (const i of all)
      for (const d of [R, D]) {
        const e = g.sideEdge[i * 16 + d];
        if (e >= 0 && barriers[i] & d) walled.push(e);
      }
    walled.sort((a, b) => a - b);
    const set = (kind: string, at: number[], v: number[], n: number) => {
      out[kind as keyof typeof out] = clueList(at, v, n);
    };
    const pieced = all.filter((i) => tiles[i] !== 0);
    set(
      seg.turned,
      pieced,
      pieced.map((i) => pieceOf(tiles[i])),
      w * h,
    );
    set(
      seg.wall,
      walled,
      walled.map(() => 1),
      g.sp.edges.length,
    );
    set(START, all, Array.from(tiles), w * h);
  },
};
