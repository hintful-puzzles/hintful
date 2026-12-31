/**
 * The marks on the squares (`play.squares`): a square a line runs to, or marked
 * to hold one, wears a bed, and one marked to hold none a cross, or the shaded
 * piece, red where a rule breaks at it.
 */

import type { GameDrawing } from "../../contract/game.ts";
import type { Rect } from "../../contract/types.ts";
import type { LiveErrors } from "../../render/live-errors.ts";
import type { OverlaySidecar } from "../../render/overlay-sidecar.ts";
import { drawPiece, drawRuledOutCross, SHADED_SHAPE } from "../../render/piece.ts";
import { PAINTERS } from "../../render/pieces/index.ts";
import { type FillBoard, type FillModule, spaceOf } from "../board.ts";
import type { TilesSeen } from "../extra.ts";
import type { FillPlay } from "../play.ts";
import type { TileFrame } from "../render/layers/layer.ts";
import type { FillPalette } from "../render/palette.ts";
import { EDGE_VALUE_BITS } from "../render/tile-word.ts";
import { squareSlot } from "./state.ts";

type SquarePlay = Pick<NonNullable<FillPlay["squares"]>, "paint">;

/** A square's word. */
const HELD = 1;
const NONE = 2;
const BROKEN = 4;

/** How large a shaded square is drawn inside its ring, of the piece it asks
 * for. */
const SHADE_IN_RING = 0.5;

/** The shaded squares a rule breaks at. The answer is on the edges, and a
 * shaded square's are drawn as nothing, so it is one whose every edge a break
 * names that wears it. */
function brokenShades(
  module: FillModule,
  play: FillPlay,
  b: FillBoard,
  { byRule }: LiveErrors,
): (c: number) => boolean {
  if (play.squares?.paint !== "shade") return () => false;
  const { cellEdges } = spaceOf(module, b);
  const lists = [...byRule.values()].flat().map((at) => new Set(at));
  return (c) =>
    lists.some(
      (at) => at.size > 0 && cellEdges[c].every((e) => at.has(e) || b.fixed[e] !== 0),
    );
}

/** Packs into `into`, a word a square, what each square shows: a line, its
 * mark's or one of its sides', else its mark of none. */
export function packSquares(
  module: FillModule,
  play: FillPlay,
  into: OverlaySidecar,
  { b, sides, errors }: TilesSeen,
): void {
  const broken = brokenShades(module, play, b, errors);
  const lined = (c: number): boolean =>
    [0, 1, 2, 3].some(
      (d) =>
        ((sides[c] >> (EDGE_VALUE_BITS * d)) & ((1 << EDGE_VALUE_BITS) - 1)) ===
        play.primary,
    );
  squareSlot.of(b).forEach((mark, c) => {
    if (mark === play.primary || lined(c)) into.add(c, HELD);
    else if (mark === play.secondary) into.add(c, NONE | (broken(c) ? BROKEN : 0));
  });
}

/** The bed of a square that holds a line. */
export const bedOf = (word: number, { COL_MARK }: FillPalette): number | null =>
  word & HELD ? COL_MARK : null;

/** A square the player marked to hold no line. */
export function paintSquare(
  { paint }: SquarePlay,
  word: number,
  { COL_MARK }: FillPalette,
  { dr, tile }: TileFrame,
): void {
  if (!(word & NONE)) return;
  if (paint === undefined) drawRuledOutCross(dr, tile, COL_MARK + 1);
  else PAINTERS.shade.paint(dr, tile, [COL_MARK + 1], (word & BROKEN) !== 0);
}

/** What a square asked to hold no line would wear, inside its ring. */
export function drawAsked(
  { paint }: SquarePlay,
  dr: GameDrawing,
  tile: Rect,
  ink: number,
): void {
  if (paint === "shade") drawPiece(dr, tile, SHADED_SHAPE, ink, SHADE_IN_RING);
  else drawRuledOutCross(dr, tile, ink);
}
