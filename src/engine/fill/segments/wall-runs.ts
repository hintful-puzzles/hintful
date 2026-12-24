/** The `wallRuns` segment: the edges a one-valued clue kind sits on, as a
 * list of walls and gaps (`engine/game-id/wall-runs.ts`), written after a
 * mark and only where there is one. */

import { encodeWallRuns, readWallRuns } from "../../game-id/wall-runs.ts";
import { clueList, type GridSpace } from "../../solve/describe-runtime.ts";
import type { SegmentKind } from "./segment.ts";

export type WallRunsSegment = { readonly wallRuns: string; readonly after: string };

/** The grid's edges in the order the list writes them: those inside the rows
 * first, then those between them, then those corner to corner. */
function listed(sp: GridSpace): number[] {
  const { w, h } = sp;
  const out: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w - 1; x++) out.push(sp.edgeOf(y * w + x, y * w + x + 1));
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w; x++) out.push(sp.edgeOf(y * w + x, (y + 1) * w + x));
  // Then the king's edges, corner to corner, where the space has them.
  const plain = new Set(out);
  for (let e = 0; e < sp.edges.length; e++) if (!plain.has(e)) out.push(e);
  return out;
}

export const wallRuns: SegmentKind<WallRunsSegment> = {
  encode(seg, { sp, listOf }) {
    const { byAt } = listOf(seg.wallRuns);
    const walls = listed(sp).map((e) => (byAt[e] >= 0 ? 1 : 0));
    return walls.includes(1) ? seg.after + encodeWallRuns(walls) : "";
  },
  decode(seg, { r, sp, out }) {
    const at: number[] = [];
    if (r.peekIs((c) => c === seg.after)) {
      r.expect(seg.after);
      const order = listed(sp);
      readWallRuns(r, order.length).forEach((wall, i) => {
        if (wall) at.push(order[i]);
      });
      at.sort((a, b) => a - b);
    }
    out[seg.wallRuns as keyof typeof out] = clueList(
      at,
      at.map(() => 1),
      sp.edges.length,
    );
  },
};
