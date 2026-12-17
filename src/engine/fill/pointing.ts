/**
 * How a board of numbers whose every piece the player places points
 * (`glyphs.ts`'s `waysOf`) is played, as upstream Rome is: a drag from a
 * square chooses the value pointing its way, back on the square clearing
 * it, and a release that commits nothing is a tap (the select-or-drag
 * gesture, `mechanics/note-taking-cell.ts`); Enter arms the selection for
 * the arrow key that says a value's way, Space a note's on an empty square,
 * or clears where a value is armed.
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import type { CandidateMove } from "../hint/candidate-hint.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  endDrag,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  moveDrag,
  RIGHT_BUTTON,
  startDrag,
} from "../input/pointer.ts";
import {
  dragEnteredNoteTakingCell,
  type NoteTakingUi,
  releaseHighlightAfterEntry,
  tapNoteTakingCell,
} from "../mechanics/note-taking-cell.ts";
import { type FillBoard, type FillModule, spaceOf } from "./board.ts";
import { glyphsOf, waysOf } from "./glyphs.ts";
import type { FillUi } from "./play.ts";

/** What the input answers for a button that is not its own. */
export const PASS = "pass";

/** The way each arrow key says, a step across the grid. */
const ARROW_WAYS: ReadonlyMap<number, readonly [number, number]> = new Map([
  [CURSOR_UP, [0, -1]],
  [CURSOR_DOWN, [0, 1]],
  [CURSOR_LEFT, [-1, 0]],
  [CURSOR_RIGHT, [1, 0]],
]);

export interface PointingInput<C, D> {
  /** The move or Ui update `button` makes, or {@link PASS}. */
  interpret(
    b: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): CandidateMove | UiUpdate | null | typeof PASS;
  /** The board as the live drag would leave it, for the renderer. */
  previewed(b: FillBoard<C>, ui: FillUi): FillBoard<C>;
}

/** How a pointing board's input reads one module. */
interface Pointing<C, D> {
  readonly module: FillModule<C>;
  readonly ways: NonNullable<ReturnType<typeof waysOf>>;
  readonly cellAt: (b: FillBoard<C>, ds: D, p: Point, ui: NoteTakingUi) => Point | null;
  readonly noteTaking: (ui: FillUi) => NoteTakingUi;
  readonly origin: (tileSize: number, board: FillBoard<C>) => number;
  readonly gap: (tileSize: number) => number;
}

function holds<C, D>(
  at: Pointing<C, D>,
  b: FillBoard<C>,
  c: number,
  v: number,
): boolean {
  return (at.module.domainOf(spaceOf(at.module, b), b.dealt, c) & (1 << v)) !== 0;
}

/** The value pointing way `[dx, dy]` that open cell `c` may hold, or 0: a
 * way its domain does not hold is none. */
function wayValue<C, D>(
  at: Pointing<C, D>,
  b: FillBoard<C>,
  c: number,
  [dx, dy]: readonly [number, number],
): number {
  if (dx === 0 && dy === 0) return 0;
  // The way is the drag's dominant axis, a tie going across.
  const way = Math.abs(dx) < Math.abs(dy) ? [0, Math.sign(dy)] : [Math.sign(dx), 0];
  for (const [v, [wx, wy]] of at.ways)
    if (wx === way[0] && wy === way[1]) return holds(at, b, c, v) ? v : 0;
  return 0;
}

/** The live drag: its cell, the value its way chooses (0 back on the
 * cell), and whether it notes; `null` where none is live. A note goes on
 * an empty cell alone. */
function draggedWay<C, D>(
  at: Pointing<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
): { c: number; v: number; note: boolean } | null {
  const d = ui.drag;
  if (d === undefined || !d.live) return null;
  const c = d.sy * b.w + d.sx;
  const note = ui.dragButton === RIGHT_BUTTON || ui.pencilMode === true;
  const v =
    note && b.values[c] !== 0 ? 0 : wayValue(at, b, c, [d.ex - d.sx, d.ey - d.sy]);
  return { c, v, note };
}

/** Value `v` (0 clearing) put into open cell `c` as a value, or toggled
 * as a note; `UI_UPDATE` where that changes nothing. */
function pointedMove<C, D>(
  ctx: Pointing<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  { c, v, note }: { c: number; v: number; note: boolean },
): CandidateMove | UiUpdate {
  const at = { x: c % b.w, y: Math.floor(c / b.w) };
  if (v > 0 && !holds(ctx, b, c, v)) return UI_UPDATE;
  if (note)
    return v === 0 || b.values[c] !== 0
      ? UI_UPDATE
      : { type: "set", ...at, n: v, pencil: true };
  if (b.values[c] === v) return UI_UPDATE;
  return {
    type: "set",
    ...at,
    n: v,
    pencil: false,
    autoElim: ui.autoPencil ?? false,
  };
}

