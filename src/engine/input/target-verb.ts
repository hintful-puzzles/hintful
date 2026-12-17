/**
 * The target-verb input model: the player aims at a target — a square, an
 * edge, a gutter cell — and each button applies a verb there. The left button
 * and Enter at the cursor apply one verb, the right button and Space another,
 * and further verbs are reached by their own keys.
 *
 * WHAT LIVES HERE is what the games that play this way had each written for
 * themselves and could not legitimately answer differently: that a press parks
 * the hidden cursor on what it pressed, so the keyboard carries on from there;
 * that the first select on a hidden cursor only shows it; that Enter does what a
 * left-click does and Space what a right-click does; and the Controls paragraph
 * that says so, which the help renders from the same declaration
 * (`vite-plugins/controls.ts`), so the page cannot describe a key the game does
 * not bind.
 *
 * WHAT DOES NOT live here is the puzzle. The game supplies its target geometry
 * and each verb as a function returning its own `Move`: Light Up's bulb toggle,
 * Range's three-state cycle and Singles' "either key clears" are the games'
 * answers, and none of them is a flag. A game with input beyond the verbs —
 * Unruly's digits, Range's dotting Shift-arrows, Singles' click outside the grid
 * — handles those arms in its own `interpretMove` before handing the rest here.
 *
 * `target-verb.test.ts` holds a declaration to the behavior: for every game
 * declaring `Game.targetVerbs`, Enter at every cursor position leaves the board
 * a left-click leaves at `pointAt` of the cursor's target, and Space the board
 * of its declared pointer verb.
 */

import { fromCoord } from "../board/geometry.ts";
import {
  type Game,
  type HintStep,
  type HintTrackVerdict,
  UI_UPDATE,
  type UiUpdate,
} from "../contract/game.ts";
import type { Point, Size } from "../contract/types.ts";
import { click, key, type PointerAction } from "./hint-gesture.ts";
import {
  BACKSPACE,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  DELETE,
  type GridCursor,
  isCursorMove,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  LEFT_RELEASE,
  moveCursor,
  numpadDirection,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
  shearedHexStep,
  stripModifiers,
} from "./pointer.ts";

/** A key, beyond Enter or Space, that applies a verb at the cursor: the codes
 * that reach it (a letter's two cases, say) and the name the Controls paragraph
 * gives it. */
export interface VerbKey {
  readonly codes: readonly number[];
  readonly name: string;
}

/** A letter's key, `"T"`, reached in either case. */
export function letterKey(letter: string): VerbKey {
  const upper = letter.toUpperCase();
  return {
    codes: [upper.charCodeAt(0), upper.toLowerCase().charCodeAt(0)],
    name: upper,
  };
}

/** A punctuation mark's key, its name quoted so that a mark a Controls
 * paragraph's markdown would read, a backslash, shows as typed. */
export function symbolKey(symbol: string): VerbKey {
  return { codes: [symbol.charCodeAt(0)], name: `\`${symbol}\`` };
}

/** A digit's key, on the main row or the numpad: the model strips the numpad's
 * modifier before it matches a key, as `digitOf` does. */
export function digitKey(digit: number): VerbKey {
  return { codes: [String(digit).charCodeAt(0)], name: String(digit) };
}

/** The keys that empty a target. */
export const ERASE_KEYS: readonly VerbKey[] = [
  { codes: [BACKSPACE], name: "Backspace" },
  { codes: [DELETE], name: "Delete" },
];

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

/** What {@link rulingOut} sets on a verb. */
const RULING_OUT: unique symbol = Symbol("rulingOut");

/** A verb that says a target holds nothing: see {@link rulingOut}. */
export interface RulingOutVerb<State, Ui, Target, Move>
  extends TargetVerb<State, Ui, Target, Move> {
  readonly [RULING_OUT]: true;
}

/**
 * `verb`, declared as the one that rules a target out: a cross, water,
 * grass, a faint line, "unused" — whatever mark says "nothing goes here",
 * with the game's own words and its own mark, or a cycle whose first press
 * makes that mark. Only `secondary` takes it, so the left button places what
 * the puzzle is about and the right button rules it out in every game, and
 * {@link isRulingOut} finds every game that has one.
 */
export function rulingOut<S, U, T, M>(
  verb: TargetVerb<S, U, T, M>,
): RulingOutVerb<S, U, T, M> {
  return { ...verb, [RULING_OUT]: true };
}

/** Whether `verb` was declared with {@link rulingOut}. */
export function isRulingOut(verb?: object): boolean {
  return verb !== undefined && RULING_OUT in verb;
}

