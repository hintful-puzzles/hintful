/** The hint's rings and outlines (`hint.ts`), over every tile and every
 * frame: `HintMarks.paint` always draws. */

import type { MarkCell } from "../../../render/hint-mark.ts";
import { drawPiece, drawRuledOutCross, SHADED_SHAPE } from "../../../render/piece.ts";
import type { FillSite } from "./site.ts";

/** How large a shaded square is drawn inside its ring, of the piece it asks
 * for. */
const SHADE_IN_RING = 0.5;

export const hintRings: FillSite = {
  on: () => true,
  paint({ dr, ds, cx, lay, hint }) {
    const ts = ds.tileSize;
    // A square asked to hold none shows what it would wear in its ring, the
    // cross or the shaded square.
    const shades = cx.play.squares?.paint === "shade";
    const empty = hint.askedSquares.filter((q) => q.value === cx.play.secondary);
    const style =
      empty.length === 0
        ? hint.markStyle
        : {
            ...hint.markStyle,
            inside: (piece: readonly MarkCell[]) => {
              const at = empty.filter((q) =>
                piece.some((c) => c.x === q.x && c.y === q.y),
              );
              return at.length === 0
                ? null
                : (ink: number) => {
                    for (const { x, y } of at) {
                      const tile = {
                        x: lay.coord(x, ts),
                        y: lay.coord(y, ts),
                        w: ts,
                        h: ts,
                      };
                      if (shades) drawPiece(dr, tile, SHADED_SHAPE, ink, SHADE_IN_RING);
                      else drawRuledOutCross(dr, tile, ink);
                    }
                  };
            },
          };
    ds.marks.paint(dr, hint.unlinked, hint.area, style);
  },
};
