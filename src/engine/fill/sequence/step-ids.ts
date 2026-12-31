/** The steps a description of a numbered path words, by when the planner
 * speaks them. */

import type { SequenceSteps } from "./words.ts";

export const SEQUENCE_STEPS = [
  {
    when: [],
    steps: [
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
    ],
  },
  // Where numbers are moved out to arrows.
  {
    when: [["arrows"]],
    steps: [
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
    ],
  },
  // On a board dealt links.
  {
    when: [["links"]],
    steps: ["linked", "turned", "along", "alongOnly", "linkedRun"],
  },
] as const satisfies readonly {
  readonly when: readonly (readonly ("arrows" | "links")[])[];
  readonly steps: readonly (keyof SequenceSteps<number>)[];
}[];
