/**
 * A board as its description's rules read it: what the live error marks are
 * drawn from, and what the violation guard checks them sound on. A game
 * builds it with `describedRules` (`engine/solve/described-rules.ts`).
 */

/** A label a breach is drawn as: on square `at`, at `place`, its text each
 * string as written and each number as the board draws that value. */
export interface BreachLabel {
  readonly at: number;
  readonly place: "above" | "below";
  readonly says: readonly (string | number)[];
}

/** A statement of the description the board, as far as it is filled,
 * already breaks: no completion makes it true. */
export interface Violation {
  /** The statement broken: a rule's name, `shape.<i>` for the i-th shape
   * entry, `<variation>.shape.<i>` and `<variation>.<rule>` for a
   * variation's, `clue.<kind>` for a clue's meaning, or `domain` for a
   * value no square of its kind may hold. */
  readonly rule: string;
  /** The clue broken, its index in its kind's list; -1 for a rule. */
  readonly clue: number;
  /** The answer's elements, cells or edges, the violation is at: those it
   * binds; where it binds none, those its deciding term names (the tents
   * of a row with too many); where that names none, those it read. A
   * clue's may be empty, the clue itself being where it is. */
  readonly at: readonly number[];
  /** Where the description labels the statement's breach (`breaches`), its
   * labels in this binding; absent where it labels none, or where a label
   * read a square still open. */
  readonly labels?: readonly BreachLabel[];
}

/** The roles a callout may mark in: not a ring, which is what a step
 * decides. */
export type CalloutRole = "outline" | "stripes";

/** What one callout marks: the elements' indices, by role and then by the
 * name its words call them by. */
export type CalloutMarks = Readonly<
  Partial<Record<CalloutRole, Readonly<Record<string, readonly number[]>>>>
>;

/** A callout as its description states it: its words, and the sort of each
 * thing it marks, by role and name. */
export interface StatedCallout {
  readonly says: string;
  readonly sorts: Readonly<
    Partial<Record<CalloutRole, Readonly<Record<string, string>>>>
  >;
}

/** A description's callouts found on one board `w` wide. */
export interface FoundCallouts {
  readonly w: number;
  readonly stated: readonly StatedCallout[];
  /** What each marks, `null` where the board has no instance. */
  readonly found: readonly (CalloutMarks | null)[];
}

export interface RulesOf<State> {
  /** The answer's elements' values as the description reads them, 0 where
   * the player has decided none: 16 bits wide where a value may pass 255
   * (Ascent's path numbers on a board of any size). */
  grid(state: State): Uint8Array | Uint16Array | Int16Array;
  /** Each statement `g`, `grid(state)` or the same board with values
   * changed, already breaks: the compiled module's `violations` over the
   * board `state` deals. */
  violations(state: State, g: ArrayLike<number>): readonly Violation[];
  /** Whether `g`, every element decided, is an answer to the board `state`
   * deals: the compiled module's `isAnswer`. */
  isAnswer(state: State, g: ArrayLike<number>): boolean;
  /** Where the rules read the player's marks as well as `grid` (a Tracks
   * square marked track counts as track): whether those marks hold of `g`,
   * a whole board, which the violation guard asks of the answer. */
  marksHold?(state: State, g: ArrayLike<number>): boolean;
  /** The description's callouts, found on `state`, a solved board: the
   * compiled module's, none where it states none. */
  callouts(state: State): FoundCallouts;
}
