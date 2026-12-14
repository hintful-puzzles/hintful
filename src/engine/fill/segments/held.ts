/**
 * The `held` segment: the board's one answer, held in the desc and masked
 * (`game-id/obfuscate.ts`) so that an ID does not spell it, where the clues do
 * not give it. It is no clue: the board keeps it apart (`FillBoard.held`), to
 * judge by, and no technique reads it.
 *
 * `places` is upstream Black Box's: a byte each, the grid's width and height,
 * then the column and row of each cell holding `of`, every other holding
 * `rest`; written as lowercase hex, which ends the desc.
 */

import {
  DESC_MALFORMED,
  DESC_OUT_OF_RANGE,
  DESC_REPEATED,
  DESC_TOO_SHORT,
} from "../../contract/desc-error.ts";
import { bin2hex, hex2bin, obfuscateBitmap } from "../../game-id/obfuscate.ts";
import type { SegmentKind } from "./segment.ts";

export type HeldSegment = {
  readonly held: "places";
  readonly before?: string;
  /** The value a listed cell holds, and the value any other does, which the
   * compiler writes from `play`. */
  readonly of?: number;
  readonly rest?: number;
};

const isHex = (c: string) => "0123456789abcdef".includes(c);

const valuesOf = (seg: HeldSegment): { of: number; rest: number } => {
  if (seg.of === undefined || seg.rest === undefined)
    throw new Error("id: held, with no values it holds");
  return { of: seg.of, rest: seg.rest };
};

export const held: SegmentKind<HeldSegment> = {
  encode(seg, { sp, held: answer }) {
    if (answer === null) throw new Error("id: held, on a board holding no answer");
    const { of } = valuesOf(seg);
    const cells = sp.cells.filter((c) => answer[c] === of);
    const bytes = new Uint8Array(2 + 2 * cells.length);
    bytes[0] = sp.w;
    bytes[1] = sp.h;
    cells.forEach((c, i) => {
      bytes[2 + 2 * i] = c % sp.w;
      bytes[3 + 2 * i] = Math.floor(c / sp.w);
    });
    obfuscateBitmap(bytes, bytes.length * 8, false);
    return (seg.before ?? "") + bin2hex(bytes);
  },
  decode(seg, { r, sp, hold }) {
    const { of, rest } = valuesOf(seg);
    r.expect(seg.before ?? "");
    let hex = "";
    while (!r.done) hex += r.char(isHex);
    // Two bytes for the size and two a cell: anything else was cut short.
    if (hex.length < 4 || hex.length % 4 !== 0) r.fail(DESC_TOO_SHORT);
    const bytes = hex2bin(hex, hex.length / 2);
    obfuscateBitmap(bytes, bytes.length * 8, true);
    // The masked bytes restate the board's size, so damage shows here.
    if (bytes[0] !== sp.w || bytes[1] !== sp.h) r.fail(DESC_MALFORMED);
    const answer = new Int16Array(sp.cells.length).fill(rest);
    for (let i = 2; i < bytes.length; i += 2) {
      if (bytes[i] >= sp.w || bytes[i + 1] >= sp.h) r.fail(DESC_OUT_OF_RANGE);
      const c = bytes[i + 1] * sp.w + bytes[i];
      if (answer[c] === of) r.fail(DESC_REPEATED);
      answer[c] = of;
    }
    hold(answer);
  },
};
