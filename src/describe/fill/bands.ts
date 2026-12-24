/** What the compiler holds a board of rubber bands (`play.bands`) to. */

import { CompileError } from "../compile-sorts.ts";
import type { DescriptionJson, PlayJson } from "../description.ts";

/** Refuses a board of bands off an answer on the edges of lines laid across
 * pegs, such lines with no bands to paint, a count of bands that is no size,
 * and one whose deal or ID is another board's. */
export function checkBands(json: DescriptionJson, p: PlayJson): void {
  const laid = json.space.tiling === "lines";
  if (p.bands === undefined) {
    if (laid) throw new CompileError("space tiling: lines are a board of `play.bands`");
    return;
  }
  if (!laid || json.answer.value.sort !== "edge")
    throw new CompileError(
      "play bands: an answer on the edges of lines laid across pegs (`tiling: lines`)",
    );
  const { count } = p.bands;
  if (json.sizes[count] === undefined)
    throw new CompileError(`play bands: ${count} is no size`);
  const sample = json.deal?.sample;
  if (sample === undefined || !("bands" in sample) || sample.bands.count !== count)
    throw new CompileError(`play bands: the deal samples no \`bands\` of ${count}`);
  if (!(json.id ?? []).some((seg) => "bands" in seg))
    throw new CompileError("play bands: the ID writes no `bands`");
}
