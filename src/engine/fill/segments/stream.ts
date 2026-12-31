/** The run-letter stream, an `id:` entry holding `digits`, `codes` or both:
 * a clue an element, between runs of 1 to 26 elements without one written
 * `a` to `z`. The segment's own kind (`digits`) is written as its number,
 * as the board draws it (`glyphs`), as one character of the desc alphabet
 * (`alphabet`), as its letter where its values are letters
 * (`deal.lettered`), or as its arrow's letter and its number where it is
 * `arrowed` (`U2`); every other kind by its code
 * (`codes`, `code-said.ts`). Upstream's Mosaic, Light Up, Range, Bricks,
 * Sticks, Mathrax, Boats and Salad write theirs so, and each one's
 * difference is a property here. */

import {
  DESC_MALFORMED,
  DESC_OUT_OF_RANGE,
  DESC_TOO_LONG,
} from "../../contract/desc-error.ts";
import { need } from "../../contract/need.ts";
import { isDigit } from "../../game-id/decimal.ts";
import { c2nUpper, n2cUpper } from "../../game-id/desc-alphabet.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";
import {
  offByParams,
  offOutline,
  outlineOn,
} from "../../solve/describe-runtime/outline.ts";
import {
  type ClueList,
  clueList,
  type GridSpace,
  type Partition,
} from "../../solve/describe-runtime.ts";
import {
  ARROW_LETTERS,
  ARROW_WAYS,
  arrowNumber,
  arrowSees,
  arrowValue,
  arrowWay,
} from "../arrow-clue.ts";
import { type ClueKind, type Clues, partitionOrNull } from "../clues.ts";
import {
  type ClueMax,
  type FillDeal,
  partitionOfKind,
  type Universe,
} from "../game-id.ts";
import type { ValueGlyphs } from "../glyphs.ts";
import { type CodeSaid, codeSaid, isNumberCode } from "./code-said.ts";
import {
  type Decoding,
  elements,
  maxOf,
  type SegmentKind,
  type Side,
  universeOf,
} from "./segment.ts";

export type StreamSegment = {
  /** The kind written as its number: a digit, or with `apart` a whole
   * number. A kind at parts is written at each part's first cell, alone in
   * its segment (Solo's Killer totals). */
  readonly digits?: string;
  /** By code, what each writes (`code-said.ts`). A code that is a number
   * stands in place of one of `digits`' own, past its largest (Bricks'
   * `7`). */
  readonly codes?: Readonly<Record<string, string>>;
  /** Between two numbers with no run between them (Range's `_`). */
  readonly apart?: string;
  /** A one-valued kind written as runs of 1 to 26 elements side by side,
   * `A` to `Z` (upstream ascent.c's walls). */
  readonly capitals?: string;
  /** The kind a number written on a square of the outline's rim is, while the
   * board has one, that square holding the off kind too (upstream ascent.c's
   * arrows round the board). */
  readonly rim?: string;
  /** Written before the segment, which is written only where a clue of its
   * kinds is dealt (Towers' givens after `,`), unless `always`. */
  readonly before?: string;
  /** The segment behind `before` is written with no clue dealt too, as its
   * blanks (Seismic's `,zj`). */
  readonly always?: true;
  /** A last run is left off, but for its whole 26s (upstream Boats'). */
  readonly lastRun?: false;
  /** Written after the segment, wherever it is written (Salad's `,`). */
  readonly after?: string;
  /** `digits`' number written as the board draws it, one character (Salad's
   * letters, numerals and `X`). */
  readonly glyphs?: true;
  /** `digits`' number written as one character of the desc alphabet, 0 to 9
   * then A to Z, the lowercase letters being runs (upstream tracks.c's sides
   * of a square). */
  readonly alphabet?: true;
  /** On slots, the sides in the order written (Salad's top, left, bottom,
   * right), each side's slots in the space's order. */
  readonly sides?: readonly Side[];
  /** `digits`' number counted from 0, written one less than it is (upstream
   * Map's colors). */
  readonly from?: 0;
};

/** How much less than the segment's own number it is written as. */
const shiftOf = (seg: StreamSegment): number => (seg.from === 0 ? 1 : 0);

