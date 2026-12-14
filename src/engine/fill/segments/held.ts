/**
 * The `held` segment: the board's one answer, held in the desc and masked
 * (`game-id/obfuscate.ts`) so that an ID does not spell it, where the clues do
 * not give it. It is no clue: the board keeps it apart (`FillBoard.held`), to
 * judge by, and no technique reads it. It ends the desc.
 *
 * `places` is upstream Black Box's: a byte each, the grid's width and height,
 * then the column and row of each cell holding `of`, every other holding
 * `rest`; written as lowercase hex.
 *
 * `bytes` is upstream Guess's: a byte a cell in reading order, its value,
 * written as lowercase hex.
 *
 * `bitmap` is upstream Mines', of an answer dealt at the first probe
 * (`first-deal.ts`). Before it: `r`, how many cells hold `of`, `u` or `a`,
 * and the random state the answer is dealt from. After it: the column and row
 * probed, `m`, and a masked bit a cell in hex. A layout with no cell probed is
 * read too, and `u` in place of `m` is one left unmasked, for an ID typed by
 * hand.
 */

import {
  DESC_CONTRADICTORY,
  DESC_MALFORMED,
  DESC_OUT_OF_RANGE,
  DESC_REPEATED,
  DESC_TOO_LONG,
  DESC_TOO_SHORT,
} from "../../contract/desc-error.ts";
import { isDigit } from "../../game-id/decimal.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";
import { bin2hex, hex2bin, obfuscateBitmap } from "../../game-id/obfuscate.ts";
import {
  type RandomState,
  randomStateDecode,
  randomStateEncode,
} from "../../random/index.ts";
import type { Decoding, Encoding, SegmentKind } from "./segment.ts";

/** The values the answer's cells hold, which the compiler writes from `play`:
 * a listed cell's, and any other's. */
type HeldValues = { readonly of?: number; readonly rest?: number };

export type HeldSegment = HeldValues &
  (
    | { readonly held: "places" | "bytes"; readonly before?: string }
    | {
        readonly held: "bitmap";
        readonly before?: string;
        /** The size that says how many cells hold `of`. */
        readonly count: string;
      }
  );

type Bitmap = Extract<HeldSegment, { held: "bitmap" }>;

const isHex = (c: string) => "0123456789abcdef".includes(c);

const valuesOf = (seg: HeldValues): { of: number; rest: number } => {
  if (seg.of === undefined || seg.rest === undefined)
    throw new Error("id: held, with no values it holds");
  return { of: seg.of, rest: seg.rest };
};

