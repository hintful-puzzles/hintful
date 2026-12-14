/**
 * A probed clue kind (`clues.<kind>.probed`): what the compiled module says of
 * it, and what a board must be to hold one (`engine/fill/probe.ts`).
 */

import { CompileError } from "../compile-sorts.ts";
import type { Description, DescriptionJson } from "../description.ts";
import { segmentNames } from "./id-checks.ts";
import { probedKinds } from "./probed-kinds.ts";

/** `probed`, the probed kind as the engine plays it; nothing where the
 * description states none. */
export function probedOf(json: DescriptionJson, d: Description): string[] {
  const [kind, ...more] = probedKinds(json);
  if (kind === undefined) {
    if (json.play?.check === true)
      throw new CompileError("play check: no clue is probed to show a wrong one");
    return [];
  }
  const refuse = (why: string): never => {
    throw new CompileError(`clue ${kind}: probed, ${why}`);
  };
  if (more.length > 0) refuse(`and so is ${more[0]}: a board probes one kind`);
  if (json.freedom.kind !== "query") refuse("and freedom is not query");
  if (json.id?.some((seg) => "held" in seg) !== true)
    refuse("and no id holds the answer it reveals");
  if (json.id?.some((seg) => segmentNames(seg).includes(kind)))
    refuse("and id writes it");
  const clue = d.clueKinds.get(kind);
  if ((clue?.at !== "slot" && clue?.at !== "cell") || clue.per || clue.list)
    refuse("which only a number at a slot or a cell is");
  if (json.play?.done?.[kind] !== undefined)
    refuse("and marked done, which it cannot be");
  if (json.play?.numbers !== undefined || d.answerSort !== "cell")
    refuse("on a board whose squares are not clicked, which alone takes a probe");
  const { does, twins, says, dug, opens, floods, chords, trap } =
    json.clues?.[kind].probed ?? refuse("with nothing stated");
  if (clue?.at === "cell") {
    const { primary, blank, check } = json.play ?? {};
    if (opens === undefined || opens !== primary)
      refuse("at a cell, and opens is not play.primary");
    if (blank === undefined || blank === opens)
      refuse("at a cell, and play.blank is not the other value");
    if (chords !== undefined && json.play?.secondary !== blank)
      refuse("chords, and play.secondary does not mark the other value");
    if (says !== undefined || twins !== undefined || check === true)
      refuse("at a cell, which takes no says, twins or check");
    if (dug === undefined) refuse("at a cell, with no dug");
    if (trap === undefined) refuse("at a cell, with no trap");
  } else {
    if (says === undefined) refuse("at a slot, with no says");
    if (
      opens !== undefined ||
      floods !== undefined ||
      chords !== undefined ||
      dug !== undefined ||
      trap !== undefined
    )
      refuse("at a slot, which opens nothing");
    if ((says?.check !== undefined) !== (json.play?.check === true))
      refuse("and says.check is for a checked board, which states it");
  }
  return [
    "",
    "/** The clue kind the player uncovers a clue at a time (`fill/probe.ts`). */",
    `export const probed = ${JSON.stringify({ kind, does, says, dug, twins, opens, floods, chords, trap })} as const;`,
  ];
}
