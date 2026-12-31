/**
 * The input of a planning game whose move carries a piece from one cell to
 * another (`LiftingMove`): pressed and dragged to its target, tapped and then
 * tapped on it, or picked up at the cursor and put down by an arrow. Each
 * makes the one legal move that has that source and target. A binder the
 * player does not name (the peg jumped over) is the one the legal move fixes,
 * and where several legal moves fit, none is made rather than one guessed. Any
 * piece the move could take is picked up, whether or not it can go anywhere.
 *
 * Where the target is a column (`columns`), a tube, the pointer names the
 * tube it is on, which the board's tubes place (`tubes-layout.ts`); the
 * source is the top of the tube pressed and the move made the one whose
 * target lies in the tube let go on. The cursor is a tube, moved among them
 * by the arrows whether or not one is picked up, and Enter or Space picks up
 * at it, or puts down into it. A piece that may land on any square (`walks`)
 * is carried the same way over the grid: no arrow from it names one target.
 * Dragged and let go of anywhere, it lands on the nearest square it may
 * ({@link LANDS_WITHIN}): with a square every way, a drop between them means
 * whichever is near.
 *
 * On strings (`strings`), a column that hangs, the source is the bead pressed
 * and what is carried all from it down; a press on the run picked up is one on
 * its first bead. The cursor is on a bead: up and down go along the string, and
 * from its ends to the row of strings above or below, and with a run picked up
 * the arrows go among the strings. It is never on a string that is gone: the
 * arrows pass those by, and it goes to the nearest left where its own goes.
 *
 * Where the piece may be taken away (`takes`), a tap on it takes it where
 * that is legal, and so do Enter and Space at the cursor. Where the board
 * draws a piece reaching past its cell (a rope), a press anywhere along it
 * holds it traced over the rest, and letting go on it takes it.
 */

import { fromCoord } from "../board/geometry.ts";
import { distance } from "../board/plane.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  cursorDelta,
  type GridCursor,
  gridCursorMove,
  hideCursor,
  isCancelKey,
  isCursorMove,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  moveCursor,
  newCursor,
  showCursor,
  stripModifiers,
} from "../input/pointer.ts";
import type { PositionState } from "./board.ts";
import type { LiftingMove, PositionUi } from "./input.ts";
import { binderOf } from "./named-move.ts";
import type { Layers, PositionRules } from "./position-runtime.ts";
import { border } from "./render.ts";
import { gestureSlot } from "./slot.ts";
import type { OwnColors } from "./tubes-draw.ts";
import {
  beadNear,
  beadsOn,
  goneStrings,
  perRowOf,
  slotMiddle,
  slotRect,
  stringCursor,
  stringDrop,
  type TubeBoard,
  tubeFoot,
  tubeUnder,
} from "./tubes-layout.ts";

/** A piece lifted from the cell `from`: dragged by the pointer, or picked up
 * (by a tap or at the cursor) and waiting to be put down. */
export interface Lifted {
  readonly from: number;
  readonly dragged: boolean;
  /** Where the pointer is, in pixels, while it drags the piece. */
  readonly pointer: Point | null;
  /** Whether the press that lifted it was on a piece already picked up, so
   * that a tap lets it go. */
  readonly again: boolean;
}

/** The piece lifted, in a game whose gesture lifts a piece to a cell. */
export const LIFT = gestureSlot<{
  lifted: Lifted | null;
  /** Where the pointer let go of the piece whose move made the board, in
   * pixels, `null` where no drag did. */
  dropped: Point | null;
  /** The cell of the piece a press holds, traced whole over the rest, where a
   * tap anywhere along it takes it. */
  traced: number | null;
}>("lift");

/** Where a press lands on a piece the board draws past its cell: a cell
 * that a move taking the piece binds, or `null` where it is on none. */
export type PieceAt<S> = (
  s: S,
  ds: { readonly tileSize: number },
  p: Point,
) => number | null;

