/**
 * Drawing lines along the edges between the squares of a square grid, as
 * Pearl's loop and Path's lines are drawn: what an edge holds, and the drag,
 * click and keys that change it.
 *
 * The left button drags a line from square to square: a rook move a square
 * at a time, drawn back over its own end to take back steps, waiting where it
 * returns to any other square it has passed, stopped by a crossed edge and by
 * a square that would get more lines than it takes. On
 * release it draws a line along every edge it passed, keeping the lines
 * already there, so a drag along a line and on past its end carries the line
 * on; a drag that passes only lines takes them up. Upstream took up the lines
 * a drag started along even where it went on to lay one, and a player tracing
 * a line to continue it lost it (owner, 2026-10-21 for Path, 2026-10-22 for
 * both). A game may say which lines a drag from a square replaces
 * ({@link LineRules.restarts}), as Path's line ahead of a number or of a
 * square in the middle of a line: the drag draws as if they were not there,
 * and once it lays a line its release takes up those it does not lay again. A press released where it began is a click on the edge it
 * was aimed at, and replaces nothing. The right button crosses an edge, and drags to cross every edge it
 * passes, through the engine's sweep.
 *
 * The keyboard: Enter starts a line at the cursor, the arrows carry it,
 * Enter draws it, and Space or a cancel key abandons it. Ctrl+arrow draws or
 * takes up the line on that side and moves along it, Ctrl+Shift+arrow does
 * the same without moving, and Shift+arrow crosses the edge.
 *
 * A game may let the player mark the squares beside the lines
 * ({@link LineInput.squares}): a left click anywhere in a square is then the
 * square's and not an edge's, since a finger tapping a square seldom hits its
 * middle and lines are drawn by dragging, and a right click is the square's near
 * its middle and the edge's elsewhere. A right drag is the squares' too, from
 * wherever in one it begins: it does to each it passes what a right click does
 * to the first (owner, 2026-12-26), and crosses no edge. Space with no line begun is the left
 * click on the cursor's square, and with Shift or Ctrl the right one.
 *
 * A game declares what is the puzzle's ({@link LineRules}): what an edge
 * holds, how many lines a square takes, and whether a drag may close a loop.
 * Its saved move stays its own, made from the edges a release changes.
 *
 * A game may declare its lines directed ({@link LineRules.directed}), as
 * Wordtrail's words read from their first letter: each line runs from one
 * square to the next. A drag lays its lines the way it passes them, a
 * square takes at most one line in and one out, and no run of lines closes
 * on itself. So a drag from the end of a run carries it on, one that ends on
 * a run's first square joins onto its front, and one that sets off from a
 * run's first square, or would meet a run head to head, stops before the
 * square as it stops where a square would take too many lines. A click and
 * Ctrl+arrow lay a line with a direction too ({@link lineDrawing}'s
 * `clickLine`).
 */

import { distance } from "../../board/plane.ts";
import {
  directionOf,
  type EdgeLayout,
  edgeAt,
  edgeBetween,
  edgeMiddle,
  pointAtEdge,
  squareAt,
  squareCenter,
  squareEdges,
} from "../../board/square-edges.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import {
  click,
  drag as dragGesture,
  type PointerAction,
} from "../../input/hint-gesture.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  type GridCursor,
  hideCursor,
  isCancelKey,
  isCursorMove,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_CTRL,
  MOD_SHFT,
  moveCursor,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
  showCursor,
  stripModifiers,
} from "../../input/pointer.ts";
import {
  beginSweep,
  dragMarkVerbs,
  endSweep,
  sweepTo,
  type TargetVerbs,
} from "../../input/target-verb.ts";

// --- what an edge holds -----------------------------------------------------

/** An edge the player has not decided. */
export const OPEN = 0;
/** An edge a line runs along. */
export const LINE = 1;
/** An edge the player has marked as having no line. */
export const CROSS = 2;
export type EdgeMark = typeof OPEN | typeof LINE | typeof CROSS;

/** One edge a move sets. */
export interface EdgeChange {
  readonly edge: number;
  readonly mark: EdgeMark;
  /** In a directed game, the square a line it lays runs from; absent for a
   * line without direction, an open edge and a cross. */
  readonly from?: number;
}

