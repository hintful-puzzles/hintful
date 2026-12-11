/**
 * A square's arrow (`play.links` naming a clue at a center): the player's
 * mark that the square is in the region of the dot it names, drawn in the
 * square and aimed at the dot, in ink, red where Check & Save found it
 * wrong, and in the drag's color where a drag under way would place it. A
 * square the dot sits in the middle of has nothing to aim at, and draws none.
 * Upstream Galaxies' `draw_arrow`, as the hand-written port drew it.
 */

import { COL_ERROR } from "../../../color/roles.ts";
import type { GameDrawing } from "../../../contract/game.ts";
import type { FillMistake } from "../../answer.ts";
import { type Clues, type FillBoard, listOf, spaceOf } from "../../board.ts";
import { COL_INK } from "../palette.ts";
import type { FillSetup } from "../setup.ts";
import type { TileFrame } from "./layer.ts";

/** An aim word's bits: set where the square draws an arrow, the arrow
 * wrong, and its step to the dot in halves of a tile, each offset by
 * {@link AIM_ZERO} in {@link AIM_BITS} bits; then whether a drag under way
 * places it, and the ring round a dot the square lies round, which
 * `sites/centers.ts` draws over it. */
const AIMED = 1;
const AIM_WRONG = 2;
const AIM_SHIFT = 2;
const AIM_BITS = 10;
const AIM_ZERO = 1 << (AIM_BITS - 1);
const AIM_MASK = (1 << AIM_BITS) - 1;
const AIM_PREVIEW = 1 << (AIM_SHIFT + 2 * AIM_BITS);
const RING_SHIFT = AIM_SHIFT + 2 * AIM_BITS + 1;

/** Each square's aim word on `shown`, the board `state` as a drag under way
 * would leave it, with `rings` round the dots it may aim at; 0 where it
 * draws no arrow and lies round no ring; `null` where the board draws
 * none. */
export function aimWords<C extends Clues<C>>(
  cx: FillSetup<C>,
  state: FillBoard<C>,
  shown: FillBoard<C>,
  mistakes: readonly FillMistake[],
  rings: ReadonlyMap<number, number> | null,
): Int32Array | null {
  const kind = cx.aimClues;
  if (kind === null) return null;
  const { w, h } = shown;
  const at = listOf(shown.dealt, kind).at;
  const wrong = new Set(mistakes.filter((m) => m.kind === "mark").map((m) => m.cell));
  const out = new Int32Array(w * h);
  for (let c = 0; c < w * h; c++) {
    const q = shown.mark[c];
    if (q < 0) continue;
    const [dx, dy] = aimStep(w, c, at[q]);
    if (dx === 0 && dy === 0) continue;
    out[c] =
      AIMED |
      (wrong.has(c) ? AIM_WRONG : 0) |
      (q !== state.mark[c] ? AIM_PREVIEW : 0) |
      (((dx + AIM_ZERO) & AIM_MASK) << AIM_SHIFT) |
      (((dy + AIM_ZERO) & AIM_MASK) << (AIM_SHIFT + AIM_BITS));
  }
  // A ring lies over the squares round its dot, which repaint as it comes
  // and goes.
  const sp = spaceOf(cx.module, shown);
  for (const [q, ring] of rings ?? [])
    for (const c of sp.centerCells[at[q]]) out[c] |= ring << RING_SHIFT;
  return out;
}

/** The clearance between an arrow's point and its dot, as a fraction of the
 * tile: the gap a diagonal arrow has (`√2/2 − 1/4 − 1/3 ≈ 1/8`), which keeps
 * an arrow whose dot is half a tile away clear of the disc. */
const DOT_CLEARANCE = 1 / 8;

/** The tile's arrow, where its aim word draws one: a shaft a third of a tile
 * either side of its middle, its point short of the dot where the dot is
 * near, and a head an eighth of a tile each way. */
export function paintAim(drag: number, { dr, ts, tx, ty, aim }: TileFrame): void {
  if ((aim & AIMED) === 0) return;
  drawAim(
    dr,
    ts,
    tx,
    ty,
    [
      ((aim >> AIM_SHIFT) & AIM_MASK) - AIM_ZERO,
      ((aim >> (AIM_SHIFT + AIM_BITS)) & AIM_MASK) - AIM_ZERO,
    ],
    aim & AIM_WRONG ? COL_ERROR : aim & AIM_PREVIEW ? drag : COL_INK,
  );
}

/** The step from cell `c` of a board `w` wide to center `p`, in halves of a
 * tile. */
export function aimStep(w: number, c: number, p: number): readonly [number, number] {
  const across = 2 * w - 1;
  return [
    (p % across) + 1 - (2 * (c % w) + 1),
    Math.floor(p / across) + 1 - (2 * Math.floor(c / w) + 1),
  ];
}

/** An arrow in the tile at `(tx, ty)` aimed `[dx, dy]` halves of a tile. */
export function drawAim(
  dr: GameDrawing,
  ts: number,
  tx: number,
  ty: number,
  [dx, dy]: readonly [number, number],
  color: number,
): void {
  const len = Math.hypot(dx, dy);
  const [ux, uy] = [dx / len, dy / len];
  // The dot is `len / 2` tiles away, and its disc a quarter of a tile across
  // its radius (`sites/centers.ts`).
  const reach = Math.min(
    ts / 3,
    (len * ts) / 2 - Math.floor(ts / 4) - DOT_CLEARANCE * ts,
  );
  const cx = tx + (ts >> 1);
  const cy = ty + (ts >> 1);
  const tip = { x: cx + Math.round(ux * reach), y: cy + Math.round(uy * reach) };
  const tail = { x: cx - Math.round((ux * ts) / 3), y: cy - Math.round((uy * ts) / 3) };
  dr.drawLine(tip, tail, color, 1);
  for (const side of [1, -1]) {
    const hx = Math.round(((-uy * side - ux) * ts) / 8);
    const hy = Math.round(((ux * side - uy) * ts) / 8);
    dr.drawLine(tip, { x: tip.x + hx, y: tip.y + hy }, color, 1);
  }
}
