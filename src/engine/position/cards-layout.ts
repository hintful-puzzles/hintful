/**
 * Where the cards of a list board drawn as `cards` lie: the places in rows
 * of `row`, in reading order, under the target's box where the board draws
 * one. The draw (`cards-draw.ts`), the press that finds a card and the
 * cursor's walk all read this one geometry: a tile `ts` square, the gap
 * between two a quarter of that, and the border one gap, as Numgame laid its
 * six places out.
 */

import type { Point, Rect, Size } from "../contract/types.ts";
import { type GridCursor, moveCursor } from "../input/pointer.ts";
import type { TargetGeometry } from "../input/target-verb.ts";

/** What the layout reads of a board of cards. */
export interface CardsShape {
  /** How many places the list has. */
  readonly places: number;
  /** The places in a row. */
  readonly row: number;
  /** Whether a box above the places shows the target. */
  readonly target: boolean;
}

export interface CardsLayout {
  readonly size: Size;
  /** What each place draws in, by place. */
  readonly places: readonly Rect[];
  /** The target's box, or `null` where the board draws none. */
  readonly target: Rect | null;
  /** Half a gap: how far a place's box reaches past its rect, so that the
   * boxes meet and every pixel between them is one place's. */
  readonly half: number;
  /** All the places' boxes together, which a merge crosses. */
  readonly span: Rect;
}

/** A tile's size, in pixels, where the board is first laid out. */
export const PREFERRED_CARDS_TILE = 64;

/** How many rows `shape`'s places fill. */
const rowsOf = (shape: CardsShape): number => Math.ceil(shape.places / shape.row);

/** `r` grown by `by` on every side. */
const grown = (r: Rect, by: number): Rect => ({
  x: r.x - by,
  y: r.y - by,
  w: r.w + 2 * by,
  h: r.h + 2 * by,
});

export function cardsLayout(shape: CardsShape, ts: number): CardsLayout {
  const half = Math.max(2, Math.round(ts / 8));
  const gap = 2 * half;
  const inner = shape.row * ts + (shape.row - 1) * gap;
  const target = shape.target
    ? { x: gap, y: gap, w: inner, h: Math.round(ts * 0.8) }
    : null;
  const top = target === null ? gap : target.y + target.h + gap;
  const places = Array.from({ length: shape.places }, (_, p) => ({
    x: gap + (p % shape.row) * (ts + gap),
    y: top + Math.floor(p / shape.row) * (ts + gap),
    w: ts,
    h: ts,
  }));
  const rows = rowsOf(shape);
  const span = grown(
    { x: gap, y: top, w: inner, h: rows * ts + (rows - 1) * gap },
    half,
  );
  return {
    size: { w: inner + 2 * gap, h: top + rows * (ts + gap) },
    places,
    target,
    half,
    span,
  };
}

const inside = (p: Point, r: Rect): boolean =>
  p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/** The middle of `r`, where a press on it is aimed. */
export const middleOf = (r: Rect): Point => ({
  x: r.x + Math.floor(r.w / 2),
  y: r.y + Math.floor(r.h / 2),
});

/**
 * A board of cards as a press and the cursor find it. Its target is a place
 * as the list's strip holds it, `{ x: place, y: 0 }`, so a gesture reads the
 * cell as on any board, and the cursor is held so too; an arrow walks the
 * rows the cards lie in, and the cursor stays on a place.
 */
export function cardsGrid<State, DrawState extends { readonly tileSize: number }>(
  shapeOf: (s: State) => CardsShape,
): TargetGeometry<State, { cursor: GridCursor }, DrawState, Point> {
  return {
    noun: "number",
    pointerTarget(s, ds, p) {
      const { places, half } = cardsLayout(shapeOf(s), ds.tileSize);
      const at = places.findIndex((r) => inside(p, grown(r, half)));
      return at < 0 ? null : { x: at, y: 0 };
    },
    pointAt(s, ds, t) {
      return middleOf(cardsLayout(shapeOf(s), ds.tileSize).places[t.x]);
    },
    cursorTarget(s, ui) {
      return ui.cursor.x < shapeOf(s).places ? { x: ui.cursor.x, y: 0 } : null;
    },
    parkCursor(ui, t) {
      ui.cursor.x = t.x;
      ui.cursor.y = 0;
    },
    moveCursor(s, ui, button) {
      const { row, places } = shapeOf(s);
      const { cursor } = ui;
      const inRows = {
        x: cursor.x % row,
        y: Math.floor(cursor.x / row),
        visible: cursor.visible,
      };
      if (!moveCursor(inRows, button, row, rowsOf(shapeOf(s)))) return false;
      const at = inRows.y * row + inRows.x;
      // A short last row: the cursor keeps off the places it lacks.
      const changed = cursor.visible !== inRows.visible || at < places;
      if (at < places) cursor.x = at;
      cursor.visible = true;
      return changed;
    },
  };
}
