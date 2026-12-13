/**
 * The ties (`play.tie`): each a pair of short bars across the middle of the
 * side two squares share, red where Check & Save found it wrong and in the
 * outline's color where a hint reasons from it, and the square Enter pinned,
 * marked down every side. A tie straddles its two squares, so each draws its
 * own half, in its tile's clip.
 */

import { COL_ERROR, COL_HINT_OUTLINE } from "../../../color/roles.ts";
import type { GameDrawing } from "../../../contract/game.ts";
import type { Point } from "../../../contract/types.ts";
import { drawMarkSides, MARK_ALL } from "../../../render/hint-mark.ts";
import type { OverlaySidecar } from "../../../render/overlay-sidecar.ts";
import type { FillMistake } from "../../answer.ts";
import { type Clues, type FillBoard, spaceOf } from "../../board.ts";
import type { FillUi } from "../../play.ts";
import type { FillSetup } from "../setup.ts";
import { DIRS, dirTo } from "../tile-word.ts";
import type { TileFrame } from "./layer.ts";

/** A cell's word: two bits a side, in `DIRS`'s order, and the pin. */
const PLAYER = 1;
const WRONG = 2;
const CITED = 3;
const SIDE_BITS = 2;
const PIN = 1 << 8;

/** Pack into `into`, a word a cell, the ties of board `b` as shown. */
export function packTies<C extends Clues<C>>(
  cx: FillSetup<C>,
  into: OverlaySidecar,
  b: FillBoard<C>,
  mistakes: readonly FillMistake[],
  cited: ReadonlySet<number>,
  ui: FillUi,
): void {
  into.clear();
  const { tie } = b;
  if (tie === null) return;
  const wrong = new Set(mistakes.filter((m) => m.kind === "tie").map((m) => m.cell));
  const { edgeEnds } = spaceOf(cx.module, b);
  tie.forEach((tied, e) => {
    if (tied !== 1) return;
    const [a, z] = [edgeEnds[2 * e], edgeEnds[2 * e + 1]];
    const code = wrong.has(e) ? WRONG : cited.has(e) ? CITED : PLAYER;
    into.add(a, code << (SIDE_BITS * dirTo(b.w, a, z)));
    into.add(z, code << (SIDE_BITS * dirTo(b.w, z, a)));
  });
  const pin = ui.pencilMode === true ? (ui.pin ?? null) : null;
  if (pin !== null) into.add(pin, PIN);
}

/** The ties on a cell's sides, from its word `word`, its bars in `pencil`. */
export function paintTies(word: number, pencil: number, frame: TileFrame): void {
  if (word === 0) return;
  const { dr, ts, tx, ty } = frame;
  if (word & PIN) {
    const band = {
      box: { x: tx, y: ty, w: ts, h: ts },
      outer: 0,
      inner: Math.max(2, ts >> 4),
    };
    drawMarkSides(dr, band, MARK_ALL, pencil);
  }
  const half = Math.floor(ts / 2);
  DIRS.forEach(([dx, dy], d) => {
    const code = (word >> (SIDE_BITS * d)) & 3;
    if (code === 0) return;
    const color =
      code === WRONG ? COL_ERROR : code === CITED ? COL_HINT_OUTLINE : pencil;
    const at = { x: tx + half + (dx * ts) / 2, y: ty + half + (dy * ts) / 2 };
    drawTieBars(dr, ts, at, dy === 0, color);
  });
}

/** A tie's two bars about `at`, the middle of its side, which runs down the
 * board where `across` says the two squares lie side by side. */
export function drawTieBars(
  dr: GameDrawing,
  ts: number,
  at: Point,
  across: boolean,
  color: number,
): void {
  const reach = Math.round(ts * 0.18);
  const gap = Math.max(2, Math.round(ts * 0.08));
  const t = Math.max(1, Math.round(ts / 16));
  for (const k of [-1, 1]) {
    const off = k * gap - Math.floor(t / 2);
    dr.drawRect(
      across
        ? { x: at.x - reach, y: at.y + off, w: 2 * reach + 1, h: t }
        : { x: at.x + off, y: at.y - reach, w: t, h: 2 * reach + 1 },
      color,
    );
  }
}