/** Arrow keys that each make the left button's verb at a target the position
 * gives, for a game whose keys move a piece: its `Ui` holds no cursor, the
 * select keys do nothing, and `Game.keysActAt` says where the piece is. Only
 * for a game whose one verb is the left button's. */
export interface ArrowKeys<State, Target> {
  /** What an arrow does, as the Controls paragraph completes "With the
   * keyboard, the arrow keys …". */
  readonly does: string;
  /** The target arrow `button` presses, or `null` for none. */
  target(state: State, button: number): Target | null;
}

/** A game's whole target-verb input: its geometry and the verbs by button. */
export interface TargetVerbs<State, Ui, DrawState, Target, Move> {
  readonly geometry: TargetGeometry<State, Ui, DrawState, Target>;
  /** What a drag on from a press repeats; nothing, where absent. */
  readonly sweep?: Sweep<State, DrawState, Target>;
  /** The left button, and Enter at the cursor. Never a {@link rulingOut}
   * verb. */
  readonly primary: TargetVerb<State, Ui, Target, Move> & {
    readonly [RULING_OUT]?: never;
  };
  /** The right button, and Space at the cursor. A game without one takes
   * Space as a second Enter. Where it rules a target out, it is declared
   * with {@link rulingOut}. */
  readonly secondary?: TargetVerb<State, Ui, Target, Move>;
  /** Verbs no button applies directly, each with its keys and the pointer's
   * route to the same move: Net's half turn, or an erase key whose result the
   * buttons reach by cycling. */
  readonly keyOnly?: readonly KeyOnlyVerb<State, Ui, Target, Move>[];
  /** The Controls paragraph's sentence about a drag the game's own arm makes,
   * after the `sweep`'s where it declares one. */
  readonly drags?: string;
  /** What the arrows do in place of moving a cursor. */
  readonly arrows?: ArrowKeys<State, Target>;
}

/** A button, by the verb slot it applies. */
type VerbButton = "primary" | "secondary";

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
type PointerRoute =
  | { readonly kind: "repeat"; readonly button: VerbButton; readonly times: number }
  | { readonly kind: "cycle"; readonly button: VerbButton }
  | { readonly kind: "notes"; readonly button: VerbButton; readonly where?: string };

/** A verb no button applies directly: its keys, and the pointer's route. */
export interface KeyOnlyVerb<State, Ui, Target, Move>
  extends TargetVerb<State, Ui, Target, Move> {
  readonly keys: readonly VerbKey[];
  readonly pointer: PointerRoute;
}

/** The `Ui` this model reads: only whether the cursor shows. Where the cursor
 * is belongs to the geometry — a square for most games, a dot and an edge for
 * Loopy. A game has none exactly where it declares {@link ArrowKeys}. */
export interface TargetVerbUi {
  cursor?: { visible: boolean };
}

/**
 * The common geometry: a grid of squares, `size(state)` of them, inset by
 * `border` pixels, whose target is the square `{ x, y }` and whose cursor sits
 * on one. `wrap` makes the arrows wrap at the edges, which Singles' cursor does.
 *
 * A "square" is a tile-sized catchment, not necessarily a drawn cell: Twiddle's
 * target is a block's center, so its inset grows with the block and `border`
 * reads the state. `gap` is the space between two squares, where the board
 * draws one: a press in it is on no square.
 */
export function squareGrid<
  State,
  DrawState extends { readonly tileSize: number },
>(options: {
  size: (state: State) => Size;
  border: (tileSize: number, state: State) => number;
  wrap?: boolean;
  gap?: (tileSize: number) => number;
}): TargetGeometry<State, { cursor: GridCursor }, DrawState, Point> {
  const inGrid = (s: State, x: number, y: number) => {
    const { w, h } = options.size(s);
    return x >= 0 && y >= 0 && x < w && y < h;
  };
  const pitch = (ts: number): number => ts + (options.gap?.(ts) ?? 0);
  return {
    noun: "square",
    pointerTarget(s, ds, p) {
      const ts = ds.tileSize;
      const b = options.border(ts, s);
      const x = fromCoord(p.x, pitch(ts), b);
      const y = fromCoord(p.y, pitch(ts), b);
      const inGap = p.x - b - x * pitch(ts) >= ts || p.y - b - y * pitch(ts) >= ts;
      return inGrid(s, x, y) && !inGap ? { x, y } : null;
    },
    pointAt(s, ds, t) {
      const ts = ds.tileSize;
      const b = options.border(ts, s);
      const half = Math.floor(ts / 2);
      return { x: b + t.x * pitch(ts) + half, y: b + t.y * pitch(ts) + half };
    },
    cursorTarget(s, ui) {
      const { x, y } = ui.cursor;
      return inGrid(s, x, y) ? { x, y } : null;
    },
    parkCursor(ui, t) {
      ui.cursor.x = t.x;
      ui.cursor.y = t.y;
    },
    moveCursor(s, ui, button) {
      const { w, h } = options.size(s);
      return moveCursor(ui.cursor, button, w, h, options.wrap ?? false);
    },
  };
}

