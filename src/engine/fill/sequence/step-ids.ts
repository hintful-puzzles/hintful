import type { SequenceSteps } from "./words.ts";

/** The steps the planner speaks on every numbered path. */
const PATH_STEP_IDS = [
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
  "wholeRun",
  "roomRun",
] as const satisfies readonly (keyof SequenceSteps<number>)[];

/** The steps it speaks only where numbers are moved out to arrows. */
const ARROW_STEP_IDS = [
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
] as const satisfies readonly (keyof SequenceSteps<number>)[];

/** The steps a description of a numbered path words, by id, which the
 * compiler holds it to. */
export const sequenceStepIds = (arrows: boolean): readonly string[] =>
  arrows ? [...PATH_STEP_IDS, ...ARROW_STEP_IDS] : PATH_STEP_IDS;
