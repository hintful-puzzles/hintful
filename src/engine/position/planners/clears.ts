/**
 * The planner `clears`: a search for a line of a game's one move that
 * finishes a board of groups that fall (Same Game), and what it can say of
 * the first move beside its rivals, the other moves from the same position
 * (`docs/hints-search.md` § "Judge the rivals of a searched move").
 *
 * The search plays a removal of its own, not the compiled move: the compiled
 * fixed point for a group costs twenty times as much on a 15x20 board
 * (`tap-games-from-their-descriptions` design.md § "The compiled removal,
 * measured"). The compiler cannot see that the move is this removal, so the
 * first move of each plan is played by the compiled one too, which throws
 * where the two boards differ.
 *
 * The board is the layer `layer`, a value a cell, `0` for none. A move takes
 * the squares joined to one square, two or more of a value, through squares
 * of that value beside each other. The squares above fall, and a column
 * emptied closes up to the left.
 */

import type { Relation } from "../../contract/hint-words.ts";
import type { MoveTarget } from "../../contract/types.ts";
import { type Plan, searchFinish } from "../../hint/finish-search.ts";
import {
  judgeRivals,
  type SaidOfRivals,
  saidOf,
  type Verdict,
} from "../../hint/rival-judging.ts";
import {
  type SearchOutcome,
  searchRefusal,
  searchVerdict,
  solveBySearch,
} from "../../hint/search-outcome.ts";
import { beamLength, keyOfWords, type Reached } from "../../solve/beam.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import type { PositionState } from "../board.ts";
import { type Builder, type Planner, type PlannerContext, parOf } from "./planner.ts";

/** The move `clears` plans, the game's one; the layer it removes from; the
 * definition of a cell whose cells it prefers the fewest of after a move; and
 * what the searches may spend, counted in positions. */
export interface ClearsMove {
  readonly clears: string;
  /** The binder that is the first square of the group, in reading order. */
  readonly cell: string;
  readonly layer: string;
  readonly fewest: string;
  readonly budget: {
    readonly states: number;
    readonly restart: number;
    readonly tries: number;
  };
  readonly rivals: { readonly allowance: number; readonly proof: number };
}

/** A removable group: its cells, ascending. */
export type Group = readonly number[];

/** The groups of two or more cells of one value, each by its cells in
 * ascending order. */
export function groupsOf(values: ArrayLike<number>, adj: GridSpace["adj4"]): Group[] {
  const seen = new Uint8Array(values.length);
  const out: Group[] = [];
  for (let start = 0; start < values.length; start++) {
    const v = values[start];
    if (v === 0 || seen[start]) continue;
    seen[start] = 1;
    const group = [start];
    for (let i = 0; i < group.length; i++)
      for (const n of adj[group[i]])
        if (!seen[n] && values[n] === v) {
          seen[n] = 1;
          group.push(n);
        }
    if (group.length > 1) out.push(group.sort((a, b) => a - b));
  }
  return out;
}

/**
 * The board after removing `group`: the cells above fall, and emptied
 * columns close up to the left. `moved`, where given, is filled with where
 * each cell went, by its old index, `-1` for one removed or empty.
 */
export function removal(
  values: ArrayLike<number>,
  w: number,
  h: number,
  group: Group,
  moved?: Int32Array,
): Int32Array {
  const gone = new Uint8Array(w * h);
  for (const i of group) gone[i] = 1;
  const out = new Int32Array(w * h);
  moved?.fill(-1);
  let ox = 0;
  for (let x = 0; x < w; x++) {
    let oy = h - 1;
    for (let y = h - 1; y >= 0; y--) {
      const i = y * w + x;
      if (values[i] === 0 || gone[i]) continue;
      out[oy * w + ox] = values[i];
      if (moved) moved[i] = oy * w + ox;
      oy--;
    }
    if (oy < h - 1) ox++;
  }
  return out;
}

/** Orders two traps, a claim that names a cell before one that names none:
 * the player can be shown the cell. */