/** What is the puzzle's about drawing its lines. */
export interface LineRules<S extends Board> {
  /** What edge `e` holds, numbered as `square-edges.ts` numbers it. */
  mark(state: S, e: number): EdgeMark;
  /** How many lines square `i` takes. No drag, click or key gives it more. */
  takes(state: S, i: number): number;
  /** Whether a drag back onto its first square closes a loop there, rather
   * than being cut back to it. */
  loops: boolean;
  /** Whether edge `e` is the board's and not the player's, as a wall is: no
   * click, key or drag changes it. Absent, every edge is the player's. */
  fixed?(state: S, e: number): boolean;
  /** The lines a drag that begins on square `i` and steps first to square
   * `toward` replaces: the drag sees them as open, and once it lays a line
   * its release takes up each one it does not lay again. Asked at the first
   * step and not at the press, so a game can take the way the drag sets off
   * as the way it means to redraw. Absent, a drag replaces nothing. */
  restarts?(state: S, i: number, toward: number): readonly number[];
  /** Present where the lines run one way: `from` is the square the line on
   * edge `e` runs from, asked only of an edge holding a line. A square then
   * takes at most one line in and one out, whatever {@link takes} allows,
   * and no run of lines closes on itself. */
  directed?: { from(state: S, e: number): number };
}

interface Board {
  readonly w: number;
  readonly h: number;
}

// --- the drag ---------------------------------------------------------------

/** A line being drawn: the squares it has passed through, in order. */
export interface LineDrag {
  cells: number[];
  /** Whether Enter began it, so that the arrows carry it on and Enter
   * finishes it. */
  keyboard: boolean;
  /** Where the press that began a pointer's drag landed, which says the edge
   * a press released where it began is aimed at. */
  at: Point | null;
  /** The lines it replaces, from {@link LineRules.restarts} on its first
   * square, or `null` before its first step. */
  replaces: readonly number[] | null;
}

/** The `Ui` a line-drawing game holds. */
export interface LineDrawingUi {
  cursor: GridCursor;
  stroke: LineDrag | null;
  /** Where squares are marked: the square the right button was pressed on and
   * where, until a drag or its release; `null` or absent where none is. */
  marking?: { readonly square: number; readonly at: Point } | null;
}

/** The marks of every edge of `state`. */
function marksOf<S extends Board>(rules: LineRules<S>, state: S): EdgeMark[] {
  const g = squareEdges(state.w, state.h);
  return Array.from({ length: g.edgeCount }, (_, e) => rules.mark(state, e));
}

/** The square each edge's line runs from in `state`, or -1 for an edge
 * with no line or a game whose lines have no direction. */
function fromsOf<S extends Board>(
  rules: LineRules<S>,
  state: S,
  marks: readonly EdgeMark[],
): number[] {
  const { directed } = rules;
  return marks.map((m, e) => (directed && m === LINE ? directed.from(state, e) : -1));
}

/** `marks` and `froms` with `changes` made. */
function applyChanges(
  marks: EdgeMark[],
  froms: number[],
  changes: readonly EdgeChange[],
): void {
  for (const c of changes) {
    marks[c.edge] = c.mark;
    froms[c.edge] = c.from ?? -1;
  }
}

/**
 * The edges a drag through `cells` sets: a line along every edge it passes,
 * keeping the lines already there, or, where it passes only lines, every one
 * taken up. A directed game's line runs the way the drag passed it.
 */
function dragChanges<S extends Board>(
  rules: LineRules<S>,
  state: S,
  cells: readonly number[],
): EdgeChange[] {
  const g = squareEdges(state.w, state.h);
  // Each edge passed, and the square the drag passed it from.
  const passed = new Map<number, number>();
  for (let k = 1; k < cells.length; k++)
    passed.set(edgeBetween(g, cells[k - 1], cells[k]), cells[k - 1]);
  const lays = [...passed.keys()].some((e) => rules.mark(state, e) !== LINE);
  const out: EdgeChange[] = [];
  for (const [edge, from] of passed) {
    if (!lays) {
      if (rules.mark(state, edge) !== OPEN) out.push({ edge, mark: OPEN });
    } else if (rules.mark(state, edge) !== LINE) {
      out.push(rules.directed ? { edge, mark: LINE, from } : { edge, mark: LINE });
    }
  }
  return out.sort((x, y) => x.edge - y.edge);
}

/** `rules` as `drag` sees the board: the lines it replaces open. */
function seenBy<S extends Board>(rules: LineRules<S>, drag: LineDrag): LineRules<S> {
  if (!drag.replaces?.length) return rules;
  const open = new Set(drag.replaces);
  return { ...rules, mark: (state, e) => (open.has(e) ? OPEN : rules.mark(state, e)) };
}