/** A press, drag or release. */
function pointer<C, D extends { readonly tileSize: number }>(
  ctx: Pointing<C, D>,
  b: FillBoard<C>,
  fillUi: FillUi,
  { ds, p, button }: { ds: D; p: Point; button: number },
): CandidateMove | UiUpdate | null | typeof PASS {
  const ui = ctx.noteTaking(fillUi);
  const drag = fillUi.drag;
  if (drag === undefined) throw new Error("pointing: a Ui with no drag");
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    fillUi.armed = null;
    const at = ctx.cellAt(b, ds, p, ui);
    if (at === null) return PASS;
    // The selection is left alone until the gesture resolves
    // (`note-taking-cell.ts` § "the select-or-drag gesture").
    if (b.fixed[at.y * b.w + at.x]) return null;
    startDrag(drag, at.x, at.y);
    fillUi.dragButton = button;
    return UI_UPDATE;
  }
  if (!drag.live) return null;
  const ts = ds.tileSize;
  const o = ctx.origin(ts, b);
  const pitch = ts + ctx.gap(ts);
  // The square under the pointer, off the board too: its side of the
  // pressed one is all a way reads.
  const before = draggedWay(ctx, b, fillUi);
  moveDrag(drag, fromCoord(p.x, pitch, o), fromCoord(p.y, pitch, o));
  const now = draggedWay(ctx, b, fillUi);
  if (now === null || before === null) return null;
  if (isMouseDrag(button)) return now.v === before.v ? null : UI_UPDATE;
  endDrag(drag);
  const { c, v, note } = now;
  const [x, y] = [c % b.w, Math.floor(c / b.w)];
  if ((note && v === 0) || (!note && v === b.values[c])) {
    const notes = ctx.module.play?.notes === true;
    tapNoteTakingCell(
      ui,
      button,
      { x, y },
      { canEnter: true, canMark: notes && b.values[c] === 0 },
    );
    return UI_UPDATE;
  }
  dragEnteredNoteTakingCell(ui, x, y);
  return pointedMove(ctx, b, fillUi, now);
}

/** A key typed at cell `c` while a note is armed there: its value as a
 * note, outside notes mode, which types notes as ever. */
function typedNote<C, D>(
  ctx: Pointing<C, D>,
  b: FillBoard<C>,
  fillUi: FillUi,
  { c, button }: { c: number; button: number },
): CandidateMove | UiUpdate | typeof PASS {
  const ui = ctx.noteTaking(fillUi);
  if (ui.pencilMode) return PASS;
  const v = glyphsOf(ctx.module, b.dealt as Readonly<Record<string, unknown>>).typed(
    button,
  );
  if (v === null || v === 0) return PASS;
  releaseHighlightAfterEntry(ui);
  return pointedMove(ctx, b, fillUi, { c, v, note: true });
}

/** A key, at the cursor's cell. */
function keyed<C, D>(
  ctx: Pointing<C, D>,
  b: FillBoard<C>,
  fillUi: FillUi,
  button: number,
): CandidateMove | UiUpdate | null | typeof PASS {
  const ui = ctx.noteTaking(fillUi);
  const c = ui.cursor.y * b.w + ui.cursor.x;
  const open = b.fixed[c] === 0;
  const armed = fillUi.armed ?? null;
  if (button === CURSOR_SELECT) {
    if (!open) return null;
    ui.cursor.visible = true;
    ui.cursorFromKeyboard = true;
    fillUi.armed = armed === "value" ? null : "value";
    return UI_UPDATE;
  }
  if (button === CURSOR_SELECT2) {
    if (armed === "value") {
      fillUi.armed = null;
      return open ? pointedMove(ctx, b, fillUi, { c, v: 0, note: false }) : UI_UPDATE;
    }
    if (!open || b.values[c] !== 0) return null;
    ui.cursor.visible = true;
    ui.cursorFromKeyboard = true;
    fillUi.armed = armed === "note" ? null : "note";
    return UI_UPDATE;
  }
  if (armed === null) return PASS;
  // An armed selection takes the next arrow key as it was armed; a value's
  // key is typed as ever, a note where a note was armed.
  const way = ARROW_WAYS.get(button);
  fillUi.armed = null;
  if (way === undefined)
    return armed === "note" ? typedNote(ctx, b, fillUi, { c, button }) : PASS;
  const v = open ? wayValue(ctx, b, c, way) : 0;
  return v === 0
    ? UI_UPDATE
    : pointedMove(ctx, b, fillUi, { c, v, note: armed === "note" });
}

/** The input of `module`'s board where every piece points, `null` on any
 * other: `cellAt` the cell a press lands on, `noteTaking` the note-taking
 * cell's view of the Ui, the board drawn `origin` in, `gap` between
 * squares. */
export function pointingInput<C, D extends { readonly tileSize: number }>(
  module: FillModule<C>,
  cellAt: (b: FillBoard<C>, ds: D, p: Point, ui: NoteTakingUi) => Point | null,
  noteTaking: (ui: FillUi) => NoteTakingUi,
  origin: (tileSize: number, board: FillBoard<C>) => number,
  gap: (tileSize: number) => number,
): PointingInput<C, D> | null {
  const ways = waysOf(module);
  if (ways === null) return null;
  const ctx: Pointing<C, D> = { module, ways, cellAt, noteTaking, origin, gap };
  return {
    interpret(b, ui, ds, p, button) {
      const pointed =
        button === LEFT_BUTTON ||
        button === RIGHT_BUTTON ||
        isMouseDrag(button) ||
        isMouseRelease(button);
      return pointed
        ? pointer(ctx, b, ui, { ds, p, button })
        : keyed(ctx, b, ui, button);
    },
    previewed(b, ui) {
      const now = draggedWay(ctx, b, ui);
      if (now === null) return b;
      const { c, v, note } = now;
      if (note) {
        if (v === 0 || b.pencil === null) return b;
        const pencil = b.pencil.slice();
        pencil[c] ^= 1 << v;
        return { ...b, pencil };
      }
      const values = b.values.slice();
      values[c] = v;
      return { ...b, values };
    },
  };
}
