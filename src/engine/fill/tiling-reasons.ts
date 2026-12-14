/**
 * How a description's `play.reasoning` names its ladder for the hint of a
 * board on a tiling that takes notes (`tiling-hint.ts`): which technique
 * reasons in each of the ways the planner words or notes, and the terms each
 * has to say. A technique named in no role is said by its own clauses.
 */

export interface TilingReasoning {
  /** A clue's other edges, counted with the corners noted, settle an edge. */
  readonly bound?: string;
  /** A corner noted or found settles an edge of it. */
  readonly settles?: readonly string[];
  /** A corner of one line, at a dot with three open edges, sends it out. */
  readonly exit?: string;
  /** Two edges of a clue that match are settled together. */
  readonly matching?: string;
  /** Three open edges of a clue, or of a dot, two of them paired. */
  readonly faceParity?: string;
  readonly dotParity?: string;
  /** An edge paired with a settled one. */
  readonly related?: string;
  /** A corner read off a clue's count, a corner at a dot, across one and
   * opposite one, and off a pair: the corner notes. */
  readonly cornerCount?: string;
  readonly cornerAtDot?: string;
  readonly cornerAcross?: string;
  readonly cornerOpposite?: string;
  readonly cornerFromPair?: string;
  /** Two edges paired by a clue, a dot, a corner of one line, or two other
   * pairs round a clue or a dot: the pair notes. */
  readonly pairAtFace?: string;
  readonly pairAtDot?: string;
  readonly pairFromCorner?: string;
  readonly linkFace?: string;
  readonly linkDot?: string;
  /** Techniques a hint tries before the ladder's first, where none continues
   * what it is drawing: a clue is counted before a dot. */
  readonly ahead?: readonly string[];
}

export type TilingRole = Exclude<keyof TilingReasoning, "ahead">;

/** A step the planner words, by its id in the description's `steps`. */
export type TilingStepId =
  | "boundLine"
  | "boundEmpty"
  | "cornerOtherLine"
  | "cornerBothLines"
  | "cornerOtherEmpty"
  | "cornerNeither"
  | "cornerExit"
  | "matchingPair"
  | "parityFace"
  | "parityDot"
  | "related"
  | "cornerFromClue"
  | "cornerAtDot"
  | "cornerAcross"
  | "cornerOppositeExit"
  | "cornerFromPair"
  | "pairAtClue"
  | "pairAtDot"
  | "pairAtCorner"
  | "pairAcrossClue"
  | "pairAcrossDot"
  | "pairChain";

/** What a role asks of its description: the steps it may be said by, the
 * terms its technique must say, and whether it reads a chain of pairs, which
 * the planner notes a link at a time (`pairChain`). `note` marks the roles
 * whose firings make notes, the others drawing lines. */
export const TILING_ROLES: Readonly<
  Record<
    TilingRole,
    {
      readonly steps: readonly TilingStepId[];
      readonly terms: readonly string[];
      readonly note?: true;
      readonly chain?: true;
    }
  >
> = {
  bound: { steps: ["boundLine", "boundEmpty"], terms: ["f", "n"] },
  settles: {
    steps: ["cornerOtherLine", "cornerBothLines", "cornerOtherEmpty", "cornerNeither"],
    terms: ["a"],
  },
  exit: { steps: ["cornerExit"], terms: ["a"] },
  matching: { steps: ["matchingPair"], terms: ["n", "e", "g"], chain: true },
  faceParity: { steps: ["parityFace"], terms: ["f", "n", "e", "g"], chain: true },
  dotParity: { steps: ["parityDot"], terms: ["c", "e", "g"], chain: true },
  related: { steps: ["related"], terms: ["e", "from"], chain: true },
  cornerCount: { steps: ["cornerFromClue"], terms: ["f", "n", "a"], note: true },
  cornerAtDot: { steps: ["cornerAtDot"], terms: ["a"], note: true },
  cornerAcross: { steps: ["cornerAcross"], terms: ["a"], note: true },
  cornerOpposite: { steps: ["cornerOppositeExit"], terms: ["a"], note: true },
  cornerFromPair: {
    steps: ["cornerFromPair"],
    terms: ["a", "e", "g"],
    note: true,
    chain: true,
  },
  pairAtFace: { steps: ["pairAtClue"], terms: ["f", "n"], note: true },
  pairAtDot: { steps: ["pairAtDot"], terms: ["c"], note: true },
  pairFromCorner: { steps: ["pairAtCorner"], terms: ["a"], note: true },
  linkFace: {
    steps: ["pairAcrossClue"],
    terms: ["f", "n", "e", "g"],
    note: true,
    chain: true,
  },
  linkDot: {
    steps: ["pairAcrossDot"],
    terms: ["c", "e", "g"],
    note: true,
    chain: true,
  },
};

/** Every role `reasoning` names, by its technique. */
export function rolesOf(reasoning: TilingReasoning): ReadonlyMap<string, TilingRole> {
  const out = new Map<string, TilingRole>();
  for (const role of Object.keys(TILING_ROLES) as TilingRole[]) {
    const named = reasoning[role];
    for (const id of named === undefined ? [] : [named].flat()) out.set(id, role);
  }
  return out;
}