/** The edges `drag` would change if released now, which its preview shows:
 * none for no drag or a press that has not left its square. A drag that
 * replaces lines changes nothing until it lays one: then they are taken up
 * but for those it lays again. So a finger that slips along the line it
 * picked up, or traces it, loses none of it (owner, 2026-11-09). */
export function dragPreview<S extends Board>(
  rules: LineRules<S>,
  state: S,
  drag: LineDrag | null,
): EdgeChange[] {
  if (!drag || drag.cells.length < 2) return [];
  const replaces = drag.replaces ?? [];
  if (replaces.length > 0) {
    const g = squareEdges(state.w, state.h);
    let lays = false;
    for (let k = 1; !lays && k < drag.cells.length; k++)
      lays =
        rules.mark(state, edgeBetween(g, drag.cells[k - 1], drag.cells[k])) !== LINE;
    if (!lays) return [];
  }
  const changes = new Map<number, EdgeChange>(
    replaces.map((edge) => [edge, { edge, mark: OPEN }]),
  );
  for (const c of dragChanges(seenBy(rules, drag), state, drag.cells))
    changes.set(c.edge, c);
  return [...changes.values()]
    .filter((c) => rules.mark(state, c.edge) !== c.mark)
    .sort((x, y) => x.edge - y.edge);
}

/** How many lines square `i` has in `marks`. */
function linesAt(state: Board, marks: readonly EdgeMark[], i: number): number {
  const g = squareEdges(state.w, state.h);
  let n = 0;
  for (let d = 0; d < 4; d++) {
    const e = g.around[i * 4 + d];
    if (e >= 0 && marks[e] === LINE) n++;
  }
  return n;
}

/** Whether the lines `marks` and `froms` hold obey a directed game's own
 * rules at squares `at`: each takes at most one line in and one out, and no
 * run of lines through it closes on itself. */
function directedFits(
  state: Board,
  marks: readonly EdgeMark[],
  froms: readonly number[],
  at: readonly number[],
): boolean {
  const g = squareEdges(state.w, state.h);
  /** The square square `i`'s one line out runs to, or -1; `null` where it
   * has two lines in or two out. */
  const next = (i: number): number | null => {
    let ins = 0;
    let to = -1;
    for (let d = 0; d < 4; d++) {
      const e = g.around[i * 4 + d];
      if (e < 0 || marks[e] !== LINE) continue;
      if (froms[e] !== i) ins++;
      else if (to >= 0) return null;
      else to = g.a[e] === i ? g.b[e] : g.a[e];
    }
    return ins > 1 ? null : to;
  };
  for (const i of at) {
    let j = next(i);
    if (j === null) return false;
    // A run closes on itself where following its lines on comes back to
    // where it set off. It runs through each square at most once.
    for (let steps = 0; j >= 0 && steps < g.cells; steps++) {
      if (j === i) return false;
      const k = next(j);
      if (k === null) return false;
      j = k;
    }
  }
  return true;
}

/** Whether the line `change` lays fits: its edge is not crossed out, and
 * neither square it joins has all the lines it takes, or for a directed
 * game, a line in or out already the way this one runs. */
function lineFits<S extends Board>(
  rules: LineRules<S>,
  state: S,
  change: EdgeChange,
): boolean {
  const e = change.edge;
  if (rules.mark(state, e) === CROSS) return false;
  const g = squareEdges(state.w, state.h);
  const marks = marksOf(rules, state);
  const froms = fromsOf(rules, state, marks);
  const ends = [g.a[e], g.b[e]];
  applyChanges(marks, froms, [change]);
  if (ends.some((i) => linesAt(state, marks, i) > rules.takes(state, i))) return false;
  return !rules.directed || directedFits(state, marks, froms, ends);
}

/**
 * Carry `drag` on to square `to`: it walks a square at a time in a
 * straight line toward `to`, so a quick drag along a row loses nothing, and
 * stops where the next edge is crossed out or its line would give a square
 * more lines than it takes. A step off the row and column it is on does
 * nothing, as upstream's do: the drag waits for the pointer to come back.
 *
 * Back onto a square it has passed through, a pointer's drag is cut back to
 * there only where it draws back over its own end: onto the square it just
 * came from, or straight back along its last straight stretch. A player can
 * change their mind mid-stroke (owner, 2026-11-09). Onto any other square it
 * has passed, unless it closes a loop on its first square, it does nothing
 * and keeps all it has drawn: a player drawing a long line in one stroke who
 * brushed an earlier part of it lost everything after (owner, 2026-10-23).
 * The keyboard's is cut back to any square it passed, which is how it takes
 * back steps before Enter, and an arrow cannot brush a square by accident.
 */
