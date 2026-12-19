/** The steps a description of a board of turned pieces words, by id, which
 * the compiler holds it to: those of the ideas its `reasons` name. */

import type { TurningSteps } from "./words.ts";

/** The ideas beyond a known side that a description may rule a turning out
 * with. */
interface Ideas {
  readonly loop: boolean;
  readonly seal: boolean;
  readonly strand: boolean;
}

type StepId = keyof TurningSteps<number>;

/** Each group of steps the planner speaks, beside when it can. */
const GROUPS: readonly (readonly [(i: Ideas) => boolean, readonly StepId[]])[] = [
  [
    () => true,
    [
      "tileFits",
      "thenLock",
      "crossLock",
      "crossNote",
      "noteFits",
      "fitWalls",
      "fitMarks",
      "fitBoth",
    ],
  ],
  // A turning is trapped by any idea but the fit.
  [
    (i) => i.loop || i.seal || i.strand,
    [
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
  ],
  [(i) => i.loop || i.seal, ["trapThrough", "trapSome"]],
  [(i) => i.seal, ["trapFace", "trapJoin"]],
  [(i) => i.strand, ["trapLeave", "trapStrands", "fitIt"]],
  [(i) => i.strand && (i.loop || i.seal), ["trapOrLeave"]],
];

export const turningStepIds = (ideas: Ideas): readonly StepId[] =>
  GROUPS.flatMap(([spoken, ids]) => (spoken(ideas) ? ids : []));
