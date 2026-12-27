/**
 * The hint marks a fill board draws beside the cells: a link between a cell
 * and the clue its mark names, or the arrow a cell aims at a clue at a
 * center, and on an answer on the edges an edge a step asks a value of. A line's clue is no mark of its own: the striped line
 * hatches it.
 */

import { CELL, type MarkKind, SQUARE } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";

/** An edge a step decides, at its half-grid point (`edge-target.ts`), with
 * the value it asks, which its ring draws inside it. */
export interface AskedEdge extends Point {
  readonly value: number;
}

export const ASKED_EDGE: MarkKind<AskedEdge> = { name: "edge", key: CELL.key };

/** A square a step decides, which in a step asking both of the answer's values
 * carries the one it asks, whose piece its ring holds. */
export const ASKED_CELL: MarkKind<Point & { readonly value?: number }> = CELL;

/** A side a step asks the player to tie (`play.tie`), at its half-grid
 * point. */
export const ASKED_TIE: MarkKind<Point> = { name: "tie", key: CELL.key };

/** A clue at a center a step reasons from, at its half-grid point. */
export const CENTER: MarkKind<Point> = { name: "center", key: CELL.key };

/** A clue on a disc at a point a step reasons from, at its place on the
 * grid's points. */
export const POINT: MarkKind<Point> = { name: "point", key: CELL.key };

/** An edge a step reasons from, at its half-grid point: its line is drawn
 * in the hint's outline color. */
export const SIDE: MarkKind<Point> = { name: "side", key: CELL.key };

/** A face of a tiling a step reasons from. On a tiling every mark is named
 * by its element's number, as a point `{ x: number, y: 0 }`. */
export const FACE: MarkKind<Point> = { name: "face", key: CELL.key };

/** A corner of a tiling, the angle two edges make at a dot, and a pair of its
 * edges by `pairKey`: notes a step places or reasons from (`tiling/hint.ts`).
 */
export const CORNER: MarkKind<Point> = { name: "corner", key: CELL.key };
export const PAIR: MarkKind<Point> = { name: "pair", key: CELL.key };

/** A link from cell `cell` to the clue's cell `to`, its orthogonal
 * neighbor. */
export interface FillLink {
  readonly cell: number;
  readonly to: number;
}

export const LINK: MarkKind<FillLink> = {
  name: "link",
  key: (l) => `${l.cell}:${l.to}`,
};

/** An arrow from cell `cell` aimed at the clue at center `to`
 * (`layers/aims.ts`). */
export interface FillAim {
  readonly cell: number;
  readonly to: number;
}

export const AIM: MarkKind<FillAim> = {
  name: "aim",
  key: (a) => `${a.cell}>${a.to}`,
};

/** A line between two islands a step asks to be drawn or limited, by its
 * span's number. */
export const ASKED_SPAN: MarkKind<number> = { name: "span", key: String };

/** A side of a board of turned pieces (`play.turns`) a step asks a note of,
 * by its edge's number, with the value it asks, which its ring draws inside
 * it. A wrapping board's sides have no half-grid point. */
export interface AskedWire {
  readonly edge: number;
  readonly value: number;
}

export const ASKED_WIRE: MarkKind<AskedWire> = {
  name: "wire",
  key: (w) => String(w.edge),
};

/** A side of such a board a step reasons from, by its edge's number. */
export const WIRE_SIDE: MarkKind<number> = { name: "wire-side", key: String };

/** The arrow in a square: the end a link a step asks for leaves by. */
export const ASKED_ARROW: MarkKind<Point> = {
  name: "arrow",
  key: (p) => `${p.x},${p.y}`,
};

/** A link between two squares of a numbered path, by its edge's number: its bar
 * is drawn in the hint's outline color. */
export const PATH_LINK: MarkKind<number> = { name: "path-link", key: String };

/** A square of a whole run's route on a numbered path: each square it fills is
 * ringed, with the path's line through it inside the ring. */
export const ROUTE_PATH: MarkKind<number> = {
  name: "path",
  key: String,
  within: (i) => ({ kind: SQUARE.name, key: String(i) }),
};
