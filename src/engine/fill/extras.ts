/** The extras of a fill board, registered. */

import { band } from "./band/extra.ts";
import { counts } from "./counts/extra.ts";
import type { ExtraColors, ExtraLook, ExtraOn, FillExtra } from "./extra.ts";
import { picks } from "./number-picks.ts";
import type { FillPlay } from "./play.ts";

/** In the order a press is offered to them, and their preferences to the
 * player. */
const EXTRAS: readonly FillExtra[] = [band, counts, picks];

/** The extras a board of `play` has. */
export const extrasOf = (play: FillPlay): readonly FillExtra[] =>
  EXTRAS.filter((extra) => extra.has(play));

/** Those of them drawn on the grid of `look`. */
export const drawExtras = (look: ExtraLook): readonly ExtraOn[] =>
  extrasOf(look.play).flatMap((extra) => {
    const drawn = extra.drawn?.(look);
    return drawn === undefined ? [] : [{ extra, drawn }];
  });

/** What the extras of a board of `play` color between them. */
export const extraColors = (play: FillPlay): ExtraColors =>
  Object.assign({}, ...extrasOf(play).map(({ colors }) => colors));
