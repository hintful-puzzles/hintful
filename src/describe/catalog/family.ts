/**
 * The family a game's card is under, read off what its description already
 * says: how the player gets to the end (`freedom`), and what they make
 * (`produces`). No description names its family, so none can disagree with it.
 */
import type { PuzzleFamily } from "../../engine/contract/catalog.ts";
import type { DescriptionFile } from "../description.ts";
import { CompileError } from "../errors.ts";

/** The family of a game filled in toward one answer, by what the answer is. */
const BY_ANSWER: ReadonlyMap<string, PuzzleFamily> = new Map([
  ["latin", "latin"],
  ["numbers", "numbers"],
  ["shading", "marking"],
  ["code", "marking"],
  ["lines", "lines"],
  ["links", "lines"],
  ["regions", "regions"],
  ["coloring", "regions"],
]);

export function familyOf(file: DescriptionFile): PuzzleFamily {
  const produces = "produces" in file ? file.produces : undefined;
  const freedom = "freedom" in file ? file.freedom?.kind : undefined;
  if (freedom === "query") return "hidden";
  if (freedom === "permute" || produces === "tiles in order") return "order";
  if (freedom === "transition") return "moves";
  const family = BY_ANSWER.get(produces ?? "");
  if (family === undefined)
    throw new CompileError(
      `produces: no family of the home screen's is of ${JSON.stringify(produces ?? "nothing")}; say one of ${[...BY_ANSWER.keys()].join(", ")}, or give the new word a family in src/describe/catalog/family.ts`,
    );
  return family;
}
