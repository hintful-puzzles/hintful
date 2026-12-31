/** The extras of a fill board, registered. */

import { band } from "./band/extra.ts";
import type { FillBoard, FillModule } from "./board.ts";
import type { ButtonExtra } from "./button-extra.ts";
import { claims } from "./claims/extra.ts";
import { counts } from "./counts/extra.ts";
import type {
  ExtraColors,
  ExtraLook,
  ExtraOn,
  FillExtra,
  OwnDrawing,
} from "./extra.ts";
import { carry } from "./extras/carry.ts";
import { dividers } from "./extras/dividers.ts";
import { highlights } from "./extras/highlights.ts";
import { reorder } from "./extras/order.ts";
import { picks } from "./extras/picks.ts";
import { select } from "./extras/select.ts";
import { heads } from "./heads/extra.ts";
import type { FillPlay, FillUi, TwoValued } from "./play.ts";
import type { Carried } from "./render/carried.ts";
import { squares } from "./squares/extra.ts";
import { ties } from "./ties/extra.ts";
import type { TracedMarks } from "./trace-extra.ts";

/** In the order a press is offered to them, their preferences to the player,
 * and their washes laid, a later one's over an earlier's. A header's drag is
 * offered a press before the dividers, whose press is one that never moved. */
const EXTRAS: readonly FillExtra[] = [
  highlights,
  band,
  counts,
  picks,
  carry,
  reorder,
  select,
  dividers,
  claims,
  ties,
  squares,
  heads,
];

/** The extras a board of `play` has. */
export const extrasOf = (play: FillPlay): readonly FillExtra[] =>
  EXTRAS.filter((extra) => extra.has(play));

/** Those of them drawn on the grid of `look`, then what the board's mode draws
 * there, `own`. */
export function drawExtras(look: ExtraLook, own?: OwnDrawing): readonly ExtraOn[] {
  let washes = 0;
  const on = extrasOf(look.play).flatMap((extra) => {
    const firstWash = washes;
    washes += extra.colors?.(look.play).washes?.length ?? 0;
    const drawn = extra.drawn?.(look);
    return drawn === undefined ? [] : [{ extra, drawn, firstWash }];
  });
  const owned = own?.drawn ?? [];
  return [...on, ...owned.map((drawn) => ({ extra: null, drawn, firstWash: washes }))];
}

/** The order an extra of a board of `play` has its lines drawn in, `null` where
 * none does. */
export function linesDrawn(
  play: FillPlay,
): (b: FillBoard, ui: FillUi) => Int32Array | null {
  const by = extrasOf(play).find((extra) => extra.lines !== undefined);
  return (b, ui) => by?.lines?.(b, ui) ?? null;
}

/** Whether an extra of a board of `play` has a drag under way. */
export function extraDragging(play: FillPlay): (ui: FillUi) => boolean {
  const by = extrasOf(play).filter((extra) => extra.dragging !== undefined);
  return (ui) => by.some((extra) => extra.dragging?.(ui) === true);
}

/** The input of the extras a board of buttons of `play` has. */
export const pressedExtras = (play: FillPlay): readonly ButtonExtra[] =>
  extrasOf(play).flatMap((extra) => extra.pressed ?? []);

/** What an extra has a click on a square mark, on a board of `play`'s drawn
 * lines; `null` where none does. */
export const tracedMarks = (module: FillModule, play: TwoValued): TracedMarks | null =>
  extrasOf(play)
    .find((extra) => extra.traced !== undefined)
    ?.traced?.(module, play) ?? null;

/** What the extras of a board of `play` say first in the status line, `null`
 * where none ever says anything. */
export function extraStatus(play: FillPlay): ((ui: FillUi) => string[]) | null {
  const by = extrasOf(play).filter((extra) => extra.status !== undefined);
  return by.length === 0
    ? null
    : (ui) => by.flatMap((extra) => extra.status?.(ui) ?? []);
}

/** What an extra of a board of `play` has the pointer hold, `null` while none
 * does. */
export function pointerHolds(play: FillPlay): (ui: FillUi) => Carried | null {
  const by = extrasOf(play).find((extra) => extra.held !== undefined);
  return (ui) => by?.held?.(ui) ?? null;
}

/** What the extras of a board of `play` color between them, and then what its
 * mode does, `own`. */
export function extraColors(play: FillPlay, own: ExtraColors = {}): ExtraColors {
  const each = [...extrasOf(play).map((extra) => extra.colors?.(play) ?? {}), own];
  return {
    ...Object.assign({}, ...each),
    washes: each.flatMap(({ washes }) => washes ?? []),
  };
}
