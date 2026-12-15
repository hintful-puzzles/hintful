/**
 * How a fill board of numbers is played (`play.numbers`): its values are the
 * answer's domain, each typed into a selected cell by its key, the selection
 * being the note-taking cell's highlight (`mechanics/note-taking-cell.ts`),
 * as every game whose player types numbers into cells has it. Where the
 * board keeps notes (`play.notes`), a right press selects a cell for notes,
 * the Marks key switches typing to notes, and a value typed may strike
 * itself from the notes it rules out (auto-pencil). A typed entry and a note
 * are the note-taking cell's moves (`notes.ts`). Where every piece points,
 * a drag or an armed arrow key chooses a value by its way (`pointing.ts`);
 * where values are carried, a drag carries one to another cell (`carry.ts`).
 * Where the values are features, a square's slots are pressed instead, and
 * nothing is typed (`features.ts`).
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { KeyLabel, Point } from "../contract/types.ts";
import {
  type CandidateMove,
  candidateGesture,
  DEFAULT_CANDIDATE_READING,
} from "../hint/candidate-hint.ts";
import { click, key, type PointerAction } from "../input/hint-gesture.ts";
import { clearKey } from "../input/key-labels.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_SELECT2,
  CURSOR_UP,
  type GridCursor,
  isCursorMove,
  isEraseKey,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  LEFT_RELEASE,
  MOD_SHFT,
  newDrag,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  stripModifiers,
} from "../input/pointer.ts";
import {
  beginSweep,
  endSweep,
  squareGrid,
  sweepTo,
  type TargetGeometry,
} from "../input/target-verb.ts";
import {
  highlightIsOn,
  type NoteTakingUi,
  noOpEntryResult,
  noteEntryGesture,
  pressNoteTakingCell,
  releaseHighlightAfterEntry,
  toggleNoteTakingMode,
} from "../mechanics/note-taking-cell.ts";
import { pressedRaised } from "../render/raised.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import { type AlongInput, alongInput, arrowWay, NONE_HELD } from "./along.ts";
import { BALL_KEYS, ballMove, EMPTY_KEYS } from "./ball-keys.ts";
import {
  type Clues,
  type FillBoard,
  type FillModule,
  type LadderedFillModule,
  paramSpaceOf,
  spaceOf,
  writesRows,
} from "./board.ts";
import { carryInput } from "./carry.ts";
import { cycleDrag } from "./cycle-drag.ts";
import { cyclesInput } from "./cycles.ts";
import {
  type DividerMove,
  dividerAt,
  dividerKeyed,
  KEY_BAR,
  KEY_MINUS,
} from "./dividers.ts";
import { topValue } from "./domain.ts";
import { type ClueSites, type DoneInput, type DoneMove, doneInput } from "./done.ts";
import type { Edit } from "./edit.ts";
import { type FeatureInput, type FeatureSites, featureInput } from "./features.ts";
import type { FillParams } from "./game-id.ts";
import { BALL_GLYPH, boardGlyphs, emptyOf, glyphsOf, waysOf } from "./glyphs.ts";
import { type FillMove, isCandidateMove, markAll, type SetCellsMove } from "./notes.ts";
import { dragTo, labelAt, type ReorderMove, type Viewed } from "./order.ts";
import type { PartsAim } from "./parts-aim.ts";
import type { FillPlay, FillUi } from "./play.ts";
import { pointingInput } from "./pointing.ts";
import { selectionMove, typedCells } from "./select.ts";
import { selectionInput } from "./select-input.ts";

/** What a step of the input answers where the button is not its own, so the
 * next takes it: `null` is an answer, "nothing happened". */
const PASS = "pass";

/**
 * The keypad's last value on a board of `size`, which the params alone
 * give: the top of the domain, the same at every cell; or where a cell's is
 * the numbers 1 to its part's size, the largest part the deal divides
 * (Seismic's), as the compiler holds it. A key past it would type nothing
 * on any board dealt. Where the deal alone places some values (Undead's
 * mirrors), the value below them, on every board.
 */