/** The input of a game whose move `gesture.lifts` is made by carrying, with
 * `along` where the board draws a piece past its cell, and `ownColors` where it
 * is of strings, the color each is tied to. */
export function liftInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  gesture: LiftingMove,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  {
    along,
    ownColors,
  }: {
    readonly along: PieceAt<PositionState<P, B>> | null;
    readonly ownColors: OwnColors | null;
  },
) {
  type State = PositionState<P, B>;
  const cx = carryOf(gesture, rulesOf, along, ownColors);
  const { columns } = cx;

  return {
    /** The cursor starts on the first square the board has. */
    newUi: (s: State): PositionUi => {
      const { x, y } = squareAt(firstSquare(cx, s), s.board);
      return LIFT.start(
        { cursor: newCursor(x, y), refused: null, returned: false },
        { lifted: null, dropped: null, traced: null },
      );
    },

    ...(columns
      ? {
          keysActAt: (s: State, ui: PositionUi, ds: Pointer["ds"]): Point | null =>
            columnPoint(cx, s, ui, ds),
        }
      : {}),

    changedState: (ui: PositionUi, _was: State | null, s: State): void => {
      letGo(ui);
      const { cursor } = ui;
      if (cursor !== undefined && cx.columns)
        cursor.x = nearestTube(cx.goneOf(s), s.board.w, cursor.x) ?? cursor.x;
    },

    interpretMove: (
      s: State,
      ui: PositionUi,
      ds: { readonly tileSize: number },
      p: Point,
      rawButton: number,
    ): Made<M> =>
      unsaid(ui, () => interpret(cx, s, ui, { ds, p }, stripModifiers(rawButton))),
  };
}

/** Where the keys act among columns: a tube's own point is its foot, which the
 * cursor's bar lies under, and a string's the slot the cursor is round. A cell
 * has no point of its own. */
function columnPoint<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  ui: PositionUi,
  { tileSize }: Pointer["ds"],
): Point | null {
  const { cursor } = ui;
  if (cursor?.visible !== true) return null;
  const { lifted } = LIFT.of(ui);
  const b = tubesOf(cx, s);
  if (cx.strings === undefined) return tubeFoot(b, tileSize, cursor.x);
  const at = stringCursor(s.position[cx.strings], b, cursor, lifted?.from ?? null);
  return slotMiddle(b, tileSize, at);
}

/** A lifted piece's moves are the replaced board's, and a refusal was of
 * it: both go. The cursor is only a place on the grid, so it stays. */
function letGo(ui: PositionUi): void {
  // Where a drag let go of the piece, from which its move is shown.
  const lift = LIFT.of(ui);
  lift.dropped = lift.lifted?.dragged === true ? lift.lifted.pointer : null;
  lift.lifted = null;
  lift.traced = null;
  ui.refused = null;
}

/** What an input makes, the refusal said before it taken off the status
 * line: a refusal is said until the next input. Notes a dragged piece it lets
 * go back. */
function unsaid<M>(ui: PositionUi, made: () => Made<M>): Made<M> {
  const said = ui.refused != null;
  const dragged = LIFT.of(ui).lifted?.dragged === true;
  ui.refused = null;
  const out = made();
  // A drag over, the piece neither carried on nor put down by a move.
  ui.returned = dragged && out === UI_UPDATE && LIFT.of(ui).lifted?.dragged !== true;
  return out === null && said ? UI_UPDATE : out;
}

