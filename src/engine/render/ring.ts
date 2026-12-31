/**
 * The hint's ring: the round mark on what a step decides, and the only shape
 * the ring ink is ever drawn in (`GameDrawing.drawRing`).
 *
 * The owner chose its shape (2026-10-25, `make-rings-round`): a rounded
 * rectangle as round as the content allows, which may reach past its element,
 * and never crosses text, its own or a neighbor's. Where nothing round fits,
 * the element is not ringed: {@link ringShape} throws, and the game pads its
 * content or marks the element with another role.
 *
 * Every `GameDrawing` strokes the shape {@link ringShape} returns, so the
 * canvas, the recorder and the SVG view cannot disagree about it.
 */

import type { DrawTextOptions, Point, Rect, RingClear } from "../contract/types.ts";

/** How round a ring must be, as its corner radius over half its short side: a
 * radius of a third of the short side. Below it the mark reads as a box, and
 * a box is the outline's shape. */
export const RING_MIN_ROUNDNESS = 2 / 3;

/** How wide, in CSS pixels, the app edges a hint's marks so they read on any
 * content (`puzzle/mark-flash.ts`); a game draws in CSS pixels too, so a ring
 * keeps this far from content beyond its stroke. */
export const MARK_EDGE_PX = 1;

/** The stroke a ring is drawn with: a path (`rect`, corner `radius`), stroked
 * `thickness` wide and centered on it. */
export interface RingShape {
  readonly rect: Rect;
  readonly radius: number;
  readonly thickness: number;
  /** The side its roundness was measured on, where that is `corner` and not
   * its own short side. */
  readonly corner?: number;
}

/** The step a search over growth and radius takes, in pixels. */
const STEP = 0.5;

/** Distance between two axis-aligned rects; 0 where they touch or overlap. */
function rectDistance(a: Rect, b: Rect): number {
  const dx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w));
  const dy = Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h));
  return Math.hypot(dx, dy);
}

/** Signed distance from (`px`, `py`) to the rounded rect `r` with corner
 * `radius`: negative inside. */
function roundedDistance(r: Rect, radius: number, px: number, py: number): number {
  const qx = Math.abs(px - (r.x + r.w / 2)) - (r.w / 2 - radius);
  const qy = Math.abs(py - (r.y + r.h / 2)) - (r.h / 2 - radius);
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
    Math.min(Math.max(qx, qy), 0) -
    radius
  );
}

const inflate = (r: Rect, d: number): Rect => ({
  x: r.x - d,
  y: r.y - d,
  w: r.w + 2 * d,
  h: r.h + 2 * d,
});

/** How much of a font's size a glyph's ink takes: a digit's height, a digit's
 * advance, and the drop below the baseline of a letter that has one. Measured
 * in Chrome's canvas (2026-10-26) at 100px: digits ascend 0.70 and advance
 * 0.56 in sans-serif and 0.60 in monospace; the tallest glyph ascends 0.74
 * and the deepest descends 0.22. A wide letter (M, W) runs past the advance;
 * the text a ring keeps clear of is digits, signs and single letters. */
const GLYPH_HEIGHT = 0.74;
export const GLYPH_WIDTH = 0.62;
const DESCENT = 0.22;

/** Whether `text` has a glyph that drops below the baseline; capitals, digits
 * and signs sit on it. */
export const hasTail = (text: string): boolean => /[gjpqyQJ,;]/.test(text);

/**
 * The box `text` inks when drawn at `origin` with `options`, the arguments a
 * game passes `GameDrawing.drawText`: what a game hands a ring to keep clear
 * of, so it never estimates a glyph of its own.
 */
export function textBox(origin: Point, options: DrawTextOptions, text: string): Rect {
  const { size, align, baseline } = options;
  const w = text.length * size * GLYPH_WIDTH;
  const descends = hasTail(text) ? size * DESCENT : 0;
  const h = size * GLYPH_HEIGHT;
  const x =
    align === "left" ? origin.x : align === "right" ? origin.x - w : origin.x - w / 2;
  const top = baseline === "mathematical" ? origin.y - h / 2 : origin.y - h;
  return { x, y: top, w, h: h + descends };
}

export type { RingClear };

/** For a ring round an element with no text near it. */
export const NOTHING_TO_CLEAR: RingClear = { enclose: [], avoid: [] };