function extendDrag<S extends Board>(
  rules: LineRules<S>,
  state: S,
  drag: LineDrag,
  to: number,
): void {
  const { w } = state;
  const g = squareEdges(state.w, state.h);
  const { cells } = drag;
  const seen = cells.indexOf(to);
  const last = cells[cells.length - 1];
  const [lx, ly] = [last % w, Math.floor(last / w)];
  const [tx, ty] = [to % w, Math.floor(to / w)];
  // Every square from `to` to the end in `to`'s row, or every one in its
  // column: the drag drawing back over its end. A loop never closes this way,
  // as its squares are never all in one row or column.
  const retreats =
    seen >= 0 &&
    (cells.slice(seen).every((c) => Math.floor(c / w) === ty) ||
      cells.slice(seen).every((c) => c % w === tx));
  // The smallest loop of squares has four.
  const closing = seen === 0 && rules.loops && cells.length >= 4;
  if (retreats || (seen >= 0 && !closing)) {
    if (retreats || drag.keyboard) cells.length = seen + 1;
    // Back on its first square, the drag may set off another way.
    if (cells.length === 1) drag.replaces = null;
    return;
  }
  if (lx !== tx && ly !== ty) return;
  const step = lx === tx ? (ty > ly ? w : -w) : tx > lx ? 1 : -1;
  drag.replaces ??= rules.restarts?.(state, cells[0], cells[0] + step) ?? [];
  const view = seenBy(rules, drag);
  for (let at = last; at !== to; ) {
    const next = at + step;
    if (cells.includes(next) && !(closing && next === to)) break;
    // Judged on the board as the drag would leave it with this step, since
    // a step that lays a line keeps the lines the drag has passed.
    const e = edgeBetween(g, at, next);
    if (view.mark(state, e) === CROSS) break;
    const marks = marksOf(view, state);
    const froms = fromsOf(view, state, marks);
    applyChanges(marks, froms, dragChanges(view, state, [...cells, next]));
    if ([at, next].some((i) => linesAt(state, marks, i) > view.takes(state, i))) break;
    if (view.directed && !directedFits(state, marks, froms, [at, next])) break;
    cells.push(next);
    at = next;
  }
  // A loop that cannot close is a drag back onto its first square.
  if (closing && drag.keyboard && cells[cells.length - 1] !== to) cells.length = 1;
  if (cells.length === 1) drag.replaces = null;
}

// --- the input --------------------------------------------------------------

/** How a game's board is laid out and what its move is. */
export interface LineInput<S, D, M> {
  /** The board's pixel layout, as `square-edges.ts` aims at an edge in it. */
  layout(ds: D, state: S): EdgeLayout;
  /** The game's move making `changes`, which are never empty. */
  move(state: S, changes: readonly EdgeChange[]): M;
  /** The marks of the squares; absent where no square is marked. */
  readonly squares?: MarkedSquares<S, M>;
}

/** The marks a player puts on the squares beside the lines. */
export interface MarkedSquares<S, M> {
  /** The game's move a click on square `i` makes, `secondary` the right
   * button's, or `null` where it does nothing. */
  click(state: S, i: number, secondary: boolean): M | null;
  /** What square `i` holds as a right drag reads it: the drag goes on to the
   * squares that held what its first did. */
  holds(state: S, i: number): number;
  /** The move a right drag makes on square `i`, or `null` where it passes it
   * by. One begun on such a square marks those it passes all the same. */
  drag(state: S, i: number): M | null;
}

/** A line-drawing game's input, as {@link lineDrawing} builds it. */
export interface LineDrawing<S, U, D, M> {
  interpretMove(state: S, ui: U, ds: D, p: Point, button: number): M | null | UiUpdate;
  /** The right button's drag, which crosses every edge it passes. Not a
   * `Game` member, so the game exports it for its test to play. */
  crossDrag: TargetVerbs<S, U, D, number, M>;
  /** The clicks that make `changes`, a hint step's edges: the left button
   * on each line, the right on each cross. */
  hintGesture(
    state: S,
    ds: D,
    changes: readonly EdgeChange[],
  ): readonly PointerAction[];
  /** `MistakeCheck.clear` for the edges `edges`: each one opened, in one move. */
  clearEdges(state: S, edges: readonly number[]): M[];
  /** `Search.revealOne`: the first line of `solved` that `state` does not draw,
   * or draws the other way round. The crosses are the player's notes, never
   * an element of the answer. */
  revealLine(state: S, solved: S): M | null;
}

