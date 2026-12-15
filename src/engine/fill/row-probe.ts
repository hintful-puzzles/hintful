/**
 * A probed kind at the board (`clues.<kind>.probed.row`): the player writes a
 * row, one value a cell, and each row is scored against the held answer and
 * kept as a record of the kind. The board is won by a row that is the answer,
 * and lost once it holds as many rows as its size `limit` says.
 */

import type { GameStatus } from "../contract/types.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import { type FieldClue, type FillBoard, type FillModule, spaceOf } from "./board.ts";
import { elementsOf, wideOf } from "./domain.ts";

/** What a probe by rows says: the kind's field the player writes, the size
 * that limits the rows, and the fields a row is scored by. */
export interface RowProbe {
  readonly kind: string;
  readonly row: string;
  readonly limit: string;
  readonly fields: readonly string[];
  /** What one row is called, and several (`guess`, `guesses`). */
  readonly called: readonly [string, string];
  /** By the rule a row breaks, why it cannot be submitted, as the status
   * line says it. */
  readonly refused?: Readonly<Record<string, string>>;
  /** The field of a row's marks, where rows are scored a place at a time. */
  readonly places?: string;
  /** The variation under which a row may leave squares blank, as long as it
   * holds one value. The answer never does. */
  readonly blank?: string;
}

/** `module`'s probe by rows, or `null` where it probes none. */
export function rowsOf<C>(module: FillModule<C>): RowProbe | null {
  const { probed } = module;
  if (probed?.row === undefined) return null;
  const { kind, row, limit, fields, called, refused, blank, places } = probed;
  if (limit === undefined || fields === undefined || called === undefined)
    throw new Error("probed row: no limit, fields or name");
  return {
    kind,
    row,
    limit,
    fields,
    called,
    ...(refused ? { refused } : {}),
    ...(blank === undefined ? {} : { blank }),
    ...(places === undefined ? {} : { places }),
  };
}

/** A board's records of no row yet. */
export const noRows = (rows: RowProbe): FieldClue =>
  Object.fromEntries([
    ["n", 0],
    ...[rows.row, ...rows.fields].map((f) => [f, []]),
  ]) as unknown as FieldClue;

const recordsOf = <C>(rows: RowProbe, board: FillBoard<C>): FieldClue =>
  (board.dealt as Readonly<Record<string, unknown>>)[rows.kind] as FieldClue;

/** The rows written so far, in the order they were written. */
export const writtenRows = <C>(
  rows: RowProbe,
  board: FillBoard<C>,
): readonly (readonly number[])[] =>
  recordsOf(rows, board)[rows.row] as readonly (readonly number[])[];

/** Whether a written row is the answer, or the rows are used up without one. */
export function rowOutcome<C>(rows: RowProbe, board: FillBoard<C>): GameStatus {
  const { held } = board;
  if (held === null) throw new Error("probed row: the board holds no answer");
  const written = writtenRows(rows, board);
  if (written.some((r) => r.every((v, c) => v === held[c]))) return "solved";
  return written.length >= rowLimit(rows, board) ? "lost" : "ongoing";
}

/** The values `board` holds, by element, where it places none: the row that
 * won it, and nothing before. */
export function wonGrid<C>(module: FillModule<C>, board: FillBoard<C>): Int16Array {
  const rows = rowsOf(module);
  const grid = new Int16Array(board.values.length);
  if (rows === null || rowOutcome(rows, board) !== "solved") return grid;
  const cells = elementsOf(module, spaceOf(module, board));
  const row = writtenRows(rows, board).at(-1) as readonly number[];
  cells.forEach((c, i) => {
    grid[c] = row[i];
  });
  return grid;
}

/** How many rows the board takes. */
export const rowLimit = <C>(rows: RowProbe, board: FillBoard<C>): number =>
  (board.dealt as Readonly<Record<string, number>>)[rows.limit];

/** Whether element `c` may hold `v`. */
export function mayHold<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  sp: GridSpace,
  c: number,
  v: number,
): boolean {
  if (module.wideDomain === true) return wideOf(module).holds(sp, board.dealt, c, v);
  return v > 0 && v < 32 && (module.domainOf(sp, board.dealt, c) & (1 << v)) !== 0;
}

/** Whether a row of `board` may leave a square blank. */
const takesBlanks = <C>(rows: RowProbe, board: FillBoard<C>): boolean =>
  rows.blank !== undefined && board.variations.includes(rows.blank);

/** Whether `row` leaves no square blank that must hold a value: none, or
 * where the board takes blanks, one holding a value. */
export const filledEnough = <C>(
  rows: RowProbe,
  board: FillBoard<C>,
  row: readonly number[],
): boolean =>
  takesBlanks(rows, board) ? row.some((v) => v !== 0) : row.every((v) => v !== 0);

/** The board with `row` written and scored, `kept` the squares whose values
 * the player holds over into the next. */
export function writeRow<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  row: readonly number[],
  kept: readonly number[],
): FillBoard<C> {
  const rows = rowsOf(module);
  const { scoreRow } = module;
  if (rows === null || scoreRow === undefined)
    throw new Error("edit: the board takes no rows");
  if (rowOutcome(rows, board) !== "ongoing") throw new Error("edit: the board is over");
  const sp = spaceOf(module, board);
  const cells = elementsOf(module, sp);
  if (
    row.length !== cells.length ||
    !filledEnough(rows, board, row) ||
    !cells.every((c) => row[c] === 0 || mayHold(module, board, sp, c, row[c]))
  )
    throw new Error(`edit: no row ${row}`);
  if (!kept.every((c) => cells.includes(c)))
    throw new Error(`edit: no squares ${kept} to hold`);
  const records = recordsOf(rows, board);
  const scored = scoreRow(board.held as Int16Array, sp, board.dealt, row);
  const appended = Object.fromEntries([
    ["n", records.n + 1],
    [rows.row, [...writtenRows(rows, board), [...row]]],
    ...rows.fields.map((f) => [f, [...(records[f] as readonly number[]), scored[f]]]),
  ]) as unknown as FieldClue;
  return { ...board, kept, dealt: { ...board.dealt, [rows.kind]: appended } };
}