/** How the segment's own number is written and read: as the board's glyph
 * where it writes glyphs, else in decimal. */
interface NumberText {
  readonly write: (v: number) => string;
  /** The value of glyph `c`, of at most `max`, or `null`. */
  readonly read: ((c: string, max: number) => number | null) | null;
  /** A clue of a number and an arrow, read whole at element `e`, of at most
   * `max`; absent on any other kind. */
  readonly arrow?: (r: DescReader, e: number, max: number) => number;
}

/** Read the arrow and number of a clue at `e`, of at most `max`. An arrow off
 * the board counts nothing, and no board is dealt one. */
function readArrow(sp: GridSpace, r: DescReader, e: number, max: number): number {
  const way =
    ARROW_WAYS[ARROW_LETTERS.indexOf(r.char((x) => ARROW_LETTERS.includes(x)))];
  const v = arrowValue(r.int(0, arrowNumber(max)), way);
  if (v > max || arrowSees(sp, e, v).length === 0) r.fail(DESC_OUT_OF_RANGE);
  return v;
}

/** The segment's own number's text, the board's glyphs `glyphs`. */
function numberTextOf(
  seg: StreamSegment,
  glyphs: ValueGlyphs | null,
  sp: GridSpace,
  { lettered = {}, arrowed = [] }: Pick<FillDeal, "lettered" | "arrowed"> = {},
): NumberText {
  if (seg.digits !== undefined && arrowed.includes(seg.digits))
    return {
      write: (v) => `${ARROW_LETTERS[arrowWay(v) - 1]}${arrowNumber(v)}`,
      read: null,
      arrow: (r, e, max) => readArrow(sp, r, e, max),
    };
  const letters = seg.digits === undefined ? undefined : lettered[seg.digits];
  if (letters !== undefined)
    return {
      write: (v) => letters[v],
      read: (c, max) => {
        const v = letters.indexOf(c);
        return v >= 0 && v <= max ? v : null;
      },
    };
  if (seg.alphabet === true)
    return {
      write: n2cUpper,
      read: (c, max) => {
        const v = c2nUpper(c);
        return v !== null && v <= max ? v : null;
      },
    };
  if (seg.glyphs !== true)
    return { write: (v) => String(v - shiftOf(seg)), read: null };
  if (glyphs === null) throw new Error("id: glyphs, on a board that draws none");
  return {
    write: (v) => {
      const g = glyphs.draw(v);
      if (g.length !== 1 || (g >= "a" && g <= "z") || seg.codes?.[g] !== undefined)
        throw new Error(
          `id: the glyph ${g} is no one character apart from a run or code`,
        );
      return g;
    },
    read: (c, max) => {
      for (let v = 1; v <= max; v++) if (glyphs.draw(v) === c) return v;
      return null;
    },
  };
}

/** A code, with what it stands for. */
type Code = CodeSaid & { readonly code: string };

/** A segment's codes: those a clue is read by, the longest first as they
 * are read, and those standing in place of a number, by the number; none
 * of a kind in `off`, which the board is not dealt. */
function codesOf(
  seg: StreamSegment,
  off: ReadonlySet<string> = new Set(),
): {
  readonly read: readonly Code[];
  readonly numbers: ReadonlyMap<number, Code>;
} {
  const all = Object.entries(seg.codes ?? {})
    .map(([code, said]) => ({ code, ...codeSaid(said) }))
    .filter((c) => !off.has(c.kind));
  return {
    read: all
      .filter((c) => !isNumberCode(c.code))
      .sort((a, b) => b.code.length - a.code.length),
    numbers: new Map(
      all.filter((c) => isNumberCode(c.code)).map((c) => [Number(c.code), c]),
    ),
  };
}

/** Every kind a segment writes: its own, its runs of capitals', its codes',
 * and those whose number may follow a code. */
const kindsOf = (seg: StreamSegment): string[] => [
  ...new Set([
    ...(seg.digits === undefined ? [] : [seg.digits]),
    ...(seg.capitals === undefined ? [] : [seg.capitals]),
    ...(seg.rim === undefined ? [] : [seg.rim]),
    ...Object.values(seg.codes ?? {}).flatMap((s) => {
      const { kind, follows } = codeSaid(s);
      return follows === null ? [kind] : [kind, follows];
    }),
  ]),
];

