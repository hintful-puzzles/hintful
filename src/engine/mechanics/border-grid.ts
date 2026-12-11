/**
 * The half-grid edge geometry of a square grid: where a press lands among the
 * edges between squares, and the cursor that steps between those edges and
 * the squares' middles. The fill engine's answer on the edges aims through
 * it (`engine/fill/edge-target.ts`), and a drag over edges takes each near
 * its middle by it.
 *
 * Directions are numbered up, right, down, left, the order upstream's border
 * bytes stored them in; `square-edges.ts` numbers its own, which
 * {@link SQUARE_DIRS} maps to.
 */
import {
  DOWN,
  type EdgeLayout,
  LEFT,
  pointAtSide,
  RIGHT,
  type Side,
  sideAt,
  sideMiddle,
  squareEdges,
  UP,
} from "../board/square-edges.ts";
import { cursorDelta, type GridCursor } from "../input/pointer.ts";
import type { Sweep, TargetGeometry } from "../input/target-verb.ts";

/** Each direction's step, up, right, down, left. */
export const DX = [0, +1, 0, -1] as const;
export const DY = [-1, 0, +1, 0] as const;

/** `square-edges.ts`'s direction for each of this file's. This file numbers
 * directions by the bit each one's border is saved in, which is upstream's
 * order and not the engine's. */
const SQUARE_DIRS: readonly number[] = [UP, RIGHT, DOWN, LEFT];

export function outOfBounds(x: number, y: number, w: number, h: number): boolean {
  return x < 0 || x >= w || y < 0 || y >= h;
}

const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;

// --- geometry ---------------------------------------------------------------

/** Half a tile of slack around the grid, so a border on the outer edge is
 * clickable and drawable. */
const margin = (ts: number): number => Math.floor(ts / 2);

// --- the input mechanic ------------------------------------------------------

/** The size of the grid, all the geometry reads of a state. */
export interface BorderGridSize {
  readonly w: number;
  readonly h: number;
}

/** How far in from the canvas's top left the grid is drawn, by tile size:
 * the mechanic's own {@link margin}, where a board draws none of its own. */
export type BorderOf<State> = (tileSize: number, state: State) => number;

/** The cursor state this mechanic maintains: the collection's shared
 * {@link GridCursor}, but read in HALF-cells — `(2x+1, 2y+1)` is the center of
 * cell `(x,y)`, so an even coordinate names an edge and both-even a corner.
 * That is what lets one cursor address cells and the edges between them without
 * a second state variable, and it is why the traversal below is this module's
 * own rather than `pointer.ts`'s `moveCursor`. */
export interface BorderGridUi {
  cursor: GridCursor;
}

/** An edge between two cells, named from the cell `(x, y)` in direction `dir`.
 * The rim of the grid, with no second cell, is never one. */
export interface BorderEdge {
  x: number;
  y: number;
  dir: number;
}

/**
 * The interior edge nearest a press at `(px, py)`, or `null` outside the grid
 * or on its rim.
 */
function pointerEdge(
  state: BorderGridSize,
  px: number,
  py: number,
  ts: number,
  border = margin(ts),
): BorderEdge | null {
  // No still middle: every press inside a cell aims at one of its sides.
  const side = sideAt(
    squareEdges(state.w, state.h),
    layout(ts, border),
    { x: px, y: py },
    0,
  );
  if (!side) return null;
  return {
    x: side.cell % state.w,
    y: Math.floor(side.cell / state.w),
    dir: SQUARE_DIRS.indexOf(side.dir),
  };
}

/** The board's pixel layout, as `square-edges.ts` aims at an edge in it. */
const layout = (ts: number, border = margin(ts)): EdgeLayout => ({ tile: ts, border });

/** `square-edges.ts`'s side for an edge named from a cell. */
const squareSide = (w: number, { x, y, dir }: BorderEdge): Side => ({
  cell: y * w + x,
  dir: SQUARE_DIRS[dir],
});

/**
 * The mechanic's geometry for the target-verb model: a press addresses the
 * nearest interior edge, and the half-cell cursor (see {@link BorderGridUi})
 * addresses the edge it rests on, or nothing on a corner or a tile center.
 */
export function borderGridGeometry<
  State extends BorderGridSize,
  DrawState extends { readonly tileSize: number },
>(
  border: BorderOf<State> = margin,
): TargetGeometry<State, BorderGridUi, DrawState, BorderEdge> {
  return {
    noun: "edge",
    pointerTarget(s, ds, p) {
      const ts = ds.tileSize;
      return pointerEdge(s, p.x, p.y, ts, border(ts, s));
    },
    pointAt: (s, ds, e) =>
      pointAtSide(
        squareEdges(s.w, s.h),
        layout(ds.tileSize, border(ds.tileSize, s)),
        squareSide(s.w, e),
      ),
    cursorTarget(_s, ui) {
      const { x, y } = ui.cursor;
      if (x % 2 === y % 2) return null;
      // An even coordinate is the line left of, or above, a cell.
      return { x: Math.floor(x / 2), y: Math.floor(y / 2), dir: x % 2 === 0 ? 3 : 0 };
    },
    parkCursor(ui, e) {
      ui.cursor.x = 2 * e.x + 1 + DX[e.dir];
      ui.cursor.y = 2 * e.y + 1 + DY[e.dir];
    },
    moveCursor(s, ui, button) {
      const d = cursorDelta(button);
      if (d === null) return false;
      moveBorderCursor(ui, d, s.w, s.h);
      return true;
    },
  };
}

/** How near its middle a drag takes an edge. Along a line of edges or round
 * a corner, each is taken near its middle: every corner the drag passes is
 * where four edges' catchments meet. */
export function edgeSweepReach<
  State extends BorderGridSize,
  DrawState extends { readonly tileSize: number },
>(
  border: BorderOf<State> = margin,
): Required<Pick<Sweep<State, DrawState, BorderEdge>, "within" | "middle">> {
  return {
    within: (ds) => ds.tileSize * 0.3,
    middle: (ds, s, e) =>
      sideMiddle(
        squareEdges(s.w, s.h),
        layout(ds.tileSize, border(ds.tileSize, s)),
        squareSide(s.w, e),
      ),
  };
}

/** Move the half-cell cursor by one step, clamped inside the grid. Named apart
 * from `pointer.ts`'s `moveCursor` because the traversal genuinely differs: a
 * step here crosses half a cell, from an edge to a center or back. */
function moveBorderCursor(
  ui: BorderGridUi,
  d: { dx: number; dy: number },
  w: number,
  h: number,
): void {
  ui.cursor.visible = true;
  ui.cursor.x = clamp(ui.cursor.x + d.dx, 1, 2 * w - 1);
  ui.cursor.y = clamp(ui.cursor.y + d.dy, 1, 2 * h - 1);
}
