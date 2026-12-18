/**
 * The formula language's built-in functions, one entry each: how many
 * arguments it takes, and the TypeScript the compiler generates for it, which
 * the game runs. A reader looks a built-in up by name. The soundness checker
 * keeps its z3 reading of each in a record keyed by {@link BuiltinName}, so an
 * entry added here without one does not typecheck. A description writes a call
 * by the builder of the same name (`language/builtins.ts`).
 *
 * An entry reads arguments already compiled, never a formula's text. A name a
 * description declares (a table, a mark, a relation, a definition) is not a
 * built-in, and neither is a call that reads its arguments unevaluated
 * (`clue`, `latin`, a bent sightline): the compiler reads those itself.
 */

import * as BUILDERS from "../language/builtins.ts";
import { BOARD_BUILTINS } from "./builtins-board.ts";
import { GEOMETRY_BUILTINS } from "./builtins-geometry.ts";
import { VALUE_BUILTINS } from "./builtins-values.ts";
import type { Env, Out, Val } from "./compile-sorts.ts";

/** What an entry is compiled in. */
export interface Call {
  /** The name it was called by, for its errors and its generated code. */
  readonly fn: string;
  readonly env: Env;
  readonly out: Out;
  /** The function from a cell to the cell its value names by the answer's
   * `to`, as code. */
  namedBy(): string;
  /** Makes a fact with what its technique says of it, on a hint's path;
   * `null` where nothing is said of a fact. */
  readonly says: ((fn: "strike" | "place", c: string, d: Val) => void) | null;
}

export interface Builtin {
  /** How many arguments it takes. */
  readonly arity: number | readonly number[];
  /** Whether this board has it: where it has not, the name is free for a
   * description's definition. */
  readonly when?: (env: Env) => boolean;
  /** The call, its arguments compiled; throws a `CompileError` where their
   * sorts do not fit. */
  readonly compile: (args: readonly Val[], call: Call) => Val;
}

const TABLE = {
  ...VALUE_BUILTINS,
  ...GEOMETRY_BUILTINS,
  ...BOARD_BUILTINS,
} satisfies Record<keyof typeof BUILDERS, Builtin>;

export type BuiltinName = keyof typeof TABLE;

// The other direction of the `satisfies` above, which a spread escapes: every
// entry has its builder.
BUILDERS satisfies Record<BuiltinName, unknown>;

/** Every built-in, by the name a formula calls it. */
export const BUILTINS: ReadonlyMap<string, Builtin> = new Map<string, Builtin>(
  Object.entries(TABLE),
);
