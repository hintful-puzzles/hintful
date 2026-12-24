/** Where a press lands on a board of ropes: on a rope, anywhere along it. */

import { lineDist2 } from "../../board/plane.ts";
import type { Point } from "../../contract/types.ts";
import type { Layers } from "../../solve/position-runtime.ts";
import type { PositionState } from "../board.ts";
import { liesOn } from "./board.ts";
import { pixelOn, type RopesDraw, ropeWidth } from "./draw.ts";
import { type DrawnRope, drawnRopes } from "./drawn.ts";
import { hookedOf, layersKey } from "./layers.ts";

/** The ropes last drawn for a press, by the board's layers. */
let pressed: { key: string; drawn: (DrawnRope | null)[] } | null = null;

/** The hole of the first end of the rope drawn nearest the pointer, within a
 * fingertip's reach of its body, or `null` where none is; where the pointer is
 * on the bodies of two, the top one. */
export function ropeAt<P extends Layers, B>({ ropes: draw }: RopesDraw) {
  return (
    state: PositionState<P, B>,
    { tileSize: ts }: { readonly tileSize: number },
    p: Point,
  ): number | null => {
    const [pegs, tangle] = [state.position[draw.pegs], state.position[draw.tangle]];
    const board = hookedOf(state.board.w, pegs, tangle);
    const key = `${state.board.w}:${layersKey(pegs, tangle)}`;
    if (pressed?.key !== key) pressed = { key, drawn: drawnRopes(board) };
    const pixel = pixelOn(ts);
    const body = ropeWidth(ts) / 2;
    const reach = body + Math.max(4, Math.round(ts * 0.2));
    let best: number | null = null;
    let least = reach * reach;
    for (const [a, drawn] of pressed.drawn.entries()) {
      if (drawn === null) continue;
      // On two ropes' bodies at once, neither is the nearer.
      const d = Math.max(lineDist2(p, drawn.at.map(pixel)), body * body);
      const nearer = best === null ? d <= least : d < least;
      if (nearer || (best !== null && d === least && liesOn(board, a, best)))
        [best, least] = [a, d];
    }
    return best === null ? null : (board.ropes[best]?.ends[0] ?? null);
  };
}
