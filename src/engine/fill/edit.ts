/**
 * A fill game's edit: values set on cells and marks set on cells, in flat
 * lists so a save holds it as it is. Every move of a board of buttons is one,
 * and Solve, Clear and Reveal are on every board; a board of numbers types
 * and takes notes by the note-taking cell's moves too (`notes.ts`).
 */

import { rejectMove } from "../contract/assert-never.ts";
import type { Partition } from "../solve/describe-runtime.ts";
import { type FillBoard, type FillModule, spaceOf, writesRows } from "./board.ts";
import { checkBoard } from "./check.ts";
import { emptyBeside, emptyRuledBeside } from "./edge-alone.ts";
import { edited, indexOf } from "./edit-writes.ts";
import { firstProbe } from "./first-deal.ts";
import { opensCells, probe } from "./probe.ts";
import { writeRow } from "./row-probe.ts";
import { boardSlot } from "./state.ts";
import { BOARD_STATES, type ModeEdits, stateOf } from "./states.ts";

/** An edit: every board's fields, and each mode's own, which its state
 * declares (`state.ts`). */
export interface Edit extends ModeEdits {
  /** Slots whose clue of the probed kind the move reveals (`probe.ts`). */
  readonly probe?: readonly number[];
  /** A row written and scored, a value a cell (`row-probe.ts`). */
  readonly row?: readonly number[];
  /** With a row, the squares whose values are held over into the next. */
  readonly kept?: readonly number[];
  /** With the first probe of a board dealt at it, the cells of the answer
   * dealt that hold the listed value (`first-deal.ts`). */
  readonly deal?: readonly number[];
  /** Present, and empty, where the move checks the board (`check.ts`), after
   * the rest of it. */
  readonly check?: readonly number[];
  /** Cell, value, cell, value, ...: 0 empties the cell. */
  readonly set?: readonly number[];
  /** As `set`, the values the board's own aids set beside the player's
   * (`tiling/aid.ts`): no part of what the player is judged by. */
  readonly aided?: readonly number[];
  /** Cell, element, ...: the element the cell's mark names, `-1` to clear
   * it. */
  readonly mark?: readonly number[];
  /** Cell, notes, ...: an open cell's notes written whole once the values
   * are set, bit `v` value `v`'s note. */
  readonly notes?: readonly number[];
  /** Edge, 1 or 0, ...: the edge tied or let go (`play.tie`). */
  readonly tie?: readonly number[];
  /** Square, value, ...: the player's mark on a square beside an answer on
   * the edges (`play.squares`), 0 to clear it. */
  readonly square?: readonly number[];
}

/**
 * `move` as an edit, or refused as `context`'s: a move from a save is read
 * back as whatever it was written as, and one with a field an edit lacks, or
 * a list that is not one of numbers, came from no build of this game.
 */
export function editOf(move: unknown, context: string): Edit {
  if (!isEdit(move)) rejectMove(move, context);
  return move;
}

/** The lists of an edit that are of pairs; `probe` names slots alone, `deal`
 * cells alone, `row` values alone, `kept` squares alone, and `check` nothing. */
const PAIRED: ReadonlySet<string> = new Set([
  "set",
  "aided",
  "mark",
  "notes",
  "tie",
  "square",
  ...BOARD_STATES.flatMap((state) => state.fields ?? []),
]);

function isEdit(move: unknown): move is Edit {
  return (
    typeof move === "object" &&
    move !== null &&
    Object.entries(move).every(
      ([k, v]) =>
        Array.isArray(v) &&
        v.every((x) => typeof x === "number") &&
        (k === "probe" ||
          k === "row" ||
          k === "kept" ||
          k === "deal" ||
          (k === "check" && v.length === 0) ||
          (PAIRED.has(k) && v.length % 2 === 0)),
    )
  );
}

/** The parts a board's module plays whole (`play.whole`), each cell's part
 * and what its other squares take, or `null` where it plays none. */
function wholeOf(
  module: FillModule,
  board: FillBoard,
): (Pick<Partition, "cells" | "of"> & { others(d: number): number }) | null {
  const part = module.play?.whole?.part;
  const others = module.wholeOthers;
  if (part === undefined || others === undefined) return null;
  const { cells, of } = board.dealt[part] as unknown as Partition;
  return { cells, of, others };
}

/** The other squares a value `v` placed at `c` writes, each with its value,
 * where `module` plays `c`'s part whole (`play.whole`); none elsewhere. A
 * fixed square is left as it is. */
export function wholeWrites(
  module: FillModule,
  board: FillBoard,
  c: number,
  v: number,
): (readonly [number, number])[] {
  const whole = wholeOf(module, board);
  if (whole === null) return [];
  return (whole.cells[whole.of[c]] ?? [])
    .filter((p) => p !== c && !board.fixed[p])
    .map((p) => [p, v === 0 ? 0 : whole.others(v)] as const);
}

