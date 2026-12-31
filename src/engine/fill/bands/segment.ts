/**
 * The `bands` segment: a board of rubber bands' lines (`play.bands`), each its
 * two pegs, `0-7`, the lesser first and the lines in order with commas
 * between; then, after a `_`, a letter for each two lines that cross, in the
 * same order, `o` where the first lies over the second and `u` where it lies
 * under. A picture is written one way, so an ID says nothing of the order the
 * bands were laid in or which lines are one band.
 */

import { onSegment } from "../../board/plane.ts";
import {
  DESC_CONTRADICTORY,
  DESC_HIDDEN_ORDER,
  DESC_MALFORMED,
  DESC_NO_SOLUTION,
  DESC_SELF_JOIN,
} from "../../contract/desc-error.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";
import { linesCross, pegPoint } from "../../solve/describe-runtime/laid.ts";
import type { LaidLines } from "../../solve/describe-runtime.ts";
import type { SegmentKind } from "../segments/segment.ts";
import { LINES, layingOrder, linesOf } from "./bands.ts";

export type BandsSegment = { readonly bands: "lines" };

/** Each two lines that cross on a board `w` pegs wide, in the lines' order. */
function crossings(w: number, l: LaidLines): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < l.n; i++)
    for (let j = i + 1; j < l.n; j++) if (linesCross(w, l, i, j)) out.push([i, j]);
  return out;
}

/** The lines' pegs, the two lists of them. */
function pegsRead(r: DescReader, w: number, h: number): [number[], number[]] {
  const a: number[] = [];
  const b: number[] = [];
  do {
    const p = r.int(0, w * h - 1);
    r.expect("-");
    const q = r.int(0, w * h - 1);
    if (p === q) r.fail(DESC_SELF_JOIN);
    const last = a.length - 1;
    if (p > q || (last >= 0 && (p < a[last] || (p === a[last] && q <= b[last]))))
      r.fail(DESC_MALFORMED);
    // A peg between the two would hold the line there too.
    for (let k = p + 1; k < q; k++)
      if (onSegment(pegPoint(w, k), pegPoint(w, p), pegPoint(w, q)))
        r.fail(DESC_HIDDEN_ORDER);
    a.push(p);
    b.push(q);
  } while (r.accept(","));
  return [a, b];
}

/** The lines written on a board `w` by `h` pegs. */
export function readLines(r: DescReader, w: number, h: number): LaidLines {
  const [a, b] = pegsRead(r, w, h);
  // A band has two lines at each of its pegs.
  for (let p = 0; p < w * h; p++)
    if ([...a, ...b].filter((q) => q === p).length % 2 !== 0) r.fail(DESC_NO_SOLUTION);
  r.expect("_");
  const above = a.map((): number[] => []);
  const l: LaidLines = { n: a.length, a, b, above };
  for (const [i, j] of crossings(w, l))
    if (r.char((c) => c === "o" || c === "u") === "o") above[j].push(i);
    else above[i].push(j);
  if (layingOrder(l) === null) r.fail(DESC_CONTRADICTORY);
  return l;
}

export const bands: SegmentKind<BandsSegment> = {
  encode(_, { squares, dealt }) {
    if (squares === null) throw new Error("id: bands, on a board with no pegs");
    const l = linesOf(dealt);
    const lines = l.a.map((p, i) => `${p}-${l.b[i]}`).join(",");
    const over = crossings(squares.w, l).map(([i, j]) =>
      l.above[j].includes(i) ? "o" : "u",
    );
    return `${lines}_${over.join("")}`;
  },
  decode(_, { r, squares, out }) {
    if (squares === null) throw new Error("id: bands, on a board with no pegs");
    Object.assign(out, { [LINES]: readLines(r, squares.w, squares.h) });
  },
};
