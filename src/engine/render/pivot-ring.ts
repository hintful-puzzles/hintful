/**
 * The marks of a square block of tiles that turns about its middle: the dot at
 * its pivot, and the hint's ring there with an arrow inside it the way the
 * block turns.
 */

import type { GameDrawing } from "../contract/game.ts";
import type { Point, Rect } from "../contract/types.ts";
import { MARK_EDGE_PX, type RingClear, type RingShape, ringShape } from "./ring.ts";

/** The square round the dot at the pivot of the block of `n` tiles a side
 * whose top left corner is at `corner`. An even block's pivot is a grid
 * corner, in the gap between tiles; an odd block's is its middle tile, where
 * the dot sits below the number. */
export function pivotDot(corner: Point, n: number, ts: number): Rect {
  const r = Math.max(2, Math.round(ts / 26));
  const x = corner.x + (n * ts) / 2;
  const y = corner.y + (n * ts) / 2 + (n % 2 === 1 ? ts * 0.32 : 0);
  return { x: x - r, y: y - r, w: 2 * r, h: 2 * r };
}

/** The ring round a turning block's pivot at `center`, as large as the
 * numbers round it allow, with a curved arrow inside showing which way the
 * block turns, round the middle number an odd block's ring encloses. The
 * arrow's gap is at the bottom, where an odd block's pivot dot sits under its
 * middle number. */
export function drawPivotRing(
  dr: GameDrawing,
  center: Point,
  ts: number,
  clear: RingClear,
  room: Rect,
  clockwise: boolean,
): void {
  const thickness = Math.max(2, Math.floor(ts / 16));
  const boxOf = (side: number): Rect => ({
    x: center.x - side / 2,
    y: center.y - side / 2,
    w: side,
    h: side,
  });
  const fitting = (side: number): RingShape | null => {
    try {
      return ringShape(boxOf(side), clear, thickness, room);
    } catch {
      return null;
    }
  };
  // Half the room: past that the ring reaches the next numbers out.
  const largest = Math.round(room.w / 2);
  let side = largest;
  let shape = fitting(side);
  while (!shape && side > ts / 2) shape = fitting(--side);
  // Nothing fits: `drawRing` says so.
  if (!shape) side = largest;
  const rect = shape?.rect ?? boxOf(side);
  const inner = Math.min(rect.w, rect.h) / 2 - thickness / 2 - MARK_EDGE_PX;
  const middle = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
  // The arrow keeps as far from the number it goes round as the ring does.
  const within = Math.max(
    0,
    ...clear.enclose.flatMap((r) =>
      [r.x - middle.x, r.x + r.w - middle.x].flatMap((dx) =>
        [r.y - middle.y, r.y + r.h - middle.y].map((dy) => Math.hypot(dx, dy)),
      ),
    ),
  );
  dr.drawRing(boxOf(side), clear, thickness, {
    room,
    inside: (ink) =>
      drawTurnArrow(
        dr,
        middle,
        { inner, within: within + MARK_EDGE_PX },
        ts,
        clockwise,
        ink,
      ),
  });
}

/** A three-quarter arc round `center`, between `within` and `inner` out from
 * it, with its head at the end the turn goes toward. */
function drawTurnArrow(
  dr: GameDrawing,
  center: Point,
  { inner, within }: { inner: number; within: number },
  ts: number,
  clockwise: boolean,
  ink: number,
): void {
  const width = Math.max(1, Math.round(ts / 20));
  // The head's base reaches `head` either side of the arc's middle line, and
  // touches neither the ring nor what the arc goes round.
  const head = Math.min(Math.max(3, 2 * width), (inner - 1 - within) / 2);
  // On a tile too small for its number to read, the ring is too small to
  // hold an arrow beside the head's own width: it is left out.
  if (head < width / 2 + 1) return;
  const mid = inner - 1 - head;
  const outer = mid + width / 2;
  // Screen angles run clockwise, y being down. The gap is centered on the
  // bottom (π/2): the arc leaves one side of it and the head points into it
  // from the other.
  const sign = clockwise ? 1 : -1;
  const gap = 0.75 * Math.PI;
  const start = Math.PI / 2 + (sign * gap) / 2;
  const sweep = sign * (2 * Math.PI - gap);
  const at = (r: number, a: number): Point => ({
    x: center.x + r * Math.cos(a),
    y: center.y + r * Math.sin(a),
  });
  const steps = 24;
  const band: Point[] = [];
  for (let k = 0; k <= steps; k++) band.push(at(outer, start + (sweep * k) / steps));
  for (let k = steps; k >= 0; k--)
    band.push(at(outer - width, start + (sweep * k) / steps));
  dr.drawPolygon(band, ink, ink);
  const end = start + sweep;
  // The head: a triangle whose base straddles the arc's end, pointing along
  // the turn.
  const tip = start + sweep + sign * ((1.6 * head) / mid);
  dr.drawPolygon([at(mid + head, end), at(mid, tip), at(mid - head, end)], ink, ink);
}