/**
 * The board after `edit`: its values, then its notes, then its marks, then
 * every mark whose `while` the new values break dropped. A fixed cell, a
 * cell off the board, a mark on one, a square's mark on a board that keeps
 * none, notes on a cell holding a value or on
 * a board that keeps none, a limit on a board that keeps none, or a tie on an edge the board has not or on a
 * board that keeps none breaks the edit, which throws: an edit the engine
 * builds never does, so one that does was not built by it.
 */
export function applyEdit(module: FillModule, board: FillBoard, edit: Edit): FillBoard {
  board = revealed(module, board, edit);
  const state = stateOf(module);
  for (const other of BOARD_STATES) {
    const field = other === state ? undefined : other.fields?.find((f) => f in edit);
    if (field !== undefined) throw new Error(`edit: the board keeps no \`${field}\``);
  }
  const values = board.values.slice();
  // A value placed on a cell takes the place of its notes.
  const pencil = board.pencil?.slice() ?? null;
  placeValues(module, board, edit, values, pencil);
  writeNotes(board, edit.notes ?? [], values, pencil);
  const mark = edited(board.mark, edit.mark ?? [], "keeps no marks");
  const { markWhile } = module;
  if (markWhile !== undefined) {
    const sp = spaceOf(module, board);
    for (let c = 0; c < mark.length; c++)
      if (mark[c] >= 0 && !markWhile(values, sp, board.dealt, c)) mark[c] = -1;
  }
  let after: FillBoard = {
    ...board,
    // Any change ends what the last check said, and a death.
    checked: null,
    dead: edit.probe === undefined ? null : board.dead,
    values,
    mark,
    pencil,
    tie: edited(board.tie, edit.tie ?? [], "keeps no ties"),
    squares: edited(board.squares, edit.square ?? [], "marks no squares"),
  };
  if (state?.apply !== undefined) {
    const slot = boardSlot(state.name);
    after = slot.put(after, state.apply(module, slot.of(board), edit, after));
  }
  return edit.check === undefined ? after : checkBoard(module, after);
}

/** The board an edit's other parts are read on: what its deal, probe or row
 * reveals, which comes first. */
function revealed(module: FillModule, board: FillBoard, edit: Edit): FillBoard {
  if (edit.deal !== undefined) {
    if (module.deal === undefined || edit.probe === undefined)
      throw new Error("edit: an answer is dealt at a probe");
    board = firstProbe(module, module.deal, board, edit.deal, edit.probe);
  } else if (edit.probe !== undefined) {
    if (board.undealt !== null) throw new Error("edit: the board is not dealt yet");
    board = probe(module, board, edit.probe);
  }
  if (edit.row !== undefined) return writeRow(module, board, edit.row, edit.kept ?? []);
  if (edit.kept !== undefined) throw new Error("edit: squares held with no row");
  return board;
}

/** Places the edit's values and aided values in `values`, each clearing its
 * cell's notes in `pencil`, with what each one brings along. */
function placeValues(
  module: FillModule,
  board: FillBoard,
  edit: Edit,
  values: Int16Array,
  pencil: Int32Array | null,
): void {
  const set = [...(edit.set ?? []), ...(edit.aided ?? [])];
  const state = stateOf(module);
  const alone = module.play?.alone;
  const edges = alone === undefined ? null : spaceOf(module, board);
  const put = (c: number, v: number) => {
    values[c] = v;
    if (pencil !== null && v !== 0) pencil[c] = 0;
  };
  for (let i = 0; i < set.length; i += 2) {
    const c = indexOf(set[i], values.length);
    if (board.fixed[c]) throw new Error(`edit: cell ${c} is fixed`);
    const v = set[i + 1];
    if (v !== 0 && writesRows(module))
      throw new Error(`edit: a board of rows places no value, at cell ${c}`);
    // An opened square has its clue, which only a probe reveals.
    if (opensCells(module.probed) && v === module.probed?.opens)
      throw new Error(`edit: cell ${c} is opened by a probe`);
    for (const e of state?.writes?.(module, board, c) ?? [c]) put(e, v);
    if (edges !== null && v === alone) emptyBeside(edges, values, c);
    for (const [p, w] of wholeWrites(module, board, c, v)) put(p, w);
  }
  if (edges !== null && alone !== undefined) emptyRuledBeside(edges, values, alone);
}

/** Writes the edit's notes, each on an open cell, into `pencil`. */
function writeNotes(
  board: FillBoard,
  notes: readonly number[],
  values: Int16Array,
  pencil: Int32Array | null,
): void {
  for (let i = 0; i < notes.length; i += 2) {
    const c = indexOf(notes[i], values.length);
    if (pencil === null) throw new Error("edit: the board keeps no notes");
    if (board.fixed[c] || values[c] !== 0)
      throw new Error(`edit: cell ${c} is not open`);
    pencil[c] = notes[i + 1];
  }
}
