/** What the compiler holds a board of cards (`play.cards`) to. */

import { CompileError } from "../compile-sorts.ts";
import type { DescriptionJson, PlayJson } from "../description.ts";
import { states } from "../expr.ts";

/** Refuses a board of cards off an answer of two values a letter, whose cards
 * are no clue at the board with one field, the value shown of each letter, or
 * whose guesses are no size, and one whose deal or ID is another board's. */
export function checkCards(json: DescriptionJson, p: PlayJson): void {
  const refuse = (why: string): never => {
    throw new CompileError(`play cards: ${why}`);
  };
  const sample = json.deal?.sample;
  const drawn = sample !== undefined && "cards" in sample;
  const written = (json.id ?? []).find((seg) => "shown" in seg);
  if (p.cards === undefined) {
    if (drawn) refuse("the deal samples `cards`, and the board has none");
    if (written !== undefined) refuse("the ID writes `shown`, and the board has none");
    return;
  }
  const { kind, stones, guesses } = p.cards;
  const { sort, domain } = json.answer.value;
  if (sort !== "cell" || !states(domain, "range(1, 2)"))
    refuse("an answer of 1 or 2 at each cell, a letter");
  if (json.space.grid === undefined || (json.space.units ?? []).length > 0)
    refuse("letters on a grid with no units");
  const clue = json.clues?.[kind];
  const fields = Object.entries(clue?.fields ?? {});
  if (clue?.at !== "board" || fields.length !== 1 || fields[0][0] !== stones)
    refuse(`${kind} is no clue at the board whose one field is ${stones}`);
  const [, field] = fields[0];
  if (field.at !== "cell" || !states(field.value, "range(0, 2)"))
    refuse(`${stones} is no value from 0 to 2 at each cell`);
  if (json.sizes[guesses] === undefined) refuse(`${guesses} is no size`);
  if (!drawn) refuse("the deal samples no `cards`");
  if (written === undefined) refuse("the ID writes no `shown`");
}
