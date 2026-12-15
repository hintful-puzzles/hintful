/**
 * Boxes beneath a board of drawn lines (`play.boxes`, Wordtrail's words): a
 * box a letter, as many of each length as the clue the letters are spelled by
 * lists, filled as the lines drawn run along its records. A piece of line
 * that is one record, whole, takes the first free slot of its length, the
 * pieces in reading order, and wears that slot's color on the board and in
 * the boxes.
 *
 * The board's other part is `render/sites/boxes.ts`, which lays them out and
 * draws them; `render/layers/chains.ts` colors the pieces.
 */

import { edgeBetween, pieceThrough, type SquareEdges } from "../board/square-edges.ts";
import type { Point } from "../contract/types.ts";
import type { FieldClue } from "./board.ts";
import { type FillPlay, isLineValue } from "./play.ts";

/** A slot of the boxes: its length, and the squares of the record filling it,
 * in the record's order, or `null` while none does. */
export interface Slot {
  readonly length: number;
  readonly filled: readonly number[] | null;
}

/** The drawn lines as the boxes read them. */
export interface BoxedLines {
  readonly g: SquareEdges;
  lined(e: number): boolean;
  /** Whether the line on edge `e` runs from square `from`; true of every line
   * where lines run no way. */
  runs(e: number, from: number): boolean;
}

/** The lines of a board played as `play`, edge `e` holding `valueAt(e)`. */
export function boxedLines(
  g: SquareEdges,
  play: Pick<FillPlay, "primary" | "trace">,
  valueAt: (e: number) => number,
): BoxedLines {
  const back = play.trace?.back;
  return {
    g,
    lined: (e) => isLineValue(play, valueAt(e)),
    runs: (e, from) =>
      back === undefined || from === (valueAt(e) === back ? g.b[e] : g.a[e]),
  };
}

/** The squares of each record of `records`, a clue at the board with one field
 * at cells: a square's place along it, from 1, and 0 off it. */
export function recordSquares(records: FieldClue): number[][] {
  const [field] = Object.keys(records).filter((f) => f !== "n");
  return (records[field] as readonly ArrayLike<number>[]).map((places) => {
    const out: number[] = [];
    Array.from(places).forEach((p, c) => {
      if (p > 0) out[p - 1] = c;
    });
    return out;
  });
}

/** The clue listing each length: each record's length, and how many records
 * of it the answer has. */
export const lengthFields = (lengths: FieldClue): ArrayLike<number>[] =>
  Object.keys(lengths)
    .filter((f) => f !== "n")
    .map((f) => lengths[f] as ArrayLike<number>);

/** The lengths the boxes hold, from the clue listing each length (its first
 * field) and how many records of it the answer has (its second): a slot
 * apiece, ascending. */
export function slotLengths(lengths: FieldClue): number[] {
  const [len, num] = lengthFields(lengths);
  return Array.from(len)
    .flatMap((n, k) => new Array<number>(num[k]).fill(n))
    .sort((a, b) => a - b);
}

/** Whether the piece holding `squares[0]` is that record and no more: its
 * squares, joined by its lines alone, each running the way it reads. */
function isPiece(lines: BoxedLines, squares: readonly number[]): boolean {
  const { g, lined, runs } = lines;
  for (let k = 0; k + 1 < squares.length; k++) {
    const e = edgeBetween(g, squares[k], squares[k + 1]);
    if (!lined(e) || !runs(e, squares[k])) return false;
  }
  // The record's lines join its squares, so its piece is it alone where the
  // piece holds no other line.
  const on = new Set(pieceThrough(g, lined, squares[0]));
  let count = 0;
  for (let e = 0; e < g.edgeCount; e++) if (lined(e) && on.has(g.a[e])) count++;
  return count === squares.length - 1;
}

/** The records, by index, that a piece of line runs whole. */
export const drawnRecords = (
  lines: BoxedLines,
  records: readonly (readonly number[])[],
): number[] => records.flatMap((squares, k) => (isPiece(lines, squares) ? [k] : []));

/** The slots as the drawn lines fill them. */
export function filledSlots(
  lines: BoxedLines,
  records: readonly (readonly number[])[],
  lengths: readonly number[],
): Slot[] {
  // One record a piece, by the piece's first square in reading order.
  const pieces = new Map<number, readonly number[]>();
  for (const squares of records) {
    const first = Math.min(...squares);
    if (!pieces.has(first) && isPiece(lines, squares)) pieces.set(first, squares);
  }
  const queued = [...pieces].sort(([a], [b]) => a - b).map(([, squares]) => squares);
  return lengths.map((length) => {
    const at = queued.findIndex((s) => s.length === length);
    return { length, filled: at < 0 ? null : queued.splice(at, 1)[0] };
  });
}

/** The tiles the boxes take down the canvas. */
export const BOXES_HEIGHT = 1.4;
/** The tiles between the board and the boxes' first row. */
const TOP = 0.25;

/** Where each slot's boxes lie, in pixels, and a box's side: the slots in as
 * few rows as fit `across` pixels, centered, their boxes as large as that
 * allows, `x` and `y` the top left of what is beneath the board. */
export function boxesLayout(
  lengths: readonly number[],
  across: number,
  ts: number,
  x: number,
  y: number,
): { box: number; at: Point[] } {
  const top = Math.floor(ts * TOP);
  const height = Math.floor(ts * BOXES_HEIGHT) - top;
  const most = Math.floor(ts / 2);
  for (let rows = 1; ; rows++) {
    const box = Math.min(most, Math.floor(height / (rows + (rows - 1) * 0.3)));
    const gap = Math.max(2, Math.floor(box / 2));
    // Lay the slots out a row at a time, each row's slots as long as fit.
    const laid: number[][] = [[]];
    let used = 0;
    for (const length of lengths) {
      if (used > 0 && used + gap + length * box > across) {
        laid.push([]);
        used = 0;
      }
      laid[laid.length - 1].push(length);
      used += length * box + (used > 0 ? gap : 0);
    }
    // Boxes of 4px are as small as they go, past which the rows overflow.
    if (laid.length > rows && box > 4) continue;
    const rowGap = Math.floor(box * 0.3);
    const at = laid.flatMap((row, r) => {
      const width = row.reduce((s, n) => s + n * box, 0) + (row.length - 1) * gap;
      let left = x + Math.floor((across - width) / 2);
      return row.map((length) => {
        const origin = { x: left, y: y + top + r * (box + rowGap) };
        left += length * box + gap;
        return origin;
      });
    });
    return { box, at };
  }
}