/** What the input of `gesture` reads. */
function carryOf<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  gesture: LiftingMove,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  along: PieceAt<PositionState<P, B>> | null,
  ownColors: OwnColors | null,
): Carry<P, M, B> {
  const { lifts, takes } = gesture;
  const named = (s: PositionState<P, B>, name: string, keep?: (m: M) => boolean) =>
    rulesOf(s).moves(s.position, name, keep);
  const why = (s: PositionState<P, B>, keep: (m: M) => boolean) =>
    rulesOf(s).refusal?.(s.position, lifts, keep) ?? null;
  return {
    ...gesture,
    columns: gesture.columns === true,
    walks: gesture.walks === true,
    movesOf: (s, keep) => named(s, lifts, keep),
    liftable: (s, cell) => {
      const { liftable } = rulesOf(s);
      if (liftable === undefined) throw new Error("position: a carry of no pieces");
      return liftable(s.position, cell);
    },
    goneOf: (s) =>
      ownColors === null || gesture.strings === undefined
        ? []
        : goneStrings(ownColors(s), s.position[gesture.strings]),
    refusalOf: why,
    takesOf: (s) => (takes === undefined ? [] : named(s, takes.move)),
    along,
  };
}

/** What a carrying input reads: the move's name and the binders of its
 * source and target, the board's missing squares, whether the target is a
 * column, and the legal moves that carry. */
interface Carry<P extends Layers, M extends object, B> {
  readonly lifts: string;
  readonly from: string;
  readonly to: string;
  readonly off?: LiftingMove["off"];
  readonly columns: boolean;
  /** The layer of the beads, where the columns are strings. */
  readonly strings?: string;
  /** Whether each column is a string that is gone; empty where none can be. */
  readonly goneOf: (s: PositionState<P, B>) => readonly boolean[];
  /** Whether the cursor walks while a piece is lifted, to put it down. */
  readonly walks: boolean;
  /** `keep`, where given, says which to ask for: the rules may judge a
   * move dearly, so an input asks for the piece it handles alone. */
  readonly movesOf: (s: PositionState<P, B>, keep?: (m: M) => boolean) => M[];
  /** Whether there is a piece on `cell` to pick up, wherever it may go. */
  readonly liftable: (s: PositionState<P, B>, cell: number) => boolean;
  /** Why the rules refuse a move `keep` keeps that the board does not show,
   * or `null`. */
  readonly refusalOf: (
    s: PositionState<P, B>,
    keep: (m: M) => boolean,
  ) => string | null;
  /** The legal moves that take a piece away. */
  readonly takesOf: (s: PositionState<P, B>) => M[];
  readonly along: PieceAt<PositionState<P, B>> | null;
}

type Made<M> = M | UiUpdate | null;

/** What an input reads: the board, and the cursor and lifted piece of the
 * `Ui` it changes. */
interface Held<P extends Layers, B> {
  readonly s: PositionState<P, B>;
  readonly ui: PositionUi;
  readonly cursor: GridCursor;
  readonly lifted: Lifted | null;
}

/** Where a pointer input happened: the drawing's tile size and the pixel. */
interface Pointer {
  readonly ds: { readonly tileSize: number };
  readonly p: Point;
}

/** Whether the board has a square at `at`. */
const isSquare = <P extends Layers, M extends object, B>(
  { off }: Carry<P, M, B>,
  s: PositionState<P, B>,
  at: number,
): boolean => off === undefined || s.position[off.layer][at] !== off.value;

/** The first cell in reading order the board has a square at. */
function firstSquare<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
): number {
  const { w, h } = s.board;
  for (let at = 0; at < w * h; at++) if (isSquare(cx, s, at)) return at;
  return 0;
}

/** The board as its tubes stand, or its strings hang. */
const tubesOf = <P extends Layers, M extends object, B>(
  { strings }: Carry<P, M, B>,
  { board: { w, h } }: PositionState<P, B>,
): TubeBoard => ({ w, h, hangs: strings !== undefined });

/** The unit a cell is in: itself, or the column it stands in. */
const unitOf = <P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  cell: number,
): number => (cx.columns ? cell % s.board.w : cell);

/** The cell a piece is taken from in `unit`, where there is one. A piece with
 * nowhere to go is picked up all the same: one that stayed down would read as
 * a press that missed. */