export const namesCellFirst = (
  a: { readonly victim: number | null },
  b: { readonly victim: number | null },
): number => Number(a.victim === null) - Number(b.victim === null);

/** A deterministic tie-break that differs from one restart to the next. */
const salted = (k: number, salt: number): number =>
  (Math.imul(k + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b)) >>> 16;

/** What the planner says of the first move of its line, as the facts of the
 * `clears` planner (`planners.ts`) hold them. */
interface ClearsFacts {
  readonly left: number;
  readonly springs: string;
  readonly rival: readonly number[];
  readonly victim: number;
  readonly verdict: SaidOfRivals<unknown>["verdict"];
  readonly goods: readonly number[];
  readonly kept: number;
  /** The other groups that lose, where the verdict names them, and how many. */
  readonly lost: readonly number[];
  readonly losing: number;
  readonly joins: number;
  /** The relation the rival judging put between the look and the move, none
   * where it claimed nothing of the rivals. */
  readonly relation: Relation | null;
}

/** How far apart two groups stand, at their nearest squares. */
function groupDistance(w: number, a: Group, b: Group): number {
  let best = Number.POSITIVE_INFINITY;
  for (const i of a)
    for (const j of b)
      best = Math.min(
        best,
        Math.abs((i % w) - (j % w)) + Math.abs(Math.floor(i / w) - Math.floor(j / w)),
      );
  return best;
}

/** What judging a line's first move reads of one board's planner. */
interface Judge<P extends Layers, D extends string> {
  readonly how: ClearsMove;
  readonly sp: GridSpace;
  readonly at: (values: Int32Array) => P;
  readonly rules: {
    witnesses(claim: D, p: P): readonly number[];
    deadEnd(p: P): D | null;
  };
  readonly fewest: (p: P) => readonly number[];
  readonly claims: readonly D[];
  readonly judge: (
    values: Int32Array,
    allowance: { left: number },
    proof: number,
  ) => Verdict;
}

/** The claim rival `r` springs on the board it leaves, a claim that names
 * cells before one that names none, and the first cell it names, where it
 * stands now. */
function springOf<P extends Layers, D extends string>(
  { sp, at, rules, claims }: Judge<P, D>,
  values: Int32Array,
  r: Group,
): { claim: D; victim: number | null } | null {
  const moved = new Int32Array(sp.w * sp.h);
  const after = at(removal(values, sp.w, sp.h, r, moved));
  for (const claim of claims) {
    const [first] = rules.witnesses(claim, after);
    if (first !== undefined) return { claim, victim: moved.indexOf(first) };
  }
  const claim = rules.deadEnd(after);
  return claim === null ? null : { claim, victim: null };
}

/** A cell of the board that `fewest` holds of and does not after `g`, the
 * nearest to `g` first, where it stands now. */
function joinedBy<P extends Layers, D extends string>(
  { sp, at, fewest }: Judge<P, D>,
  values: Int32Array,
  g: Group,
): number | null {
  const moved = new Int32Array(sp.w * sp.h);
  const after = new Set(fewest(at(removal(values, sp.w, sp.h, g, moved))));
  const joined = fewest(at(values)).filter((c) => !after.has(moved[c]));
  if (joined.length === 0) return null;
  const near = (c: number) => groupDistance(sp.w, g, [c]);
  return joined.sort((a, b) => near(a) - near(b) || a - b)[0];
}

/** What judging the rival groups settled, as the facts hold it. */
const rivalFacts = ({ verdict, goods, lost, relation }: SaidOfRivals<Group>) => ({
  verdict,
  goods: goods.flat(),
  kept: goods.length,
  lost: lost.flat(),
  losing: lost.length,
  relation,
});

/** What the planner says of `line`'s first move: how many follow it, and,
 * where more than it is left, its rivals. */
