/**
 * What a mode decides of a board: what a board of it keeps beside every
 * board's fields, what an edit writes there, how the player's marks on it are
 * judged, and what else reads it. A mode's record is in its own directory
 * (`<mode>/state.ts`) and `states.ts` lists them; the shared modules ask the
 * one that claims a board, and name none. An extra (`extra.ts`) that keeps
 * something on the board says so by the part of the record that is any
 * owner's, {@link BoardPart}.
 *
 * A record imports nothing that imports `states.ts`, which is why it is not
 * part of the mode's record in `modes.ts`: that one draws the board and takes
 * its input, which read the answer, which asks here.
 */

import { changesOf, type Played, withChanges } from "../contract/played.ts";
import type { Point } from "../contract/types.ts";
import type { Answer } from "../solve/answer-search.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { FillBoard, FillModule, LadderedFillModule } from "./board.ts";
import type { ClueKind, Clues } from "./clues.ts";
import type { Edit } from "./edit.ts";
import type { AskedSides } from "./hint.ts";
import type { FillMove } from "./notes.ts";

/** A mode's or an extra's own field of a board, under its name: `FillBoard`
 * declares none, so the only way to one is through the slot its owner
 * exports. */
export interface BoardSlot<T extends object> {
  /** What `board` keeps for the owner. Throws on a board that has none. */
  of(board: FillBoard): T;
  /** The same, `null` on a board that has none. */
  peek(board: FillBoard): T | null;
  /** `board` keeping `state`. */
  put(board: FillBoard, state: T): FillBoard;
  /** `board` keeping nothing for the owner. */
  drop(board: FillBoard): FillBoard;
}

/** The field of a board an owner's own field is held in, apart from every
 * board's own, a tiling's grid among them. */
export const modeField = (name: string): string => `mode:${name}`;

export function boardSlot<T extends object>(name: string): BoardSlot<T> {
  const key = modeField(name);
  const peek = (board: FillBoard): T | null =>
    (board as unknown as Record<string, T | undefined>)[key] ?? null;
  return {
    of(board) {
      const state = peek(board);
      if (state === null) throw new Error(`fill ${name}: not its board`);
      return state;
    },
    peek,
    put: (board, state) => ({ ...board, [key]: state }),
    drop: (board) => ({ ...board, [key]: undefined }),
  };
}

/** A kind of mark the player makes, which Check & Save judges and clears. A
 * hint may read no mark that has no such record, and the two halves are
 * required so that none lacks its judge. */
export interface MarkRecord<K extends string = string> {
  readonly kind: K;
  /** The elements whose mark of this kind the answer refuses. */
  judge(module: FillModule, board: FillBoard, answer: Int16Array): readonly number[];
  /** What takes back the mark at `at`: fields of the one clearing edit, or a
   * move of its own. */
  clear(module: FillModule, board: FillBoard, at: number): Edit | FillMove;
  /** Whether a mistake of this kind says which of a cell's slots are wrong,
   * on a board of features. */
  readonly slotted?: true;
  /** Whether `judge` names squares where the answer is on the edges, each of
   * which is then outlined as a mistaken cell is. */
  readonly onSquares?: true;
}

/** What the player marks beside an answer on the edges, on the squares or on a
 * tiling's faces, each a hint's target past the edges. */
export interface Beside {
  /** What each is marked, 0 for none. */
  held(b: FillBoard): ArrayLike<number>;
  /** The point a step names one by, and the one a point names, `-1` where it
   * is an edge's. */
  point(b: FillBoard, i: number): Point;
  index(b: FillBoard, p: Point): number;
  readonly noun: string;
  /** The edit's field that marks them. */
  readonly field: string;
  /** The edit that marks them, `pairs` each one and its value, where that is
   * more than {@link field} holding them. */
  edit?(b: FillBoard, pairs: readonly number[]): Edit;
  /** Whether the values `grid` already show that `i` holds the primary value,
   * marked or not; where absent, they never do. */
  shows?(module: FillModule, b: FillBoard, grid: ArrayLike<number>, i: number): boolean;
}

/** How a ladder's run reads what an owner keeps. */
export interface LadderState {
  /** Writes what the player's marks bound, before the values are seeded. */
  bound?(marks: CellMarks): void;
  /** Narrows the candidates once the values are seeded. */
  narrow?(cands: CellMarks["cands"]): void;
}

/** How an owner's field is written in a save and read back (`played.ts`). Its
 * layers' names share the board's, and are held by saves as they are. */
export interface SlotPlayed<S> {
  write(dealt: S, now: S): Played;
  read(dealt: S, layer: (name: string) => readonly number[]): S;
}

/** The same of a field that is one layer of a value a place. */
export const layerPlayed = <T extends Uint8Array | Int32Array>(
  name: string,
): SlotPlayed<T> => ({
  write: (dealt, now) => ({ [name]: changesOf(dealt, now) }),
  read: (dealt, layer) => withChanges(dealt, layer(name)),
});

/** What a mode or an extra keeps on a board. */
export interface BoardPart<S extends object = object> {
  /** The mode's name (`modes.ts`), or the extra's. */
  readonly name: string;
  claims(module: FillModule): boolean;

