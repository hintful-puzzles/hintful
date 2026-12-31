/** What the compiler holds a board to by the mode it is of. */

import { MODE_TAKES, type ModeName, modesKeyed } from "../../engine/fill/mode-keys.ts";
import { CompileError } from "../compile-sorts.ts";
import type { DescriptionJson, PlayJson } from "../description.ts";
import { tiledBy } from "../settings/setting.ts";
import { checkBands } from "./bands.ts";
import { checkLamps } from "./lamps.ts";

/** The keys each mode takes, held to be keys `play:` has. */
const TAKES: Readonly<Record<ModeName, readonly (keyof PlayJson)[]>> = MODE_TAKES;

/** The mode of the board `json` plays as `p`, as the engine's `modeOf` finds
 * it from the compiled module. Refused with the keys of two. */
function modeOf(json: DescriptionJson, p: PlayJson): ModeName {
  const modes = modesKeyed({ play: p, deal: { tiling: tiledBy(json) ?? undefined } });
  if (modes.length > 1)
    throw new CompileError(`play: one board has one mode, not ${modes.join(" and ")}`);
  if (modes.length === 1) return modes[0];
  if (json.space.parts !== undefined) return "parts";
  return p.numbers === undefined ? "buttons" : "numbers";
}

/** Refuses a board with the keys of two modes, one with a key its mode does
 * not take, and one of bands or lamps that is not whole. */
export function checkSharedBoard(json: DescriptionJson, p: PlayJson): void {
  const mode = modeOf(json, p);
  const stated = Object.keys(p) as (keyof PlayJson)[];
  const ignored = stated.filter((k) => p[k] !== undefined && !TAKES[mode].includes(k));
  if (ignored.length > 0)
    throw new CompileError(`play: a board of ${mode} takes no ${ignored.join(", ")}`);
  checkBands(json, p);
  checkLamps(json, p);
}
