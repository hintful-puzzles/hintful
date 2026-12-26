/** The squares off a board whose outline the deal cuts (`space.grid.outline`,
 * `dealt`): what every reader of the board asks, so that none draws, prints or
 * lays a piece on one, and no cursor stops among them. */

import type { Point } from "../contract/types.ts";
import type { GridCursor } from "../input/pointer.ts";
import type { FillBoard, FillModule } from "./board.ts";
import { listOf } from "./space.ts";

const known = new WeakMap<object, Uint8Array | null>();

/** 1 for each square off board `b`; `null` on a board with every square, or
 * whose outline its params give. */
export function offSquares(module: FillModule, b: FillBoard): Uint8Array | null {
  const outline = module.deal?.outline;
  if (outline?.shape !== "dealt") return null;
  const key = b.dealt as object;
  let got = known.get(key);
  if (got === undefined) {
    const { at } = listOf(b.dealt, outline.off as keyof typeof b.dealt);
    got = at.length === 0 ? null : new Uint8Array(b.w * b.h);
    for (const c of at) (got as Uint8Array)[c] = 1;
    known.set(key, got);
  }
  return got;
}

/** The half-grid point (`edge-target.ts`) of the middle of the first square on
 * board `b`, where its cursor starts. */
export function firstMiddle(module: FillModule, b: FillBoard): Point {
  const c = offSquares(module, b)?.indexOf(0) ?? 0;
  return { x: 2 * (c % b.w) + 1, y: 2 * Math.floor(c / b.w) + 1 };
}

/** Whether half-grid point `p` touches a square on the board, `off` those off
 * it: its own, or one either side of an edge or round a corner. */
function touches(off: Uint8Array, { w, h }: FillBoard, p: Point): boolean {
  const near = (v: number): number[] =>
    v % 2 === 1 ? [(v - 1) / 2] : [v / 2 - 1, v / 2];
  return near(p.y).some(
    (y) =>
      y >= 0 && y < h && near(p.x).some((x) => x >= 0 && x < w && off[y * w + x] === 0),
  );
}

type Moves<U> = (b: FillBoard, ui: U, button: number) => boolean;

/** `move`, a step of the cursor over the half grid, taken on across the ground
 * round the board to where it next touches a square on it, and not at all where
 * there is none that way. */
const steppingOver =
  <U extends { cursor: GridCursor }>(module: FillModule, move: Moves<U>): Moves<U> =>
  (b, ui, button) => {
    const off = offSquares(module, b);
    const { cursor } = ui;
    const from = { ...cursor };
    const moved = move(b, ui, button);
    if (off === null || !moved) return moved;
    while (!touches(off, b, cursor)) {
      const { x, y } = cursor;
      move(b, ui, button);
      if (cursor.x !== x || cursor.y !== y) continue;
      cursor.x = from.x;
      cursor.y = from.y;
      return !from.visible;
    }
    return true;
  };

/** `geometry` with its cursor stepping over the ground round a board whose
 * outline is dealt; as it is on any other. */
export const overGround = <
  U extends { cursor: GridCursor },
  G extends { moveCursor: Moves<U> },
>(
  module: FillModule,
  geometry: G & { moveCursor: Moves<U> },
): G =>
  module.deal?.outline?.shape === "dealt"
    ? { ...geometry, moveCursor: steppingOver(module, geometry.moveCursor) }
    : geometry;
