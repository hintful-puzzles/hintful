/**
 * What a planning game's compiled rules give the engine
 * (`docs/descriptions.md` § "A planning game's position and moves"): the
 * moves a position allows, what each does, and whether the position is
 * finished, lost or a proved dead end. The module `npm run describe` writes
 * from the game's description builds one for a board, and anything that does
 * not know the game reads that.
 */

import type { FoundCallouts } from "../solve/describe-runtime.ts";
import type { Effect } from "./search/permutation-planner.ts";

/** A position: one value a cell in each of its layers, by name, a
 * `Float64Array` where the layer's domain is not finite. */
export type Layers = Readonly<Record<string, Int32Array | Float64Array>>;

/** Where a dealt relation's set for each cell comes from: `each` gives it, or
 * it grows at random from `grow`'s (`engine/position/deal.ts`). */
export type RelationSource =
  | { readonly each: (c: number) => readonly number[] }
  | {
      readonly grow: (c: number) => readonly number[];
      /** The cells that may join a set beside its member `d`. */
      readonly beside: (d: number) => readonly number[];
      /** The cells that may join `c`'s set. */
      readonly within: (c: number) => readonly number[];
      /** How many times a set gains a cell, at most. */
      readonly add: number;
      /** Grown again while two cells have the same set. */
      readonly distinct: boolean;
    };

/** How a deal makes a relation: from its one source, or from the one at the
 * index of the choice that the ruleset setting `by` has. */
export interface RelationDeal {
  readonly by: string | null;
  readonly sources: readonly RelationSource[];
}

export interface PositionRules<P extends Layers, M, D extends string = string> {
  /** Every legal move from `p`, in the order the description binds them:
   * where `only` names a move, that move's alone, and where `keep` is given,
   * those it keeps alone. `keep` is asked before a move's legality, which
   * may cost: an input asks for one piece's moves so. */
  moves(p: P, only?: string, keep?: (m: M) => boolean): M[];
  /** Why the rules refuse a move `moves` would offer by its shape, of those
   * `keep` keeps, where they refuse one for a reason the board does not
   * show: an input says it, where a refusal would otherwise read as broken.
   * Absent where every refusal shows. */
  refusal?(p: P, only: string, keep: (m: M) => boolean): string | null;
  legal(p: P, m: M): boolean;
  /** Whether the move a `carry` gesture makes has a piece to take on `cell`,
   * wherever it may then go: what its source is bound by alone. Absent where
   * the game carries nothing. */
  liftable?(p: P, cell: number): boolean;
  /** The position after `m`, a new one: `p` is left as it was. `m` must be
   * legal. */
  play(p: P, m: M): P;
  finished(p: P): boolean;
  lost(p: P): boolean;
  /** The first of the description's dead-end claims that holds of `p`, or
   * null: a claim holds only where no line of moves finishes. */
  deadEnd(p: P): D | null;
  /** The cells claim `id` holds of in `p`, which a banner outlines: empty
   * where it does not hold, or its statement names no cell. */
  witnesses(id: D, p: P): number[];
  /** The description's callouts, and what each marks on the solved `p`. */
  callouts(p: P): FoundCallouts;
}

/** `p` with each layer as `to` gives it, `p` left as it was. For one layer
 * replaced, spread `p` and name the layer: the compiler takes that for a `P`,
 * and no cast is needed. */
export function mapLayers<P extends Layers>(
  p: P,
  to: (layer: Layers[string], name: string) => Layers[string],
): P {
  let mapped = p;
  for (const [name, layer] of Object.entries(p))
    mapped = { ...mapped, [name]: to(layer, name) };
  return mapped;
}

/**
 * What a move that moves pieces the same way on every position does, as
 * `permutation-planner` takes it: played on a position whose pieces are
 * their own cells (layer `piece`) and face no turn (`turned.layer`, read
 * modulo its `ways`, where pieces turn), each cell then holds the cell its
 * piece came from and how far it turned. Every other layer starts at zero.
 */
export function moveEffect<M>(
  rules: PositionRules<Layers, M>,
  layers: readonly string[],
  size: number,
  m: M,
  piece: string,
  turned: { readonly layer: string; readonly ways: number } | null = null,
): Effect {
  const spin = turned?.layer ?? null;
  const spins = turned?.ways ?? 1;
  const start: Record<string, Int32Array> = {};
  for (const layer of layers) start[layer] = new Int32Array(size);
  for (let c = 0; c < size; c++) start[piece][c] = c;
  const after = rules.play(start, m);
  return {
    src: Int32Array.from(after[piece]),
    spin:
      spin === null
        ? new Uint8Array(size)
        : Uint8Array.from(after[spin], (t) => ((t % spins) + spins) % spins),
  };
}
