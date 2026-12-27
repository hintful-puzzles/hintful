/** The hint's rings and outlines (`hint.ts`), over every tile and every
 * frame: `HintMarks.paint` always draws. */

import type { GameDrawing } from "../../../contract/game.ts";
import type { Rect } from "../../../contract/types.ts";
import type { MarkCell } from "../../../render/hint-mark.ts";
import {
  drawPiece,
  drawRuledOutCross,
  JOINED_OPEN,
  SHADED_SHAPE,
} from "../../../render/piece.ts";
import type { HintPass } from "../hint.ts";
import type { FillSetup } from "../setup.ts";
import type { FillSite } from "./site.ts";

/** How large a shaded square is drawn inside its ring, of the piece it asks
 * for. */
const SHADE_IN_RING = 0.5;
/** How large a piece is drawn inside its ring, of the one in its cell. */
const PIECE_IN_RING = 0.75;

/** What a ring holds of what it asks: where, and its painting in an ink. */
interface Held extends MarkCell {
  draw(dr: GameDrawing, tile: Rect, ink: number): void;
}

/** What the step's rings hold: on a square asked to hold no line, what it
 * would wear, the cross or the shaded square; and where a step asks both of
 * the answer's values, each square's piece. */
function heldBy(cx: FillSetup, hint: HintPass): Held[] {
  const shades = cx.play.squares?.paint === "shade";
  const none = hint.askedSquares
    .filter((q) => q.value === cx.play.secondary)
    .map(
      ({ x, y }): Held => ({
        x,
        y,
        draw: (dr, tile, ink) =>
          shades
            ? drawPiece(dr, tile, SHADED_SHAPE, ink, SHADE_IN_RING)
            : drawRuledOutCross(dr, tile, ink),
      }),
    );
  const pieces = hint.askedPieces.flatMap(({ x, y, value }): Held[] => {
    const placed = cx.pal.byValue.get(value);
    if (placed === undefined) return [];
    return [
      {
        x,
        y,
        draw: (dr, tile, ink) => {
          const side = Math.round(tile.w * PIECE_IN_RING);
          const box = {
            x: tile.x + Math.round((tile.w - side) / 2),
            y: tile.y + Math.round((tile.h - side) / 2),
            w: side,
            h: side,
          };
          placed.painter.paint(
            dr,
            box,
            placed.slot.map(() => ink),
            false,
            // Which way a piece that runs goes is not the step's to say.
            placed.painter.runs ? { joined: JOINED_OPEN } : {},
          );
        },
      },
    ];
  });
  return [...none, ...pieces];
}

export const hintRings: FillSite = {
  on: () => true,
  paint({ dr, ds, cx, lay, hint }) {
    const ts = ds.tileSize;
    const held = heldBy(cx, hint);
    const inside = (piece: readonly MarkCell[]) => {
      const at = held.filter((q) => piece.some((c) => c.x === q.x && c.y === q.y));
      if (at.length === 0) return null;
      return (ink: number) => {
        for (const q of at)
          q.draw(
            dr,
            { x: lay.coord(q.x, ts), y: lay.coord(q.y, ts), w: ts, h: ts },
            ink,
          );
      };
    };
    ds.marks.paint(dr, hint.unlinked, hint.area, { ...hint.markStyle, inside });
  },
};
