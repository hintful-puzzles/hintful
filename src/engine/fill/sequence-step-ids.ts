import type { SequenceSteps } from "./sequence-words.ts";

/** The steps a description of a numbered path words, by id, which the
 * compiler holds it to. */
export const SEQUENCE_STEP_IDS = [
  "run",
  "span",
  "touch",
  "reach",
  "deadEnd",
  "noneClose",
  "noneReach",
  "runFar",
  "oneMisses",
  "fill",
  "onlyRun",
  "onlyOne",
  "route",
  "near",
  "nearPlaced",
  "nearLine",
  "lines",
  "pointer",
  "loose",
  "named",
  "tooFar",
  "alsoFar",
  "pointers",
  "wholeRun",
  "roomRun",
] as const satisfies readonly (keyof SequenceSteps<number>)[];
