/**
 * The input of a board whose shapes are laid. With no shape picked it is the
 * board of buttons' alone (`buttons/buttons.ts`). A key of a shape picks it, and
 * again turns it; while one is picked, the right button lays it, held until the
 * release, and the left writes its letter on squares, or on a board that takes
 * no letters lays it too, and takes up a piece it taps. The view drags a shape
 * off its key as that right button (`KeyLabel.drag`).
 */

import { fromCoord } from "../../board/geometry.ts";
import { passed } from "../../board/plane.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { KeyLabel, KeyStatus, Point } from "../../contract/types.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  ESCAPE,
  isCursorMove,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  RIGHT_BUTTON,
  stripModifiers,
} from "../../input/pointer.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import { offSquares } from "../off-squares.ts";
import type { FillUi } from "../play.ts";
import type { Laying } from "./laying.ts";
import { layingOf } from "./layings.ts";
import { shapingUi } from "./ui.ts";

/** The key that puts a picked shape back, so that a press is the board of
 * buttons' again. */
export const BACK_KEY = "B".charCodeAt(0);

/** The key of shape `shape`. */
export const shapeKey = ({ letters }: Pick<Laying, "letters">, shape: number): number =>
  letters.charCodeAt(shape);

/** The keys on screen: each shape, painted in its color `swatchOf` it, and the
 * one that puts it back. */
export const shapeKeys = (
  laying: Laying,
  swatchOf: (shape: number) => number,
): KeyLabel[] => [
  ...[...laying.letters].map((label, shape) => ({
    label,
    button: shapeKey(laying, shape),
    cells: laying.ways[shape][0],
    swatch: swatchOf(shape),
    drag: RIGHT_BUTTON,
  })),
  { label: laying.back, button: BACK_KEY },
];

/** Which key is picked, the way each shape now lies, and which shapes are
 * `used`: on a board that has each once, those of its finished regions. */
export function shapeStatus(
  laying: Laying,
  ui: FillUi,
  used: ReadonlySet<number>,
): KeyStatus[] {
  const { picked, ways } = shapingUi.of(ui);
  const look = (of: number): Pick<KeyStatus, "look" | "spoken"> =>
    of === picked
      ? { look: "picked", spoken: "picked" }
      : used.has(of)
        ? { look: "faint", spoken: "used" }
        : { look: "plain" };
  return [
    ...ways.map(
      (way, shape) =>
        ({
          button: shapeKey(laying, shape),
          cells: laying.ways[shape][way],
          ...look(shape),
        }) as KeyStatus,
    ),
    { button: BACK_KEY, ...look(-1) } as KeyStatus,
  ];
}

/** The squares the picked shape would be laid on: where the pointer holds
 * it, or at the cursor; `null` where it is over none. */
export function heldSquares(
  module: FillModule,
  b: FillBoard,
  ui: FillUi,
): number[] | null {
  const { picked, ways, held } = shapingUi.of(ui);
  if (picked < 0) return null;
  const laying = layingOf(module);
  const { x, y, visible } = ui.cursor;
  const middle = laying.halfGrid ? { x: x / 2, y: y / 2 } : { x: x + 0.5, y: y + 0.5 };
  const at = held ?? (visible ? middle : null);
  return at === null ? null : laying.placedAt(b, picked, ways[picked], at);
}

/** The letters the stroke under way would leave, `null` where there is
 * none. */
export function strokeEdit(
  module: FillModule,
  b: FillBoard,
  ui: FillUi,
  closes = false,
): Edit | null {
  const { picked, stroke } = shapingUi.of(ui);
  const { pencil } = layingOf(module);
  if (stroke === null || pencil === undefined) return null;
  // A tap that takes a piece up does so on its release.
  const edit = pencil(b, picked, stroke.path, closes);
  return closes || edit?.set === undefined ? edit : null;
}

type Tiled = { readonly tileSize: number };
type Interpret<D, M> = (
  b: FillBoard,
  ui: FillUi,
  ds: D,
  p: Point,
  raw: number,
) => M | UiUpdate | null;

/** The cursor on the middle of a square, where a shape goes: of those it
 * touches, the last that is on the board. */
function onSquare(module: FillModule, b: FillBoard, { cursor }: FillUi): void {
  const off = offSquares(module, b);
  const middles = (v: number): number[] => (v % 2 === 1 ? [v] : [v + 1, v - 1]);
  const [x, y] = middles(cursor.y)
    .flatMap((y) => middles(cursor.x).map((x) => [x, y] as const))
    .find(([x, y]) => off?.[((y - 1) / 2) * b.w + (x - 1) / 2] !== 1) ?? [
    cursor.x | 1,
    cursor.y | 1,
  ];
  cursor.x = x;
  cursor.y = y;
}

/** What an arm of the input answers where the button is not its own. */
const PASS = "pass";
type Arm = Edit | UiUpdate | null | typeof PASS;

/** A key that picks a shape, turns it, or puts it back. */
function picks(module: FillModule, b: FillBoard, ui: FillUi, button: number): Arm {
  const s = shapingUi.of(ui);
  const { letters, ways, halfGrid } = layingOf(module);
  const char = String.fromCharCode(button).toUpperCase();
  if (button === ESCAPE || char === String.fromCharCode(BACK_KEY)) {
    if (s.picked < 0) return button === ESCAPE ? PASS : null;
    s.picked = -1;
    return UI_UPDATE;
  }
  const shape = letters.indexOf(char);
  if (shape < 0) return PASS;
  if (s.picked === shape) s.ways[shape] = (s.ways[shape] + 1) % ways[shape].length;
  s.picked = shape;
  if (halfGrid) onSquare(module, b, ui);
  return UI_UPDATE;
}

