/**
 * What each planner a planning game's description names (`hint.planner`)
 * says of a move it plans: its facts, by name and kind, which the
 * description's `hint.say` reads to choose the move's step. The compiler
 * takes a fact's name and sort from here, and writes `say`'s type from them.
 */

export const PLANNER_FACTS = {
  /** A move that flips a layer of two values on a relation's cells: how many
   * presses the position still takes, and whether no other set of them
   * finishes it. */
  toggles: { left: "number", only: "flag" },
} as const satisfies Record<string, Readonly<Record<string, "number" | "flag">>>;