/** The place the segment's elements are: its own kind's, a kind at parts
 * written at cells, or else its codes' one place. */
function placeOf(deal: FillDeal, seg: StreamSegment): Universe {
  if (seg.digits !== undefined)
    return deal.universes[seg.digits] === "parts"
      ? "cells"
      : universeOf(deal, seg.digits);
  const [first] = Object.values(seg.codes ?? {});
  if (seg.capitals !== undefined) return universeOf(deal, seg.capitals);
  if (first === undefined) throw new Error("id: a stream that writes no kind");
  return universeOf(deal, codeSaid(first).kind);
}

/** The kind the board's outline holds off it, where `id` names it nowhere:
 * no stream writes or reads its cells. `null` elsewhere. */
function unwrittenKind(deal: FillDeal): string | null {
  const off = offByParams(deal.outline);
  if (off === null) return null;
  return deal.id.some((s) => "capitals" in s && s.capitals === off) ? null : off;
}

/** That kind and the cells off the board holding it, on a board of these
 * sizes and variations. */
function unwritten(
  deal: FillDeal,
  sp: GridSpace,
  sizes: Readonly<Record<string, number>>,
  variations: readonly string[],
): { readonly kind: string; readonly off: ReadonlySet<number> } | null {
  const kind = unwrittenKind(deal);
  if (kind === null || deal.outline === undefined) return null;
  const on = outlineOn(deal.outline, sizes, variations);
  return { kind, off: new Set(offOutline(on, sp.w, sp.h)) };
}

/** The squares whose number is `seg.rim`'s: the ring round a board whose
 * outline has its rim on; none otherwise. */
function rimSquares(
  seg: StreamSegment,
  deal: FillDeal,
  sp: GridSpace,
  sizes: Readonly<Record<string, number>>,
  variations: readonly string[],
): ReadonlySet<number> {
  const { outline } = deal;
  if (seg.rim === undefined || outline === undefined) return new Set();
  if (!outlineOn(outline, sizes, variations).rim) return new Set();
  const { w, h } = sp;
  return new Set(
    sp.cells.filter((c) => c % w === 0 || c % w === w - 1 || c < w || c >= w * (h - 1)),
  );
}

/** A clue list at parts as a list at cells, each clue at its part's first
 * cell (Solo's Killer totals); none on a board without the partition. */
function atFirstCells(
  list: ClueList,
  parts: Partition | null,
  sp: GridSpace,
): ClueList {
  const n = sp.cells.length;
  if (parts === null) return clueList([], [], n);
  const byCell = Array.from(
    list.at,
    (r, k) => [parts.cells[r][0], list.v[k]] as const,
  ).sort((a, b) => a[0] - b[0]);
  return clueList(
    byCell.map(([c]) => c),
    byCell.map(([, v]) => v),
    n,
  );
}

/** A clue list at cells, each in one part, as the list at those parts: one
 * clue a part, where `null` holds which part has none or two. */
function atParts(list: ClueList, parts: Partition): ClueList | null {
  const v = new Array<number>(parts.parts.length).fill(-1);
  for (let k = 0; k < list.at.length; k++) {
    const r = parts.of[list.at[k]];
    if (v[r] >= 0) return null;
    v[r] = list.v[k];
  }
  if (v.some((x) => x < 0)) return null;
  return clueList(parts.parts, v, parts.parts.length);
}

/** Clue lists being read, by kind. */
class Read {
  private readonly got = new Map<string, { at: number[]; v: number[] }>();
  constructor(kinds: readonly string[]) {
    for (const k of kinds) this.got.set(k, { at: [], v: [] });
  }
  push(kind: string, at: number, v: number): void {
    const got = this.got.get(kind);
    if (got === undefined) throw new Error(`id: the stream reads no ${kind}`);
    got.at.push(at);
    got.v.push(v);
  }
  /** Each kind's clues, in its elements' order, of `n` elements. */
  lists(n: number): Map<string, ClueList> {
    const out = new Map<string, ClueList>();
    for (const [k, { at, v }] of this.got) {
      const order = at.map((_, i) => i).sort((a, b) => at[a] - at[b]);
      out.set(
        k,
        clueList(
          order.map((i) => at[i]),
          order.map((i) => v[i]),
          n,
        ),
      );
    }
    return out;
  }
}

