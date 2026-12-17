/**
 * A fill game's edit: values set on cells and marks set on cells, in flat
 * lists so a save holds it as it is. Every move of a board of buttons is one,
 * and Solve, Clear and Reveal are on every board; a board of numbers types
 * and takes notes by the note-taking cell's moves too (`notes.ts`).
 */

import { rejectMove } from "../contract/assert-never.ts";
import type { Partition } from "../solve/describe-runtime.ts";
import { emptyBeside, emptyRuledBeside } from "./alone.ts";
import { type FillBoard, type FillModule, spaceOf, writesRows } from "./board.ts";
import { checkBoard } from "./check.ts";
import { firstProbe } from "./first-deal.ts";
import { opensCells, probe } from "./probe.ts";
import { writeRow } from "./row-probe.ts";
import { setLine } from "./sequence/sequence.ts";
import { spansOf } from "./spans/spans.ts";
import { ALIKE, CORNER_NOTES, OPPOSED, pairEnds, UNPAIRED } from "./tiling/notes.ts";
import { LOCKED, type Turned, turn } from "./turning/turning.ts";

export interface Edit {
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
  /** Edge, limit, ...: one more than the most lines the player lets the
   * edge's span carry (`play.spans`), 0 to lift it. */
  readonly limit?: readonly number[];
  /** Angle, mask, ...: the counts a corner note leaves open, 0 to clear it
   * (`play.noted`, `tiling/notes.ts`). */
  readonly corner?: readonly number[];
  /** Pair, relation, ...: the relation noted of a pair of edges, by
   * `pairKey`, 0 to clear it. */
  readonly pair?: readonly number[];
  /** Edge, 1 or 0, ...: the edge tied or let go (`play.tie`). */
  readonly tie?: readonly number[];
  /** Square, value, ...: the player's mark on a square beside an answer on
   * the edges (`play.squares`), 0 to clear it. */
  readonly square?: readonly number[];
  /** Square, square, ...: a line drawn between the two, on a board numbered
   * along one path (`sequence.ts`). */
  readonly join?: readonly number[];
  /** Square, square, ...: the line between the two taken away. */
  readonly part?: readonly number[];
  /** Square, quarters, ...: a piece turned (`play.turns`, `turning.ts`), 1
   * anticlockwise, -1 clockwise, 2 half round. */
  readonly turn?: readonly number[];
  /** Square, 1 or 0, ...: a piece locked or unlocked. Unlocking is made
   * before the turns and locking after them. */
  readonly lock?: readonly number[];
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
  "limit",
  "corner",
  "pair",
  "tie",
  "square",
  "join",
  "part",
  "turn",
  "lock",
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
function wholeOf<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
): (Pick<Partition, "cells" | "of"> & { others(d: number): number }) | null {
  const part = module.play?.whole?.part;
  const others = module.wholeOthers;
  if (part === undefined || others === undefined) return null;
  const { cells, of } = board.dealt[part as keyof C] as unknown as Partition;
  return { cells, of, others };
}

/** The other squares a value `v` placed at `c` writes, each with its value,
 * where `module` plays `c`'s part whole (`play.whole`); none elsewhere. A
 * fixed square is left as it is. */
export function wholeWrites<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  c: number,
  v: number,
): (readonly [number, number])[] {
  const whole = wholeOf(module, board);
  if (whole === null) return [];
  return (whole.cells[whole.of[c]] ?? [])
    .filter((p) => p !== c && !board.fixed[p])
    .map((p) => [p, v === 0 ? 0 : whole.others(v)] as const);
}

/** The edges a value set on edge `c` writes on a board of spans, its whole
 * line, since a line is played as one. An edge on no line takes none: a move
 * that writes it was not built by the engine. */
function lineEdges<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  c: number,
): readonly number[] {
  const spans = spansOf(module, board);
  const span = spans.list[spans.of[c]];
  if (span === undefined) throw new Error(`edit: no line runs along edge ${c}`);
  return span.edges;
}