function sourceIn<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  unit: number,
): number | null {
  if (!cx.columns) return cx.liftable(s, unit) ? unit : null;
  const { w, h } = s.board;
  const column = Array.from({ length: h }, (_, y) => y * w + unit);
  return column.find((cell) => cx.liftable(s, cell)) ?? null;
}

/** The cell a press at `p` on unit `pointed` takes a piece from, where it
 * takes one: of a string, the bead pressed, or the first of the run already
 * picked up out of it. */
function sourceUnder<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  pointed: number,
  { ds: { tileSize }, p }: Pointer,
  lifted: Lifted | null,
): number | null {
  if (cx.strings === undefined) return sourceIn(cx, s, pointed);
  const b = tubesOf(cx, s);
  const row = (p.y - slotRect(b, tileSize, pointed).y) / tileSize;
  const own = lifted !== null && lifted.from % b.w === pointed ? lifted.from : null;
  if (own !== null) {
    const first = Math.floor(own / b.w);
    if (row >= first + stringDrop(tileSize) / tileSize) return own;
    return beadSource(
      cx,
      s,
      beadNear(s.position[cx.strings], b, pointed, Math.min(row, first - 1)),
    );
  }
  return beadSource(cx, s, beadNear(s.position[cx.strings], b, pointed, row));
}

/** `cell`, where there is a bead on it. */
const beadSource = <P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  cell: number,
): number | null => (cx.liftable(s, cell) ? cell : null);

/** The legal moves that carry the piece on `source` to `target`, a unit.
 * Where there is none for a reason the board does not show, `ui` says why. */
const between = <P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  source: number,
  target: number,
  ui: PositionUi,
): M[] => {
  const keep = (m: M) =>
    binderOf(m, cx.from) === source && unitOf(cx, s, binderOf(m, cx.to)) === target;
  const found = cx.movesOf(s, keep);
  if (found.length === 0) ui.refused = cx.refusalOf(s, keep);
  return found;
};

/** The legal move that takes away the piece with a cell on `at`. */
const takeAt = <P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  at: number,
): M | null =>
  cx.takesOf(s).find((m) => binderOf(m, cx.from) === at || binderOf(m, cx.to) === at) ??
  null;

/** Lifts the piece on `at`, which stays lifted until put down. */
const pickUp = (ui: PositionUi, at: number, pointer: Point | null) => {
  LIFT.of(ui).lifted = { from: at, dragged: pointer !== null, pointer, again: false };
};

/** A key or a button, made by the game's carry. */
function interpret<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  ui: PositionUi,
  { ds, p }: Pointer,
  button: number,
): Made<M> {
  // `newUi` gives one: absent, the `Ui` is another game's.
  const { cursor } = ui;
  const { lifted } = LIFT.of(ui);
  if (cursor === undefined) throw new Error("position: a lift with no cursor");
  const held: Held<P, B> = { s, ui, cursor, lifted };
  if (button === LEFT_BUTTON) return pressAlong(cx, held, { ds, p });
  if (button === LEFT_RELEASE && LIFT.of(ui).traced !== null)
    return releaseTraced(cx, held, { ds, p });
  if (button === LEFT_DRAG && lifted?.dragged) {
    LIFT.of(ui).lifted = { ...lifted, pointer: p };
    return UI_UPDATE;
  }
  if (button === LEFT_RELEASE && lifted?.dragged)
    return release(cx, held, lifted, { ds, p });
  if (isCursorMove(button)) {
    if (cx.strings !== undefined && lifted === null)
      return beadArrow(
        tubesOf(cx, s),
        cx.goneOf(s),
        s.position[cx.strings],
        cursor,
        button,
      );
    if (cx.columns) return tubeArrow(tubesOf(cx, s), cx.goneOf(s), cursor, button);
    if (lifted === null || lifted.dragged || cx.walks)
      return gridArrow(cx, s, cursor, button);
    return carryArrow(cx, held, lifted, button);
  }
  if (button === CURSOR_SELECT || button === CURSOR_SELECT2) return select(cx, held);
  if (isCancelKey(button)) {
    if (lifted === null) return hideCursor(cursor) ? UI_UPDATE : null;
    LIFT.of(ui).lifted = null;
    return UI_UPDATE;
  }
  return null;
}