const places: SegmentKind<HeldSegment> = {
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

const bytes: SegmentKind<HeldSegment> = {
  encode(seg, { held: answer }) {
    if (answer === null) throw new Error("id: held, on a board holding no answer");
    const masked = Uint8Array.from(answer);
    obfuscateBitmap(masked, masked.length * 8, false);
    return (seg.before ?? "") + bin2hex(masked);
  },
  decode(seg, { r, sp, hold }) {
    r.expect(seg.before ?? "");
    let hex = "";
    for (let i = 0; i < sp.cells.length * 2; i++) hex += r.char(isHex);
    const unmasked = hex2bin(hex, sp.cells.length);
    obfuscateBitmap(unmasked, unmasked.length * 8, true);
    // Whether each value is its cell's is the answer check's to say.
    hold(Int16Array.from(unmasked));
  },
};

/** The squares of the largest block of three a side the grid has, which the
 * first probe's cell and those touching it are at most. */
const block = (w: number, h: number): number => Math.min(3, w) * Math.min(3, h);

/** The hex digits of a bit a cell. */
const nibbles = (cells: number): number => (cells + 3) >> 2;

function encodeBitmap<C>(seg: Bitmap, cx: Encoding<C>): string {
  const { sp, held: answer, first, undealt } = cx;
  const before = seg.before ?? "";
  if (answer === null) {
    if (undealt === null) throw new Error("id: held, on a board holding no answer");
    const n = (cx.dealt as Readonly<Record<string, number>>)[seg.count];
    return `${before}r${n},u,${randomStateEncode(undealt.dealtFrom)}`;
  }
  const { of } = valuesOf(seg);
  const wh = sp.cells.length;
  const bits = new Uint8Array((wh + 7) >> 3);
  for (let c = 0; c < wh; c++) if (answer[c] === of) bits[c >> 3] |= 0x80 >> (c & 7);
  obfuscateBitmap(bits, wh, false);
  const probed = first === null ? "" : `${first % sp.w},${Math.floor(first / sp.w)},`;
  return `${before}${probed}m${bin2hex(bits).slice(0, nibbles(wh))}`;
}

/** The rest of the desc as a random state `randomStateEncode` wrote, which is
 * the only text that round-trips through it. */
function readSeed(r: DescReader): RandomState {
  const start = r.pos;
  while (!r.done) r.char(isHex);
  const text = r.desc.slice(start);
  const seed = randomStateDecode(text);
  const written = randomStateEncode(seed);
  if (text.length < written.length) r.fail(DESC_TOO_SHORT);
  if (text.length > written.length) r.fail(DESC_TOO_LONG);
  // Same length and all hex, so only the read position can differ.
  if (text !== written) r.fail(DESC_OUT_OF_RANGE);
  return seed;
}

/** A bit a cell, its last digit's bits past the grid clear. */
function readBits(r: DescReader, wh: number, masked: boolean): Uint8Array {
  let hex = "";
  for (let i = 0; i * 4 < wh; i++) {
    const past = (1 << (4 - Math.min(4, wh - i * 4))) - 1;
    hex += r.char((c) => isHex(c) && (Number.parseInt(c, 16) & past) === 0);
  }
  const bits = hex2bin(hex.length % 2 === 0 ? hex : `${hex}0`, (wh + 7) >> 3);
  if (masked) obfuscateBitmap(bits, wh, true);
  return bits;
}

function decodeBitmap<C>(seg: Bitmap, cx: Decoding<C>): void {
  const { r, sp } = cx;
  const { of, rest } = valuesOf(seg);
  const wh = sp.cells.length;
  r.expect(seg.before ?? "");
  if (r.accept("r")) {
    const n = r.int(0, Number.MAX_SAFE_INTEGER);
    // More than would leave the first probe's block clear.
    if (n > wh - block(sp.w, sp.h)) r.fail(DESC_CONTRADICTORY);
    r.expect(",");
    r.char((c) => c === "u" || c === "a");
    r.expect(",");
    cx.count(seg.count, n);
    cx.deferred({ dealtFrom: readSeed(r) });
    return;
  }
  let first: number | null = null;
  if (r.peekIs(isDigit)) {
    const x = r.int(0, sp.w - 1);
    r.expect(",");
    const y = r.int(0, sp.h - 1);
    r.expect(",");
    first = y * sp.w + x;
  }
  const masked = r.char((c) => c === "m" || c === "u") === "m";
  const bits = readBits(r, wh, masked);
  const answer = new Int16Array(wh).fill(rest);
  let n = 0;
  for (let c = 0; c < wh; c++)
    if (bits[c >> 3] & (0x80 >> (c & 7))) {
      answer[c] = of;
      n++;
    }
  cx.count(seg.count, n);
  cx.hold(answer, first);
}

export const held: SegmentKind<HeldSegment> = {
  encode: (seg, cx) =>
    seg.held === "bitmap"
      ? encodeBitmap(seg, cx)
      : (seg.held === "bytes" ? bytes : places).encode(seg, cx),
  decode(seg, cx) {
    if (seg.held === "bitmap") decodeBitmap(seg, cx);
    else (seg.held === "bytes" ? bytes : places).decode(seg, cx);
  },
};
