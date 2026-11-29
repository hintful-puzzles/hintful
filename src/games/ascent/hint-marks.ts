import { type MarkKind, SQUARE } from "../../engine/contract/hint-words.ts";

/** A square of a whole run's route: each square it fills is ringed, with the
 * game's path line through it inside the ring. */
export const PATH: MarkKind<number> = {
  name: "path",
  key: String,
  within: (i) => ({ kind: SQUARE.name, key: String(i) }),
};