/** A press, and where it is on no piece's cell, along a piece drawn past
 * it, which it holds traced. */
function pressAlong<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  held: Held<P, B>,
  { ds, p }: Pointer,
): Made<M> {
  const { s, ui, lifted } = held;
  // A press whose release never came would take this one's.
  LIFT.of(ui).traced = null;
  const made = press(cx, held, pointedAt(cx, s, ds, p), { ds, p });
  if (lifted !== null || LIFT.of(ui).lifted !== null || cx.along === null) return made;
  const at = cx.along(s, ds, p);
  if (at === null) return made;
  LIFT.of(ui).traced = at;
  return UI_UPDATE;
}

/** The release of a press held along a piece: on it still, it takes it. */
function releaseTraced<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  { s, ui }: Held<P, B>,
  { ds, p }: Pointer,
): Made<M> {
  const traced = LIFT.of(ui).traced;
  LIFT.of(ui).traced = null;
  const at = cx.along?.(s, ds, p) ?? null;
  return (traced !== null && at === traced ? takeAt(cx, s, traced) : null) ?? UI_UPDATE;
}

/** A press: a second tap puts the lifted piece down, and a press on a
 * piece lifts it. */
function press<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  { s, ui, cursor, lifted }: Held<P, B>,
  pointed: number | null,
  pointer: Pointer,
): Made<M> {
  // The pointer takes over from the keyboard's cursor.
  const hid = hideCursor(cursor);
  if (pointed !== null && lifted !== null && !lifted.dragged) {
    // A second tap puts the piece down where it goes.
    const [made, ...rest] = between(cx, s, lifted.from, pointed, ui);
    if (made !== undefined && rest.length === 0) {
      LIFT.of(ui).lifted = null;
      return made;
    }
  }
  const pointedSource =
    pointed === null ? null : sourceUnder(cx, s, pointed, pointer, lifted);
  if (pointedSource !== null) {
    pickUp(ui, pointedSource, pointer.p);
    // A tap on the piece already picked up puts it back.
    const lift = LIFT.of(ui);
    if (lifted?.from === pointedSource && lift.lifted !== null)
      lift.lifted = { ...lift.lifted, again: true };
    return UI_UPDATE;
  }
  LIFT.of(ui).lifted = null;
  return hid || lifted !== null ? UI_UPDATE : null;
}

/** How far from a square's middle, in squares, a piece that may land anywhere is
 * let go of and still lands there; and how near to it a drop means that square
 * and no other, so that one it may not go to sends it back, saying why. */
const LANDS_WITHIN = 1.25;
const AIMED_WITHIN = 0.25;

/** The move that carries the piece on `source` to the nearest square to the
 * pointer that it may go to, itself left out, or `null` where it is
 * near none, or on the middle of one it may not. */
function nearestTo<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  source: number,
  { ds: { tileSize: ts }, p }: Pointer,
  ui: PositionUi,
): M | null {
  const { w, h } = s.board;
  const at = { x: (p.x - border(ts)) / ts - 0.5, y: (p.y - border(ts)) / ts - 0.5 };
  const near = Array.from({ length: w * h }, (_, c) => ({
    c,
    d: distance(at, squareAt(c, s.board)),
  }))
    .filter(({ c, d }) => c !== source && d <= LANDS_WITHIN)
    .sort((a, b) => a.d - b.d);
  if (near.length === 0 || near[0].d < AIMED_WITHIN) return null;
  const why = ui.refused;
  for (const { c } of near) {
    const [made, ...rest] = between(cx, s, source, c, ui);
    if (made !== undefined && rest.length === 0) {
      ui.refused = null;
      return made;
    }
  }
  // What is said is of the square let go on.
  ui.refused = why;
  return null;
}