/** A pointer event with a shape picked: `at` where it is in squares from the
 * grid's corner, and `over` the square a pixel is in, -1 off the grid. */
interface Pointed {
  readonly button: number;
  readonly p: Point;
  readonly at: Point;
  over(p: Point): number;
}

/** The left button pressed on square `c`: a stroke of the letter, the start of a
 * tap on a piece, or the shape held. */
function presses(
  { pencil, takeUp }: Laying,
  b: FillBoard,
  ui: FillUi,
  { p, at }: Pointed,
  c: number,
): void {
  const s = shapingUi.of(ui);
  ui.cursor.visible = false;
  if (pencil !== undefined || takeUp?.(b, c)) s.stroke = { path: [c], last: p };
  else s.held = at;
}

/** A stroke of the letter going on, or let go. */
function strokes(module: FillModule, b: FillBoard, ui: FillUi, on: Pointed): Arm {
  const s = shapingUi.of(ui);
  if (s.stroke === null) return PASS;
  for (const q of passed(s.stroke.last, on.p)) {
    const c = on.over(q);
    if (c >= 0 && !s.stroke.path.includes(c)) s.stroke.path.push(c);
  }
  s.stroke.last = on.p;
  if (!isMouseRelease(on.button)) return UI_UPDATE;
  const made = strokeEdit(module, b, ui, true);
  s.stroke = null;
  return made ?? UI_UPDATE;
}

/** A tap on a piece going on, or let go, which takes the piece up. Off the
 * square it was pressed on it is no tap, and the shape is held instead. */
function taps({ takeUp }: Laying, b: FillBoard, ui: FillUi, on: Pointed): Arm {
  const s = shapingUi.of(ui);
  if (s.stroke === null) return PASS;
  const [c] = s.stroke.path;
  const still = on.over(on.p) === c;
  if (still && !isMouseRelease(on.button)) return UI_UPDATE;
  s.stroke = null;
  if (still) return takeUp?.(b, c) ?? UI_UPDATE;
  s.held = on.at;
  return PASS;
}

/** The pointer with a shape picked. */
function points(module: FillModule, b: FillBoard, ui: FillUi, on: Pointed): Arm {
  const { button } = on;
  const s = shapingUi.of(ui);
  const laying = layingOf(module);
  if (button === LEFT_BUTTON) {
    const c = on.over(on.p);
    if (c < 0) return null;
    presses(laying, b, ui, on, c);
    return UI_UPDATE;
  }
  if (button === RIGHT_BUTTON) {
    ui.cursor.visible = false;
    s.held = on.at;
    return UI_UPDATE;
  }
  if (!isMouseRelease(button) && !isMouseDrag(button)) return PASS;
  const begun =
    laying.pencil !== undefined ? strokes(module, b, ui, on) : taps(laying, b, ui, on);
  if (begun !== PASS) return begun;
  if (s.held === null) return PASS;
  s.held = on.at;
  if (!isMouseRelease(button)) return UI_UPDATE;
  const G = heldSquares(module, b, ui);
  s.held = null;
  return (G === null ? null : laying.layEdit(b, G)) ?? UI_UPDATE;
}

/** The keyboard with a shape picked: the cursor walks the squares, `step`
 * moving it half of one on the half grid, Enter does as a tap, and Space lays the
 * shape. */
function keys(
  module: FillModule,
  b: FillBoard,
  ui: FillUi,
  button: number,
  step: () => unknown,
): Arm {
  const { cursor } = ui;
  const { halfGrid, pencil, takeUp, layEdit } = layingOf(module);
  if (isCursorMove(button)) {
    if (!halfGrid) return PASS;
    const from = { ...cursor };
    step();
    step();
    onSquare(module, b, ui);
    return !from.visible || cursor.x !== from.x || cursor.y !== from.y
      ? UI_UPDATE
      : null;
  }
  if (button !== CURSOR_SELECT && button !== CURSOR_SELECT2) return PASS;
  if (!cursor.visible) {
    cursor.visible = true;
    return UI_UPDATE;
  }
  if (button === CURSOR_SELECT) {
    const { x, y } = halfGrid
      ? { x: (cursor.x - 1) / 2, y: (cursor.y - 1) / 2 }
      : cursor;
    const c = y * b.w + x;
    if (pencil !== undefined) return pencil(b, shapingUi.of(ui).picked, [c], true);
    const taken = takeUp?.(b, c) ?? null;
    if (taken !== null) return taken;
  }
  const G = heldSquares(module, b, ui);
  return G === null ? null : layEdit(b, G);
}

/** The input of `module`'s board drawn `origin` pixels in, over the board of
 * buttons' own, `plain`. */
export function shapingInput<D extends Tiled, M>(
  module: FillModule,
  origin: (tileSize: number, b: FillBoard) => number,
  plain: Interpret<D, M>,
): Interpret<D, M | Edit> {
  return (b, ui, ds, p, raw) => {
    const button = stripModifiers(raw);
    const picked = picks(module, b, ui, button);
    if (picked !== PASS) return picked;
    if (shapingUi.of(ui).picked < 0) return plain(b, ui, ds, p, raw);
    const ts = ds.tileSize;
    const border = origin(ts, b);
    const pointed = points(module, b, ui, {
      button,
      p,
      at: { x: (p.x - border) / ts, y: (p.y - border) / ts },
      over(q) {
        const x = fromCoord(q.x, ts, border);
        const y = fromCoord(q.y, ts, border);
        return x < 0 || y < 0 || x >= b.w || y >= b.h ? -1 : y * b.w + x;
      },
    });
    if (pointed !== PASS) return pointed;
    const keyed = keys(module, b, ui, button, () => plain(b, ui, ds, p, button));
    return keyed !== PASS ? keyed : plain(b, ui, ds, p, raw);
  };
}