/**
 * A hexagonal board held as a sheared grid ({@link shearedHexStep}): row `y`
 * is drawn `shift` pixels right, and only the cells `onBoard` are targets.
 * The cursor steps by the arrows and the number pad's eight directions, and
 * stays on the board.
 */
export function hexGrid<
  State,
  DrawState extends { readonly tileSize: number },
>(options: {
  size: (state: State) => Size;
  border: (tileSize: number, state: State) => number;
  shift: (y: number, tileSize: number, state: State) => number;
  onBoard: (state: State, x: number, y: number) => boolean;
}): TargetGeometry<State, { cursor: GridCursor }, DrawState, Point> {
  return {
    noun: "cell",
    // Undo the shear, then floor to a cell; a row off the board shears by a
    // row that is not there, and `onBoard` turns it away.
    pointerTarget(s, ds, p) {
      const ts = ds.tileSize;
      const b = options.border(ts, s);
      const y = fromCoord(p.y, ts, b);
      const x = fromCoord(p.x - options.shift(y, ts, s), ts, b);
      return options.onBoard(s, x, y) ? { x, y } : null;
    },
    pointAt(s, ds, t) {
      const ts = ds.tileSize;
      const b = options.border(ts, s);
      const half = Math.floor(ts / 2);
      return {
        x: b + options.shift(t.y, ts, s) + t.x * ts + half,
        y: b + t.y * ts + half,
      };
    },
    cursorTarget(s, ui) {
      const { x, y } = ui.cursor;
      return options.onBoard(s, x, y) ? { x, y } : null;
    },
    parkCursor(ui, t) {
      ui.cursor.x = t.x;
      ui.cursor.y = t.y;
    },
    moveCursor(s, ui, button) {
      const key = numpadDirection(button) ?? cursorDelta(stripModifiers(button));
      if (key === null) return false;
      const { w, h } = options.size(s);
      const { x: x0, y: y0, visible } = ui.cursor;
      const step = shearedHexStep(key, y0, h);
      const y = Math.max(0, Math.min(y0 + step.dy, h - 1));
      // Into the row's own span, whose ends the shear leaves ragged.
      const row = Array.from({ length: w }, (_, x) => x).filter((x) =>
        options.onBoard(s, x, y),
      );
      const x = Math.max(row[0], Math.min(x0 + step.dx, row[row.length - 1]));
      ui.cursor.visible = true;
      ui.cursor.x = x;
      ui.cursor.y = y;
      return !visible || x !== x0 || y !== y0;
    },
  };
}

type Verbs<S, U, D, T, M> = TargetVerbs<S, U, D, T, M>;

/** The verb a pointer button applies, named by its press or its release: what
 * a game's own release arm applies when a drag never left its target. */
export function buttonVerb<S, U, D, T, M>(
  v: Verbs<S, U, D, T, M>,
  button: number,
): TargetVerb<S, U, T, M> | null {
  if (button === LEFT_BUTTON || button === LEFT_RELEASE) return v.primary;
  if (button === RIGHT_BUTTON || button === RIGHT_RELEASE) return v.secondary ?? null;
  return null;
}

/** The model's press, for a game whose own arm takes the press (a drag game):
 * the cursor parks on the pressed target, hidden, so the keyboard carries on
 * from there. */
export function pressTarget<S, U extends TargetVerbUi, D, T, M>(
  v: Verbs<S, U, D, T, M>,
  ui: U,
  target: T,
): void {
  if (ui.cursor === undefined) return;
  v.geometry.parkCursor(ui, target);
  ui.cursor.visible = false;
}

// --- the sweep ----------------------------------------------------------

/** A drag in progress. Kept beside the `Ui` and not in it: it is the model's,
 * it lives from a press to its release, and a game's `Ui` is where the player
 * is and nothing else. */
interface SweepInProgress {
  /** The declaration the drag was opened on. A game may hold several (its
   * verbs, and a mark of notes mode), and a drag opened on one is never
   * carried on with another. */
  readonly verbs: unknown;
  readonly button: VerbButton;
  readonly first: unknown;
  readonly held: string | number;
  /** Whether the pressed target's own verb has been applied: at once for a
   * game that acts on the press, and when the drag reaches a second target
   * for one whose click acts on the release. */
  applied: boolean;
  /** The moves this drag has made. */
  made: number;
  /** Where the pointer last was, so a fast drag takes what it passed over. */
  last: Point;
  /** Targets passed over and not yet tried, oldest first. */
  queue: unknown[];
}

