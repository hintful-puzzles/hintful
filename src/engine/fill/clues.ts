/**
 * The clues a fill board is dealt, by kind, and a reader for each shape one
 * comes in. A kind is a string of the description's, so its shape is known to
 * the caller and not to its type: a reader says which, and throws naming the
 * kind where the board holds another or none, which only the engine's own
 * mistake can bring about. A kind a board may be without is asked for by a
 * reader that answers `null`.
 */

import {
  type ClueList,
  type ListClues,
  type Partition,
  perBoard,
  type Squares,
} from "../solve/describe-runtime.ts";

/** The name of a kind of clue, or of a dealt partition: a key of
 * {@link Clues}. */
export type ClueKind = string;

/** A clue at the board with fields: `n` entries, each field a list of them,
 * a list field's entries each a list (Crossing's digits, a trail's places). */
export interface FieldClue {
  readonly n: number;
  readonly [field: string]:
    | number
    | readonly number[]
    | readonly Int32Array[]
    | readonly (readonly number[])[];
}

/** One kind's clues, in any shape. */
export type Clue = ClueList | ListClues | Partition | number | FieldClue;

/** A board's clues by kind, a list kind's as lists (Pattern's runs), its
 * dealt partitions by name, the sizes its params give beyond the grid's
 * (Star Battle's `stars`), and a clue at the board with fields, its `n`
 * entries a field (Boats' fleet): a compiled module's `Dealt`. */
export type Clues = {
  readonly [K in ClueKind]: Clue;
};

type Shape<T extends Clue> = (x: Clue) => x is T;

/** Whether a kind's clues are a list, a value each. */
export const isClueList = (x: Clue): x is ClueList =>
  typeof x === "object" && "valueAt" in x;
const isListClues = (x: Clue): x is ListClues =>
  typeof x === "object" && "lists" in x && "byAt" in x;
const isPartition = (x: Clue): x is Partition =>
  typeof x === "object" && "cells" in x && "of" in x;
const isSquares = (x: Clue): x is Squares => isPartition(x) && "sides" in x;
const isSize = (x: Clue): x is number => typeof x === "number";

/** Whether a kind's clue is a clue at the board's records, not a list. */
export const isFieldClue = (x: Clue): x is FieldClue =>
  typeof x === "object" && "n" in x;

function orNull<T extends Clue>(
  clues: Clues,
  kind: ClueKind,
  is: Shape<T>,
  shape: string,
): T | null {
  const clue: Clue | null = clues[kind] ?? null;
  if (clue === null) return null;
  if (!is(clue)) throw new Error(`clues: ${kind} is not ${shape}`);
  return clue;
}

function read<T extends Clue>(
  clues: Clues,
  kind: ClueKind,
  is: Shape<T>,
  shape: string,
): T {
  const clue = orNull(clues, kind, is, shape);
  if (clue === null) throw new Error(`clues: the board holds no ${kind}`);
  return clue;
}

/** The clues of kind `kind`, a value each. */
export const listOf = (clues: Clues, kind: ClueKind): ClueList =>
  read(clues, kind, isClueList, "a clue list");

/** The clues of kind `kind`, a list each. */
export const listsOf = (clues: Clues, kind: ClueKind): ListClues =>
  read(clues, kind, isListClues, "a kind of lists");

/** The dealt partition `name`. */
export const partitionIn = (clues: Clues, name: ClueKind): Partition =>
  read(clues, name, isPartition, "a partition");

/** The dealt partition `name`, `null` on a board without it: one a variation
 * deals, or one not divided yet. */
export const partitionOrNull = (clues: Clues, name: ClueKind): Partition | null =>
  orNull(clues, name, isPartition, "a partition");

/** The dealt partition `name` of a board of parts, on its squares. */
export const squaresIn = (clues: Clues, name: ClueKind): Squares =>
  read(clues, name, isSquares, "a partition of squares");

/** The size `name`. */
export const sizeIn = (clues: Clues, name: string): number =>
  read(clues, name, isSize, "a size");

/** Every size among the clues, by name. */
export const sizesIn: (clues: Clues) => Readonly<Record<string, number>> = perBoard(
  (clues: Clues) => {
    const sizes: Record<string, number> = {};
    for (const [name, clue] of Object.entries(clues))
      if (isSize(clue)) sizes[name] = clue;
    return sizes;
  },
);

/** The records of kind `kind`, a clue at the board. */
export const recordsIn = (clues: Clues, kind: ClueKind): FieldClue =>
  read(clues, kind, isFieldClue, "a clue at the board");

/** The names of a clue at the board's fields, in the order it states them. */
export const fieldsOf = (records: FieldClue): string[] =>
  Object.keys(records).filter((f) => f !== "n");

type Entries = Exclude<FieldClue[string], number>;

/** A clue at the board of `n` records, by the entries of each field. */
export const fieldClue = (
  n: number,
  fields: Iterable<readonly [string, Entries]>,
): FieldClue => ({ ...Object.fromEntries(fields), n });

/** The element each clue of kind `kind` sits at, a value or a list each. */
export function placesIn(clues: Clues, kind: ClueKind): Int32Array {
  const clue: Clue | null = clues[kind] ?? null;
  return clue !== null && isListClues(clue) ? clue.at : listOf(clues, kind).at;
}

/** How many clues of kind `kind` the board holds, whatever their shape. */
export function clueCount(clues: Clues, kind: ClueKind): number {
  const clue: Clue | null = clues[kind] ?? null;
  return clue !== null && isFieldClue(clue) ? clue.n : placesIn(clues, kind).length;
}

function entriesOf(records: FieldClue, field: string): Entries {
  const entries: FieldClue[string] | null = records[field] ?? null;
  if (entries === null || typeof entries === "number")
    throw new Error(`clues: a clue at the board has no field ${field}`);
  return entries;
}

// A field's entries are all of one sort, so its first tells it.
const areNumbers = (xs: Entries): xs is readonly number[] =>
  xs.length === 0 || typeof xs[0] === "number";
const areLists = (
  xs: Entries,
): xs is readonly Int32Array[] | readonly (readonly number[])[] =>
  xs.length === 0 || typeof xs[0] === "object";
const areRows = (xs: Entries): xs is readonly (readonly number[])[] =>
  xs.length === 0 || Array.isArray(xs[0]);

/** Each record's `field`, a number each. */
export function numbersIn(records: FieldClue, field: string): readonly number[] {
  const entries = entriesOf(records, field);
  if (!areNumbers(entries)) throw new Error(`clues: ${field} holds lists`);
  return entries;
}

/** Each record's `field`, a list each. */
export function listsIn(
  records: FieldClue,
  field: string,
): readonly ArrayLike<number>[] {
  const entries = entriesOf(records, field);
  if (!areLists(entries)) throw new Error(`clues: ${field} holds numbers`);
  return entries;
}

/** Each record's `field`, a list each and written by the player or the deal,
 * so an array and not a typed one. */
export function rowsIn(
  records: FieldClue,
  field: string,
): readonly (readonly number[])[] {
  const entries = entriesOf(records, field);
  if (!areRows(entries)) throw new Error(`clues: ${field} holds no rows`);
  return entries;
}

/** `records` with only those at the indices `shown`. */
export const keptRecords = (records: FieldClue, shown: readonly number[]): FieldClue =>
  fieldClue(
    shown.length,
    fieldsOf(records).map((f) => {
      const entries = entriesOf(records, f);
      return [
        f,
        areNumbers(entries)
          ? shown.map((i) => entries[i])
          : areRows(entries)
            ? shown.map((i) => entries[i])
            : shown.map((i) => entries[i]),
      ];
    }),
  );
