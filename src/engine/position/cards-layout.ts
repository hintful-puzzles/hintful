/**
 * Where the cards of a list board drawn as `cards` lie: the places in rows
 * of `row`, in reading order, under the target's box where the board draws
 * one, and over the row of a `pick`'s buttons where its gesture has one. The
 * draw (`cards-draw.ts`), the press that finds a card or a button and the
 * cursor's walk all read this one geometry: a tile `ts` square, the gap
 * between two a quarter of that, and the border one gap, as Numgame laid its
 * six places and four operators out.
 */

import type { Point, Rect, Size } from "../contract/types.ts";
import { cursorDelta, type GridCursor } from "../input/pointer.ts";
import type { TargetGeometry } from "../input/target-verb.ts";

/** What the layout reads of a board of cards. */
export interface CardsShape {
  /** How many places the list has. */
  readonly places: number;
  /** The places in a row. */
  readonly row: number;
  /** Whether a box above the places shows the target. */
  readonly target: boolean;
  /** How many buttons the row under the places has, 0 for none. */
  readonly buttons: number;
}

export interface CardsLayout {
  readonly size: Size;
  /** What each place draws in, by place. */
  readonly places: readonly Rect[];
  /** The target's box, or `null` where the board draws none. */
  readonly target: Rect | null;
  /** What each button draws in, in the row's order. */
  readonly buttons: readonly Rect[];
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
  // The buttons share the places' width, each its whole share of it.
  const below = top + rows * (ts + gap);
  const tall = Math.round(ts * 0.7);
  const pitch = (inner + gap) / Math.max(1, shape.buttons);
  const buttons = Array.from({ length: shape.buttons }, (_, k) => {
    const x = gap + Math.round(k * pitch);
    return { x, y: below, w: Math.round((k + 1) * pitch) - x, h: tall };
  });
  return {
    size: { w: inner + 2 * gap, h: below + (shape.buttons > 0 ? tall + gap : 0) },
    places,
    target,
    buttons,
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
 * A board of cards as a press and the cursor find it. A card is a place as
 * the list's strip holds it, `{ x: place, y: 0 }`, so a gesture reads the
 * cell as on any board, and a button is `{ x: its index, y: 1 }`; the cursor
 * is held so too. An arrow walks the rows the cards lie in, then the row of
 * buttons, and keeps to the row it comes to, as Numgame's did.
 */
export function cardsGrid<State, DrawState extends { readonly tileSize: number }>(
  shapeOf: (s: State) => CardsShape,
  noun = "number",
): TargetGeometry<State, { cursor: GridCursor }, DrawState, Point> {
  /** How many targets row `y` of the cursor's walk has. */
  const widthOf = (shape: CardsShape, y: number): number => {
    const rows = rowsOf(shape);
    if (y >= rows) return shape.buttons;
    return Math.min(shape.row, shape.places - y * shape.row);
  };
  return {
    noun,
    pointerTarget(s, ds, p) {
      const { places, buttons, half } = cardsLayout(shapeOf(s), ds.tileSize);
      const at = places.findIndex((r) => inside(p, grown(r, half)));
      if (at >= 0) return { x: at, y: 0 };
      const k = buttons.findIndex((r) => inside(p, grown(r, half)));
      return k < 0 ? null : { x: k, y: 1 };
    },
    pointAt(s, ds, t) {
      const { places, buttons } = cardsLayout(shapeOf(s), ds.tileSize);
      return middleOf(t.y === 0 ? places[t.x] : buttons[t.x]);
    },
    cursorTarget(s, ui) {
      const { x, y } = ui.cursor;
      const shape = shapeOf(s);
      return x < (y === 0 ? shape.places : shape.buttons) ? { x, y } : null;
    },
    parkCursor(ui, t) {
      ui.cursor.x = t.x;
      ui.cursor.y = t.y;
    },
    moveCursor(s, ui, button) {
      const d = cursorDelta(button);
      if (d === null) return false;
      const shape = shapeOf(s);
      const { cursor } = ui;
      const rows = rowsOf(shape) + (shape.buttons > 0 ? 1 : 0);
      const [rx, ry] =
        cursor.y === 0
          ? [cursor.x % shape.row, Math.floor(cursor.x / shape.row)]
          : [cursor.x, rows - 1];
      const ny = Math.min(rows - 1, Math.max(0, ry + d.dy));
      const nx = Math.min(widthOf(shape, ny) - 1, Math.max(0, rx + d.dx));
      const onButtons = ny >= rowsOf(shape);
      const next = onButtons ? { x: nx, y: 1 } : { x: ny * shape.row + nx, y: 0 };
      const changed = !cursor.visible || next.x !== cursor.x || next.y !== cursor.y;
      cursor.x = next.x;
      cursor.y = next.y;
      cursor.visible = true;
      return changed;
    },
  };
}