const sweeps = new WeakMap<object, SweepInProgress>();

/** How far apart, in pixels, the points a drag is sampled at between two
 * pointer events. Smaller than any catchment a drag could step over. */
const SWEEP_SAMPLE_PX = 3;

/** One target and not two: a plain record by its fields, and an object of the
 * game's own that the geometry hands out (Loopy's edges, which hold their
 * whole cyclic grid) by identity. */
function sameTarget(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

const slotOf = (button: number): VerbButton | null =>
  button === LEFT_BUTTON || button === LEFT_RELEASE
    ? "primary"
    : button === RIGHT_BUTTON || button === RIGHT_RELEASE
      ? "secondary"
      : null;

/**
 * Open a drag on `target`, pressed with `press.button` at `press.at`: for a
 * game whose own arm takes the press. `press.applied` says whether the press has already made the
 * verb's move there; where it has not (the click acts on the release), the
 * drag makes it when it reaches a second target. Ends any drag still open,
 * and opens none where the game declares no sweep for the button.
 */
export function beginSweep<S, U extends object, D, T, M>(
  verbs: Verbs<S, U, D, T, M>,
  state: S,
  ui: U,
  target: T,
  press: {
    readonly button: number;
    readonly at: Point;
    readonly applied: boolean;
  },
): void {
  const { button, at, applied } = press;
  sweeps.delete(ui);
  const slot = slotOf(button);
  const sweep = verbs.sweep;
  if (!sweep || slot === null || !verbs[slot]) return;
  if (sweep.buttons && !sweep.buttons.includes(slot)) return;
  sweeps.set(ui, {
    verbs,
    button: slot,
    first: target,
    held: sweep.holds(state, target),
    applied,
    made: applied ? 1 : 0,
    last: at,
    queue: [],
  });
}

/** End the drag, if one is open: `true` when it made a move, so a game whose
 * click acts on the release knows the release is not a click. */
export function endSweep(ui: unknown): boolean {
  const made = (sweepOf(ui)?.made ?? 0) > 0;
  if (typeof ui === "object" && ui !== null) sweeps.delete(ui);
  return made;
}

/** The drag open on `ui`, which the midend holds as a value of any type. */
const sweepOf = (ui: unknown): SweepInProgress | null =>
  typeof ui === "object" && ui !== null ? (sweeps.get(ui) ?? null) : null;

/** Whether a drag is open on `ui`. */
export function sweepOpen(ui: unknown): boolean {
  return sweepOf(ui) !== null;
}

/** Whether the drag has passed over targets it has not tried yet: the midend
 * asks again with the same event until it has not. */
export function sweepPending(ui: unknown): boolean {
  return (sweepOf(ui)?.queue.length ?? 0) > 0;
}

/** Whether the move the drag just made carries on from an earlier one of the
 * same drag, which the midend undoes with it. */
export function sweepContinues(ui: unknown): boolean {
  return (sweepOf(ui)?.made ?? 0) > 1;
}

/**
 * The drag's next move as the pointer reaches `p`, or `null` when it passed
 * over nothing the drag takes. One move a call: what else it passed over
 * waits in the queue ({@link sweepPending}).
 */
export function sweepTo<S, U extends object, D, T, M>(
  verbs: Verbs<S, U, D, T, M>,
  state: S,
  ui: U,
  ds: D,
  p: Point,
): M | null {
  const sw = sweeps.get(ui);
  const sweep = verbs.sweep;
  if (!sw || !sweep || sw.verbs !== verbs) return null;
  const verb = verbs[sw.button];
  if (!verb) return null;
  const { geometry } = verbs;
  const first = sw.first as T;

  // Every target between the last pointer position and this one.
  const dx = p.x - sw.last.x;
  const dy = p.y - sw.last.y;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / SWEEP_SAMPLE_PX));
  for (let i = 1; i <= steps; i++) {
    const q = { x: sw.last.x + (dx * i) / steps, y: sw.last.y + (dy * i) / steps };
    const t = geometry.pointerTarget(state, ds, q, ui);
    if (t === null) continue;
    const reach = sweep.within?.(ds, state, t);
    if (reach !== undefined) {
      const mid = sweep.middle?.(ds, state, t) ?? geometry.pointAt(state, ds, t, ui);
      if (Math.hypot(q.x - mid.x, q.y - mid.y) > reach) continue;
    }
    if (!sameTarget(t, sw.queue.at(-1))) sw.queue.push(t);
  }
  sw.last = p;

  while (sw.queue.length > 0) {
    const t = sw.queue[0] as T;
    const takes =
      !sameTarget(t, first) &&
      (sweep.reaches?.(state, first, t) ?? true) &&
      sweep.holds(state, t) === sw.held;
    if (!takes) {
      sw.queue.shift();
      continue;
    }
    // The pressed target first, where its press did not act: `t` stays
    // queued behind it.
    const at = sw.applied ? t : first;
    if (sw.applied) sw.queue.shift();
    else sw.applied = true;
    const move = verb.apply(state, at, ui);
    if (move === null || move === UI_UPDATE) {
      if (at !== first) continue;
      // Nothing to repeat where the pressed target itself takes nothing.
      sweeps.delete(ui);
      return null;
    }
    geometry.parkCursor(ui, at);
    sw.made++;
    return move;
  }
  return null;
}

