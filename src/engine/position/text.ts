/** A planning game's plain-text board, from what its description draws. */

import { gridText } from "../board/grid-text.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionBoard, PositionState } from "./board.ts";
import { membersOf, type PositionDraw } from "./render.ts";

/** How many characters a cell that shows its diagram takes each way, the rule
 * on its top or left among them. */
const PITCH = 4;

/** The glyph of each cell's value; or, with a `diagram`, each cell three
 * characters square between rules, its glyph at each member within a step. */
export function positionText<P extends Layers, B>(
  { pair, diagram }: PositionDraw,
  { board, position }: PositionState<P, B>,
): string {
  const { w, h } = board;
  const glyph = (c: number): string => pair.glyphs[position[pair.layer][c] ? 1 : 0];
  if (diagram === undefined) return gridText(w, h, (x, y) => glyph(y * w + x));
  return gridText(w * PITCH + 1, h * PITCH + 1, (tx, ty) => {
    const inX = tx % PITCH;
    const inY = ty % PITCH;
    if (inX === 0) return inY === 0 ? "+" : "|";
    if (inY === 0) return "-";
    const x = (tx - inX) / PITCH;
    const y = (ty - inY) / PITCH;
    return marked(board, diagram, x, y, inX - 2, inY - 2) ? glyph(y * w + x) : " ";
  });
}

/** Whether the cell `(dx, dy)` from `(x, y)` is on the board and in its set. */
function marked<B>(
  board: PositionBoard<B>,
  diagram: string,
  x: number,
  y: number,
  dx: number,
  dy: number,
): boolean {
  const { w, h } = board;
  if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) return false;
  return membersOf(board, diagram, y * w + x).includes((y + dy) * w + x + dx);
}