/** The input of a game whose player draws lines along the edges of squares:
 * all of it, as the module's header says. */
export function lineDrawing<S extends Board, U extends LineDrawingUi, D, M>(
  rules: LineRules<S>,
  input: LineInput<S, D, M>,
): LineDrawing<S, U, D, M> {
  const base: LineBase<S, D, M> = { rules, input };
  const cx: LineCx<S, U, D, M> = {
    ...base,
    crossDrag: crossDragOf<S, U, D, M>(base),
    squareDrag: squareDragOf<S, U, D, M>(base),
  };
  return {
    interpretMove: (state, ui, ds, p, raw) => interpretMove(cx, state, ui, ds, p, raw),
    crossDrag: cx.crossDrag,
    hintGesture: (state, ds, changes) => hintGesture(cx, state, ds, changes),
    clearEdges: (state, cleared) => clearEdges(cx, state, cleared),
    revealLine: (state, solved) => revealLine(cx, state, solved),
  };
}

/** What the input reads: the game's rules for its edges, and its layout
 * and move. */
interface LineBase<S extends Board, D, M> {
  readonly rules: LineRules<S>;
  readonly input: LineInput<S, D, M>;
}

/** {@link LineBase} with the right button's drags built from it: over the
 * edges, and in its place over the squares where they are marked. */
interface LineCx<S extends Board, U, D, M> extends LineBase<S, D, M> {
  readonly crossDrag: TargetVerbs<S, U, D, number, M>;
  readonly squareDrag: TargetVerbs<S, U, D, number, M> | null;
}

const edgesOf = (state: Board) => squareEdges(state.w, state.h);

const moveOf = <S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  changes: readonly EdgeChange[],
): M | null => (changes.length > 0 ? cx.input.move(state, changes) : null);

const fixedAt = <S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  e: number,
): boolean => cx.rules.fixed?.(state, e) ?? false;

/** The first of `changes` that fits, as a move, or `null`. */
function firstFitting<S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  changes: readonly EdgeChange[],
): M | null {
  const change = changes.find((c) => lineFits(cx.rules, state, c));
  return change ? moveOf(cx, state, [change]) : null;
}

/**
 * A click on edge `e`: a line, or the line taken off it. In a directed game
 * a line laid beside a run's end carries the run on, and one laid beside a
 * run's first square joins onto its front; anywhere else it points right
 * or down. A click on a line that points right or down turns it round
 * where it fits so; otherwise the click takes the line up.
 */
function clickLine<S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  e: number,
): M | null {
  const { rules } = cx;
  if (fixedAt(cx, state, e)) return null;
  const { directed } = rules;
  const g = edgesOf(state);
  const [a, b] = [g.a[e], g.b[e]];
  const off: EdgeChange = { edge: e, mark: OPEN };
  if (rules.mark(state, e) === LINE) {
    if (!directed || directed.from(state, e) !== a) return moveOf(cx, state, [off]);
    return firstFitting(cx, state, [{ edge: e, mark: LINE, from: b }, off]);
  }
  if (!directed) return firstFitting(cx, state, [{ edge: e, mark: LINE }]);
  const runs = (i: number, out: boolean): boolean =>
    [0, 1, 2, 3].some((d) => {
      const f = g.around[i * 4 + d];
      return (
        f >= 0 &&
        rules.mark(state, f) === LINE &&
        (directed.from(state, f) === i) === out
      );
    });
  // A run's end has a line in and none out; its first square the reverse.
  const end = (i: number) => runs(i, false) && !runs(i, true);
  const start = (i: number) => runs(i, true) && !runs(i, false);
  const line = (from: number): EdgeChange => ({ edge: e, mark: LINE, from });
  const ways = [
    ...[a, b].filter(end).map(line),
    ...[a, b].filter(start).map((i) => line(i === a ? b : a)),
    line(a),
    line(b),
  ];
  return firstFitting(cx, state, ways);
}

/** Ctrl+arrow on edge `e` from the cursor's square `i`: the line taken up,
 * or one laid, running from `i` in a directed game. */
function keyLine<S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  e: number,
  i: number,
): M | null {
  if (fixedAt(cx, state, e)) return null;
  if (cx.rules.mark(state, e) === LINE)
    return moveOf(cx, state, [{ edge: e, mark: OPEN }]);
  return firstFitting(cx, state, [
    cx.rules.directed ? { edge: e, mark: LINE, from: i } : { edge: e, mark: LINE },
  ]);
}

