/**
 * An extra's input on a board of numbers (`numbers/numbers.ts`), whose cells
 * are selected and typed into: what it takes of a press or a key before the
 * cells do, and of a value typed. Every part of such an input answers with a
 * move, an update of the `Ui`, `null` where it takes the button and nothing
 * happens, or {@link PASS}.
 */

import type { UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import type { NoteTakingUi } from "../mechanics/note-taking-cell.ts";
import type { FillBoard } from "./board.ts";
import type { FillMove } from "./notes.ts";
import type { FillUi } from "./play.ts";

/** What a step of the input answers where the button is not its own, so the
 * next takes it. */
export const PASS = "pass";

export type TypedAnswer = FillMove | UiUpdate | null | typeof PASS;

/** A press or a key on the board as drawn, so on one in an order its view
 * (`view.ts`). */
export interface TypedPress {
  readonly b: FillBoard;
  readonly ui: FillUi;
  readonly p: Point;
  /** As it came, its modifiers on it. */
  readonly raw: number;
  /** Less its modifiers. */
  readonly button: number;
  /** How far in from the canvas's top and left the first cell lies, and from
   * one cell to the next. */
  readonly origin: number;
  readonly pitch: number;
  /** The cell under the pointer. */
  at(): Point | null;
  /** Says that the press moved the selection to the cell under it. */
  selected(): void;
}

/** Value `n` typed with the cursor on cell `c`, 0 a clear. */
export interface TypedEntry {
  readonly b: FillBoard;
  readonly ui: FillUi;
  readonly c: number;
  readonly n: number;
  /** Whether a cell may hold it. */
  holds(cell: number): boolean;
}

export interface TypedExtra {
  interpret?(press: TypedPress): TypedAnswer;
  /** What an arrow does to it, the cursor having moved or not. */
  cursorMoved?(b: FillBoard, ui: FillUi, moved: boolean): void;
  /** What it makes of a value typed, before the cursor's cell takes it. */
  typed?(entry: TypedEntry): TypedAnswer;
}

/** The note-taking cell's view of `ui`. A board without notes is never in
 * pencil mode and keeps no such field (`FillUi.pencilMode`), so its view
 * reads the mode as off and drops a write to it. */
export function noteTaking(ui: FillUi): NoteTakingUi {
  if (ui.pencilMode !== undefined) return ui as FillUi & NoteTakingUi;
  return {
    cursor: ui.cursor,
    get pencilMode() {
      return false;
    },
    set pencilMode(_on) {},
    get cursorFromKeyboard() {
      return ui.cursorFromKeyboard ?? false;
    },
    set cursorFromKeyboard(on) {
      ui.cursorFromKeyboard = on;
    },
  };
}

/** Shows a cursor hidden until now, so that what a key does from it is seen:
 * whether it was hidden, and the key does nothing more. */
export function showsCursor(ui: FillUi): boolean {
  if (ui.cursor.visible) return false;
  ui.cursor.visible = true;
  ui.cursorFromKeyboard = true;
  return true;
}
