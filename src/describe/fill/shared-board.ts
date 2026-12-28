/** What the compiler holds a board to by the modes it has the keys of. */

import { modesKeyed } from "../../engine/fill/mode-keys.ts";
import { CompileError } from "../compile-sorts.ts";
import type { DescriptionJson, PlayJson } from "../description.ts";
import { checkBands } from "./bands.ts";
import { checkCards } from "./cards.ts";

/** The capabilities a mode that draws its board whole takes none of. */
const DRAWN_ON_THE_GRID = ["lines", "squares", "claims", "links", "alone"] as const;

/** Refuses a board with the keys of two modes, one a mode draws whole with a
 * capability of the grid's beside it, and one of bands or cards that is not
 * whole. */
export function checkSharedBoard(json: DescriptionJson, p: PlayJson): void {
  checkBands(json, p);
  checkCards(json, p);
  const modes = modesKeyed({ play: p, deal: json.deal });
  if (modes.length > 1)
    throw new CompileError(`play: one board has one mode, not ${modes.join(" and ")}`);
  const [mode] = modes;
  if (
    mode !== "turning" &&
    mode !== "spans" &&
    mode !== "hubs" &&
    mode !== "bands" &&
    mode !== "cards"
  )
    return;
  // A hub's lines a square takes are `lines`, which it asks for.
  const beside = DRAWN_ON_THE_GRID.filter(
    (k) => p[k] !== undefined && !(mode === "hubs" && k === "lines"),
  );
  if (beside.length > 0)
    throw new CompileError(`play: a board of ${mode} is drawn whole, beside ${beside}`);
}
