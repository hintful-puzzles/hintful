/**
 * How long a fill board animates a move: a piece placed or taken away on one
 * cell grows or shrinks, while a move that changes more, a solve or a stroke,
 * is instant, and so is one whose pieces are drawn whole.
 */

import { entryOf } from "../contract/entry-of.ts";
import { PAINTERS, type Painter } from "../render/pieces/index.ts";
import type { FillBoard } from "./board.ts";
import type { FillPlay } from "./play.ts";
import { PLACE_ANIM_TIME } from "./render/tile-words.ts";

export function placeAnimLength(
  play: FillPlay,
): (a: FillBoard, b: FillBoard) => number {
  // The values whose piece grows when placed.
  const growing = new Set(
    Object.entries(play.values ?? {})
      .filter(([, { paint }]) => entryOf<Painter>(PAINTERS, paint)?.grows === true)
      .map(([v]) => Number(v)),
  );
  return (a, b) => {
    let at = -1;
    for (let c = 0; c < a.values.length; c++)
      if (a.values[c] !== b.values[c]) {
        if (at >= 0) return 0;
        at = c;
      }
    return at >= 0 && (growing.has(a.values[at]) || growing.has(b.values[at]))
      ? PLACE_ANIM_TIME
      : 0;
  };
}
