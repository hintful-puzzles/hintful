/**
 * A board of shapes' input. With no shape picked it is the borders' alone
 * (`buttons/buttons.ts`). A key of a shape picks it, and again turns it; while
 * one is picked, the left button writes its letter on squares and the right
 * lays it, held until the release. The view drags a shape off its key as that
 * right button (`KeyLabel.drag`), so there is one way to lay a piece.
 */

import { fromCoord } from "../../board/geometry.ts";
import { PENTOMINO_LETTERS } from "../../board/pentominoes.ts";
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
import { layEdit, letterEdit, placedAt, WAYS } from "./lay.ts";
import { shapingUi } from "./ui.ts";

/** The key that puts a picked shape back, so that a press draws borders. */
export const BORDERS_KEY = "B".charCodeAt(0);

/** The key of shape `shape`. */
export const shapeKey = (shape: number): number => PENTOMINO_LETTERS.charCodeAt(shape);

/** The keys on screen: each shape, painted in its color `swatchOf` it, and
 * the borders. */
export const shapeKeys = (swatchOf: (shape: number) => number): KeyLabel[] => [
  ...[...PENTOMINO_LETTERS].map((label, shape) => ({
    label,
    button: shapeKey(shape),
    cells: WAYS[shape][0],
    swatch: swatchOf(shape),
    drag: RIGHT_BUTTON,
  })),
  { label: "Borders", button: BORDERS_KEY },
];

/** Which key is picked, the way each shape now lies, and which shapes are
 * `used`: on a board that has each once, those of its finished regions. */
export function shapeStatus(ui: FillUi, used: ReadonlySet<number>): KeyStatus[] {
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
          button: shapeKey(shape),
          cells: WAYS[shape][way],
          ...look(shape),
        }) as KeyStatus,
    ),
    { button: BORDERS_KEY, ...look(-1) } as KeyStatus,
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
  const { x, y, visible } = ui.cursor;
  // The cursor walks the half grid (`edge-target.ts`).
  const at = held ?? (visible ? { x: x / 2, y: y / 2 } : null);
  return at === null ? null : placedAt(module, b, picked, ways[picked], at);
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
  if (stroke === null) return null;
  // A tap that takes a piece up does so on its release.
  const edit = letterEdit(module, b, picked + 1, stroke.path, closes);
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
  const char = String.fromCharCode(button).toUpperCase();
  if (button === ESCAPE || char === String.fromCharCode(BORDERS_KEY)) {
    if (s.picked < 0) return button === ESCAPE ? PASS : null;
    s.picked = -1;
    return UI_UPDATE;
  }
  const shape = PENTOMINO_LETTERS.indexOf(char);
  if (shape < 0) return PASS;
  if (s.picked === shape) s.ways[shape] = (s.ways[shape] + 1) % WAYS[shape].length;
  s.picked = shape;
  onSquare(module, b, ui);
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

/** The pointer with a shape picked. */
function points(module: FillModule, b: FillBoard, ui: FillUi, on: Pointed): Arm {
  const { button, p } = on;
  const s = shapingUi.of(ui);
  if (button === LEFT_BUTTON) {
    const c = on.over(p);
    if (c < 0) return null;
    ui.cursor.visible = false;
    s.stroke = { path: [c], last: p };
    return UI_UPDATE;
  }
  if (button === RIGHT_BUTTON) {
    ui.cursor.visible = false;
    s.held = on.at;
    return UI_UPDATE;
  }
  const released = isMouseRelease(button);
  if (!released && !isMouseDrag(button)) return PASS;
  if (s.stroke !== null) {
    for (const q of passed(s.stroke.last, p)) {
      const c = on.over(q);
      if (c >= 0 && !s.stroke.path.includes(c)) s.stroke.path.push(c);
    }
    s.stroke.last = p;
    if (!released) return UI_UPDATE;
    const made = strokeEdit(module, b, ui, true);
    s.stroke = null;
    return made ?? UI_UPDATE;
  }
  if (s.held === null) return PASS;
  s.held = on.at;
  if (!released) return UI_UPDATE;
  const G = heldSquares(module, b, ui);
  s.held = null;
  return (G === null ? null : layEdit(module, b, G)) ?? UI_UPDATE;
}

/** The keyboard with a shape picked: the cursor walks the squares, `step`
 * moving it half of one, Enter writes the letter as a tap does, and Space lays
 * the shape. */
function keys(
  module: FillModule,
  b: FillBoard,
  ui: FillUi,
  button: number,
  step: () => unknown,
): Arm {
  const { cursor } = ui;
  if (isCursorMove(button)) {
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
    const c = ((cursor.y - 1) / 2) * b.w + (cursor.x - 1) / 2;
    return letterEdit(module, b, shapingUi.of(ui).picked + 1, [c], true);
  }
  const G = heldSquares(module, b, ui);
  return G === null ? null : layEdit(module, b, G);
}

/** The input of `module`'s board drawn `origin` pixels in, over the borders'
 * own, `borders`. */
export function shapingInput<D extends Tiled, M>(
  module: FillModule,
  origin: (tileSize: number, b: FillBoard) => number,
  borders: Interpret<D, M>,
): Interpret<D, M | Edit> {
  return (b, ui, ds, p, raw) => {
    const button = stripModifiers(raw);
    const picked = picks(module, b, ui, button);
    if (picked !== PASS) return picked;
    if (shapingUi.of(ui).picked < 0) return borders(b, ui, ds, p, raw);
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
    const keyed = keys(module, b, ui, button, () => borders(b, ui, ds, p, button));
    return keyed !== PASS ? keyed : borders(b, ui, ds, p, raw);
  };
}
