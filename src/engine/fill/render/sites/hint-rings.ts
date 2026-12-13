/** The hint's rings and outlines (`hint.ts`), over every tile and every
 * frame: `HintMarks.paint` always draws. */

import type { MarkCell } from "../../../render/hint-mark.ts";
import { drawRuledOutCross } from "../../../render/piece.ts";
import type { FillSite } from "./site.ts";

export const hintRings: FillSite = {
  on: () => true,
  paint({ dr, ds, cx, lay, hint }) {
    const ts = ds.tileSize;
    // A square asked to hold none shows the cross it would wear in its ring.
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
                    for (const { x, y } of at)
                      drawRuledOutCross(
                        dr,
                        { x: lay.coord(x, ts), y: lay.coord(y, ts), w: ts, h: ts },
                        ink,
                      );
                  };
            },
          };
    ds.marks.paint(dr, hint.unlinked, hint.area, style);
  },
};