/**
 * The verbs of one mark that can be dragged, for a game whose input is not
 * target-verb: the "clue done" mark beside a grid whose cells take a keypad,
 * or the one button of a drag game the game's own drag does not use. The game
 * presses, drags and releases through {@link beginSweep}, {@link sweepTo} and
 * {@link endSweep}; this is the declaration they read.
 *
 * Not a `Game.targetVerbs`: no cursor rests on these targets and no Controls
 * paragraph is generated from them, since the keyboard reaches the mark by a
 * key of the game's own. A clue's "done" mark is the game's `doneClues`, from
 * which its page's sentence about the mark is generated
 * ({@link doneCluesMarkdown}).
 */
export function dragMarkVerbs<S, U, D, T, M>(mark: {
  /** What the targets are called. */
  noun: string;
  /** The target a press at `p` addresses, or `null` for none. */
  target(state: S, ds: D, p: Point, ui: U): T | null;
  /** The move that marks `target`, or `null` where it takes none. */
  apply(state: S, target: T, ui: U): M | null;
  /** The button that marks, or `"either"`; the left one, where absent. */
  button?: VerbButton | "either";
  /** A point a press addresses `target` from, which `sweep.within` measures
   * from; needed only with a reach. */
  pointAt?(state: S, ds: D, target: T, ui: U): Point;
  sweep: Sweep<S, D, T>;
}): Verbs<S, U, D, T, M> {
  const slot = mark.button ?? "primary";
  const buttons: VerbButton[] = slot === "either" ? ["primary", "secondary"] : [slot];
  const verb = { does: `mark the ${mark.noun}`, apply: mark.apply };
  const none = { does: "", apply: () => null };
  return {
    geometry: {
      noun: mark.noun,
      pointerTarget: mark.target,
      pointAt:
        mark.pointAt ??
        (() => {
          throw new Error(`a drag over ${mark.noun}s with a reach needs pointAt`);
        }),
      cursorTarget: () => null,
      parkCursor() {},
      moveCursor: () => false,
    },
    primary: buttons.includes("primary") ? verb : none,
    secondary: buttons.includes("secondary") ? verb : undefined,
    sweep: { ...mark.sweep, buttons },
  };
}

/** Where the help page of a game declaring `Game.doneClues` writes
 * {@link doneCluesMarkdown}, in its Controls section. */
export const DONE_CLUES_PLACEHOLDER = "{{done-clues}}";

/** What a help page says of marking a clue done, from the mark's
 * {@link dragMarkVerbs}: what is marked, with which button, and that a drag
 * repeats it. */
export function doneCluesMarkdown<S, U, D, T, M>(verbs: Verbs<S, U, D, T, M>): string {
  const noun = verbs.geometry.noun;
  const left = verbs.sweep?.buttons?.includes("primary") ?? false;
  const right = verbs.sweep?.buttons?.includes("secondary") ?? false;
  const [press, again] =
    left && right
      ? [`Click on a ${noun}, with either button,`, "click"]
      : left
        ? [`Left-click on a ${noun}`, "left-click"]
        : [`Right-click on a ${noun}`, "right-click"];
  return (
    `${press} to mark it as done (gray it out), and ${again} it again to ` +
    `unmark it.${sweepWords(verbs)}`
  );
}

