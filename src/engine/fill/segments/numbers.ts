/** The `numbers` segment: a kind's values, the first after `before` and the
 * rest after commas (or `between`), in the space's order, the columns
 * first, or on slots side by side; a kind one a value, each element's values in turn; a clue at the
 * board, each record the deal may hold in turn, its last field; or where
 * the deal reads a record a binding, every record whole, which ends the
 * desc, since its count is the board's. A line's number may be signed
 * (`ends`), which puts a clue at the square at one end of that line. */

import { DESC_MALFORMED, DESC_OUT_OF_RANGE } from "../../contract/desc-error.ts";
import { isDigit } from "../../game-id/decimal.ts";
import { c2n, n2c } from "../../game-id/desc-alphabet.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";
import {
  clueList,
  compareLists,
  type GridSpace,
} from "../../solve/describe-runtime.ts";
import type { FieldClue } from "../board.ts";
import { type FillDeal, recordsOf } from "../game-id.ts";
import {
  type Decoding,
  elementOf,
  maxOf,
  placeCount,
  placesOf,
  runsOf,
  type SegmentKind,
  type Side,
} from "./segment.ts";

export type NumbersSegment = {
  readonly numbers: string;
  readonly before?: string;
  /** What stands between two elements, where not a comma. */
  readonly between?: string;
  readonly order?: "columns";
  /** On slots, the sides in the order written (upstream Undead's clockwise
   * from the top left). */
  readonly sides?: readonly Side[];
  /** What an element without a clue is written as, where not nothing. */
  readonly hidden?: string;
  /** Whether a comma follows every element, the last too, rather than
   * standing between two. */
  readonly closed?: true;
  /** Each value one character of the desc alphabet (`desc-alphabet.ts`),
   * an absent one `hidden`, a run's characters side by side: a line's kind
   * a run an axis, any other's one run. The runs stand between commas (or
   * `between`), or with `closed` a comma follows each. */
  readonly alphabet?: true;
  /** Where the kind is one a value, each value's runs in turn, rather than
   * each element's values in turn (upstream Magnets' + counts, then its −). */
  readonly byValue?: true;
  /** On lines, `sign` before a line's number puts a clue of `kind` at the
   * square at one end of the line, valued the direction off the board there,
   * as `step` numbers them (1 up, 2 down, 3 left, 4 right): `columns` for a
   * column and `rows` for a row (upstream tracks.c's two exits). */
  readonly ends?: {
    readonly sign: string;
    readonly kind: string;
    readonly columns: 1 | 2;
    readonly rows: 3 | 4;
  };
};

/** The square at the end of line `e` that `ends` puts its clue on, and the
 * clue's value. Lines are the rows, then the columns. */
function endAt(
  ends: NonNullable<NumbersSegment["ends"]>,
  { w, h }: { readonly w: number; readonly h: number },
  e: number,
): { readonly cell: number; readonly v: number } {
  if (e >= h) {
    const x = e - h;
    return { cell: ends.columns === 1 ? x : (h - 1) * w + x, v: ends.columns };
  }
  return { cell: e * w + (ends.rows === 3 ? 0 : w - 1), v: ends.rows };
}

/** `seg`'s runs of places on the space `sp` (`runsOf`). */
const runsOfSeg = (
  seg: NumbersSegment,
  deal: FillDeal,
  sp: Parameters<typeof runsOf>[1],
  values: number,
) => runsOf(deal, sp, seg.numbers, values, seg);

/** The runs' values a character each (`NumbersSegment.alphabet`). */
function alphabetEncoded(
  seg: NumbersSegment,
  runs: readonly (readonly number[])[],
  valueAt: ArrayLike<number>,
): string {
  const hidden = seg.hidden ?? "";
  const written = runs.map((run) =>
    run.map((e) => (valueAt[e] >= 0 ? n2c(valueAt[e]) : hidden)).join(""),
  );
  return (
    (seg.before ?? "") +
    (seg.closed === true
      ? written.map((s) => `${s},`).join("")
      : written.join(seg.between ?? ","))
  );
}

