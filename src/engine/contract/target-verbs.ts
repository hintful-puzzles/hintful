/**
 * The shape of a game's input as targets and verbs, which `Game.targetVerbs`
 * and a hint's {@link import("./game.ts").TargetPlay} declare. What runs it is
 * `engine/input/target-verb.ts`.
 */

import type { UiUpdate } from "./game.ts";
import type { Point } from "./types.ts";

/** A key, beyond Enter or Space, that applies a verb at the cursor: the codes
 * that reach it (a letter's two cases, say) and the name the Controls paragraph
 * gives it. */
export interface VerbKey {
  readonly codes: readonly number[];
  readonly name: string;
}

/** One thing a button does to a target. */
export interface TargetVerb<State, Ui, Target, Move> {
  /** What the verb does, as the Controls paragraph completes "Click a square
   * to …": `"place or remove a light"`. */
  readonly does: string;
  /** Further keys that apply this verb at the cursor. */
  readonly keys?: readonly VerbKey[];
  /**
   * The move this verb makes at `target`, `UI_UPDATE` where it changes only
   * what the player sees (Black Box re-flashing a laser already fired), or
   * `null` where it means nothing there (a clue square, a light on a dot).
   * `ui` is the player's own: a preference that swaps the buttons (Slant), or
   * a tally the move keeps beside the board (Mines' deaths).
   */
  apply(state: State, target: Target, ui: Ui): Move | UiUpdate | null;
}

/**
 * Where the player aims. `pointerTarget` and `cursorTarget` must agree on what
 * a target is, since the guard compares a press on one with a select on the
 * other.
 */
export interface TargetGeometry<State, Ui, DrawState, Target> {
  /** What a target is called in the Controls paragraph: `"square"`. */
  readonly noun: string;
  /** The target a press at `p` addresses, or `null` for none. `ui` is there for
   * a view the player can scroll: Net's wrapping grid, drawn from an origin. */
  pointerTarget(state: State, ds: DrawState, p: Point, ui: Ui): Target | null;
  /** A point a press addresses `target` from: its inverse, which a hint's
   * gesture aims at (`verbGesture`). The middle of it, so it reads as the
   * place a player would tap. */
  pointAt(state: State, ds: DrawState, target: Target, ui: Ui): Point;
  /** The target the cursor addresses, or `null` where it rests on none. */
  cursorTarget(state: State, ui: Ui): Target | null;
  /** Put the cursor on `target`, without showing it. */
  parkCursor(ui: Ui, target: Target): void;
  /** Move the cursor for an arrow key; `true` when anything changed. */
  moveCursor(state: State, ui: Ui, button: number): boolean;
}

/** A button, by the verb slot it applies. */
export type VerbButton = "primary" | "secondary";

/**
 * **A drag repeats the press.** The press does what a click does; each further
 * target the pointer passes over that holds what the pressed one held gets the
 * same verb, so a drag paints one result and never toggles its way along a
 * row. A game declares it by saying what a target holds; the model owns the
 * rest, and the midend makes the whole drag one step of Undo.
 *
 * Not for a verb that is a move and not a mark (a rotation, a slide), which
 * leaves `buttons` without that button, or declares no sweep at all.
 */
export interface Sweep<State, DrawState, Target> {
  /** What `target` holds, as a value `===` compares: the drag carries on to
   * the targets whose value is the pressed one's before its press. */
  holds(state: State, target: Target): string | number;
  /** The buttons whose verb a drag repeats; both, where absent. */
  readonly buttons?: readonly VerbButton[];
  /** Whether a drag begun on `first` carries on to `next`; to any target,
   * where absent. Tracks' drag from an edge takes edges and no square. */
  reaches?(state: State, first: Target, next: Target): boolean;
  /** How near `geometry.pointAt(target)` the pointer has to pass, in pixels,
   * for the drag to take `target`; anywhere in its catchment, where absent.
   * An edge's catchment meets its neighbors' at every corner, so a drag
   * along a line of edges takes each one near its middle only. */
  within?(ds: DrawState, state: State, target: Target): number;
  /** The point `within` measures from, where it is not `pointAt`: an edge's
   * true middle. `pointAt` of an edge is often a point inside one of its
   * squares, where a press is unambiguous, and a reach measured from there
   * comes close enough to the square's middle that a drag through the middles
   * of a row would take the edges beside it. */
  middle?(ds: DrawState, state: State, target: Target): Point;
  /** The Controls paragraph's sentence about the drag, where the default
   * ("Keep the button down and drag …") would not describe it. */
  readonly says?: string;
}

/** What `target-verb.ts`'s `rulingOut` sets on a verb. */
export const RULING_OUT: unique symbol = Symbol("rulingOut");

