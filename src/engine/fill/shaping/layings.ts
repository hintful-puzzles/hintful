/** The laying of each board that has one. */

import type { FillModule } from "../board.ts";
import { wallLaying } from "./lay.ts";
import type { Laying } from "./laying.ts";
import { shadeLaying } from "./shade.ts";

const known = new WeakMap<FillModule, Laying>();

/** How shapes are laid on `module`'s board: shaded, one a part
 * (`play.pieces`), or walled off (`play.shapes`). */
export function layingOf(module: FillModule): Laying {
  let got = known.get(module);
  if (got === undefined) {
    const pieces = module.play?.pieces;
    got = pieces === undefined ? wallLaying(module) : shadeLaying(module, pieces);
    known.set(module, got);
  }
  return got;
}