/** The runs read back a character each, each value no more than its
 * element's most (`max`). */
function alphabetDecoded(
  r: DescReader,
  seg: NumbersSegment,
  runs: readonly (readonly number[])[],
  max: (place: number) => number,
): [number, number][] {
  if (seg.before !== undefined) r.expect(seg.before);
  const read: [number, number][] = [];
  runs.forEach((run, i) => {
    if (i > 0 && seg.closed !== true) r.expect(seg.between ?? ",");
    for (const e of run) {
      if (seg.hidden !== undefined && r.accept(seg.hidden)) continue;
      const n = c2n(r.char((ch) => c2n(ch) !== null));
      if (n === null || n > max(e)) r.fail(DESC_OUT_OF_RANGE);
      read.push([e, n as number]);
    }
    if (seg.closed === true) r.expect(",");
  });
  return read;
}

/** The values a clue at the board is written as: by each record the deal may
 * hold, in turn, the last field of the one dealt, or `-1`. */
function recordValues(deal: FillDeal, kind: string, clue: FieldClue): number[] {
  const { fields, keys } = recordsOf(deal, kind);
  const field = (f: number): readonly number[] => clue[fields[f]] as readonly number[];
  return keys.map((key) => {
    for (let i = 0; i < clue.n; i++)
      if (key.every((v, f) => field(f)[i] === v)) return field(fields.length - 1)[i];
    return -1;
  });
}

/** The records of a clue at the board read back: each the deal may hold whose
 * value `vs` gives, by its index among them. */
function recordsRead(
  deal: FillDeal,
  kind: string,
  read: readonly (readonly [number, number])[],
): FieldClue {
  const { fields, keys } = recordsOf(deal, kind);
  return Object.fromEntries([
    ["n", read.length],
    ...fields.map((f, i) => [
      f,
      read.map(([k, v]) => (i < fields.length - 1 ? keys[k][i] : v)),
    ]),
  ]) as FieldClue;
}

/** The records read a binding (`FillRecords.bound`), each written whole, a
 * digit a member, between commas (or `between`). */
function boundEncoded(seg: NumbersSegment, clue: FieldClue, field: string): string {
  const lists = clue[field] as unknown as readonly ArrayLike<number>[];
  return (
    (lists.length > 0 ? (seg.before ?? "") : "") +
    lists.map((l) => Array.from(l).join("")).join(seg.between ?? ",")
  );
}

/** The records read a binding read back, up to the segment's end: at least
 * one, each of one member or more, each a digit within the range the clue
 * gives. A desc lists them in any order, and they are held sorted, as the
 * deal deals them. */
function boundDecoded(
  r: DescReader,
  seg: NumbersSegment,
  field: string,
  { least, most }: { readonly least: number; readonly most: number },
): FieldClue {
  if (seg.before !== undefined) r.expect(seg.before);
  const lists: Int32Array[] = [];
  do {
    const members = [Number(r.char(isDigit))];
    while (r.peekIs(isDigit)) members.push(Number(r.char()));
    if (members.some((m) => m < least || m > most)) r.fail(DESC_OUT_OF_RANGE);
    lists.push(Int32Array.from(members));
  } while (r.accept(seg.between ?? ","));
  lists.sort(compareLists);
  return { n: lists.length, [field]: lists } as unknown as FieldClue;
}

function alphabetClues(seg: NumbersSegment, cx: Decoding) {
  const { r, deal, sp, clueMax, values } = cx;
  const kind = seg.numbers;
  const read = alphabetDecoded(r, seg, runsOfSeg(seg, deal, sp, values), (e) =>
    maxOf(clueMax, kind, sp, elementOf(deal, kind, e)),
  );
  read.sort((a, b) => a[0] - b[0]);
  return clueList(
    read.map(([e]) => e),
    read.map(([, x]) => x),
    placeCount(deal, sp, kind),
  );
}

/** The numbers written at the kind's places, each with its place, and the
 * clues written at a line's end instead. */