/** A verb that says a target holds nothing: see `rulingOut`. */
export interface RulingOutVerb<State, Ui, Target, Move>
  extends TargetVerb<State, Ui, Target, Move> {
  readonly [RULING_OUT]: true;
}

/** Arrow keys that each make the left button's verb at a target the position
 * gives, for a game whose keys move a piece: its `Ui` holds no cursor, the
 * select keys do nothing, and `Game.input.keysActAt` says where the piece is.
 * Only for a game whose one verb is the left button's. */
export interface ArrowKeys<State, Target> {
  /** What an arrow does, as the Controls paragraph completes "With the
   * keyboard, the arrow keys …". */
  readonly does: string;
  /** The target arrow `button` presses, or `null` for none. */
  target(state: State, button: number): Target | null;
}

/**
 * How a pointer reaches what a key-only verb does, since every action is
 * reachable by the pointer alone as well as the keyboard (`engine-input`, "A game
 * reads one pointer with two buttons"). A verb without one does not typecheck.
 *
 * - `repeat`: the button pressed on the target `times` times (a half turn is
 *   two quarter turns).
 * - `cycle`: the button's cycle passes through the verb's result, so pressing
 *   it until the target shows that result makes the same move (an erase key).
 * - `notes`: in notes mode, the button pressed on the target — at `where` on
 *   it, when the game reads where the press lands (Net's lock is the middle of
 *   the square; its sides take notes).
 *
 * The Controls paragraph says each route, and `target-verb.test.ts` holds it to
 * what the key does.
 */
export type PointerRoute =
  | { readonly kind: "repeat"; readonly button: VerbButton; readonly times: number }
  | { readonly kind: "cycle"; readonly button: VerbButton }
  | { readonly kind: "notes"; readonly button: VerbButton; readonly where?: string };

/** A verb no button applies directly: its keys, and the pointer's route. */
export interface KeyOnlyVerb<State, Ui, Target, Move>
  extends TargetVerb<State, Ui, Target, Move> {
  readonly keys: readonly VerbKey[];
  readonly pointer: PointerRoute;
  /** The target its keys act on, where that is not the cursor's own: the face
   * beside a tiling's cursor edge. */
  at?(state: State, ui: Ui): Target | null;
}

/** How the key of a value looks, where the value is a color and no character
 * (`KeyLabel`). */
export interface ValueFace {
  readonly swatch?: number;
  readonly symbol?: number;
}

/**
 * The values a target takes one of, for a game where a click on it is no
 * answer: which color, which piece. The player selects the target and then
 * gives it a value, as a square is selected and typed into in every game of
 * numbers, and never picks a value first and then clicks targets.
 *
 * A game declares the values, builds its verbs with `selecting`, and the model
 * owns the rest: the press that selects, the keys, the on-screen keypad, when
 * the selection goes away, the hint's taps and keys, and the Controls
 * paragraph's words.
 */
export interface TargetValues<State, Ui, Target, Move> {
  /** How many there are, numbered from 1, each with the key of `digitKeyCode`. */
  readonly count: number;
  /** What giving one does, as the Controls paragraph completes "press a key to
   * …": `"paint it in that key's color"`. */
  readonly does: string;
  face?(value: number): ValueFace;
  /** The move that gives `target` the value, 0 to empty it, or `null` where it
   * has it already or takes none. */
  apply(state: State, target: Target, value: number, ui: Ui): Move | null;
}

/** A game's whole target-verb input: its geometry and the verbs by button. */
export interface TargetVerbs<State, Ui, DrawState, Target, Move> {
  readonly geometry: TargetGeometry<State, Ui, DrawState, Target>;
  /** What a drag on from a press repeats; nothing, where absent. */
  readonly sweep?: Sweep<State, DrawState, Target>;
  /** The left button, and Enter at the cursor. Never a ruling-out verb. */
  readonly primary: TargetVerb<State, Ui, Target, Move> & {
    readonly [RULING_OUT]?: never;
  };
  /** The right button, and Space at the cursor. A game without one takes
   * Space as a second Enter. Where it rules a target out, it is declared
   * with `rulingOut`. */
  readonly secondary?: TargetVerb<State, Ui, Target, Move>;
  /** Verbs no button applies directly, each with its keys and the pointer's
   * route to the same move: Net's half turn, or an erase key whose result the
   * buttons reach by cycling. */
  readonly keyOnly?: readonly KeyOnlyVerb<State, Ui, Target, Move>[];
  /** The values a key gives the selected target. The left button selects, so
   * `primary` is `selecting`'s. */
  readonly values?: TargetValues<State, Ui, Target, Move>;
  /** The Controls paragraph's sentence about a drag the game's own arm makes,
   * after the `sweep`'s where it declares one. */
  readonly drags?: string;
  /** What the arrows do in place of moving a cursor. */
  readonly arrows?: ArrowKeys<State, Target>;
}
