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
  if (clue?.at !== "slot" || clue.per || clue.list)
    refuse("which only a number at a slot is");
  if (json.play?.done?.[kind] !== undefined)
    refuse("and marked done, which it cannot be");
  if (json.play?.numbers !== undefined || d.answerSort !== "cell")
    refuse("on a board whose squares are not clicked, which alone takes a probe");
  const { does, twins, says } =
    json.clues?.[kind].probed ?? refuse("with nothing stated");
  if ((says.check !== undefined) !== (json.play?.check === true))
    refuse("and says.check is for a checked board, which states it");
  return [
    "",
    "/** The clue kind the player uncovers a clue at a time (`fill/probe.ts`). */",
    `export const probed = ${JSON.stringify({ kind, does, says, ...(twins ? { twins } : {}) })} as const;`,
  ];
}
