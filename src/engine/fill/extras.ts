/** The extras of a fill board, registered. */

import { band } from "./band/extra.ts";
import { carry } from "./carry.ts";
import { counts } from "./counts/extra.ts";
import type { ExtraColors, ExtraLook, ExtraOn, FillExtra } from "./extra.ts";
import { highlights } from "./highlights.ts";
import { picks } from "./number-picks.ts";
import { reorder } from "./order.ts";
import type { FillPlay } from "./play.ts";

/** In the order a press is offered to them, their preferences to the player,
 * and their washes laid, a later one's over an earlier's. */
const EXTRAS: readonly FillExtra[] = [highlights, band, counts, picks, reorder, carry];

/** The extras a board of `play` has. */
export const extrasOf = (play: FillPlay): readonly FillExtra[] =>
  EXTRAS.filter((extra) => extra.has(play));

/** Those of them drawn on the grid of `look`. */
export function drawExtras(look: ExtraLook): readonly ExtraOn[] {
  let washes = 0;
  return extrasOf(look.play).flatMap((extra) => {
    const firstWash = washes;
    washes += extra.colors?.(look.play).washes?.length ?? 0;
    const drawn = extra.drawn?.(look);
    return drawn === undefined ? [] : [{ extra, drawn, firstWash }];
  });
}

/** What the extras of a board of `play` color between them. */
export function extraColors(play: FillPlay): ExtraColors {
  const each = extrasOf(play).map((extra) => extra.colors?.(play) ?? {});
  return {
    ...Object.assign({}, ...each),
    washes: each.flatMap(({ washes }) => washes ?? []),
  };
}