/** A cross on edge `e`, or the cross taken off it: nothing on a line. */
function toggleCross<S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  e: number,
): M | null {
  const mark = cx.rules.mark(state, e);
  if (mark === LINE || fixedAt(cx, state, e)) return null;
  return moveOf(cx, state, [{ edge: e, mark: mark === CROSS ? OPEN : CROSS }]);
}

/** The edge a press at `p` is aimed at, or `null` near a square's middle. */
const aimedEdge = <S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  ds: D,
  p: Point,
): number | null => edgeAt(edgesOf(state), cx.input.layout(ds, state), p);

/** How near its middle, in tiles, a right click is a square's own. */
const SQUARE_REACH = 5 / 16;

/** How near its middle, in tiles, a right drag must pass to mark a square: a
 * click at an edge whose pointer slips over it, or a drag that cuts a corner,
 * marks nothing there. */
const DRAG_REACH = 0.45;

/** Whether `p` is near enough the middle of square `i` to be its own click. */
function nearMiddle<S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  ds: D,
  p: Point,
  i: number,
): boolean {
  const layout = cx.input.layout(ds, state);
  const c = squareCenter(edgesOf(state), layout, i);
  const out = Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y));
  return out < layout.tile * SQUARE_REACH;
}

/** The right button's drag over the squares, where they are marked. */
function squareDragOf<S extends Board, U extends LineDrawingUi, D, M>(
  cx: LineBase<S, D, M>,
): TargetVerbs<S, U, D, number, M> | null {
  const { squares, layout } = cx.input;
  if (squares === undefined) return null;
  return dragMarkVerbs<S, U, D, number, M>({
    noun: "square",
    button: "secondary",
    target: (state, ds, p) => {
      const i = squareAt(edgesOf(state), layout(ds, state), p);
      return i < 0 ? null : i;
    },
    apply: squares.drag,
    pointAt: (state, ds, i) => squareCenter(edgesOf(state), layout(ds, state), i),
    sweep: {
      holds: squares.holds,
      within: (ds, state) => layout(ds, state).tile * DRAG_REACH,
    },
  });
}

/** The right button's drag, which crosses every edge it passes. */
function crossDragOf<S extends Board, U extends LineDrawingUi, D, M>(
  cx: LineBase<S, D, M>,
): TargetVerbs<S, U, D, number, M> {
  const { rules, input } = cx;
  return dragMarkVerbs<S, U, D, number, M>({
    noun: "edge",
    button: "secondary",
    target: (state, ds, p) => aimedEdge(cx, state, ds, p),
    apply: (state, e) => toggleCross(cx, state, e),
    pointAt: (state, ds, e) => pointAtEdge(edgesOf(state), input.layout(ds, state), e),
    sweep: {
      holds: rules.mark,
      within: (ds, state) => input.layout(ds, state).tile * 0.3,
      middle: (ds, state, e) => edgeMiddle(edgesOf(state), input.layout(ds, state), e),
    },
  });
}

/** The edge beside the cursor's square in the direction an arrow points,
 * or `null` past the board's side. */
function edgeFromCursor<S extends Board, U extends LineDrawingUi>(
  state: S,
  ui: U,
  button: number,
): number | null {
  const d = cursorDelta(button);
  if (!d) return null;
  const { x, y } = ui.cursor;
  const e = edgesOf(state).around[(y * state.w + x) * 4 + directionOf(d.dx, d.dy)];
  return e >= 0 ? e : null;
}

/** A press, drag or release of either button: a left drag draws a line
 * through the squares it crosses, a right one sweeps crosses. */
function pointerMove<S extends Board, U extends LineDrawingUi, D, M>(
  cx: LineCx<S, U, D, M>,
  state: S,
  ui: U,
  ds: D,
  p: Point,
  button: number,
): M | null | UiUpdate {
  if (button === LEFT_BUTTON || button === LEFT_DRAG || button === LEFT_RELEASE)
    return leftMove(cx, state, ui, ds, p, button);
  if (button === RIGHT_BUTTON) {
    hideCursor(ui.cursor);
    ui.stroke = null;
    if (cx.squareDrag !== null) {
      const square = squareAt(edgesOf(state), cx.input.layout(ds, state), p);
      ui.marking = square < 0 ? null : { square, at: p };
      return UI_UPDATE;
    }
    const e = aimedEdge(cx, state, ds, p);
    if (e !== null)
      beginSweep(cx.crossDrag, state, ui, e, { button, at: p, applied: false });
    return UI_UPDATE;
  }
  if (cx.squareDrag !== null)
    return button === RIGHT_DRAG
      ? markTo(cx, cx.squareDrag, state, ui, ds, p)
      : markClick(cx, state, ui, ds);
  if (button === RIGHT_DRAG) return sweepTo(cx.crossDrag, state, ui, ds, p);
  // RIGHT_RELEASE. A cross drag made its moves as it went; its release is
  // not a click.
  if (endSweep(ui)) return UI_UPDATE;
  const e = aimedEdge(cx, state, ds, p);
  return (e !== null ? toggleCross(cx, state, e) : null) ?? UI_UPDATE;
}