/** The pieces after `turns` and `locks` (`play.turns`). */
function turnPieces<C>(
  board: FillBoard<C>,
  turns: readonly number[],
  locks: readonly number[],
): Turned {
  if (board.turned === null) throw new Error("edit: the board turns no pieces");
  const tiles = board.turned.tiles.slice();
  const squareOf = (c: number): number => {
    if (!Number.isInteger(c) || c < 0 || c >= tiles.length)
      throw new Error(`edit: no cell ${c}`);
    return c;
  };
  const lockWhere = (on: number): void => {
    for (let i = 0; i < locks.length; i += 2) {
      if (locks[i + 1] !== 0 && locks[i + 1] !== 1)
        throw new Error(`edit: no lock ${locks[i + 1]}`);
      const c = squareOf(locks[i]);
      if (locks[i + 1] === on) tiles[c] = on ? tiles[c] | LOCKED : tiles[c] & ~LOCKED;
    }
  };
  lockWhere(0);
  for (let i = 0; i < turns.length; i += 2) {
    const c = squareOf(turns[i]);
    if (tiles[c] & LOCKED) throw new Error(`edit: cell ${c} is locked`);
    tiles[c] = turn(tiles[c], turns[i + 1]);
  }
  lockWhere(1);
  const spun = turns.length === 2 ? ([turns[0], turns[1]] as const) : null;
  return { tiles, spun };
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
export function applyEdit<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  edit: Edit,
): FillBoard<C> {
  board = revealed(module, board, edit);
  const n = board.values.length;
  const values = board.values.slice();
  // A value placed on a cell takes the place of its notes.
  const pencil = board.pencil?.slice() ?? null;
  placeValues(module, board, edit, values, pencil);
  writeNotes(board, edit.notes ?? [], values, pencil);
  const mark = edited(board.mark, edit.mark ?? [], "keeps no marks");
  const corners = edited(
    board.corners,
    edit.corner ?? [],
    "keeps no corner notes",
    (v) => {
      if (!CORNER_NOTES.includes(v)) throw new Error(`edit: no corner note ${v}`);
    },
  );
  const { markWhile } = module;
  if (markWhile !== undefined) {
    const sp = spaceOf(module, board);
    for (let c = 0; c < mark.length; c++)
      if (mark[c] >= 0 && !markWhile(values, sp, board.dealt, c)) mark[c] = -1;
  }
  const turned =
    edit.turn === undefined && edit.lock === undefined
      ? // Any other edit ends a turn's animation.
        board.turned && { ...board.turned, spun: null }
      : turnPieces(board, edit.turn ?? [], edit.lock ?? []);
  const after: FillBoard<C> = {
    ...board,
    // Any change ends what the last check said, and a death.
    checked: null,
    dead: edit.probe === undefined ? null : board.dead,
    turned,
    values,
    mark,
    pencil,
    limits: edited(board.limits, edit.limit ?? [], "keeps no limits"),
    corners,
    pairs: editedPairs(board.pairs, edit.pair ?? [], n),
    tie: edited(board.tie, edit.tie ?? [], "keeps no ties"),
    squares: edited(board.squares, edit.square ?? [], "marks no squares"),
    joins: editedJoins(board.joins, edit, n),
  };
  return edit.check === undefined ? after : checkBoard(module, after);
}

/** The board an edit's other parts are read on: what its deal, probe or row
 * reveals, which comes first. */
function revealed<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  edit: Edit,
): FillBoard<C> {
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

/** `c`, which must index one of `count` places. On an answer on the edges a
 * value's index is an edge's, and a mark's still a square's. */
function indexOf(c: number, count: number): number {
  if (!Number.isInteger(c) || c < 0 || c >= count)
    throw new Error(`edit: no cell ${c}`);
  return c;
}

/** Places the edit's values and aided values in `values`, each clearing its
 * cell's notes in `pencil`, with what each one brings along. */
function placeValues<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  edit: Edit,
  values: Int16Array,
  pencil: Int32Array | null,
): void {
  const set = [...(edit.set ?? []), ...(edit.aided ?? [])];
  const spanned = module.play?.spans !== undefined;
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
    if (spanned) for (const e of lineEdges(module, board, c)) put(e, v);
    else put(c, v);
    if (edges !== null && v === alone) emptyBeside(edges, values, c);
    for (const [p, w] of wholeWrites(module, board, c, v)) put(p, w);
  }
  if (edges !== null && alone !== undefined) emptyRuledBeside(edges, values, alone);
}

/** Writes the edit's notes, each on an open cell, into `pencil`. */
function writeNotes<C>(
  board: FillBoard<C>,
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

/** A copy of one of the board's layers with each `[place, value]` of
 * `pairs` written in, each value passing `check`. A board without the layer
 * takes no write. */
function edited(
  layer: Int32Array,
  pairs: readonly number[],
  lacks: string,
  check?: (v: number) => void,
): Int32Array;
function edited(
  layer: Uint8Array | null,
  pairs: readonly number[],
  lacks: string,
  check?: (v: number) => void,
): Uint8Array | null;
function edited(
  layer: Int32Array | Uint8Array | null,
  pairs: readonly number[],
  lacks: string,
  check: (v: number) => void = () => {},
): Int32Array | Uint8Array | null {
  const copy = layer?.slice() ?? null;
  for (let i = 0; i < pairs.length; i += 2) {
    if (copy === null) throw new Error(`edit: the board ${lacks}`);
    check(pairs[i + 1]);
    copy[indexOf(pairs[i], copy.length)] = pairs[i + 1];
  }
  return copy;
}

/** The board's pair notes with the edit's written in, unpaired ones
 * dropped. */
function editedPairs(
  board: ReadonlyMap<number, number> | null,
  related: readonly number[],
  n: number,
): ReadonlyMap<number, number> | null {
  const pairs = board === null ? null : new Map(board);
  for (let i = 0; i < related.length; i += 2) {
    if (pairs === null) throw new Error("edit: the board keeps no pair notes");
    const key = indexOf(related[i], n * n);
    const [a, b] = pairEnds(n, key);
    const relation = related[i + 1];
    if (a >= b || ![UNPAIRED, ALIKE, OPPOSED].includes(relation))
      throw new Error(`edit: no pair note ${key} ${relation}`);
    if (relation === UNPAIRED) pairs.delete(key);
    else pairs.set(key, relation);
  }
  return pairs;
}

/** The board's lines with the edit's parted, then its joined. */
function editedJoins(
  board: ReadonlySet<number> | null,
  edit: Edit,
  n: number,
): ReadonlySet<number> | null {
  const joins = board === null ? null : new Set(board);
  for (const [pairs, on] of [
    [edit.part ?? [], false],
    [edit.join ?? [], true],
  ] as const)
    for (let i = 0; i < pairs.length; i += 2) {
      if (joins === null) throw new Error("edit: the board keeps no lines");
      setLine(joins, n, indexOf(pairs[i], n), indexOf(pairs[i + 1], n), on);
    }
  return joins;
}
