/**
 * What each planner a planning game's description names (`hint.planner`)
 * says of a move it plans: its facts, by name and kind, which the
 * description's `hint.say` reads to choose the move's step. The compiler
 * takes a fact's name and sort from here, and writes `say`'s type from them.
 */

/** A fact's value by its kind, a cell as its index. */
interface FactKinds {
  readonly number: number;
  readonly flag: boolean;
  readonly cell: number;
}

export const PLANNER_FACTS = {
  /** A move that flips a layer of two values on a relation's cells: how many
   * presses the position still takes, and whether no other set of them
   * finishes it. */
  toggles: { left: "number", only: "flag" },
  /** A move that changes the places of an arranged layer's hole and a piece
   * beside it: the piece being brought home, held until it is home while
   * others move aside for it; its place; and whether no later move of the
   * plan moves the piece this one does. */
  homing: { goal: "number", home: "cell", stays: "flag" },
} as const satisfies Record<string, Readonly<Record<string, keyof FactKinds>>>;

/** The planners, by the key that names each one's move. */
export type PlannerName = keyof typeof PLANNER_FACTS;

/** What planner `K` says of a move. */
export type PlannerFacts<K extends PlannerName> = {
  readonly [F in keyof (typeof PLANNER_FACTS)[K]]: FactKinds[(typeof PLANNER_FACTS)[K][F] &
    keyof FactKinds];
};

/** A planned move, and what its planner says of it. */
export interface Planned<M, K extends PlannerName> {
  readonly move: M;
  readonly facts: PlannerFacts<K>;
}