function keypadTop<C>(
  module: FillModule<C>,
  sp: GridSpace,
  sizes: Readonly<Record<string, number>>,
): number {
  const dealOnly = Object.keys(module.play?.given ?? {}).map(Number);
  if (dealOnly.length > 0) return Math.min(...dealOnly) - 1;
  const divide = module.deal?.divide?.find((d) => "sizes" in d);
  if (divide === undefined || !("sizes" in divide))
    // The compiler refuses any other domain that differs from cell to cell.
    // A domain read off a size reads it among the clues, where a deal keeps
    // the sizes the params give.
    return topValue(module, sp, sizes as unknown as C);
  const { by } = divide;
  const list = divide.sizes[by === undefined ? 0 : (sizes[by.size] ?? by.min) - by.min];
  return Math.max(...(list ?? []));
}

/** `ui` as a board of numbers keeps it, which `newUi` gives it: the
 * note-taking cell's fields, and where the board keeps notes its mode and
 * preferences, as every game with notes starts them (on a board of features
 * none: it types nothing), the hint's reading the one `play` declares, and
 * a board of features its cursor's slot; and no drag of buttons, but where
 * every piece points the drag that chooses one by its way, and what a key
 * armed; where values are carried, what the pointer holds. */
export function typedUi(
  { drag, ...rest }: FillUi,
  play: FillPlay,
  dealtFull: boolean,
): FillUi {
  const ui: FillUi = rest;
  ui.cursorFromKeyboard ??= false;
  if (waysOf({ play }) !== null) {
    ui.drag = drag ?? newDrag();
    ui.armed ??= null;
  }
  // A board of features takes its notes by its slots (`features.ts`): no
  // value is typed, as a value or a note.
  const features = play.numbers?.features !== undefined;
  if (features) ui.slot ??= 0;
  if (play.notes === true && !features) {
    ui.pencilMode ??= false;
    ui.pencilSticky ??= true;
    ui.pencilKeepHighlight ??= true;
    ui.autoPencil ??= false;
  }
  // Notes dealt full leave no square unnoted, so how the hint reads one is no
  // choice (the preference is not offered).
  if (play.notes === true && !dealtFull) {
    ui.candidateReading ??= play.hintNotes ?? DEFAULT_CANDIDATE_READING;
  }
  if (play.numbers?.raised === true) ui.raised ??= true;
  if (play.numbers?.pictures !== undefined) ui.pictures ??= true;
  if (play.select !== undefined) ui.selected ??= [];
  if (play.select === "any") ui.keySweep ??= false;
  if (play.carry === true) ui.carry ??= null;
  if (play.order === true) ui.reorder ??= null;
  if (play.along !== undefined) {
    ui.way ??= "row";
    ui.held ??= NONE_HELD;
    ui.advance ??= true;
    ui.runWash ??= true;
  }
  return ui;
}

/** The note-taking cell's view of `ui`. A board without notes is never in
 * pencil mode and keeps no such field (`FillUi.pencilMode`), so its view
 * reads the mode as off and drops a write to it. */