/**
 * A stream segment's clues, by kind. A run letter skips 1 to 26 elements; a
 * code is a clue on the next, its number after it where it stands for a
 * kind alone, and where it names a kind after it, a digit there that kind's
 * clue on the same element; and a number is the segment's own kind's, or
 * the kind a number code stands for. A number is one digit, unless the
 * segment has `apart`, which then stands between two numbers with no run
 * between them, or has no kind of its own. The elements end with the
 * segment, or with `lastRun: false` where nothing more is read. Behind its
 * `before`, the segment is read only where the mark is. A clue's most may
 * read a partition read before it, in `out` (Seismic's given, at most its
 * area's size).
 */
function readStream(
  { r, deal, sp, off, out }: Decoding,
  seg: StreamSegment,
  clueMax: ClueMax,
  text: NumberText,
  {
    hidden,
    rim,
  }: {
    readonly hidden: ReturnType<typeof unwritten>;
    readonly rim: ReadonlySet<number>;
  },
): Map<string, ClueList> {
  const u = placeOf(deal, seg);
  const all = sp[u].length;
  if (seg.before !== undefined && !r.accept(seg.before))
    return new Read(kindsOf(seg)).lists(all);
  // The unwritten kind, a one-valued marker, holds every cell the stream
  // leaves out.
  const left = u === "cells" ? hidden : null;
  const written = elements(sp, u, undefined, seg.sides).filter(
    (e) => !left?.off.has(e),
  );
  const read = new Read([...kindsOf(seg), ...(left === null ? [] : [left.kind])]);
  if (left !== null) for (const c of left.off) read.push(left.kind, c, 0);
  const codes = codesOf(seg, off);
  // A kind the board is not dealt is read nowhere.
  const own = seg.digits === undefined || off.has(seg.digits) ? undefined : seg.digits;
  const whole = seg.apart !== undefined || own === undefined;
  /** A number of kind `kind` at `e`, of at most `max`. */
  const number = (
    kind: string,
    e: number,
    max = maxOf(clueMax, kind, sp, e, out),
    shift = 0,
  ) => {
    const least = deal.least?.[kind] ?? 0;
    if (whole) return r.int(Math.max(least - shift, 0), max - shift) + shift;
    const v = Number(r.char(isDigit)) + shift;
    if (v < least || v > max) r.fail(DESC_OUT_OF_RANGE);
    return v;
  };
  const at: StreamRead = {
    r,
    seg,
    read,
    codes,
    own: own ?? null,
    text,
    number,
    ownMax: (e) => maxOf(clueMax, need(own, "the segment's own kind"), sp, e, out),
    rim,
    topNumberCode: Math.max(-1, ...codes.numbers.keys()),
  };
  // Whether the element before was written, so a number here has no run
  // before it.
  let afterClue = false;
  for (let pos = 0; pos < written.length; ) {
    const run = runTo(at, written, pos);
    if (run !== null) {
      pos = run;
      afterClue = false;
      continue;
    }
    const step = elementAt(at, written[pos], afterClue);
    if (step === "end") break;
    if (step === "refused") continue;
    pos++;
    if (step === "clue") afterClue = true;
  }
  if (seg.after !== undefined) r.expect(seg.after);
  return read.lists(all);
}

/** What reading one stream's elements needs. */
interface StreamRead {
  readonly r: DescReader;
  readonly seg: StreamSegment;
  readonly read: Read;
  readonly codes: ReturnType<typeof codesOf>;
  /** The segment's own kind, where the board is dealt it. */
  readonly own: ClueKind | null;
  readonly text: NumberText;
  /** A number of kind `kind` at `e`, of at most `max`, written `shift` less. */
  readonly number: (kind: string, e: number, max?: number, shift?: number) => number;
  /** The most the own kind's clue at `e` may be. */
  readonly ownMax: (e: number) => number;
  readonly rim: ReadonlySet<number>;
  /** The largest code standing for a number, or -1. */
  readonly topNumberCode: number;
}

const isRun = (x: string) => x >= "a" && x <= "z";
const isCapital = (x: string) => x >= "A" && x <= "Z";

