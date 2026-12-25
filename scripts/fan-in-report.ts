/**
 * What `scripts/checks/fan-in.test.ts` writes for one game and
 * `scripts/fan-in-modules.ts` reads back: the file the two processes share.
 */

/** A step of the driver that threw, or a configuration that never came back. */
export interface FanInError {
  config: string;
  step: string;
  message: string;
}

export interface FanInState {
  /** Modules with a function that ran while the game was built, from the
   * repository's root. */
  built: string[];
  /** Modules with a function that ran while the game was played. */
  ran: string[];
  /** The configurations finished with, the ones that took the process down
   * included, so a restart goes on after them. */
  finished: string[];
  errors: FanInError[];
  /** How many boards were dealt and driven. */
  boards: number;
  /** How many of them the hint walked to a solved end. */
  solvedByHint: number;
  /** What is running now. The file is written again as each step starts, so
   * its age says how long the step has taken. */
  inFlight: { config: string; step: string } | null;
  done: boolean;
}

export const emptyState = (): FanInState => ({
  built: [],
  ran: [],
  finished: [],
  errors: [],
  boards: 0,
  solvedByHint: 0,
  inFlight: null,
  done: false,
});

/** The directories whose modules are counted, from the repository's root. */
export const COUNTED = ["src/engine/fill", "src/engine/position"] as const;
