/** A planning game's start shuffled by random moves from its finished board,
 * which its description states, or a tree the deal grows is. */

import { retryLimit } from "../contract/retry-limit.ts";
import { type BoardParams, dealValue } from "../game-id/settings/setting.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import { compose, type Effect, inverse } from "../solve/permutation-planner.ts";
import {
  type Layers,
  moveEffect,
  type PositionRules,
} from "../solve/position-runtime.ts";
import { type Arrange, arranged } from "./arrange-deal.ts";
import type { NamedMove } from "./board.ts";
import { grownFinish } from "./finished.ts";
import { type Across, grownTree, type Tree } from "./network.ts";
import { finishedOf, type StartKind } from "./start.ts";

/** The start a deal shuffles: as many random moves as the setting `times`
 * says, of those `only` holds of, played from the finished position, whose
 * only layers are `pieces` and how far each is `turned`, one of so many
 * `ways`. Where that is none, the start is `unshuffled`, or as many moves as
 * `unset` says or one more: one of the two is `null`, and both are where the
 * setting is never 0. The finished position is the one `finish`
 * states, or a `tree` the deal grows. */
export interface Shuffle<P extends Layers, M, B> {
  readonly times: string;
  readonly pieces: string;
  readonly turned: { readonly layer: string; readonly ways: number } | null;
  only(m: M, sp: GridSpace, dealt: B): boolean;
  readonly unshuffled: Arrange<P, B> | null;
  /** It reads the sizes alone of what the board deals. */
  readonly unset: ((sp: GridSpace, sizes: B) => number) | null;
  readonly tree: Tree | null;
}

/** A move a shuffle may play, among the others it may. */
interface ShuffleMove<M> {
  readonly move: M;
  /** How many times in a row it is played to change nothing. */
  readonly order: number;
  /** The index of the move that undoes it, its own where it undoes itself, or
   * -1 where none does. */
  readonly inverse: number;
  /** The others, but its inverse, that change a cell it changes. */
  readonly crossed: readonly number[];
}

/** Each of `moves` that changes something, by its effect (`effectOf`) on
 * pieces that face `ways` ways: of two that do the same, the first. */
function shuffleMoves<M>(
  moves: readonly M[],
  effectOf: (m: M) => Effect,
  ways: number,
): ShuffleMove<M>[] {
  const keyOf = ({ src, spin }: Effect): string => `${src.join()} ${spin.join()}`;
  /** The cells whose piece `e` moves or turns. */
  const changed = ({ src, spin }: Effect): number[] =>
    [...src.keys()].filter((c) => src[c] !== c || spin[c] !== 0);
  const byKey = new Map<string, { readonly move: M; readonly effect: Effect }>();
  for (const move of moves) {
    const effect = effectOf(move);
    const key = keyOf(effect);
    if (!byKey.has(key) && changed(effect).length > 0) byKey.set(key, { move, effect });
  }
  const keys = [...byKey.keys()];
  const all = [...byKey.values()].map((m) => ({ ...m, cells: changed(m.effect) }));
  return all.map(({ move, effect, cells }, i) => {
    let order = 1;
    for (let at = effect; changed(at).length > 0; order++)
      at = compose(at, effect, ways);
    const back = keys.indexOf(keyOf(inverse(effect, ways)));
    const own = new Set(cells);
    const crossed = all.flatMap((other, j) =>
      j !== i && j !== back && other.cells.some((c) => own.has(c)) ? [j] : [],
    );
    return { move, order, inverse: back, crossed };
  });
}

/** The starts a shuffle tries before its moves may take each other back. On
 * two lines of two squares the only moves are two that undo themselves, so
 * without that they alternate, and six of them always change nothing. */
const STRICT = 100;

/** What a shuffle reads of the board it deals. */
interface DealtBoard<P extends Layers, M, B> {
  readonly rules: PositionRules<P, M>;
  readonly sp: GridSpace;
  readonly dealt: B;
}

/**
 * A position `times` random moves from `finished`, each time it is called
 * another, which may be finished. On the first {@link STRICT} calls, `tried`
 * counting those before, a move is not played where that would undo one
 * before it, or where fewer moves the other way would do the same, as
 * upstream's `twiddle.c` has it: each move has a count, which a move that
 * changes a cell it changes sets back to none. Where that leaves no move, any
 * is played. The compiler holds each move to be legal, and to do the same, on
 * every position.
 */