/** The release of a dragged piece, which puts it down where it goes. */
function release<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  { s, ui }: Held<P, B>,
  lifted: Lifted,
  { ds, p }: Pointer,
): Made<M> {
  const pointed = pointedAt(cx, s, ds, p);
  if (pointed === unitOf(cx, s, lifted.from)) {
    // A tap takes the piece away where it may be.
    const taken = lifted.again ? null : takeAt(cx, s, lifted.from);
    if (taken !== null) {
      LIFT.of(ui).lifted = null;
      return taken;
    }
    // A tap: the piece stays lifted for the second, or goes back.
    LIFT.of(ui).lifted = lifted.again
      ? null
      : { from: lifted.from, dragged: false, pointer: null, again: false };
    return UI_UPDATE;
  }
  const found = pointed === null ? [] : between(cx, s, lifted.from, pointed, ui);
  const near =
    found.length === 0 && cx.walks
      ? nearestTo(cx, s, lifted.from, { ds, p }, ui)
      : null;
  const one = found.length === 1 ? found[0] : (near ?? UI_UPDATE);
  // A move's piece stays lifted until the move lands, which lets it go.
  LIFT.of(ui).lifted = one === UI_UPDATE || one === null ? null : lifted;
  return one;
}

/** The tube nearest `t` that is not `gone`, of the `w` there are or of those
 * `among` holds of, or `null` where there is none. */
const nearestTube = (
  gone: readonly boolean[],
  w: number,
  t: number,
  among: (t: number) => boolean = () => true,
): number | null =>
  Array.from({ length: w }, (_, i) => i)
    .filter((i) => gone[i] !== true && among(i))
    .sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0] ?? null;

/** Where an arrow of `step` tubes goes from tube `from`: along the row to the
 * next that is there, or into the next row that has any, to the nearest. */
function tubeBeyond(
  { w }: TubeBoard,
  gone: readonly boolean[],
  from: number,
  step: number,
): number | null {
  const across = Math.abs(step);
  for (let t = from + step; t >= 0 && t < w; t += step) {
    // A step of one is its own row of one.
    const row = Math.floor(t / across);
    const near = nearestTube(gone, w, t, (i) => Math.floor(i / across) === row);
    if (near !== null) return near;
  }
  return null;
}

/** Among the tubes: along a row of them, or to the row above or below. */
function tubeArrow(
  board: TubeBoard,
  gone: readonly boolean[],
  cursor: GridCursor,
  button: number,
): UiUpdate | null {
  const step = tubeStep(perRowOf(board), button);
  const shown = cursor.visible;
  cursor.visible = true;
  if (step === 0) return null;
  const next = tubeBeyond(board, gone, cursor.x, step);
  if (next === null) return shown ? null : UI_UPDATE;
  cursor.x = next;
  return UI_UPDATE;
}

/** Among the beads: along the string to the next bead, past either end to the
 * near end of the string above or below, and across to the string beside. */
function beadArrow(
  b: TubeBoard,
  gone: readonly boolean[],
  values: ArrayLike<number>,
  cursor: GridCursor,
  button: number,
): UiUpdate | null {
  const y = Math.floor(beadNear(values, b, cursor.x, cursor.y) / b.w);
  const along = button === CURSOR_UP ? -1 : button === CURSOR_DOWN ? 1 : 0;
  if (along !== 0 && y + along >= 0 && y + along < beadsOn(values, b, cursor.x)) {
    cursor.visible = true;
    cursor.y = y + along;
    return UI_UPDATE;
  }
  const was = cursor.x;
  const out = tubeArrow(b, gone, cursor, button);
  // Into the string above by its last bead, and the one below by its first.
  if (along !== 0 && cursor.x !== was) cursor.y = along < 0 ? b.h - 1 : 0;
  return out;
}