/** The short side of a box below which a ring may cross its text. The stroke
 * and its rim are a fixed number of pixels, so on a board large enough for
 * its window (Mosaic's 50x50 on a phone) no ring fits clear of a digit, and no
 * padding or other role would make one. */
const RING_CLEARS_FROM_PX = 16;

/**
 * The ring round the element at `box`, clear of the text in `clear`: the
 * stroke, and the {@link MARK_EDGE_PX} the app rims it with, keep off it.
 * The stroke stays inside `room`, the pixels whose repaint the game answers
 * for when the ring moves. It may grow past `box` into `room` by up to half
 * the box's short side, and draw in from it or shift off its center by up to
 * a quarter, to step round a corner's text. The shape nearest the box wins,
 * at the roundest it fits: a circle where the box's corners are free, and a
 * rounded square where text sits in them (the owner's pick, D5). A
 * `centered` ring never shifts: it marks the whole box, and one off the
 * box's middle reads as marking something beside it. Its roundness is
 * measured on the box's short side; where nothing fits so and `corner` is
 * less, on `corner`: a ring round a block of cells, whose corner as large as
 * the block's would cut through the text in its corner square, is then as
 * round at its corners as one round a cell.
 *
 * Throws where none is at least {@link RING_MIN_ROUNDNESS} round, except on a
 * box under {@link RING_CLEARS_FROM_PX}, where the ring is drawn over the text.
 */
export function ringShape(
  box: Rect,
  { enclose, avoid }: RingClear,
  thickness: number,
  room: Rect = box,
  centered = false,
  corner = Number.POSITIVE_INFINITY,
): RingShape {
  const fits = (clear: RingClear) =>
    ringFits(box, clear, thickness, room, centered, corner);
  const shape =
    fits({ enclose, avoid }) ??
    (Math.min(box.w, box.h) < RING_CLEARS_FROM_PX ? fits(NOTHING_TO_CLEAR) : null);
  if (!shape)
    throw new Error(
      `No round ring fits round (${box.x}, ${box.y}, ${box.w}×${box.h}) clear of its ` +
        "text: pad the text, or mark this element with another role",
    );
  return shape;
}

/** The ring {@link ringShape} draws, or `null` where none fits: for a game
 * that sizes its text so one does. */
export function ringFits(
  box: Rect,
  { enclose, avoid }: RingClear,
  thickness: number,
  room: Rect = box,
  centered = false,
  corner = Number.POSITIVE_INFINITY,
): RingShape | null {
  // The search tries every shape against every rect, and a game may hand it all
  // the text on the board.
  const near = inflate(box, ringReach(box) + 1);
  const clear = { enclose, avoid: avoid.filter((c) => rectDistance(near, c) === 0) };
  const fit = roundestFit(
    box,
    clear,
    thickness,
    room,
    centered,
    Number.POSITIVE_INFINITY,
  );
  if (fit !== null || corner >= Math.min(box.w, box.h)) return fit;
  const cornered = roundestFit(box, clear, thickness, room, centered, corner);
  return cornered === null ? null : { ...cornered, corner };
}

/**
 * The box a cell's text keeps inside so that a ring centered on the cell goes
 * round all of it: the largest ring with its stroke in `room`, as round as
 * {@link RING_MIN_ROUNDNESS}, and the cell's box drawn in until its corners
 * clear that ring's. The ring {@link ringShape} then finds is one of the
 * moves and roundnesses it tries.
 */
export function ringContentBox(box: Rect, thickness: number, room: Rect = box): Rect {
  const reach = thickness / 2 + MARK_EDGE_PX;
  const grow = Math.min(
    box.x - room.x,
    box.y - room.y,
    room.x + room.w - (box.x + box.w),
    room.y + room.h - (box.y + box.h),
  );
  const path = inflate(box, Math.floor(grow / STEP) * STEP - thickness / 2);
  const radius = (RING_MIN_ROUNDNESS * Math.min(path.w, path.h)) / 2;
  // The corner of the drawn-in box is the last of it to come inside.
  let lo = 0;
  let hi = Math.min(box.w, box.h) / 2;
  while (hi - lo > STEP / 4) {
    const inset = (lo + hi) / 2;
    const c = inflate(box, -inset);
    if (roundedDistance(path, radius, c.x, c.y) <= -reach) hi = inset;
    else lo = inset;
  }
  return inflate(box, -hi);
}

