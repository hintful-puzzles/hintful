/**
 * What the compiler holds a board numbered along one path (`play.sequence`)
 * to.
 */

import { SEQUENCE_STEPS } from "../../engine/fill/sequence/step-ids.ts";
import { stepsSpoken } from "../../engine/fill/step-groups.ts";
import { CompileError } from "../compile-sorts.ts";
import type { Description, DescriptionJson, PlayJson } from "../description.ts";
import { isValueAt, valuesOf } from "./values.ts";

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
  const { links } = sequence;
  const link = links?.clue;
  // Drawn and written as there or not, and corner to corner too.
  if (
    link !== undefined &&
    (d.clueKinds.get(link)?.at !== "edge" ||
      valuesOf(d, link)?.join() !== "1,1" ||
      json.space.edges !== "king")
  )
    throw new CompileError(
      `play sequence: ${link} is not a clue at an edge of the value 1, on a space of king's edges`,
    );
  const named = [
    ...Object.values(sequence.readings).flat(),
    ...Object.values(sequence.places),
    ...(links === undefined
      ? []
      : [...Object.values(links.readings).flat(), links.place]),
  ];
  // A variation's technique is read where the board has it on.
  for (const id of named)
    if (!d.techniques.some((t) => t.id === id))
      throw new CompileError(`play sequence: ${id} is no technique of the ladder`);
  const worded = new Set(Object.keys(json.steps ?? {}));
  // A board has arrows only where its deal moves numbers out to them.
  const has = [
    ...(json.deal?.move === undefined ? [] : ["arrows"]),
    ...(links === undefined ? [] : ["links"]),
  ];
  const unworded = stepsSpoken(SEQUENCE_STEPS, has).filter((id) => !worded.has(id));
  if (unworded.length > 0)
    throw new CompileError(`play sequence: no step words ${unworded.join(", ")}`);
}