  /** A fresh board's own field. */
  fresh(module: FillModule, sp: GridSpace, board: FillBoard): S;
  /** What the player did to it, as a save holds it. */
  readonly played: SlotPlayed<S>;
  /** The field as dealt, where the player's marks are in it. */
  asDealt?(state: S): S;

  /** The owner's own fields of an edit, each a list of pairs. */
  readonly fields?: readonly string[];
  /** The owner's field after `edit`, whose values `board` already holds. */
  apply?(module: FillModule, state: S, edit: Edit, board: FillBoard): S;
  /** The owner's kinds of mark; a mode's of a kind every board has replaces
   * it. */
  readonly marks?: readonly MarkRecord[];
  /** Readies a ladder's run, writing into `values` what is certain. */
  ladder?(module: FillModule, board: FillBoard, values: Int16Array): LadderState;
  /** The board as a hint's walk reads it, where the owner's marks say what a
   * clue would: each right one, which every mark is by the time a hint is given,
   * among the clues. Nothing else reads it. */
  hinted?(module: FillModule, board: FillBoard): FillBoard;
  /** What filling the board with `answer` changes in the owner's marks. */
  unfill?(module: FillModule, board: FillBoard, answer: Int16Array): Edit;
  /** The owner's marks beside an answer on the edges, `null` where the board
   * has none. */
  beside?(module: FillModule): Beside | null;
}

/** A move of an extra's own, which writes its part of the board. */
export interface OwnMove<M extends object = object> {
  /** Whether `move` has its shape, as a save holds it. */
  shaped(move: unknown): move is M;
  /** The board after it. One the engine did not build throws. */
  apply(board: FillBoard, move: M): FillBoard;
  /** The move with each line it names taken to where `line` says it is, between
   * the board and a view of it; without this it names the board's lines
   * wherever it is made (`view.ts`). */
  across?(move: M, line: (l: number) => number): M;
}

/** What an extra keeps on a board. */
export interface ExtraPart<S extends object = object, M extends object = object>
  extends BoardPart<S> {
  /** Its own move, where no edit writes its part. */
  readonly move?: OwnMove<M>;
  /** How a hint's step asks for its mark across a side, where a firing may
   * cite one the player has not made. */
  asks?(module: FillModule): AskedSides;
  /** The field as a view of the board drawn in the order `lines` holds it,
   * `null` where a view has none. Without this a view has the board's. */
  viewed?(state: S, lines: Int32Array): S | null;
  /** The values its marks leave each square of an answer on the edges, a mask
   * of them, which the rules read and a finished board has to hold. */
  allows?(module: FillModule, state: S): (c: number) => number;
}

/** How an extra has the values of a board read, where the player's marks do
 * not all mean what they are drawn as. It keeps nothing on the board. */
export interface ExtraReading {
  claims(module: FillModule): boolean;
  /** The board's values as the player means them, which the rules, the live
   * errors, the ladder and the answer check read. */
  meant(module: FillModule, board: FillBoard): Int16Array;
}

export interface BoardState<S extends object = object> extends BoardPart<S> {
  /** The board with its values read off the field, on one whose values are
   * nothing else: a save then holds none. */
  valued?(board: FillBoard): FillBoard;
  /** Whether an element its domain leaves `only` value is held from the
   * start; every such is, without this. */
  holds?(
    module: FillModule,
    sp: GridSpace,
    dealt: Clues,
    c: number,
    only: number,
  ): boolean;
  /** The clue kind a cell is dealt holding, beside `play.dealt`. */
  given?(module: FillModule): ClueKind | null;

  /** The elements a value set at `c` is written to, where not `c` alone. */
  writes?(module: FillModule, board: FillBoard, c: number): readonly number[];
  /** What the board makes of itself after a move from `before`, or as it
   * loads, `before` then `after`. */
  settle?(module: LadderedFillModule, before: FillBoard, after: FillBoard): FillBoard;

  /** The board's answers, up to two, where its mode finds them and no ladder
   * does. */
  answers?(module: FillModule, board: FillBoard): Answer<Int16Array>;
  /** Whether the deductions a player has at tier `cap` finish the board as it
   * was dealt, where its mode grades it and no ladder does. */
  finishes?(module: FillModule, board: FillBoard, cap: number): boolean;
  /** The values the answer check reads, where not the board's. */
  judged?(module: FillModule, board: FillBoard): Int16Array;
  /** The values the rules and the live errors read. */
  ruled?(module: FillModule, board: FillBoard): Int16Array;
  /** What each element may still hold, where the rules read it. */
  cands?(module: FillModule, board: FillBoard): ArrayLike<number>;
  /** The whole edit that fills the board with `answer`. */
  fill?(module: FillModule, board: FillBoard, answer: Int16Array): Edit;
  /** The values a finished run decides, or `null` while it has not. */
  decided?(
    module: FillModule,
    board: FillBoard,
    cands: CellMarks["cands"],
  ): Int16Array | null;

  /** The squares each clue bears on that no clue kind at a cell says, which
   * the search fills nearest first. */
  clueCells?(sp: GridSpace): readonly (readonly number[])[];
  /** Whether the board's space has no units, so a deal reads none. */
  readonly noUnits?: true;
  /** Whether the desc's clues are read without a grid of squares. */
  readonly noSquares?: true;
  /** Whether the rules cannot be asked of an open position. */
  readonly openThrows?: true;
}