/** Where a run read at `pos` ends, a run letter's skipped elements or a run
 * of capitals' marked ones; `null` where no run is written there. */
function runTo(at: StreamRead, written: readonly number[], pos: number): number | null {
  const { r, seg } = at;
  if (r.peekIs(isRun)) {
    const to = pos + r.char().charCodeAt(0) - 96;
    if (to > written.length) r.fail(DESC_TOO_LONG);
    return to;
  }
  if (seg.capitals === undefined || !r.peekIs(isCapital)) return null;
  const run = r.char().charCodeAt(0) - 64;
  if (pos + run > written.length) r.fail(DESC_TOO_LONG);
  for (let k = 0; k < run; k++) at.read.push(seg.capitals, written[pos + k], 0);
  return pos + run;
}

/** What one element's text was: a clue, a glyph, the end of the desc where
 * the stream may stop, or refused. */
type ElementStep = "clue" | "glyph" | "end" | "refused";

/** Read element `e`'s clue: by a code, a glyph or a number. */
function elementAt(at: StreamRead, e: number, afterClue: boolean): ElementStep {
  const { r, seg, read, own } = at;
  const code = at.codes.read.find((c) => r.accept(c.code));
  if (code !== undefined) {
    read.push(code.kind, e, code.value ?? at.number(code.kind, e));
    if (code.follows !== null && r.peekIs(isDigit))
      read.push(code.follows, e, at.number(code.follows, e));
    else if (code.follows !== null && code.unwritten !== null)
      read.push(code.follows, e, code.unwritten);
    return "clue";
  }
  const { arrow, read: glyph } = at.text;
  if (own !== null && arrow !== undefined) {
    read.push(String(own), e, arrow(r, e, at.ownMax(e)));
    return "clue";
  }
  if (own !== null && glyph !== null) {
    // A glyph is one character, a value of the kind's at its element.
    const max = at.ownMax(e);
    if (r.peekIs((x) => glyph(x, max) !== null)) {
      read.push(String(own), e, need(glyph(r.char(), max), "the value of a glyph"));
      return "glyph";
    }
  }
  const startsNumber = (x: string) =>
    glyph === null && (isDigit(x) || (afterClue && x === seg.apart));
  if (own === null || !r.peekIs(startsNumber)) {
    // The stream comes last, so where its last run is left off it ends
    // with the desc.
    if (seg.lastRun === false && r.peek() === null) return "end";
    // Refused: a character no code begins with, or the end of the desc.
    r.char(() => false);
    return "refused";
  }
  if (afterClue && seg.apart !== undefined) r.expect(seg.apart);
  ownNumberAt(at, String(own), e);
  return "clue";
}

/** Read the own kind's number at `e`, or the clue a number code stands for,
 * or on the rim the off kind's clue beside it. */
function ownNumberAt(at: StreamRead, own: string, e: number): void {
  const { r, seg, read } = at;
  const ownMax = at.ownMax(e);
  if (at.rim.has(e)) {
    // The off kind's clue beside it, the one its capitals would have been.
    const kind = need(seg.rim, "the segment's kind off the board");
    read.push(kind, e, at.number(kind, e));
    read.push(need(seg.capitals, "the segment's kind in capitals"), e, 0);
    return;
  }
  const v = at.number(own, e, Math.max(ownMax, at.topNumberCode), shiftOf(seg));
  const stands = at.codes.numbers.get(v);
  if (stands !== undefined) {
    read.push(stands.kind, e, stands.value ?? 0);
    return;
  }
  if (v > ownMax) r.fail(DESC_OUT_OF_RANGE);
  read.push(own, e, v);
}

/** A code's clue as it is encoded: the lists it is read from. */
interface ListedCode {
  readonly code: string;
  readonly kind: string;
  readonly value: number | null;
  readonly unwritten: number | null;
  readonly list: { readonly valueAt: ArrayLike<number> };
  readonly followsKind: string | null;
  readonly follows: { readonly valueAt: ArrayLike<number> } | null;
}

/** The code element `e` is written with, of the codes `here` that have a clue
 * there, the element holding clues of `kinds`; `null` where none writes
 * it. */
