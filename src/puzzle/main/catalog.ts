/** The app's catalog: the lookups over the one `npm run describe` writes. No
 * other module of the app reads that one. */

import { type PuzzleFamily, puzzleFamilies } from "../../engine/contract/catalog.ts";
import { catalog } from "../../generated/catalog.ts";
import { CatalogLookups } from "../catalog-lookups.ts";

export type { PuzzleData, PuzzleFamily } from "../../engine/contract/catalog.ts";
export { puzzleFamilies };

/** The whole of it, for what takes any catalog's. */
export const appCatalog = new CatalogLookups(catalog);

export const {
  puzzleIds,
  cardIds,
  newestCardIds,
  isPuzzle,
  cardOf,
  cardData,
  groupOf,
  rulesetsOf,
  rulesetOf,
  nameOf,
  titleOf,
  otherNames,
  puzzlesInFamily,
  collectionOf,
  aliasesOf,
  addressOf,
  gameAt,
} = appCatalog;

function familyEntry(family: PuzzleFamily): (typeof puzzleFamilies)[number] {
  const entry = puzzleFamilies.find(({ id }) => id === family);
  if (!entry) throw new Error(`Unknown puzzle family ${family}`);
  return entry;
}

/** A family's player-facing name. */
export const familyLabel = (family: PuzzleFamily): string => familyEntry(family).label;

/** Every word a search finds a family's puzzles by. */
export const familyWords = (family: PuzzleFamily): readonly string[] => {
  const { label, also } = familyEntry(family);
  return [label, also];
};