function noteTaking(ui: FillUi): NoteTakingUi {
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

/** The key that switches a board's pictures and glyphs, of either case. */
const KEY_A = "A".charCodeAt(0);
const KEY_a = "a".charCodeAt(0);
/** The key that numbers a board's pieces, of either case. */
const KEY_L = "L".charCodeAt(0);
const KEY_l = "l".charCodeAt(0);

/** A board of numbers' input: `interpretMove`, the keypad, and the taps and
 * keys that make a move, which a hint's gesture shows. */
export interface NumberInput<C, D> {
  /** The board as the live drag would leave it, for the renderer: where
   * every piece points, the value or note its way chooses. */
  previewed(board: FillBoard<C>, ui: FillUi): FillBoard<C>;
  /** Where the board has clues the player marks done, that mark's input. */
  readonly done: DoneInput<C, D> | null;
  interpretMove(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ):
    | CandidateMove
    | SetCellsMove
    | Edit
    | DoneMove
    | DividerMove
    | ReorderMove
    | UiUpdate
    | null;
  /** Where typing goes along the list's sites (`play.along`), what a press
   * on a record of the list does; `null` on any other board. */
  readonly along: AlongInput<C> | null;
  /** Where the cursor draws more than its square, the middle of its square,
   * `null` while it is hidden (`Game.keysActAt`); `null` on a board whose
   * cursor draws its square alone. */
  readonly keysActAt: ((board: FillBoard<C>, ui: FillUi, ds: D) => Point | null) | null;
  /** Where the values are features, the verbs a press on a slot applies
   * (`features.ts`); `null` on any other board. */
  readonly targetVerbs: FeatureInput<C, D>["verbs"] | null;
  /** A key a value, then the clear key, for a board of the params `p`, and
   * of `board` where it is in play. */
  requestKeys(p: FillParams, board?: FillBoard<C>): KeyLabel[];
  gesture(board: FillBoard<C>, ui: FillUi, ds: D, move: FillMove): PointerAction[];
}

/** Where a press on record `k` of the list lands on a board drawn at the
 * draw state `ds`, which a hint's gesture presses to put a held record
 * down. */
export type RecordPoint<C, D> = (board: FillBoard<C>, ds: D, k: number) => Point;

/** What the renderer tells a board of numbers' input of where things are
 * drawn, beyond its cells' squares, each where the board has it. */
export interface NumberSites<C, D> {
  readonly clues?: ClueSites<C>;
  readonly recordPoint?: RecordPoint<C, D>;
  readonly features?: FeatureSites<C, D>;
  /** Where the cells are parts, how they are aimed at on their squares. */
  readonly parts?: PartsAim<C, D>;
  /** The palette slot a key placing value `v` is painted in, where its
   * piece is a color alone (`Painter.swatch`); `null` for any other. */
  readonly keySwatch?: (v: number) => number | null;
}

export function numberInput<
  C extends Clues<C>,
  D extends { readonly tileSize: number },
>(
  module: LadderedFillModule<C>,
  origin: (tileSize: number, board: FillBoard<C>) => number,
  gap: (tileSize: number) => number = () => 0,
  sites: NumberSites<C, D> = {},
): NumberInput<C, D> {
  const clueSites = sites.clues ?? {};
  const recordPoint = sites.recordPoint ?? null;
  const featureSites = sites.features ?? null;
  const parts = sites.parts ?? null;
  // A board whose cells are parts is aimed at on its squares; any other's
  // cells are its squares.
  const geometry: TargetGeometry<
    FillBoard<C>,
    { cursor: GridCursor },
    D,
    Point
  > = parts ?? squareGrid<FillBoard<C>, D>({ size: (b) => b, border: origin, gap });
  const features = featureInput<C, D>(
    module,
    (b, ds, p, ui) => geometry.pointerTarget(b, ds, p, ui),
    featureSites,
  );
  const notes = module.play?.notes === true;
  const listed = module.play?.list;
  const along: AlongInput<C> | null =
    module.play?.along === undefined || listed === undefined
      ? null
      : alongInput(module, listed);
  // Pictures the player may switch for the glyphs.
  const switched = module.play?.numbers?.pictures?.pref !== undefined;
  const labeled = module.play?.numbers?.pictures?.labeled === true;
  const pointing = pointingInput<C, D>(
    module,
    (b, ds, p, ui) => geometry.pointerTarget(b, ds, p, ui),
    noteTaking,
    origin,
    gap,
  );
  const carry = carryInput<C, D>(
    module,
    (b, ds, p, ui) => geometry.pointerTarget(b, ds, p, ui),
    noteTaking,
    (b, ds, p, ui) => parts?.pressed(b, ds, p, ui),
  );
  // A board whose presses go round its cycles outside notes.
  const cycles = cyclesInput(module);
  const selectsWith = (button: number): number =>
    cycles === null ? button : cycles.selectsWith;
  const cycleDragging =
    cycles === null ? null : cycleDrag<C, D>(cycles, geometry, noteTaking);
  const select = module.play?.select;
  const selection = selectionInput<C, D>(
    module,
    (b, ds, p, ui) => geometry.pointerTarget(b, ds, p, ui),
    noteTaking,
  );
  const dividers = module.play?.dividers === true;
  const ordered = module.play?.order === true;
  const done =
    module.play === undefined
      ? null
      : doneInput<C, D>(module, module.play, origin, gap, clueSites);
  /** The cell whose raised value a press at `p` lands on, drawn up and
   * right of its own square, or `null`. A raised board has no gaps. */
  const raisedPressed = (b: FillBoard<C>, ds: D, p: Point): Point | null => {
    const ts = ds.tileSize;
    const o = origin(ts, b);
    const at = { x: fromCoord(p.x, ts, o), y: fromCoord(p.y, ts, o) };
    return pressedRaised(
      p,
      at,
      (x, y) => ({ x: o + x * ts, y: o + y * ts, w: ts, h: ts }),
      (x, y) => (x < 0 || y < 0 || x >= b.w || y >= b.h ? 0 : b.values[y * b.w + x]),
      topValue(module, spaceOf(module, b), b.dealt),
    );
  };
  /** The line each place of the view `b` shows: an ordered board's input
   * is given its view (`order.ts`). */
  const linesOf = (b: FillBoard<C>): Int32Array => {
    const { lines } = b as Partial<Viewed<C>>;
    if (lines === undefined) throw new Error("order: the input is given a view");
    return lines;
  };
  /** The input of a board in an order: a header drag, and Shift and an
   * arrow, which moves the cursor's column (left, right) or row (up, down) a
   * place along the order, rows and columns being one. */
  function reordering(
    b: FillBoard<C>,
    fillUi: FillUi,
    ds: D,
    p: Point,
    raw: number,
  ): ReorderMove | DividerMove | UiUpdate | null | typeof PASS {
    const button = stripModifiers(raw);
    if (!isCursorMove(button) || !(raw & MOD_SHFT))
      return headerDrag(b, fillUi, ds, p, button);
    const ui = noteTaking(fillUi);
    // A hidden cursor is shown first, so the line it moves is seen.
    if (!ui.cursor.visible) {
      ui.cursor.visible = true;
      ui.cursorFromKeyboard = true;
      return UI_UPDATE;
    }
    const rows = button === CURSOR_UP || button === CURSOR_DOWN;
    const from = rows ? ui.cursor.y : ui.cursor.x;
    const to = from + (button === CURSOR_LEFT || button === CURSOR_UP ? -1 : 1);
    if (to < 0 || to >= b.w) return null;
    return { type: "reorder", line: linesOf(b)[from], to };
  }
  /** A header drag: a press on a label starts it, a drag carries the line
   * along, and its release moves the line there; a release where it never
   * moved is a press between two labels, which toggles the divider there. */
  function headerDrag(
    b: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): ReorderMove | DividerMove | UiUpdate | null | typeof PASS {
    const ts = ds.tileSize;
    const o = origin(ts, b);
    const pitch = ts + gap(ts);
    const drag = ui.reorder ?? null;
    if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
      const label = labelAt(b.w, o, pitch, p);
      if (label === null) return PASS;
      const { place, rows } = label;
      ui.reorder = { line: linesOf(b)[place], rows, to: place, moved: false, press: p };
      return UI_UPDATE;
    }
    if (drag === null) return PASS;
    if (isMouseDrag(button)) {
      dragTo(drag, b.w, o, pitch, p);
      return UI_UPDATE;
    }
    if (!isMouseRelease(button)) return PASS;
    ui.reorder = null;
    if (drag.moved) return { type: "reorder", line: drag.line, to: drag.to };
    return (dividers ? dividerAt(b, o, pitch, drag.press) : null) ?? UI_UPDATE;
  }
  /** A press of either button on a divider rules it. */
  function dividerPress(
    b: FillBoard<C>,
    ds: D,
    p: Point,
    button: number,
  ): ReturnType<typeof dividerAt> | null {
    if (!dividers || (button !== LEFT_BUTTON && button !== RIGHT_BUTTON)) return null;
    const ts = ds.tileSize;
    return dividerAt(b, origin(ts, b), ts + gap(ts), p);
  }
  /** The done mark's input: a press on a clue marks it done, and a drag on
   * marks those that looked the same; a Shift or Ctrl arrow is the mark's
   * alone, and moves no cursor. */
  function markingDone(
    marks: DoneInput<C, D>,
    b: FillBoard<C>,
    fillUi: FillUi,
    ds: D,
    p: Point,
    raw: number,
  ): DoneMove | UiUpdate | null | typeof PASS {
    const button = stripModifiers(raw);
    if (isMouseDrag(button)) return sweepTo(marks.verbs, b, fillUi, ds, p);
    if (isMouseRelease(button)) {
      endSweep(fillUi);
      return null;
    }
    if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
      const clue = marks.verbs.geometry.pointerTarget(b, ds, p, fillUi);
      if (clue !== null) {
        beginSweep(marks.verbs, b, fillUi, clue, button, p, true);
        return clue;
      }
    }
    if (!marks.isKey(raw)) return PASS;
    // A hidden cursor is shown first, so the clue it marks is seen.
    const ui = noteTaking(fillUi);
    if (!ui.cursor.visible) {
      ui.cursor.visible = true;
      ui.cursorFromKeyboard = true;
      return UI_UPDATE;
    }
    return marks.keyed(b, fillUi, raw);
  }
  /** Whether `button` is a key that changes how the values look, which it
   * then has: A switches pictures and glyphs, a letter no value of such a
   * board is typed by (upstream Undead's), and L numbers the pieces. */
  function lookKey(ui: FillUi, button: number): boolean {
    if (switched && (button === KEY_A || button === KEY_a)) {
      ui.pictures = ui.pictures === false;
      return true;
    }
    if (labeled && (button === KEY_L || button === KEY_l)) {
      ui.labeled = ui.labeled !== true;
      return true;
    }
    return false;
  }
  /** Value `n`, a value the cell holds or 0 for a clear, typed into the
   * selected cell `c`, as a value or a note as the mode says. */
  function typeInto(
    b: FillBoard<C>,
    fillUi: FillUi,
    c: number,
    n: number,
  ): CandidateMove | UiUpdate | null {
    const ui = noteTaking(fillUi);
    const { x, y } = ui.cursor;
    if (b.fixed[c]) return null;
    // A note goes on an empty cell alone.
    if (ui.pencilMode && b.values[c] !== 0) return null;
    const noted = b.pencil?.[c] ?? 0;
    // A value typed along a site moves the selection on, the highlight kept
    // so the next lands where it shows; also over a value the cell holds
    // already, or a number typed over it would put its next value here.
    const next = along !== null && n > 0 ? along.next(b, fillUi, c) : null;
    const moveOn = (): void => {
      if (next === null) return;
      ui.cursor.x = next % b.w;
      ui.cursor.y = Math.floor(next / b.w);
      ui.cursor.visible = true;
    };
    if ((!ui.pencilMode || n === 0) && b.values[c] === n && noted === 0) {
      if (next === null) return noOpEntryResult(ui);
      moveOn();
      return UI_UPDATE;
    }
    const pencil = ui.pencilMode && n > 0;
    // A board of rows places nothing; a value outside notes is the working
    // row's, which it does not have yet. Emptying a square puts its notes back.
    if (
      writesRows(module) &&
      !pencil &&
      (n > 0 || noted === module.domainOf(spaceOf(module, b), b.dealt, c))
    )
      return noOpEntryResult(ui);
    if (next === null) releaseHighlightAfterEntry(ui);
    else moveOn();
    return pencil
      ? { type: "set", x, y, n, pencil }
      : { type: "set", x, y, n, pencil, autoElim: fillUi.autoPencil ?? false };
  }
  const input: NumberInput<C, D> = {
    done,
    along,
    // The cursor of a board typed along its runs washes the runs through it.
    keysActAt:
      along === null
        ? null
        : (b, ui, ds) =>
            ui.cursor.visible ? geometry.pointAt(b, ds, ui.cursor, ui) : null,
    targetVerbs: features?.verbs ?? null,
    previewed: (b, ui) => pointing?.previewed(b, ui) ?? b,
    interpretMove(b, fillUi, ds, p, raw) {
      const ui = noteTaking(fillUi);
      const button = stripModifiers(raw);
      const pointed =
        pointing === null ? PASS : pointing.interpret(b, fillUi, ds, p, button);
      if (pointed !== PASS) return pointed;
      const carried = carry === null ? PASS : carry.interpret(b, fillUi, ds, p, button);
      if (carried !== PASS) return carried;
      // A board of features is played on its slots; a key that marks a clue
      // done is the mark's.
      if (features !== null && !(done?.isKey(raw) ?? false)) {
        const made = features.interpret(b, fillUi, ds, p, raw);
        if (made !== PASS) return made;
      }
      // A press on a raised value's top is its cell's, wherever it is drawn:
      // over a neighbor's square or a clue beside the grid.
      const raisedAt =
        fillUi.raised === true && (button === LEFT_BUTTON || button === RIGHT_BUTTON)
          ? raisedPressed(b, ds, p)
          : null;
      // A press on a label is a header drag's, and so is the drag after it;
      // Shift and an arrow moves a line.
      if (ordered) {
        const headed = reordering(b, fillUi, ds, p, raw);
        if (headed !== PASS) return headed;
      }
      if (selection !== null) {
        const selected = selection.interpret(b, fillUi, ds, p, button);
        if (selected !== PASS) return selected;
      }
      const ruledOrSwept =
        dividerPress(b, ds, p, button) ??
        cycleDragging?.drag(b, fillUi, ds, p, button) ??
        null;
      if (ruledOrSwept !== null) return ruledOrSwept;
      if (done !== null && raisedAt === null) {
        const marked = markingDone(done, b, fillUi, ds, p, raw);
        if (marked !== PASS) return marked;
      }
      // Nothing on a board of features is selected or typed into.
      if (features !== null) return null;
      const at = raisedAt ?? geometry.pointerTarget(b, ds, p, ui);
      // A press selects a cell the player may type into, or with the right
      // button one that may take notes: an open one, empty for notes. A given
      // is neither, and is not left highlighted.
      const cycled = cycleDragging?.press(b, fillUi, at, p, button);
      if (cycled) return cycled;
      if (
        at !== null &&
        (button === LEFT_BUTTON || (notes && button === RIGHT_BUTTON))
      ) {
        const c = at.y * b.w + at.x;
        const open = b.fixed[c] === 0;
        // A left press drops a held record, or turns the way; a press on a
        // fixed cell leaves the record held.
        if (along !== null && open && button === LEFT_BUTTON) {
          const made = along.press(b, fillUi, c, highlightIsOn(ui, at.x, at.y));
          if (made !== null) return made;
        }
        const pressed = pressNoteTakingCell(ui, selectsWith(button), at.x, at.y, {
          canEnter: open,
          canMark: notes && open && b.values[c] === 0,
        });
        if (pressed === "moved") parts?.pressed(b, ds, p, fillUi);
        if (along !== null && pressed === "moved") along.snap(b, fillUi, c);
        return UI_UPDATE;
      }
      if (isCursorMove(button)) {
        ui.cursorFromKeyboard = true;
        const moved = geometry.moveCursor(b, fillUi, button);
        selection?.cursorMoved(b, fillUi, moved);
        if (along === null) return moved ? UI_UPDATE : null;
        // The arrow says the way the player works along.
        along.snap(b, fillUi, ui.cursor.y * b.w + ui.cursor.x, arrowWay(button));
        return UI_UPDATE;
      }
      if (notes) {
        const toggled = toggleNoteTakingMode(ui, button);
        if (toggled !== null) return toggled;
      }
      if (lookKey(fillUi, button)) return UI_UPDATE;
      if (dividers && (button === KEY_BAR || button === KEY_MINUS)) {
        // A hidden cursor is shown first, so the line it divides after is
        // seen.
        if (!ui.cursor.visible) {
          ui.cursor.visible = true;
          ui.cursorFromKeyboard = true;
          return UI_UPDATE;
        }
        return dividerKeyed(b, ui.cursor, button);
      }
      if (!ui.cursor.visible) return null;
      const { x, y } = ui.cursor;
      const c = y * b.w + x;
      const sp = spaceOf(module, b);
      const empty = emptyOf(module, sp, b.dealt);
      if (empty !== null && BALL_KEYS.includes(button)) {
        // A ball is a state of the notes, on an open square holding nothing.
        if (b.fixed[c] || b.values[c] !== 0 || b.pencil === null) return null;
        releaseHighlightAfterEntry(ui);
        return ballMove(c, b.w, b.pencil[c], empty, module.domainOf(sp, b.dealt, c));
      }
      const emptyKey = empty !== null && EMPTY_KEYS.includes(button);
      const n =
        button === CURSOR_SELECT2 || isEraseKey(button)
          ? 0
          : emptyKey
            ? empty
            : glyphsOf(module, b.dealt as Readonly<Record<string, unknown>>).typed(
                button,
              );
      // The empty square's glyph's key types nothing: it is drawn a cross.
      if (n === null || (n === empty && !emptyKey)) return null;
      // A value or a clear typed puts a held record down.
      if (along !== null) fillUi.held = NONE_HELD;
      const holds = (cell: number) =>
        (module.domainOf(sp, b.dealt, cell) & (1 << n)) !== 0;
      const cells = typedCells(select ?? null, c, fillUi.selected);
      // A gathered selection is typed into whole, one cell of it or many, and
      // the value ends it.
      const gathered = select === "any" && (fillUi.selected?.length ?? 0) > 0;
      if (cells.length > 1 || gathered) {
        const made = selectionMove(
          b,
          cells,
          n,
          ui.pencilMode,
          fillUi.autoPencil ?? false,
          holds,
        );
        if (made === null) return null;
        if (gathered) {
          fillUi.selected = [];
          fillUi.keySweep = false;
        }
        if (made === "same") return noOpEntryResult(ui);
        releaseHighlightAfterEntry(ui);
        return made;
      }
      // A number the cell cannot hold is not typed (Seismic's past its area).
      if (n > 0 && !holds(c)) return null;
      return typeInto(b, fillUi, c, n);
    },
    requestKeys(p, board) {
      const sp = paramSpaceOf(module, p);
      const top = keypadTop(module, sp, p.sizes ?? {});
      // A board from another ID may hold a part larger than any the deal
      // divides (upstream Seismic's areas of six): its keypad reaches it.
      const n =
        board === undefined || module.play?.given !== undefined
          ? top
          : Math.max(top, topValue(module, sp, board.dealt));
      const dealt = (board?.dealt ?? p.sizes ?? {}) as C;
      const empty = emptyOf(module, sp, dealt);
      const glyphs = glyphsOf(module, dealt as Readonly<Record<string, unknown>>);
      const keys: KeyLabel[] = Array.from({ length: n }, (_, i) => i + 1)
        .filter((v) => v !== empty)
        .map((v) => {
          const button = glyphs.keyCode(v);
          const swatch = sites.keySwatch?.(v) ?? null;
          // A color's key is painted in it, and labeled by the character it
          // sends, as the contract asks of a swatch.
          return swatch === null
            ? { button, label: glyphs.label(v) }
            : { button, label: String.fromCharCode(button), swatch };
        });
      // Upstream Salad's: the symbols, then X, O and clear.
      if (empty !== null)
        keys.push(
          ...["X", BALL_GLYPH].map((k) => ({ button: k.charCodeAt(0), label: k })),
        );
      return [...keys, clearKey];
    },
    gesture(b, fillUi, ds, move) {
      if (features !== null) return features.gesture(b, fillUi, ds, move);
      if (cycles !== null)
        return cycles.gesture(
          b,
          noteTaking(fillUi),
          (c) =>
            geometry.pointAt(b, ds, { x: c % b.w, y: Math.floor(c / b.w) }, fillUi),
          move,
        );
      const pointAt = (x: number, y: number) =>
        geometry.pointAt(b, ds, { x, y }, fillUi);
      const { keyCode } = boardGlyphs(module, spaceOf(module, b), b.dealt);
      // Along a board's sites the gesture starts with any record held put
      // down, which a press on the board would drop.
      const { lead, ui: from } =
        along === null ? { lead: [], ui: fillUi } : putDown(b, fillUi, ds);
      const ui = noteTaking(from);
      if (isCandidateMove(move))
        return [
          ...lead,
          ...candidateGesture(
            move,
            ui,
            pointAt,
            keyCode,
            undefined,
            markAll(module, b),
          ),
        ];
      // A hint marks no clue done.
      if ("type" in move) throw new Error(`no gesture for ${JSON.stringify(move)}`);
      const set = move.set ?? [];
      const entries = [];
      for (let i = 0; i < set.length; i += 2) {
        const c = set[i];
        entries.push({
          x: c % b.w,
          y: Math.floor(c / b.w),
          code: keyCode(set[i + 1]),
          pencil: false,
        });
      }
      if (along === null) return noteEntryGesture(ui, pointAt, entries);
      // A value typed along a site moves the selection on, so each tap and
      // key is played through the input on a copy of the Ui, a cell tapped
      // only where the selection is not on it already.
      const out: PointerAction[] = [...lead];
      const play = (action: PointerAction, ...buttons: number[]) => {
        out.push(action);
        for (const button of buttons)
          input.interpretMove(
            b,
            from,
            ds,
            "at" in action ? action.at : { x: 0, y: 0 },
            button,
          );
      };
      const pressKey = (code: number) => play(key(code), code);
      for (const e of entries) {
        if (!highlightIsOn(ui, e.x, e.y))
          play(click(pointAt(e.x, e.y)), LEFT_BUTTON, LEFT_RELEASE);
        if (ui.pencilMode) pressKey(PENCIL_MODE_BUTTON);
        pressKey(e.code);
      }
      if (ui.pencilMode !== (fillUi.pencilMode ?? false)) pressKey(PENCIL_MODE_BUTTON);
      return out;
    },
  };

  /** The taps that put a record held on board `b` down, and a copy of the
   * Ui as they leave it: a press on the record in the list, after switching
   * to notes where a cell is selected for typing, where the press would
   * write the record in. */
  function putDown(
    b: FillBoard<C>,
    fillUi: FillUi,
    ds: D,
  ): { lead: PointerAction[]; ui: FillUi } {
    const ui = structuredClone(fillUi);
    const held = ui.held ?? NONE_HELD;
    if (held === NONE_HELD || along === null) return { lead: [], ui };
    if (recordPoint === null)
      throw new Error("play along: no point a record is pressed at");
    const lead: PointerAction[] = [];
    if (ui.cursor.visible && ui.pencilMode !== true) {
      if (!notes)
        throw new Error("play along: a held record over a selection, and no notes");
      lead.push(key(PENCIL_MODE_BUTTON));
      input.interpretMove(b, ui, ds, { x: 0, y: 0 }, PENCIL_MODE_BUTTON);
    }
    lead.push(click(recordPoint(b, ds, held)));
    along.take(b, ui, held);
    return { lead, ui };
  }
  return input;
}