function codeAt(
  here: readonly ListedCode[],
  kinds: ReadonlySet<string>,
  e: number,
  holds: (c: ListedCode) => boolean,
): ListedCode | null {
  // A code writes the element where every clue there is its kind's, of its
  // value, or the kind that follows it, which where it is the value the code
  // leaves unwritten is not written (Patches' `S` for a `?`).
  const writes = (c: ListedCode): boolean => {
    const value = c.list.valueAt[e];
    if (value < 0 || (c.value !== null && c.value !== value)) return false;
    if ([...kinds].some((k) => k !== c.kind && k !== c.followsKind)) return false;
    return c.follows === null || c.unwritten === null || c.follows.valueAt[e] >= 0;
  };
  return (
    here.find((c) => c.value !== null && holds(c) && writes(c)) ??
    here.find((c) => holds(c) && writes(c)) ??
    null
  );
}

/** A segment as it is written: a run of blanks as letters, and one of the
 * capitals' kind as capitals, at most one of them open. */
class RunWriter {
  private blanks = 0;
  private capitals = 0;

  constructor(public text: string) {}

  /** One more blank. */
  blank(): void {
    if (this.capitals > 0) this.flush();
    this.blanks++;
  }

  /** One more of the capitals' kind. */
  capital(): void {
    if (this.blanks > 0) this.flush();
    this.capitals++;
  }

  /** `s`, after the run it ends. */
  write(s: string): void {
    this.flush();
    this.text += s;
  }

  flush(): void {
    this.letters(this.blanks, 97);
    this.letters(this.capitals, 65);
    this.blanks = this.capitals = 0;
  }

  /** The whole alphabets of the open run of blanks, and not the rest of it. */
  wholeRuns(): void {
    for (; this.blanks >= 26; this.blanks -= 26) this.text += "z";
  }

  private letters(n: number, base: number): void {
    for (; n > 0; n -= 26) this.text += String.fromCharCode(base + Math.min(n, 26) - 1);
  }
}

/** What element `e` is written as, apart from a mark before it; `null` where
 * it holds no clue. */
function clueWriter(
  seg: StreamSegment,
  text: NumberText,
  lists: {
    readonly own: { readonly valueAt: ArrayLike<number> } | null;
    readonly read: readonly ListedCode[];
    readonly numbers: readonly (readonly [number, { valueAt: ArrayLike<number> }])[];
  },
): (e: number) => { s: string; number: boolean } | null {
  return (e) => {
    const v = lists.own?.valueAt[e] ?? -1;
    const here = lists.read.filter((c) => c.list.valueAt[e] >= 0);
    const kinds = new Set(here.map((c) => c.kind));
    if (v >= 0 && seg.digits !== undefined) kinds.add(seg.digits);
    // Where the element holds the segment's own number, a code is written
    // only if it writes that number too (Patches' `S3`); else the number
    // alone is, the other kinds there following from it (Light Up's
    // numbered wall).
    const code = codeAt(
      here,
      kinds,
      e,
      (c) => v < 0 || c.kind === seg.digits || c.followsKind === seg.digits,
    );
    if (code !== null) return { s: codeText(code, e), number: false };
    if (v >= 0) return { s: text.write(v), number: true };
    if (kinds.size > 1) throw new Error(`id: element ${e} holds ${kinds.size} clues`);
    const n = lists.numbers.find(([, l]) => l.valueAt[e] >= 0)?.[0];
    if (n !== undefined) return { s: String(n), number: true };
    if (here.length === 0) return null;
    throw new Error(`id: no code writes ${here[0].kind} ${here[0].list.valueAt[e]}`);
  };
}

/** Code `code` as it writes element `e`: itself, its clue's value where the
 * code holds none, and the clue that follows it where that is written. */
function codeText(code: ListedCode, e: number): string {
  const value = code.list.valueAt[e];
  const after = code.follows?.valueAt[e] ?? -1;
  return (
    code.code +
    (code.value === null ? String(value) : "") +
    (after >= 0 && after !== code.unwritten ? String(after) : "")
  );
}

