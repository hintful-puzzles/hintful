/**
 * What a fill mode is: one kind of board, with its own input and, where it is
 * not the grid's, its own picture and hint. A mode is one record, in its own
 * directory, and `modes.ts` lists them; `game.ts` asks the one that claims a
 * board for everything that differs between kinds of board, and names none.
 */

import type { Game, GamePref, GesturePlay } from "../contract/game.ts";
import type { AnswerReading } from "./answer.ts";
import type { FillBoard } from "./board.ts";
import type { BornModule, FillGame } from "./game.ts";
import type { FillParams } from "./game-id.ts";
import { kindsAt } from "./game-id.ts";
import type { FillHint, FillHintHooks, ModeHint } from "./hint.ts";
import type { ModeName } from "./mode-keys.ts";
import type { FillMove } from "./notes.ts";
import type { NumberInput } from "./numbers/numbers.ts";
import type { FillUi } from "./play.ts";
import type { FillDrawState, FillLook, FillRender, GridRender } from "./render.ts";

/** What `fillGame` hands the mode that builds a board of module `M`. */
export interface ModeContext<M extends BornModule = BornModule> {
  readonly id: string;
  readonly module: M;
  readonly look: FillLook;
  readonly reading: AnswerReading;
  /** The hint of the ladder alone, which a board with no walk of its own
   * gives, and whose tracking a gesture may read. */
  readonly ladderHint: FillHintHooks;
  /** A grid render as the game draws it: under the row being written, on a
   * board probed by rows. A mode drawn on the grid builds its input against
   * what this returns. */
  decorate(grid: GridRender): GridRender;
}

type FillGameOf = Game<
  FillParams,
  FillBoard,
  FillMove,
  FillUi,
  FillDrawState,
  unknown,
  unknown,
  string
>;

/** The hooks of the game contract that are a mode's input, spread into the
 * game. */
export type ModeInputs = Pick<
  FillGameOf,
  "interpretMove" | "statusParts" | "uiCodec" | "hover"
> & {
  readonly input?: FillGameOf["input"];
  readonly targetVerbs?: FillGameOf["targetVerbs"];
};

/** A mode, built for one game. */
export interface ModeBoard {
  readonly render: FillRender;
  /** {@link render}, where the mode draws on the shared grid. */
  readonly grid?: GridRender;
  readonly inputs: ModeInputs;
  /** The preferences that are the mode's own, offered before every board's
   * (`prefs.ts`). */
  readonly prefs?: readonly GamePref<FillUi>[];
  /** A new `Ui` before {@link start}, where it is not {@link newFillUi}. */
  newUi?(): FillUi;
  /** Puts what the mode keeps in a new `Ui` of `b`, and takes out what it
   * keeps none of. */
  start?(ui: FillUi, b: FillBoard): void;
  /** What a change of board ends of the mode's own, beside what it ends on
   * every board (`ui-changed.ts`); `won` whether the change finished it. */
  changed?(ui: FillUi, won: () => boolean): void;
  /** The mode's whole `changedState`, in place of every board's. */
  changedState?(ui: FillUi, old: FillBoard | null, b: FillBoard): void;
  /** The gesture that makes a hint's step. */
  gesture: GesturePlay<FillBoard, FillMove, FillUi, FillDrawState, FillHint>["gesture"];
  /** The mode's own hint, in place of the ladder's or the notes' walk. */
  readonly hint?: Omit<NonNullable<FillGame["hint"]>, "marks" | "play">;
  revealOne?(b: FillBoard, solved: FillBoard): FillMove | null;
  animLength?(a: FillBoard, b: FillBoard): number;
  /** The board's text copy, where it is not the grid's (`text-copy.ts`). */
  textCopy?(b: FillBoard): string | null;
  /** Whether the board has no text copy, its pieces being no characters. */
  readonly noTextCopy?: true;
  /** Whether a rule's callout marks a square by its index, as the mode's hint
   * does, rather than by what the game's sorts are drawn as. */
  readonly calloutsByIndex?: true;
  /** Whether the status line counts the numbers of the clue kinds `numbered`
   * not yet done with, where that is not whether any of them is at a cell. */
  countsNumbers?(numbered: readonly string[]): boolean;
  readonly keysActAt?: NonNullable<FillGameOf["input"]>["keysActAt"];
  /** Where typing goes along a list's sites, and the clues the player marks
   * done: a typed board's (`numbers.ts`). */
  readonly along?: NumberInput<FillDrawState>["along"];
  readonly done?: NumberInput<FillDrawState>["done"];
}

/** A fill mode, `M` the module of a board it claims: {@link FillMode.claims}
 * finds the mode's own key there, so what it builds reads the key and asks
 * nothing. */
export interface FillMode<M extends BornModule = BornModule> {
  readonly name: ModeName;
  /** Whether a board of this compiled module is the mode's. Read in the
   * order of `FILL_MODES`, the first that says so taking the board. */
  claims(module: BornModule): module is M;
  /** What the mode's board changes in the walk of the ladder, which is made
   * before the mode is built. */
  readonly ladderHint?: ModeHint;
  build(cx: ModeContext<M>): ModeBoard;
}

/** Whether `module` has a clue kind of `numbered` at its cells. */
export const numberedAtCells = (
  module: BornModule,
  numbered: readonly string[],
): boolean => numbered.some((k) => module.clueCells?.[k] !== undefined);

/** Whether `module` has a clue kind at its tiling's faces. */
export const numberedAtFaces = (deal: BornModule["deal"]): boolean =>
  deal.tiling !== undefined && kindsAt("faces", deal).length > 0;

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