/** The right button let go where squares are marked: a click, of the square or
 * of the edge it was pressed close to, unless it was dragged. */
function markClick<S extends Board, U extends LineDrawingUi, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  ui: U,
  ds: D,
): M | UiUpdate {
  endSweep(ui);
  const marking = ui.marking ?? null;
  ui.marking = null;
  if (marking === null) return UI_UPDATE;
  const { square, at } = marking;
  if (nearMiddle(cx, state, ds, at, square))
    return cx.input.squares?.click(state, square, true) ?? UI_UPDATE;
  const e = aimedEdge(cx, state, ds, at);
  return (e !== null ? toggleCross(cx, state, e) : null) ?? UI_UPDATE;
}

/** The right button dragged to `p` where squares are marked. It is a drag once
 * it is well into another square than the one pressed. */
function markTo<S extends Board, U extends LineDrawingUi, D, M>(
  cx: LineBase<S, D, M>,
  squareDrag: TargetVerbs<S, U, D, number, M>,
  state: S,
  ui: U,
  ds: D,
  p: Point,
): M | null | UiUpdate {
  const marking = ui.marking ?? null;
  if (marking !== null) {
    const g = edgesOf(state);
    const layout = cx.input.layout(ds, state);
    const to = squareAt(g, layout, p);
    if (to < 0 || to === marking.square) return null;
    if (distance(p, squareCenter(g, layout, to)) > layout.tile * DRAG_REACH)
      return null;
    ui.marking = null;
    // A square the drag passes by has nothing to do first.
    const applied = cx.input.squares?.drag(state, marking.square) == null;
    const press = { button: RIGHT_BUTTON, at: marking.at, applied };
    beginSweep(squareDrag, state, ui, marking.square, press);
  }
  return sweepTo(squareDrag, state, ui, ds, p);
}

/** A press, drag or release of the left button, which draws a line. */
function leftMove<S extends Board, U extends LineDrawingUi, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  ui: U,
  ds: D,
  p: Point,
  button: number,
): M | null | UiUpdate {
  const { rules } = cx;
  const squareAtP = () => squareAt(edgesOf(state), cx.input.layout(ds, state), p);
  if (button === LEFT_BUTTON) {
    hideCursor(ui.cursor);
    const i = squareAtP();
    ui.stroke = i < 0 ? null : { cells: [i], keyboard: false, at: p, replaces: null };
    return UI_UPDATE;
  }
  if (button === LEFT_DRAG) {
    if (!ui.stroke || ui.stroke.keyboard) return null;
    const i = squareAtP();
    if (i >= 0) extendDrag(rules, state, ui.stroke, i);
    return UI_UPDATE;
  }
  const drag = ui.stroke;
  if (!drag || drag.keyboard) return null;
  ui.stroke = null;
  if (drag.cells.length > 1)
    return moveOf(cx, state, dragPreview(rules, state, drag)) ?? UI_UPDATE;
  if (cx.input.squares !== undefined)
    return cx.input.squares.click(state, drag.cells[0], false) ?? UI_UPDATE;
  // A press released where it began is a click on the edge it was aimed
  // at, which is more controllable than where it was released.
  const e = drag.at ? aimedEdge(cx, state, ds, drag.at) : null;
  return (e !== null ? clickLine(cx, state, e) : null) ?? UI_UPDATE;
}

/** An arrow key: a plain one moves the cursor, extending a keyboard line
 * that is being drawn, and a modified one marks the edge it points at. */