/** How far past `box` a ring round it may reach, its stroke and edge
 * included: the most it grows plus the most it shifts ({@link movesFor}).
 * Text further off than this cannot be crossed, so a game that keeps the
 * text it hands a ring short may leave that out, and no nearer. */
export function ringReach(box: Rect): number {
  const short = Math.min(box.w, box.h);
  return short / 2 + Math.floor(short / 4) + MARK_EDGE_PX;
}

/** A ring's way off its box: grown by `grow` all round (drawn in where it is
 * negative), then shifted by `dx`, `dy`. */
interface Move {
  readonly grow: number;
  readonly dx: number;
  readonly dy: number;
}

/**
 * The moves a ring on a box of short side `short` may make, nearest the box
 * first (`|grow| + |dx| + |dy|`), and of moves as near, a centered one first,
 * since a ring off its element's middle looks as if it marks something beside
 * it: growth up to half the short side, and drawing in or shifting up to a
 * quarter of it, or not shifting at all where it is `centered`. Made as they
 * are tried, so a ring that fits at once costs one check, and a large box no
 * list.
 */
function* movesFor(short: number, centered: boolean): Generator<Move> {
  const most = Math.floor(short / 4);
  const shiftMost = centered ? 0 : most;
  const maxGrow = short / 2;
  for (let cost = 0; cost <= maxGrow + 2 * shiftMost; cost += STEP)
    for (let shift = 0; shift <= Math.min(Math.floor(cost), 2 * shiftMost); shift++) {
      const g = cost - shift;
      for (const grow of g === 0 ? [0] : [-g, g]) {
        if (grow < -most || grow > maxGrow) continue;
        for (
          let dx = -Math.min(shift, shiftMost);
          dx <= Math.min(shift, shiftMost);
          dx++
        ) {
          const rest = shift - Math.abs(dx);
          if (rest > shiftMost) continue;
          for (const dy of rest === 0 ? [0] : [-rest, rest]) yield { grow, dx, dy };
        }
      }
    }
}

/**
 * Which side of the ring `shape` the rect `c` lies on: wholly inside it or
 * wholly outside it, its stroke and `edge` beyond the stroke kept off, or
 * `crossed` by them.
 */
export function ringSide(
  { rect, radius, thickness }: RingShape,
  c: Rect,
  edge = MARK_EDGE_PX,
): "inside" | "outside" | "crossed" {
  const reach = thickness / 2 + edge;
  // Inside: every corner of the rect is `reach` within the path, which is
  // convex, so the whole rect is.
  const corners = [
    [c.x, c.y],
    [c.x + c.w, c.y],
    [c.x, c.y + c.h],
    [c.x + c.w, c.y + c.h],
  ] as const;
  if (corners.every(([px, py]) => roundedDistance(rect, radius, px, py) <= -reach))
    return "inside";
  // Outside: the band's outer rim is the path's inner rect pushed out by
  // radius + reach, so a rect clears it when it keeps that far from that rect.
  if (rectDistance(inflate(rect, -radius), c) >= radius + reach) return "outside";
  return "crossed";
}

/** How round a fit is tried, roundest first, down to the floor. */
const ROUNDNESS_LEVELS = [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, RING_MIN_ROUNDNESS];

function roundestFit(
  box: Rect,
  { enclose, avoid }: RingClear,
  thickness: number,
  room: Rect,
  centered: boolean,
  corner: number,
): RingShape | null {
  const fits = (path: Rect, radius: number): boolean => {
    const shape = { rect: path, radius, thickness };
    return (
      enclose.every((c) => ringSide(shape, c) === "inside") &&
      avoid.every((c) => ringSide(shape, c) !== "crossed")
    );
  };

  for (const { grow, dx, dy } of movesFor(Math.min(box.w, box.h), centered)) {
    // The stroke's outer rim, which `room` must hold.
    const x = box.x - grow + dx;
    const y = box.y - grow + dy;
    if (
      x < room.x ||
      y < room.y ||
      x + box.w + 2 * grow > room.x + room.w ||
      y + box.h + 2 * grow > room.y + room.h
    )
      continue;
    const grown = inflate(box, grow - thickness / 2);
    const path = { ...grown, x: grown.x + dx, y: grown.y + dy };
    for (const roundness of ROUNDNESS_LEVELS) {
      const radius = (roundness * Math.min(path.w, path.h, corner)) / 2;
      if (radius > 0 && fits(path, radius)) return { rect: path, radius, thickness };
    }
  }
  return null;
}
