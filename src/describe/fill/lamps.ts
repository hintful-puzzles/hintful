/** What the compiler holds a board of lamps (`play.lamps`) to. */

import { LAMP_TIERS } from "../../engine/fill/lamps/plan.ts";
import { CompileError } from "../compile-sorts.ts";
import type { DescriptionJson, PlayJson } from "../description.ts";
import { states } from "../expr.ts";

/** Refuses a board of lamps off an answer of two values a switch, whose lamps are
 * no clue at the board with one field, the value of each switch that makes its
 * wire live, one graded in other tiers than the engine's, and one whose deal or
 * ID is another board's. */
export function checkLamps(json: DescriptionJson, p: PlayJson): void {
  const refuse = (why: string): never => {
    throw new CompileError(`play lamps: ${why}`);
  };
  const sample = json.deal?.sample;
  const drawn = sample !== undefined && "lamps" in sample;
  const written = (json.id ?? []).find((seg) => "shown" in seg);
  if (p.lamps === undefined) {
    if (drawn) refuse("the deal samples `lamps`, and the board has none");
    if (written !== undefined) refuse("the ID writes `shown`, and the board has none");
    return;
  }
  const { kind, wires } = p.lamps;
  const { sort, domain } = json.answer.value;
  if (sort !== "cell" || !states(domain, "range(1, 2)"))
    refuse("an answer of 1 or 2 at each cell, a switch");
  if (json.space.grid === undefined || (json.space.units ?? []).length > 0)
    refuse("switches on a grid with no units");
  const clue = json.clues?.[kind];
  const fields = Object.entries(clue?.fields ?? {});
  if (clue?.at !== "board" || fields.length !== 1 || fields[0][0] !== wires)
    refuse(`${kind} is no clue at the board whose one field is ${wires}`);
  const [, field] = fields[0];
  if (field.at !== "cell" || !states(field.value, "range(0, 2)"))
    refuse(`${wires} is no value from 0 to 2 at each cell`);
  if (json.tiers?.join() !== LAMP_TIERS.join())
    refuse(`the tiers are ${LAMP_TIERS.join(", ")}`);
  if (!drawn) refuse("no `lamps` is sampled by the deal");
  if (written === undefined) refuse("the ID writes no `shown`");
}
