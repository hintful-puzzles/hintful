/**
 * What a fill mode is: one kind of board, with its own input and, where it is
 * not the grid's, its own picture and hint. A mode is one record, in its own
 * directory, and `modes.ts` lists them; `game.ts` asks the one that claims a
 * board for everything that differs between kinds of board, and names none.
 */

import type { Game, GamePref, GesturePlay } from "../contract/game.ts";
import type { AnswerReading } from "./answer.ts";
import type { Clues, FillBoard } from "./board.ts";
import type { BornModule, FillGame } from "./game.ts";
import type { FillParams } from "./game-id.ts";
import { kindsAt } from "./game-id.ts";
import type { FillHint, FillHintHooks } from "./hint.ts";
import type { FillMove } from "./notes.ts";
import type { NumberInput } from "./numbers/numbers.ts";
import type { FillUi } from "./play.ts";
import type { FillDrawState, FillLook, FillRender } from "./render.ts";

/** What `fillGame` hands the mode that builds a board. */
export interface ModeContext<C extends Clues<C> & object> {
  readonly id: string;
  readonly module: BornModule<C>;
  readonly look: FillLook<C>;
  readonly reading: AnswerReading<C>;
  /** The hint of the ladder alone, which a board with no walk of its own
   * gives, and whose tracking a gesture may read. */
  readonly ladderHint: FillHintHooks<C>;
  /** A grid render as the game draws it: under the row being written, on a
   * board probed by rows. A mode drawn on the grid builds its input against
   * what this returns. */
  decorate(grid: FillRender<C>): FillRender<C>;
}

type FillGameOf<C> = Game<
  FillParams,
  FillBoard<C>,
  FillMove,
  FillUi,
  FillDrawState,
  unknown,
  unknown,
  string
>;

/** The hooks of the game contract that are a mode's input, spread into the
 * game. */
export type ModeInputs<C> = Pick<
  FillGameOf<C>,
  "interpretMove" | "input" | "statusbarText" | "uiCodec" | "hover"
> & {
  readonly targetVerbs?: FillGameOf<C>["targetVerbs"];
};

/** A mode, built for one game. */
export interface ModeBoard<C extends Clues<C> & object> {
  readonly render: FillRender<C>;
  readonly inputs: ModeInputs<C>;
  /** The preferences that are the mode's own, offered before every board's
   * (`prefs.ts`). */
  readonly prefs?: readonly GamePref<FillUi>[];
  /** A new `Ui` before {@link start}, where it is not {@link newFillUi}. */
  newUi?(): FillUi;
  /** Puts what the mode keeps in a new `Ui` of `b`, and takes out what it
   * keeps none of. */
  start?(ui: FillUi, b: FillBoard<C>): void;
  /** What a change of board ends of the mode's own, beside what it ends on
   * every board (`changed.ts`). */
  changed?(ui: FillUi): void;
  /** The mode's whole `changedState`, in place of every board's. */
  changedState?(ui: FillUi, old: FillBoard<C> | null, b: FillBoard<C>): void;
  /** The gesture that makes a hint's step. */
  gesture: GesturePlay<
    FillBoard<C>,
    FillMove,
    FillUi,
    FillDrawState,
    FillHint
  >["gesture"];
  /** The mode's own hint, in place of the ladder's or the notes' walk. */
  readonly hint?: Omit<NonNullable<FillGame<C>["hint"]>, "marks" | "play">;
  revealOne?(b: FillBoard<C>, solved: FillBoard<C>): FillMove | null;
  animLength?(a: FillBoard<C>, b: FillBoard<C>): number;
  /** Whether the board has no text copy, its pieces being no characters. */
  readonly noTextCopy?: true;
  /** Whether a rule's callout marks a square by its index, as the mode's hint
   * does, rather than by what the game's sorts are drawn as. */
  readonly calloutsByIndex?: true;
  /** Whether the status line counts the numbers of the clue kinds `numbered`
   * not yet done with, where that is not whether any of them is at a cell. */
  countsNumbers?(numbered: readonly string[]): boolean;
  readonly keysActAt?: NonNullable<FillGameOf<C>["input"]>["keysActAt"];
  /** Where typing goes along a list's sites, and the clues the player marks
   * done: a typed board's (`numbers.ts`). */
  readonly along?: NumberInput<C, FillDrawState>["along"];
  readonly done?: NumberInput<C, FillDrawState>["done"];
}

/** A fill mode. */
export interface FillMode {
  readonly name: string;
  /** Whether a board of this compiled module is the mode's. Read in the
   * order of `FILL_MODES`, the first that says so taking the board. */
  claims<C extends Clues<C> & object>(module: BornModule<C>): boolean;
  build<C extends Clues<C> & object>(cx: ModeContext<C>): ModeBoard<C>;
}

/** Whether `module` has a clue kind of `numbered` at its cells. */
export const numberedAtCells = <C extends Clues<C> & object>(
  module: BornModule<C>,
  numbered: readonly string[],
): boolean => numbered.some((k) => module.clueCells?.[k] !== undefined);

/** Whether `module` has a clue kind at its tiling's faces. */
export const numberedAtFaces = (deal: BornModule<object>["deal"]): boolean =>
  deal?.tiling !== undefined && kindsAt("faces", deal).length > 0;

/** A new `Ui`'s cursor and drag on an answer on the edges, for a mode that
 * takes the edges' own cursor and keeps no drag of buttons. */
export function withoutDrag(ui: FillUi): void {
  delete ui.drag;
}

/** A board of buttons makes edits alone. */
export function editOf<M extends FillMove>(
  id: string,
  move: M,
): Exclude<M, { type: unknown }> {
  if ("type" in move) throw new Error(`${id}: no gesture for ${JSON.stringify(move)}`);
  return move as Exclude<M, { type: unknown }>;
}