function firstMoveFacts<P extends Layers, D extends string>(
  ctx: Judge<P, D>,
  values: Int32Array,
  line: readonly Group[],
): ClearsFacts {
  const { how, sp } = ctx;
  const [g] = line;
  const plain: ClearsFacts = {
    left: line.length - 1,
    springs: "none",
    rival: [],
    victim: g[0],
    verdict: "unsettled",
    goods: [],
    kept: 0,
    lost: [],
    losing: 0,
    joins: g[0],
    relation: null,
  };
  if (line.length === 1) return plain;
  const rivals = groupsOf(values, sp.adj4).filter((r) => r[0] !== g[0]);
  const traps = rivals
    .flatMap((r) => {
      const spring = springOf(ctx, values, r);
      return spring === null ? [] : [{ r, ...spring }];
    })
    .sort(
      (a, b) =>
        namesCellFirst(a, b) ||
        groupDistance(sp.w, g, a.r) - groupDistance(sp.w, g, b.r) ||
        a.r[0] - b.r[0],
    );
  const [first] = traps;
  if (first !== undefined)
    return {
      ...plain,
      springs: first.claim,
      rival: first.r,
      victim: first.victim ?? g[0],
    };
  const { claim } = judgeRivals(rivals, how.rivals.allowance, (r, allowance) =>
    ctx.judge(removal(values, sp.w, sp.h, r), allowance, how.rivals.proof),
  );
  const settled = { ...plain, ...rivalFacts(saidOf(claim)) };
  return settled.verdict === "unsettled"
    ? { ...settled, joins: joinedBy(ctx, values, g) ?? g[0] }
    : settled;
}

/** The search and its judging on one board, from the start position `base`,
 * which every other layer is read from. */
export function clearer<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  how: ClearsMove,
  rules: PositionRules<P, M, D>,
  sp: GridSpace,
  fewest: (p: P) => readonly number[],
  claims: readonly D[],
  base: P,
) {
  const { w, h } = sp;
  const at = (values: Int32Array): P => ({ ...base, [how.layer]: values }) as P;
  const search = (
    values: Int32Array,
    plan: Plan,
    allowance?: { left: number },
  ): SearchOutcome<Group> =>
    searchFinish(
      values,
      {
        key: (v) => String.fromCharCode(...v),
        finished: (v) => rules.finished(at(v)),
        lostAtAGlance: (v) => rules.deadEnd(at(v)) !== null,
        children: (v, salt) => {
          const groups = groupsOf(v, sp.adj4);
          return groups
            .map((g) => {
              const after = removal(v, w, h, g);
              return {
                g,
                after,
                rank: fewest(at(after)).length * 65536 + salted(g[0], salt),
              };
            })
            .sort((a, b) => a.rank - b.rank)
            .map(({ g, after }) => [g, after] as const);
        },
      },
      plan,
      allowance,
    );

  /** A line from `values` that finishes, a proof that none does, or neither,
   * within the budget. */
  const find = (
    values: Int32Array = Int32Array.from(base[how.layer]),
    { states, restart, tries }: ClearsMove["budget"] = how.budget,
  ): SearchOutcome<Group> => search(values, { budget: states, restart, tries });

  /** Whether the board `values` can still be cleared, from a search costing
   * at most `proof` positions of its own and no more than `allowance` holds. */
  const judge = (
    values: Int32Array,
    allowance: { left: number },
    proof: number,
  ): Verdict =>
    rules.deadEnd(at(values)) !== null
      ? "lost"
      : searchVerdict(
          search(values, { budget: proof, restart: proof >> 2, tries: 2 }, allowance),
        );

  const ctx: Judge<P, D> = { how, sp, at, rules, fewest, claims, judge };
  const factsOf = (values: Int32Array, line: readonly Group[]): ClearsFacts =>
    firstMoveFacts(ctx, values, line);

  /** The compiled move agrees with the removal this planner plays, on the
   * board `values`, for the group `g`. */
  const agrees = (values: Int32Array, g: Group, play: (p: P) => P): void => {
    const compiled = play(at(values))[how.layer];
    const own = removal(values, w, h, g);
    if (own.length !== compiled.length || own.some((v, i) => v !== compiled[i]))
      throw new Error(
        `position: ${how.clears} takes other squares than the removal it plans, from group ${g.join(",")}`,
      );
  };

  return { find, factsOf, agrees };
}

