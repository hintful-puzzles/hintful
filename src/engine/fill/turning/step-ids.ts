/** The steps a description of a board of turned pieces words, by when the
 * planner speaks them: by the ideas its `reasons` rule a turning out with. */

import type { TurningSteps } from "./words.ts";

export const TURNING_STEPS = [
  {
    when: [],
    steps: [
      "tileFits",
      "thenLock",
      "crossLock",
      "crossNote",
      "noteFits",
      "fitWalls",
      "fitMarks",
      "fitBoth",
    ],
  },
  // A turning is trapped by any idea but the fit.
  {
    when: [["loop", "seal", "strand"]],
    steps: [
      "tileTrapped",
      "tileTrappedFit",
      "tileFitting",
      "noteTrapped",
      "noteTrappedFit",
      "noteFitting",
      "lyingAcross",
      "standingUpright",
      "pointing",
      "pointingOther",
      "pointingBut",
    ],
  },
  { when: [["loop", "seal"]], steps: ["trapThrough", "trapSome"] },
  { when: [["seal"]], steps: ["trapFace", "trapJoin"] },
  { when: [["strand"]], steps: ["trapLeave", "trapStrands", "fitIt"] },
  { when: [["strand"], ["loop", "seal"]], steps: ["trapOrLeave"] },
] as const satisfies readonly {
  readonly when: readonly (readonly ("loop" | "seal" | "strand")[])[];
  readonly steps: readonly (keyof TurningSteps<number>)[];
}[];
