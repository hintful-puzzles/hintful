/**
 * What the scan of `npm run hint-read` hands the script that runs it
 * (`scripts/hint-read.ts`), in a module of its own so the script can import it
 * without vitest.
 */

/** One wording a game's hint states, and the step found to speak it. */
export interface ReadWording {
  /** Where the description states it: `everyWay.2`, a technique or a
   * planner's step and which of its wordings, from 0. */
  readonly name: string;
  /** Its clauses, a line each. */
  readonly stated: string;
  /** The sentence on its board; `null` where no board was found or drawn. */
  readonly said: string | null;
  /** The sentences of the journey's legs before it, which the player has
   * read. */
  readonly before: readonly string[];
  readonly rung: string | null;
  /** The board, the moves played on it, and which step of the hint there. */
  readonly at: {
    readonly id: string;
    readonly moves: readonly unknown[];
    readonly step: number;
  } | null;
  /** Why each position passed over was not drawn. */
  readonly failed: readonly string[];
}

export interface ReadReport {
  readonly game: string;
  readonly boards: number;
  readonly positions: number;
  /** Each fault found in a sentence's references (`hint-reference.ts`), and a
   * board it was found on: the scan meets more positions than the guard does. */
  readonly defects: Readonly<Record<string, string>>;
  readonly wordings: readonly ReadWording[];
}