/** An arrow with nothing carried moves the cursor; a square the board
 * lacks refuses it, and it stays where it is, shown. */
function gridArrow<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  cursor: GridCursor,
  button: number,
): UiUpdate | null {
  const { w, h } = s.board;
  const next = gridCursorMove(button, cursor.x, cursor.y, w, h);
  if (next !== null && !isSquare(cx, s, next.y * w + next.x))
    return showCursor(cursor) ? UI_UPDATE : null;
  return moveCursor(cursor, button, w, h) ? UI_UPDATE : null;
}

/** An arrow with a piece picked up names a direction, so the target is the
 * one of the piece's moves that lies that way. */
function carryArrow<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  { s, ui, cursor }: Held<P, B>,
  lifted: Lifted,
  button: number,
): Made<M> {
  const delta = cursorDelta(button);
  if (delta === null) return null;
  const at = squareAt(lifted.from, s.board);
  const going = cx
    .movesOf(s, (m) => binderOf(m, cx.from) === lifted.from)
    .filter((m) => {
      const t = squareAt(binderOf(m, cx.to), s.board);
      return Math.sign(t.x - at.x) === delta.dx && Math.sign(t.y - at.y) === delta.dy;
    });
  LIFT.of(ui).lifted = null;
  const [made, ...rest] = going;
  if (made === undefined || rest.length > 0) return UI_UPDATE;
  // The cursor goes with the piece.
  const landed = squareAt(binderOf(made, cx.to), s.board);
  cursor.x = landed.x;
  cursor.y = landed.y;
  cursor.visible = true;
  return made;
}

/** Enter or Space picks up at the cursor, or puts down into the tube or the
 * square it is on, where the piece goes. */
function select<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  { s, ui, cursor, lifted }: Held<P, B>,
): Made<M> {
  const shown = showCursor(cursor);
  const at = cx.columns ? cursor.x : cursor.y * s.board.w + cursor.x;
  if (lifted !== null) {
    const found = cx.columns || cx.walks ? between(cx, s, lifted.from, at, ui) : [];
    LIFT.of(ui).lifted = null;
    return found.length === 1 ? found[0] : UI_UPDATE;
  }
  // A piece that cannot be lifted may be taken away all the same.
  const source =
    cx.strings === undefined
      ? sourceIn(cx, s, at)
      : beadSource(
          cx,
          s,
          beadNear(s.position[cx.strings], tubesOf(cx, s), at, cursor.y),
        );
  const taken = takeAt(cx, s, source ?? at);
  if (taken !== null) return taken;
  if (source === null) return shown ? UI_UPDATE : null;
  pickUp(ui, source, null);
  return UI_UPDATE;
}

/** The unit under the pointer: a tube, or a cell on the board. */
function pointedAt<P extends Layers, M extends object, B>(
  cx: Carry<P, M, B>,
  s: PositionState<P, B>,
  ds: { readonly tileSize: number },
  p: Point,
): number | null {
  if (cx.columns) return tubeUnder(tubesOf(cx, s), ds.tileSize, p);
  const { w, h } = s.board;
  const inset = border(ds.tileSize);
  const x = fromCoord(p.x, ds.tileSize, inset);
  const y = fromCoord(p.y, ds.tileSize, inset);
  return x >= 0 && y >= 0 && x < w && y < h ? y * w + x : null;
}

/** The cursor's step among tubes for an arrow, `perRow` to a row: along it,
 * or to the row above or below. */
function tubeStep(perRow: number, button: number): number {
  if (button === CURSOR_LEFT) return -1;
  if (button === CURSOR_RIGHT) return 1;
  if (button === CURSOR_UP) return -perRow;
  if (button === CURSOR_DOWN) return perRow;
  return 0;
}