function arrowMove<S extends Board, U extends LineDrawingUi, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  ui: U,
  button: number,
  rawButton: number,
): M | null | UiUpdate {
  // A modified arrow marks an edge, which is too much to do to a player
  // who cannot yet see where the cursor is, so that one only reveals.
  if (rawButton & (MOD_SHFT | MOD_CTRL)) {
    if (showCursor(ui.cursor)) return UI_UPDATE;
    const e = edgeFromCursor(state, ui, button);
    if (e === null) return null;
    if (!(rawButton & MOD_CTRL)) return toggleCross(cx, state, e);
    const move = keyLine(cx, state, e, ui.cursor.y * state.w + ui.cursor.x);
    if (move && !(rawButton & MOD_SHFT))
      moveCursor(ui.cursor, button, state.w, state.h);
    return move;
  }
  if (!moveCursor(ui.cursor, button, state.w, state.h)) return null;
  if (ui.stroke?.keyboard)
    extendDrag(cx.rules, state, ui.stroke, ui.cursor.y * state.w + ui.cursor.x);
  return UI_UPDATE;
}

/** The select key starts a keyboard line at the cursor, or lays the one
 * being drawn. */
function selectMove<S extends Board, U extends LineDrawingUi, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  ui: U,
): M | null | UiUpdate {
  if (showCursor(ui.cursor)) return UI_UPDATE;
  if (ui.stroke?.keyboard) {
    const drag = ui.stroke;
    ui.stroke = null;
    return moveOf(cx, state, dragPreview(cx.rules, state, drag)) ?? UI_UPDATE;
  }
  const i = ui.cursor.y * state.w + ui.cursor.x;
  ui.stroke = { cells: [i], keyboard: true, at: null, replaces: null };
  return UI_UPDATE;
}

function interpretMove<S extends Board, U extends LineDrawingUi, D, M>(
  cx: LineCx<S, U, D, M>,
  state: S,
  ui: U,
  ds: D,
  p: Point,
  rawButton: number,
): M | null | UiUpdate {
  const button = stripModifiers(rawButton);
  if (
    button === LEFT_BUTTON ||
    button === RIGHT_BUTTON ||
    button === LEFT_DRAG ||
    button === RIGHT_DRAG ||
    button === LEFT_RELEASE ||
    button === RIGHT_RELEASE
  )
    return pointerMove(cx, state, ui, ds, p, button);
  if (isCursorMove(button)) return arrowMove(cx, state, ui, button, rawButton);
  if (button === CURSOR_SELECT) return selectMove(cx, state, ui);
  if (button === CURSOR_SELECT2 || isCancelKey(button)) {
    if (!ui.stroke) {
      if (button !== CURSOR_SELECT2 || cx.input.squares === undefined) return null;
      if (showCursor(ui.cursor)) return UI_UPDATE;
      const secondary = (rawButton & (MOD_SHFT | MOD_CTRL)) !== 0;
      const i = ui.cursor.y * state.w + ui.cursor.x;
      return cx.input.squares.click(state, i, secondary);
    }
    ui.stroke = null;
    return UI_UPDATE;
  }
  return null;
}

// A directed line is a drag from its square, which a click may lay the
// other way round, and so is any line where a click is a square's.
const hintGesture = <S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  ds: D,
  changes: readonly EdgeChange[],
): readonly PointerAction[] =>
  changes.map(({ edge, mark, from }) => {
    const g = edgesOf(state);
    const layout = cx.input.layout(ds, state);
    const start = from ?? (cx.input.squares === undefined ? undefined : g.a[edge]);
    if (mark === LINE && start !== undefined) {
      const to = g.a[edge] === start ? g.b[edge] : g.a[edge];
      return dragGesture(squareCenter(g, layout, start), squareCenter(g, layout, to));
    }
    return click(pointAtEdge(g, layout, edge), mark === LINE ? "primary" : "secondary");
  });

function clearEdges<S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  cleared: readonly number[],
): M[] {
  const move = moveOf(
    cx,
    state,
    cleared.filter((e) => !fixedAt(cx, state, e)).map((edge) => ({ edge, mark: OPEN })),
  );
  return move === null ? [] : [move];
}

function revealLine<S extends Board, D, M>(
  cx: LineBase<S, D, M>,
  state: S,
  solved: S,
): M | null {
  const { rules } = cx;
  for (let e = 0; e < edgesOf(state).edgeCount; e++) {
    if (rules.mark(solved, e) !== LINE) continue;
    const from = rules.directed?.from(solved, e);
    if (rules.mark(state, e) === LINE && from === rules.directed?.from(state, e))
      continue;
    return moveOf(cx, state, [
      from === undefined ? { edge: e, mark: LINE } : { edge: e, mark: LINE, from },
    ]);
  }
  return null;
}