export const stream: SegmentKind<StreamSegment> = {
  encode(seg, { deal, sp, dealt, listOf, glyphs }) {
    const u = placeOf(deal, seg);
    const text = numberTextOf(seg, glyphs, sp, deal);
    // A kind at parts is written at each part's first cell.
    const own =
      seg.digits === undefined
        ? null
        : deal.universes[seg.digits] !== "parts"
          ? listOf(seg.digits)
          : atFirstCells(
              listOf(seg.digits),
              partitionOrNull(dealt, partitionOfKind(deal, seg.digits)),
              sp,
            );
    const codes = codesOf(seg);
    const read = codes.read.map((c) => ({
      ...c,
      list: listOf(c.kind),
      followsKind: c.follows,
      follows: c.follows === null ? null : listOf(c.follows),
    }));
    const numbers = [...codes.numbers].map(([n, c]) => [n, listOf(c.kind)] as const);
    const runs = seg.capitals === undefined ? null : listOf(seg.capitals);
    // A rim kind's clues are on the rim's squares, and a board with no rim
    // has none.
    const rimmed = seg.rim === undefined ? null : listOf(seg.rim);
    /** The rim's number at square `e`, or -1. */
    const onRim = (e: number): number => rimmed?.valueAt[e] ?? -1;
    // Behind its mark, the segment is written only where it holds a clue,
    // unless it is always written.
    if (
      seg.before !== undefined &&
      seg.always !== true &&
      (own?.at.length ?? 0) === 0 &&
      read.every((c) => c.list.at.length === 0) &&
      numbers.every(([, l]) => l.at.length === 0)
    )
      return "";
    const clueAt = clueWriter(seg, text, { own, read, numbers });
    // The unwritten kind's clues are the cells off the board.
    const hidden = u === "cells" ? unwrittenKind(deal) : null;
    const left = hidden === null ? null : listOf(hidden).valueAt;
    const out = new RunWriter(seg.before ?? "");
    // Whether the element before was written, so a number here has no run
    // before it, and `apart` is written there.
    let afterClue = false;
    for (const e of elements(sp, u, undefined, seg.sides)) {
      // A cell off the board is never written, and ends a run of letters
      // (upstream bricks.c).
      if (left !== null && left[e] >= 0) {
        out.flush();
        continue;
      }
      if (runs !== null && runs.valueAt[e] >= 0 && onRim(e) < 0) {
        out.capital();
        afterClue = false;
        continue;
      }
      const arrow = onRim(e);
      const clue = arrow >= 0 ? { s: text.write(arrow), number: true } : clueAt(e);
      if (clue === null) {
        out.blank();
        afterClue = false;
        continue;
      }
      out.write((clue.number && afterClue ? (seg.apart ?? "") : "") + clue.s);
      afterClue = true;
    }
    if (seg.lastRun !== false) out.flush();
    else out.wholeRuns();
    return out.text + (seg.after ?? "");
  },
  decode(seg: StreamSegment, cx: Decoding) {
    const { r, deal, sp, clueMax, out } = cx;
    const text = numberTextOf(seg, cx.glyphs, sp, deal);
    if (seg.digits === undefined || deal.universes[seg.digits] !== "parts") {
      for (const [k, list] of readStream(cx, seg, clueMax, text, {
        hidden: unwritten(deal, sp, cx.sizes, cx.variations),
        rim: rimSquares(seg, deal, sp, cx.sizes, cx.variations),
      }))
        out[k] = list;
      return;
    }
    // A part's clue, written at one of its cells, on a board that deals the
    // partition (Solo's Killer totals, upstream reading one anywhere in its
    // cage); read at most its part's largest.
    const kind = seg.digits;
    const parts = partitionOrNull(out, partitionOfKind(deal, seg.digits));
    if (parts === null) {
      out[kind] = clueList([], [], 0);
      return;
    }
    const atCell: ClueMax = {
      [kind]: (s: GridSpace, c: number, cl: Clues) =>
        maxOf(clueMax, kind, s, parts.of[c], cl),
    } as ClueMax;
    const unmarked = { hidden: null, rim: new Set<number>() };
    const cells = readStream(cx, seg, atCell, text, unmarked).get(seg.digits);
    const list = cells === undefined ? null : atParts(cells, parts);
    if (list === null) r.fail(DESC_MALFORMED);
    out[kind] = need(list, "the clues at the parts");
  },
};