function shuffler<P extends Layers, M, B>(
  start: Shuffle<P, M, B>,
  times: number,
  finished: P,
  { rules, sp, dealt }: DealtBoard<P, M, B>,
  rng: RandomState,
): (tried: number) => P {
  const layers = Object.keys(finished);
  const { pieces, turned } = start;
  const size = finished[pieces].length;
  const ways = turned?.ways ?? 1;
  const moves = shuffleMoves(
    rules.moves(finished).filter((m) => start.only(m, sp, dealt)),
    (m) => moveEffect(rules, layers, size, m, pieces, turned),
    ways,
  );
  if (moves.length === 0) throw new Error("position: no move to shuffle by");
  const every = moves.map((_, i) => i);
  return (tried) => {
    const counts = moves.map(() => 0);
    let p = finished;
    for (let n = 0; n < times; n++) {
      const open = every.filter((i) => {
        const { order, inverse } = moves[i];
        return (counts[inverse] ?? 0) === 0 && 2 * (counts[i] + 1) <= order;
      });
      const from = open.length === 0 || tried >= STRICT ? every : open;
      const i = from[randomUpto(rng, from.length)];
      p = rules.play(p, moves[i].move);
      counts[i]++;
      for (const j of moves[i].crossed) counts[j] = 0;
    }
    return p;
  };
}

/** How many moves `times`, a number setting's id, says for board `p`. */
export const shufflesOf = (times: string, p: BoardParams): number =>
  dealValue(p, times, 0);

/** The start `start` deals on board `p`: shuffled, or where its moves are
 * none, arranged. */
export function shuffled<P extends Layers, M, B>(
  start: Shuffle<P, M, B>,
  p: BoardParams,
  finished: P,
  on: DealtBoard<P, M, B>,
  rng: RandomState,
): P {
  const { rules, sp, dealt } = on;
  const { unshuffled } = start;
  const times = timesOf(start, p, sp, rng);
  if (times === 0 && unshuffled !== null)
    return arranged(unshuffled, rules, sp, dealt, p.w * p.h, rng);
  const shuffle = shuffler(start, times, finished, on, rng);
  const attempt = retryLimit("position: an unfinished shuffle");
  for (let tried = 0; ; tried++) {
    attempt();
    const position = shuffle(tried);
    if (!rules.finished(position)) return position;
  }
}

/** How many moves `start` shuffles board `p` by. Where each is an odd
 * permutation, a fixed number of them deals only half of the arrangements, so
 * a number the player did not choose is at random one more, as upstream's
 * `twiddle.c` has it. */
function timesOf<P extends Layers, M, B>(
  { times, unset }: Shuffle<P, M, B>,
  p: BoardParams,
  sp: GridSpace,
  rng: RandomState,
): number {
  const stated = shufflesOf(times, p);
  return stated === 0 && unset !== null
    ? unset(sp, { ...p.sizes } as B) + randomUpto(rng, 2)
    : stated;
}

/**
 * A tree grown for board `p`, its wires and the table of what is across each
 * side, and the unfinished start `start` shuffles it to. The rules, which
 * `on` gives with what the board deals, read that table, so each tree has its
 * own. A few moves may leave every start of one tree finished, so where they
 * do another is grown.
 */
export function shuffledTree<P extends Layers, M, B>(
  start: Shuffle<P, M, B>,
  tree: Tree,
  p: BoardParams,
  on: (across: Across) => {
    readonly rules: PositionRules<P, M>;
    readonly dealt: B;
  },
  sp: GridSpace,
  rng: RandomState,
): { readonly position: P; readonly wires: Int32Array; readonly across: Across } {
  const times = timesOf(start, p, sp, rng);
  const attempt = retryLimit("position: a tree with an unfinished shuffle");
  for (let tried = 0; ; tried++) {
    attempt();
    const { wires, across } = grownTree(tree, p, sp, rng);
    const { rules, dealt } = on(across);
    // The compiler holds a tree's game to have this layer alone.
    const finished = { [tree.wires]: wires } as unknown as P;
    if (!rules.finished(finished))
      throw new Error("position: a tree the rules do not call finished");
    const shuffle = shuffler(start, times, finished, { rules, sp, dealt }, rng);
    const position = shuffle(tried);
    if (!rules.finished(position)) return { position, wires, across };
  }
}

export const shuffleKind: StartKind<Shuffle<Layers, NamedMove, object>> = {
  deal(start, d) {
    const { p, sp, dealt, rng, rulesWith } = d;
    const { tree } = start;
    if (tree === null) {
      const on = { rules: rulesWith(), sp, dealt };
      return { position: shuffled(start, p, finishedOf(d), on, rng) };
    }
    const on = (across: Across) => {
      const own = { [tree.across]: across };
      return { rules: rulesWith(own), dealt: { ...dealt, ...own } };
    };
    const { position, across, wires } = shuffledTree(start, tree, p, on, sp, rng);
    return { position, dealt: { [tree.across]: across }, aux: wires.join() };
  },
  room: null,
  tiers: null,
  finish: ({ tree }, rulesOf) => (tree === null ? null : grownFinish(tree, rulesOf)),
};