/** The Controls paragraph's sentence about the drag. */
function sweepWords<S, U, D, T, M>(verbs: Verbs<S, U, D, T, M>): string {
  const own = verbs.drags === undefined ? "" : ` ${verbs.drags}`;
  const sweep = verbs.sweep;
  if (!sweep) return own;
  if (sweep.says !== undefined) return ` ${sweep.says}${own}`;
  const both = !sweep.buttons || (sweep.buttons.length === 2 && verbs.secondary);
  const which = both
    ? "Keep the button down"
    : sweep.buttons?.[0] === "primary"
      ? "Keep the left button down"
      : "Keep the right button down";
  return (
    ` ${which} and drag to do the same to every ${verbs.geometry.noun} ` +
    `you pass over that looked the same as the first.${own}`
  );
}

/** The verb a key applies at the cursor. */
function keyVerb<S, U, D, T, M>(v: Verbs<S, U, D, T, M>, button: number) {
  if (button === CURSOR_SELECT) return v.primary;
  if (button === CURSOR_SELECT2) return v.secondary ?? v.primary;
  for (const verb of [v.primary, v.secondary, ...(v.keyOnly ?? [])])
    if (verb?.keys?.some((k) => k.codes.includes(button))) return verb;
  return null;
}

/**
 * Interpret `button` through the model: a verb's move, `UI_UPDATE` when only
 * the cursor changed, or `null` when the button is not one the model binds or
 * did nothing. A game with arms of its own tries them first.
 */
export function interpretTargetVerbs<S, U extends TargetVerbUi, D, T, M>(
  verbs: Verbs<S, U, D, T, M>,
  state: S,
  ui: U,
  ds: D,
  p: Point,
  rawButton: number,
): M | UiUpdate | null {
  const button = stripModifiers(rawButton);
  const { geometry } = verbs;

  const pressed = isMouseDown(button) ? buttonVerb(verbs, button) : null;
  if (pressed) {
    const target = geometry.pointerTarget(state, ds, p, ui);
    if (target === null) return null;
    // Parking a hidden cursor changes nothing on screen, so only hiding a
    // shown one makes a press that applies nothing worth a repaint.
    const wasShown = ui.cursor?.visible === true;
    pressTarget(verbs, ui, target);
    const made = pressed.apply(state, target, ui);
    // A drag carries on from a press that marked something.
    if (made !== null && made !== UI_UPDATE)
      beginSweep(verbs, state, ui, target, { button, at: p, applied: true });
    else sweeps.delete(ui);
    return made ?? (wasShown ? UI_UPDATE : null);
  }

  if (isMouseDrag(button)) return sweepTo(verbs, state, ui, ds, p);
  if (isMouseRelease(button)) {
    sweeps.delete(ui);
    return null;
  }

  if (verbs.arrows) {
    const target = isCursorMove(button) ? verbs.arrows.target(state, button) : null;
    return target === null ? null : verbs.primary.apply(state, target, ui);
  }
  if (isCursorMove(button))
    return geometry.moveCursor(state, ui, button) ? UI_UPDATE : null;

  const keyed = keyVerb(verbs, button);
  if (keyed && ui.cursor) {
    if (!ui.cursor.visible) {
      ui.cursor.visible = true;
      return UI_UPDATE;
    }
    const target = geometry.cursorTarget(state, ui);
    return target === null ? null : keyed.apply(state, target, ui);
  }
  return null;
}

/**
 * The input of a game whose verbs are all of it: its `targetVerbs` and the
 * `interpretMove` that hands every button to them, for the `Game` literal to
 * spread. A game with arms of its own writes its `interpretMove` instead.
 */
export function playedByTargetVerbs<S, U extends TargetVerbUi, D, T, M>(
  verbs: Verbs<S, U, D, T, M>,
): {
  readonly targetVerbs: Verbs<S, U, D, T, M>;
  interpretMove(state: S, ui: U, ds: D, p: Point, button: number): M | UiUpdate | null;
} {
  return {
    targetVerbs: verbs,
    interpretMove: (state, ui, ds, p, button) =>
      interpretTargetVerbs(verbs, state, ui, ds, p, button),
  };
}

/** A board as a gesture is made on it: what a geometry places a target by. */
export interface GestureBoard<S, U, D> {
  readonly state: S;
  readonly ui: U;
  readonly ds: D;
}

/**
 * The gesture that applies a button's verb at each of `targets`, `times`
 * presses apiece: what a hint step of a target-verb game asks the pointer for
 * (`Game.hint.gesture`). A key-only verb's step asks for its route instead
 * ({@link routeGesture}).
 */
export function verbGesture<S, U, D, T, M>(
  verbs: Verbs<S, U, D, T, M>,
  { state, ds, ui }: GestureBoard<S, U, D>,
  targets: readonly T[],
  button: VerbButton = "primary",
  times = 1,
): PointerAction[] {
  const out: PointerAction[] = [];
  for (const t of targets) {
    const at = verbs.geometry.pointAt(state, ds, t, ui);
    for (let i = 0; i < times; i++) out.push(click(at, button));
  }
  return out;
}

