/**
 * What the compiler holds a board numbered along one path (`play.sequence`)
 * to.
 */

import { sequenceStepIds } from "../../engine/fill/sequence/step-ids.ts";
import { CompileError } from "../compile-sorts.ts";
import type { Description, DescriptionJson, PlayJson } from "../description.ts";
import { isValueAt } from "./values.ts";

/** Refuses a numbered path whose numbers are no clue at a cell, whose planner
 * names a technique the ladder lacks, or whose description leaves a step the
 * planner speaks unworded. */
export function checkSequence(
  json: DescriptionJson,
  d: Description,
  sequence: NonNullable<PlayJson["sequence"]>,
): void {
  const kind = json.clues?.[sequence.number];
  if (kind?.at !== "cell" || kind.means === undefined || !isValueAt(kind.means))
    throw new CompileError(
      `play sequence: ${sequence.number} is not a clue at a cell meaning \`value(at) = v\``,
    );
  const named = [
    ...Object.values(sequence.readings).flat(),
    ...Object.values(sequence.places),
  ];
  // A variation's technique is read where the board has it on.
  for (const id of named)
    if (!d.techniques.some((t) => t.id === id))
      throw new CompileError(`play sequence: ${id} is no technique of the ladder`);
  const worded = new Set(Object.keys(json.steps ?? {}));
  // A board has arrows only where its deal moves numbers out to them.
  const arrows = json.deal?.move !== undefined;
  const unworded = sequenceStepIds(arrows).filter((id) => !worded.has(id));
  if (unworded.length > 0)
    throw new CompileError(`play sequence: no step words ${unworded.join(", ")}`);
}
