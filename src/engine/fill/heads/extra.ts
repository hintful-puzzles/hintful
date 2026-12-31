/**
 * The numbers of runs on the wall before each (`play.heads`), the across run's
 * at the upper right and the down run's at the lower left of a line from corner
 * to corner, as a printed Kakuro has them. Each is faint once its run is full,
 * and red where it is broken.
 */

import { COL_ERROR } from "../../color/roles.ts";
import { glyphFont } from "../../render/draw.ts";
import type { FillBoard } from "../board.ts";
import { listOf } from "../clues.ts";
import type { FillExtra, TilesSeen } from "../extra.ts";
import type { TileFrame } from "../render/layers/layer.ts";
import type { FillPalette } from "../render/palette.ts";

/** How a number stands: its bits in its half of the square's word, over its
 * value's. */
const VALUE = 0xff;
const FULL = 0x100;
const BROKEN = 0x200;
/** Where the down run's half begins. */
const DOWN = 10;

/** Whether every square of the run that starts `step` past `head` holds a
 * value: those up to the next one the deal fixed, or the board's edge. */
function full(b: FillBoard, head: number, step: number): boolean {
  const { w, values, fixed } = b;
  const last = step === 1 ? head - (head % w) + w : values.length;
  for (let c = head + step; c < last && fixed[c] === 0; c += step)
    if (values[c] === 0) return false;
  return true;
}

/** The half-word of each number of `kind`, by its square. */
function halves(
  { b, errors }: TilesSeen,
  kind: string,
  step: number,
): (readonly [number, number])[] {
  const { at, v } = listOf(b.dealt, kind);
  const broken = errors.clues.get(kind);
  return [...at].map((c, k) => {
    const how = broken?.has(k) ? BROKEN : full(b, c, step) ? FULL : 0;
    return [c, v[k] | how];
  });
}

/** One number, its middle at a share of the square across and down. */
function paintHead(
  half: number,
  [x, y]: readonly [number, number],
  pal: FillPalette,
  { dr, ts, tx, ty }: TileFrame,
): void {
  const n = half & VALUE;
  if (n === 0) return;
  dr.drawText(
    { x: tx + Math.round(ts * x), y: ty + Math.round(ts * y) },
    glyphFont(Math.floor(ts * 0.36)),
    half & BROKEN
      ? COL_ERROR
      : half & FULL
        ? pal.COL_NUMBER_LIGHT_DONE
        : pal.COL_NUMBER_LIGHT,
    String(n),
  );
}

function paint(word: number, pal: FillPalette, frame: TileFrame): void {
  if (word === 0) return;
  const { dr, ts, tx, ty } = frame;
  dr.drawLine(
    { x: tx, y: ty },
    { x: tx + ts - 1, y: ty + ts - 1 },
    pal.COL_NUMBER_LIGHT_DONE,
    Math.max(1, Math.round(ts / 40)),
  );
  paintHead(word & ((1 << DOWN) - 1), [0.69, 0.28], pal, frame);
  paintHead(word >>> DOWN, [0.31, 0.72], pal, frame);
}

export const heads: FillExtra = {
  has: (play) => play.heads !== undefined,
  drawn: ({ play: { heads: named } }) => {
    if (named === undefined) throw new Error("heads: the board names no runs");
    const { across, down } = named;
    return {
      inTiles: {
        place: "mark",
        pack: (into, seen) => {
          for (const [c, half] of halves(seen, across, 1)) into.add(c, half);
          for (const [c, half] of halves(seen, down, seen.b.w))
            into.add(c, half << DOWN);
        },
        paint,
      },
    };
  },
};