/**
 * The clicks that make a hint step's move, one at each of `targets` in turn:
 * on each, the button (left, then right, where both do as well) whose verb
 * makes a move the hint's `keepTrack` keeps on the step, and that gets
 * furthest with it. That is the judge the midend plays
 * the gesture against, so the gesture completes the step or the hint walk
 * says why; and the moves are the verbs', so it cannot ask a button for what
 * the button does not do. A click judged to complete the step ends the
 * gesture.
 *
 * One click a target, because the midend refuses any move off the step, so a
 * target a button reaches only by cycling through a value the step does not
 * want cannot be played at all; a gesture that presses a target several times
 * over values the step accepts (Loopy's notes) is the game's own.
 *
 * A click may settle a later target too (Loopy's line, whose click rules out
 * the edges it forces), and clicking that target again would undo it, so a
 * game whose clicks carry more than their target says when one is `settled`
 * and it is skipped.
 *
 * The step is judged on a copy, since `keepTrack` may shrink it, and the
 * verbs see a copy of the `Ui`, since a verb may keep a tally there. A target no button reaches is a
 * defect in the game's hint, and throws.
 */
export function verbClicks<S, U, D, T, M, H>(
  verbs: Verbs<S, U, D, T, M>,
  rules: {
    readonly executeMove: (state: S, move: M) => S;
    readonly keepTrack: (move: M, step: HintStep<M, H>, state: S) => HintTrackVerdict;
    /** Whether `target` is already as the step wants it on `state`. */
    readonly settled?: (state: S, target: T) => boolean;
  },
  { state, ui, ds }: GestureBoard<S, U, D>,
  step: HintStep<M, H>,
  targets: readonly T[],
): PointerAction[] {
  // A copy of the step, carried from click to click as the midend's is: each
  // kept move may shrink its move and its highlights. A button is tried on a
  // copy of that, so only the kept move's shrinking carries.
  let judged: HintStep<M, H> = { ...step, move: structuredClone(step.move) };
  const scratch = structuredClone(ui);
  const out: PointerAction[] = [];
  let board = state;
  /** The button whose verb on `target` the step keeps and gets furthest
   * with, with the step as that click leaves it; `null` when neither keeps
   * it. A keep-track that allows the first press of a two-press cycle keeps
   * a click that only starts the way, so a click that completes the step
   * comes first, then one that shrinks it, then the first kept. */
  const kept = (target: T) => {
    const found = [];
    for (const button of ["primary", "secondary"] as const) {
      const move = verbs[button]?.apply(board, target, scratch) ?? null;
      if (move === null || move === UI_UPDATE) continue;
      const trial = { ...judged, move: structuredClone(judged.move) };
      const verdict = rules.keepTrack(move, trial, board);
      if (verdict === "off") continue;
      // Nothing outranks a click that completes the step.
      if (verdict === "completed") return { button, move, trial, verdict, rank: 0 };
      const shrunk = JSON.stringify(trial.move) !== JSON.stringify(judged.move);
      found.push({ button, move, trial, verdict, rank: shrunk ? 1 : 2 });
    }
    return found.reduce<(typeof found)[number] | null>(
      (best, f) => (best === null || f.rank < best.rank ? f : best),
      null,
    );
  };
  for (const [i, target] of targets.entries()) {
    if (rules.settled?.(board, target) === true) continue;
    const found = kept(target);
    // By its place in the list: a target may be a graph that does not print.
    if (found === null)
      throw new Error(
        `no button's verb keeps the step on target ${i} of ${targets.length}`,
      );
    judged = found.trial;
    board = rules.executeMove(board, found.move);
    out.push(click(verbs.geometry.pointAt(state, ds, target, ui), found.button));
    if (found.verdict === "completed") return out;
  }
  return out;
}

/** What {@link hintGesture} reads off a game. */
type Gesturing<S, U, D, M, H> = Pick<
  Game<unknown, S, M, U, D, unknown, H>,
  "id" | "hint" | "targetVerbs" | "executeMove"
>;

/**
 * How the pointer makes `step`'s move from `state`: the game's own gesture,
 * or, for a hint that names its move's targets, a click on each through the
 * game's verbs ({@link verbClicks}). What the midend plays a step by, and what
 * a guard plays it by.
 */
