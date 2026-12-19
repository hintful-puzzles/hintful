/** What the compiler holds a board of turned pieces (`play.turns`) to. */

import { turningStepIds } from "../../engine/fill/turning/step-ids.ts";
import { CompileError } from "../compile-sorts.ts";
import type { Description, DescriptionJson, PlayJson } from "../description.ts";

/** Refuses a board of turned pieces off an answer on the sides of a grid of
 * squares read as a tiling, with a wire 1 and none 2, or one that names no
 * piece at cells, no wall at edges or no size the sides wrap by; and one whose
 * `reasons` do not name each technique once, or that leaves a step of the hint
 * unworded. */
export function checkTurns(json: DescriptionJson, d: Description, p: PlayJson): void {
  const { turns } = p;
  if (turns === undefined) return;
  if (json.answer.value.sort !== "edge" || json.space.tiling !== "square")
    throw new CompileError(
      "play turns: an answer on the sides of a grid of squares (`tiling: square`)",
    );
  if (d.clueKinds.get(turns.piece)?.at !== "cell")
    throw new CompileError(`play turns: ${turns.piece} is no clue kind at a cell`);
  if (d.clueKinds.get(turns.wall)?.at !== "edge")
    throw new CompileError(`play turns: ${turns.wall} is no clue kind at an edge`);
  if (json.sizes[turns.wraps] === undefined)
    throw new CompileError(`play turns: ${turns.wraps} is no size`);
  const { loops } = turns;
  if (loops !== undefined && json.rules?.[loops.rule] === undefined)
    throw new CompileError(`play turns: ${loops.rule} is no rule`);
  const beside = (["lines", "trace", "squares", "spans", "hubs"] as const).filter(
    (k) => p[k] !== undefined,
  );
  if (beside.length > 0)
    throw new CompileError(`play turns: the board is turned, beside ${beside}`);
  const named = Object.values(turns.reasons).flat();
  const ladder = d.techniques.map((t) => t.id);
  const unknown = named.filter((id) => !ladder.includes(id));
  if (unknown.length > 0)
    throw new CompileError(`play turns: ${unknown} is no technique of the ladder`);
  const unreasoned = ladder.filter((id) => named.filter((n) => n === id).length !== 1);
  if (unreasoned.length > 0)
    throw new CompileError(
      `play turns: \`reasons\` names ${unreasoned} other than once`,
    );
  const worded = new Set(Object.keys(json.steps ?? {}));
  const { loop, seal, strand } = turns.reasons;
  const unworded = turningStepIds({
    loop: loop !== undefined,
    seal: seal !== undefined,
    strand: strand !== undefined,
  }).filter((id) => !worded.has(id));
  if (unworded.length > 0)
    throw new CompileError(`play turns: no step words ${unworded.join(", ")}`);
}
