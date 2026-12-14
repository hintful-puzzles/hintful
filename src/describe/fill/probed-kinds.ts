/**
 * Which clue kinds a description probes: apart from `probes.ts`, which checks
 * what one must be, so that the sample's checks can ask without a cycle.
 */

import type { DescriptionJson } from "../description.ts";

/** The names of the description's probed clue kinds. */
export const probedKinds = (json: DescriptionJson): readonly string[] =>
  Object.entries(json.clues ?? {}).flatMap(([k, c]) => (c.probed ? [k] : []));