export function hintGesture<S, U, D, M, H>(
  game: Gesturing<S, U, D, M, H>,
  state: S,
  ui: U,
  ds: D,
  step: HintStep<M, H>,
): readonly PointerAction[] {
  const { hint } = game;
  if (hint.gesture) return hint.gesture(state, ui, ds, step.move, step);
  if (!hint.targets || !game.targetVerbs)
    throw new Error(`${game.id}: a hint names its gesture, or its targets and verbs`);
  return verbClicks(
    game.targetVerbs,
    { executeMove: game.executeMove, keepTrack: hint.keepTrack },
    { state, ui, ds },
    step,
    hint.targets(state, step.move, step),
  );
}

/**
 * The pointer's route to a key-only verb's move at each of `targets`, as its
 * declaration says it (`repeat` or `notes`). A `cycle` route has no fixed
 * press count, so a game whose hint asks for one says how many presses reach
 * the result, with {@link verbGesture}. `notes` turns notes mode on first and
 * off after, through the Marks key, unless `notesOn` says it is on already;
 * `where` places the press on the target, where the route's `where` asks.
 */
export function routeGesture<S, U, D, T, M>(
  verbs: Verbs<S, U, D, T, M>,
  verb: KeyOnlyVerb<S, U, T, M>,
  board: GestureBoard<S, U, D>,
  targets: readonly T[],
  options: { notesOn?: boolean; where?: (at: Point) => Point } = {},
): PointerAction[] {
  const { state, ds, ui } = board;
  const route = verb.pointer;
  switch (route.kind) {
    case "repeat":
      return verbGesture(verbs, board, targets, route.button, route.times);
    case "cycle":
      throw new Error(`a cycle route has no fixed press count (${verb.does})`);
    case "notes": {
      const place = options.where ?? ((at: Point) => at);
      const presses = targets.map((t) =>
        click(place(verbs.geometry.pointAt(state, ds, t, ui)), route.button),
      );
      if (options.notesOn) return presses;
      return [key(PENCIL_MODE_BUTTON), ...presses, key(PENCIL_MODE_BUTTON)];
    }
  }
}

/** The end of a key-only verb's sentence, saying the pointer's route. */
function routeWords(route: PointerRoute): string {
  const click = route.button === "primary" ? "click" : "right-click";
  switch (route.kind) {
    case "repeat": {
      const times =
        route.times === 1 ? "" : route.times === 2 ? " twice" : ` ${route.times} times`;
      return `, or ${click} it${times}`;
    }
    case "cycle":
      return `; ${click}ing it round gets there too`;
    case "notes":
      return `, or, in notes mode, ${click} ${route.where ?? "it"}`;
  }
}

/** "Enter", "Space (or I)": a select key and the verb's own keys. */
function keyNames(select: string, verb: { readonly keys?: readonly VerbKey[] }) {
  const own = (verb.keys ?? []).map((k) => k.name);
  return own.length === 0 ? select : `${select} (or ${own.join(" or ")})`;
}

/**
 * The Controls paragraph the declaration promises, as markdown. A help page
 * writes {@link CONTROLS_PLACEHOLDER} where it goes and adds, after it, only
 * what the game does beyond its verbs.
 */
export function controlsMarkdown<S, U, D, T, M>(verbs: Verbs<S, U, D, T, M>): string {
  const noun = verbs.geometry.noun;
  const a = /^[aeiou]/i.test(noun) ? "an" : "a";
  const pointer = [`Click ${a} ${noun} to ${verbs.primary.does}.`];
  if (verbs.secondary) pointer.push(`Right-click it to ${verbs.secondary.does}.`);
  if (verbs.arrows)
    return (
      `${pointer.join(" ")}${sweepWords(verbs)}\n\n` +
      `With the keyboard, the arrow keys ${verbs.arrows.does}.`
    );

  const keyboard = verbs.secondary
    ? `${keyNames("Enter", verbs.primary)} does what a click does to the ${noun} ` +
      `under it, and ${keyNames("Space", verbs.secondary)} what a right-click does.`
    : `${keyNames("Enter or Space", verbs.primary)} does what a click does to the ` +
      `${noun} under it.`;
  const keyOnly = (verbs.keyOnly ?? [])
    .map(
      (v) =>
        ` Press ${v.keys.map((k) => k.name).join(" or ")} to ${v.does}` +
        `${routeWords(v.pointer)}.`,
    )
    .join("");
  return (
    `${pointer.join(" ")}${sweepWords(verbs)}\n\n` +
    `With the keyboard, the arrow keys move a cursor around the board. ` +
    `${keyboard}${keyOnly}`
  );
}

/** Where a help page's generated Controls paragraph goes. */
export const CONTROLS_PLACEHOLDER = "{{controls}}";