function build<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: PlannerContext<P, M, B, D>, how: ClearsMove): Planner<PositionState<P, B>, M> {
  const { views, rulesOf, spaceOf } = cx;
  if (views === undefined)
    throw new Error("position: clears, and the module reads no view");
  const on = (s: PositionState<P, B>) =>
    clearer(
      how,
      rulesOf(s),
      spaceOf(s),
      (p: P) => views(spaceOf(s), s.board.dealt, s.board.variations)[how.fewest](p),
      cx.deadEnds as readonly D[],
      s.position,
    );
  const moveOf = (g: readonly number[]): M =>
    ({ move: how.clears, [how.cell]: g[0] }) as unknown as M;
  return {
    finds: true,
    aims: (s) => aimOf(on(s), Int32Array.from(s.position[how.layer]), spaceOf(s)),
    plan(s) {
      const planner = on(s);
      const found = planner.find();
      if (found.kind !== "found") return searchRefusal(found);
      const [g] = found.line;
      // A finished board, which the midend answers before asking.
      if (g === undefined) return [];
      const values = Int32Array.from(s.position[how.layer]);
      const move = moveOf(g);
      planner.agrees(values, g, (p: P) => rulesOf(s).play(p, move));
      return [{ move, facts: planner.factsOf(values, found.line) }];
    },
    solve: (start, s) =>
      solveBySearch(
        start,
        s,
        (from) => on(from).find(),
        (from, line) => {
          const moves = line.map(moveOf);
          return from === s ? { line: moves } : { line: moves, restart: true };
        },
      ),
  };
}

/** The squares gone over in the search for a par, at most, and the boards kept
 * at each removal of a small board. */
const GONE_OVER = 60_000_000;
/** The positions a line from partway may take to find. */
const SHORT = 400;
const BEAM = 100;

/** Whether some value is on one square alone. */
function hasOneOf(values: Int32Array): boolean {
  const many: number[] = [];
  for (const v of values) many[v] = (many[v] ?? 0) + 1;
  return many.some((n, v) => v !== 0 && n === 1);
}

/** How many removals a good line that empties the board has, those that leave
 * the fewest blocks of one value kept at each. */
function clearsLength(
  start: Layers[string],
  { w, h, adj4 }: GridSpace,
  rest: (values: Int32Array) => number | null,
): number | null {
  const next = (values: Int32Array): Reached<Int32Array>[] =>
    groupsOf(values, adj4).flatMap((g) => {
      const after = removal(values, w, h, g);
      const groups = groupsOf(after, adj4);
      const alone = groups.reduce((n, { length }) => n - length, after.length);
      const empty = after.reduce((n, v) => n + (v === 0 ? 1 : 0), 0);
      // One square of a value has nothing left to go with.
      if (hasOneOf(after)) return [];
      return {
        key: keyOfWords(after),
        left: groups.length + alone - empty,
        board: () => after,
      };
    });
  const board = Int32Array.from(start);
  return beamLength({
    start: { board, key: keyOfWords(board) },
    next,
    rest,
    width: Math.min(BEAM, Math.ceil(GONE_OVER / board.length ** 3)),
    most: board.length,
  });
}

/** The par of the board `start`: the beam's line, or Solve's where that finds
 * none. */
function aimOf(
  planner: Pick<ReturnType<typeof clearer>, "find">,
  start: Int32Array,
  sp: GridSpace,
): MoveTarget | null {
  const line = (found: SearchOutcome<Group>): number | null =>
    found.kind === "found" ? found.line.length : null;
  const short = { states: SHORT, restart: SHORT >> 2, tries: 2 };
  const found = clearsLength(start, sp, (values) => line(planner.find(values, short)));
  return parOf(found ?? line(planner.find(start)));
}

export const clearsPlanner: Builder<ClearsMove> = build;
