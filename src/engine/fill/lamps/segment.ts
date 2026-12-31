/**
 * The `shown` segment: a board's lamps (`play.lamps`), with a `.` between two,
 * each the switches it is wired to, lettered from `a` on, in their order: a small
 * letter for a wire live where its switch is up and a capital for down.
 */

import { DESC_MALFORMED, DESC_OUT_OF_RANGE } from "../../contract/desc-error.ts";
import type { FieldClue } from "../board.ts";
import type { SegmentKind } from "../segments/segment.ts";
import { DOWN, UP } from "./lamps.ts";

/** Its lamps' clue kind, and that kind's field of their wires. */
export type ShownSegment = { readonly shown: string; readonly wires: string };

const A = "a".charCodeAt(0);
const isLetter = (c: string): boolean => /^[a-z]$/i.test(c);

export const shown: SegmentKind<ShownSegment> = {
  encode(seg, { dealt }) {
    const lamps = (dealt[seg.shown] as FieldClue)[seg.wires];
    return (lamps as readonly (readonly number[])[])
      .map((lamp) =>
        lamp
          .flatMap((v, x) => {
            const letter = String.fromCharCode(A + x);
            return v === 0 ? [] : [v === UP ? letter : letter.toUpperCase()];
          })
          .join(""),
      )
      .join(".");
  },
  decode(seg: ShownSegment, { r, sp, out }) {
    const letters = sp.cells.length;
    const lamps: number[][] = [];
    do {
      const lamp = Array<number>(letters).fill(0);
      let last = -1;
      do {
        const ch = r.char(isLetter);
        const x = ch.toLowerCase().charCodeAt(0) - A;
        if (x >= letters) r.fail(DESC_OUT_OF_RANGE);
        // One way to write a lamp, and no switch wired both ways.
        if (x <= last) r.fail(DESC_MALFORMED);
        lamp[x] = ch === ch.toLowerCase() ? UP : DOWN;
        last = x;
      } while (r.peekIs(isLetter));
      lamps.push(lamp);
    } while (r.accept("."));
    out[seg.shown] = { n: lamps.length, [seg.wires]: lamps };
  },
};