function placesRead(seg: NumbersSegment, cx: Decoding, board: boolean) {
  const { r, deal, sp, clueMax, values } = cx;
  const kind = seg.numbers;
  const places = board
    ? recordsOf(deal, kind).keys.map((_, k) => k)
    : placesOf(deal, sp, kind, values, seg.order, seg.sides);
  const read: [number, number][] = [];
  const ended: [number, number][] = [];
  places.forEach((e, i) => {
    if (i > 0) {
      if (seg.closed !== true) r.expect(seg.between ?? ",");
    } else if (seg.before !== undefined) r.expect(seg.before);
    if (seg.ends !== undefined && r.accept(seg.ends.sign)) {
      const end = endAt(seg.ends, sp, e);
      ended.push([end.cell, end.v]);
    }
    // An absent clue is written as `hidden`, or as nothing.
    const hidden = seg.hidden !== undefined && r.accept(seg.hidden);
    if (!hidden && (seg.hidden !== undefined || r.peekIs(isDigit))) {
      const at = board ? 0 : elementOf(deal, kind, e);
      read.push([e, r.int(deal.least?.[kind] ?? 0, maxOf(clueMax, kind, sp, at))]);
    } else if (!hidden) return;
    if (seg.closed === true) r.expect(",");
  });
  return { read, ended };
}

function endClues(r: DescReader, sp: GridSpace, ended: [number, number][]) {
  // A corner is the end of a row and of a column, and holds one clue.
  ended.sort((a, b) => a[0] - b[0]);
  if (ended.some(([c], i) => i > 0 && c === ended[i - 1][0])) r.fail(DESC_MALFORMED);
  return clueList(
    ended.map(([c]) => c),
    ended.map(([, v]) => v),
    sp.cells.length,
  );
}

export const numbers: SegmentKind<NumbersSegment> = {
  encode(seg, { deal, sp, dealt, listOf, values }) {
    const clue = dealt[seg.numbers as keyof typeof dealt] as FieldClue;
    const bound =
      deal.universes[seg.numbers] === "board" ? recordsOf(deal, seg.numbers) : null;
    if (bound?.bound !== undefined) return boundEncoded(seg, clue, bound.fields[0]);
    if (seg.alphabet === true)
      return alphabetEncoded(
        seg,
        runsOfSeg(seg, deal, sp, values),
        listOf(seg.numbers).valueAt,
      );
    const places =
      bound !== null
        ? []
        : placesOf(deal, sp, seg.numbers, values, seg.order, seg.sides);
    const vs =
      bound !== null
        ? recordValues(deal, seg.numbers, clue)
        : places.map((e) => listOf(seg.numbers).valueAt[e]);
    let out = "";
    vs.forEach((v, i) => {
      if (i === 0) out += seg.before ?? "";
      else if (seg.closed !== true) out += seg.between ?? ",";
      if (seg.ends !== undefined) {
        const end = endAt(seg.ends, sp, places[i]);
        if (listOf(seg.ends.kind).valueAt[end.cell] === end.v) out += seg.ends.sign;
      }
      out += v >= 0 ? String(v) : (seg.hidden ?? "");
      if (seg.closed === true) out += ",";
    });
    return out;
  },
  decode(seg: NumbersSegment, cx: Decoding) {
    const { r, deal, sp, out } = cx;
    const kind = seg.numbers;
    const board = deal.universes[kind] === "board";
    const records = board ? recordsOf(deal, kind) : null;
    if (records?.bound !== undefined) {
      out[kind] = boundDecoded(r, seg, records.fields[0], records.bound);
      return;
    }
    if (seg.alphabet === true) {
      out[kind] = alphabetClues(seg, cx);
      return;
    }
    const { read, ended } = placesRead(seg, cx, board);
    if (board) {
      out[kind] = recordsRead(deal, kind, read);
      return;
    }
    if (seg.ends !== undefined) out[seg.ends.kind] = endClues(r, sp, ended);
    // The elements in the space's order, as a list is held.
    read.sort((a, b) => a[0] - b[0]);
    out[kind] = clueList(
      read.map(([e]) => e),
      read.map(([, x]) => x),
      placeCount(deal, sp, seg.numbers),
    );
  },
};
