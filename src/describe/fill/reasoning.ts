/**
 * What the compiler holds a board on a tiling to where its hint reasons over
 * notes (`play.reasoning`).
 */

import { roleAsks, rolesOf } from "../../engine/fill/tiling/reasons.ts";
import type { TilingStepId } from "../../engine/fill/tiling/words.ts";
import { CompileError } from "../compile-sorts.ts";
import type { Description, DescriptionJson, PlayJson } from "../description.ts";

/** Refuses a reasoning on a board that notes nothing, a role naming a
 * technique the ladder lacks or one that says none of the role's terms, and a
 * step the planner speaks that the description leaves unworded. */
export function checkReasoning(
  json: DescriptionJson,
  d: Description,
  reasoning: NonNullable<PlayJson["reasoning"]>,
): void {
  if (json.play?.noted === undefined)
    throw new CompileError("play reasoning: the board takes no notes (`noted`)");
  // The planner quotes each face's count, and reads it from the kind the
  // board already names as its counts.
  if (json.play.autoRuleOut === undefined)
    throw new CompileError(
      "play reasoning: the board names no clue kind of counts (`autoRuleOut.counts`)",
    );
  const technique = (id: string) => {
    const found = d.techniques.find((t) => t.id === id);
    if (found === undefined)
      throw new CompileError(`play reasoning: ${id} is no technique of the ladder`);
    return found;
  };
  for (const id of reasoning.ahead ?? []) technique(id);
  const worded = new Set(Object.keys(json.steps ?? {}));
  const needed = new Set<TilingStepId>();
  for (const [id, role] of rolesOf(reasoning)) {
    const { steps, terms, chain } = roleAsks(role);
    for (const s of steps) needed.add(s);
    if (chain === true) needed.add("pairChain");
    const variants = technique(id).says?.variants ?? [];
    for (const term of terms)
      if (!variants.every((v) => v.terms.some((t) => t.name === term)))
        throw new CompileError(
          `play reasoning: ${id} says no \`${term}\`, which ${role} asks`,
        );
  }
  const unworded = [...needed].filter((id) => !worded.has(id));
  if (unworded.length > 0)
    throw new CompileError(`play reasoning: no step words ${unworded.join(", ")}`);
}
