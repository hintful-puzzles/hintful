/** What the player aims at on a board whose squares are marked beside its edges
 * (`play.squares`): the edges, and the squares' middles. */

import { fromCoord } from "../../board/geometry.ts";
import type { Point } from "../../contract/types.ts";
import type { GridCursor } from "../../input/pointer.ts";
import type { Sweep, TargetGeometry } from "../../input/target-verb.ts";
import type { BorderGridSize, BorderOf } from "../../mechanics/border-grid.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { ButtonTargets, Tiled } from "../button-extra.ts";
import {
  edgeGeometry,
  pointOfSquare,
  squareAtPoint,
  squaresOfEdge,
} from "../edge-target.ts";
import type { Edit } from "../edit.ts";
import { holdsLine } from "../line-at.ts";
import { newFillUi } from "../play.ts";
import { squareSlot } from "./state.ts";

/** How near its middle, in tiles, a press addresses a square and not the
 * edge on the side it is nearest. */
const SQUARE_REACH = 1 / 4;

/** How near an edge's line, in pixels, the right button reaches the edge and
 * not the square: a cross on an edge is the rarer mark by far, so it takes a
 * deliberate aim. */
const edgeStrip = (tile: number): number => Math.max(4, Math.floor(tile / 8));

/** The squares of a grid drawn `border` in and the edges between them: a
 * press near a square's middle aims at the square, and any other at the nearest
 * edge. */
export function squaresAndEdges<
  State extends BorderGridSize,
  DrawState extends { readonly tileSize: number },
>(
  border: BorderOf<State>,
): TargetGeometry<State, { cursor: GridCursor }, DrawState, Point> & {
  /** Where the right button's press at `p` aims: `p`, or the middle of its
   * square where `p` is nearer no edge than {@link edgeStrip}. */
  secondaryAim(s: State, ds: DrawState, p: Point): Point;
} {
  const edges = edgeGeometry<State, DrawState>(border);
  /** The square a pixel falls in, its middle and how far out from it the
   * pixel is, or `null` off the grid. */
  const under = (s: State, ds: DrawState, p: Point) => {
    const tile = ds.tileSize;
    const b = border(tile, s);
    const x = fromCoord(p.x, tile, b);
    const y = fromCoord(p.y, tile, b);
    if (x < 0 || y < 0 || x >= s.w || y >= s.h) return null;
    const middle = {
      x: b + x * tile + Math.floor(tile / 2),
      y: b + y * tile + Math.floor(tile / 2),
    };
    const out = Math.max(Math.abs(p.x - middle.x), Math.abs(p.y - middle.y));
    return { x, y, middle, out };
  };
  return {
    noun: "square or edge",
    pointerTarget(s, ds, p, ui) {
      const at = under(s, ds, p);
      if (at !== null && at.out < ds.tileSize * SQUARE_REACH)
        return { x: 2 * at.x + 1, y: 2 * at.y + 1 };
      return edges.pointerTarget(s, ds, p, ui);
    },
    pointAt(s, ds, t) {
      const tile = ds.tileSize;
      const b = border(tile, s);
      const middle = ({ x, y }: Point): Point => ({
        x: b + x * tile + Math.floor(tile / 2),
        y: b + y * tile + Math.floor(tile / 2),
      });
      const c = squareAtPoint(s.w, t);
      if (c >= 0) return middle({ x: c % s.w, y: Math.floor(c / s.w) });
      // Near enough the edge's line that the right button takes it too.
      const [first, second] = squaresOfEdge(t);
      const m = middle(first);
      const reach = Math.floor((7 * tile) / 16);
      return {
        x: m.x + (second.x - first.x) * reach,
        y: m.y + (second.y - first.y) * reach,
      };
    },
    cursorTarget(s, ui) {
      const { x, y } = ui.cursor;
      return x % 2 === 1 && y % 2 === 1 ? { x, y } : edges.cursorTarget(s, ui);
    },
    parkCursor: edges.parkCursor,
    moveCursor: edges.moveCursor,
    secondaryAim(s, ds, p) {
      const at = under(s, ds, p);
      return at !== null && ds.tileSize / 2 - at.out > edgeStrip(ds.tileSize)
        ? at.middle
        : p;
    },
  };
}

/** The Controls paragraph's sentences about the drags of `input.ts`. */
const DRAGS_SAY =
  "Drag from a square that already holds a line, through the squares beside " +
  "it, to draw a line across every edge you cross, or, when the first edge " +
  "has one, to take them away. Any other drag, and every right-drag, marks " +
  "the squares along a row or column as its button marks the first.";

/** Square `s`'s mark set to `v`, or nothing where it is so already, or would
 * say that a square a line runs to or leaves by holds none. */
function marking(module: FillModule, b: FillBoard, s: number, v: number): Edit | null {
  const { play } = module;
  if (v === squareSlot.of(b)[s]) return null;
  if (v === play?.secondary && play?.lines !== undefined && holdsLine(module, b, s))
    return null;
  return { square: [s, v] };
}

/** The edges' sweep where squares are targets too: it draws lines, edge to
 * edge, and the squares' own drag is `input.ts`'s. A square is taken near its
 * middle, where a press aims at it. */
function sweepOf<D extends Tiled>(
  module: FillModule,
  origin: (tileSize: number, board: FillBoard) => number,
  edges: Required<Pick<Sweep<FillBoard, D, Point>, "within" | "middle">>,
): Partial<Sweep<FillBoard, D, Point>> {
  const geometry = squaresAndEdges<FillBoard, D>(origin);
  return {
    buttons: ["primary"],
    // From an edge beside a square holding a line, as the drag that opens
    // there, to edges.
    reaches: (b, first, next) =>
      squareAtPoint(b.w, next) < 0 &&
      squaresOfEdge(first).some(({ x, y }) => {
        const c = y * b.w + x;
        return squareSlot.of(b)[c] === module.play?.primary || holdsLine(module, b, c);
      }),
    says: DRAGS_SAY,
    within: (ds, b, t) =>
      squareAtPoint(b.w, t) < 0 ? edges.within(ds, b, t) : ds.tileSize * 0.3,
    middle: (ds, b, t) =>
      squareAtPoint(b.w, t) < 0
        ? edges.middle(ds, b, t)
        : geometry.pointAt(b, ds, t, newFillUi()),
  };
}

export const squareTargets: ButtonTargets = {
  geometry: (origin) => squaresAndEdges(origin),
  held(b, t) {
    const s = squareAtPoint(b.w, t);
    return s < 0 ? null : squareSlot.of(b)[s];
  },
  set: (module, b, t, v) => marking(module, b, squareAtPoint(b.w, t), v),
  does: ({ squares }, button) =>
    (button === "primary" ? squares?.line : squares?.none) ?? "",
  sweep: sweepOf,
  clicks(b, { square = [] }) {
    const out: Point[] = [];
    for (let i = 0; i < square.length; i += 2)
      if (squareSlot.of(b)[square[i]] !== square[i + 1])
        out.push(pointOfSquare(b.w, square[i]));
    return out;
  },
};
