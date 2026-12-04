/**
 * The planner `stages`: the staged plan (`solve/permutation-planner.ts`) of a
 * game whose moves act on blocks, each move told by the piece its stage puts
 * in place and its part in the run's technique (`solve/permutation-parts.ts`).
 *
 * A stage's piece travels by free moves, which move no finished piece, each
 * its own step, until the plan needs a sequence. From there to the piece's
 * arrival is one run, its later moves going on with the first. A run always
 * ends with the piece in place and every finished piece back, so a piece it
 * lifts out is one it puts back.
 */

import {
  linedUp,
  type Part,
  type PartOf,
  partsOf,
} from "../solve/permutation-parts.ts";
import {
  compose,
  type Effect,
  type Move,
  planByStage,
  type Segment,
} from "../solve/permutation-planner.ts";
import {
  type Layers,
  moveEffect,
  type PositionRules,
} from "../solve/position-runtime.ts";
import type { BlockGesture } from "./block-input.ts";
import type { Planned, PlannerFacts } from "./planners.ts";

/** The move the planner plans as its generator, its gesture's `back` the
 * inverse, and the layer of the pieces it puts in place. */
export interface StagesMove {
  readonly stages: string;
  readonly layer: string;
}

/** What a step's facts say of its move's part, beside the part's name. */
const partFacts = (
  p: Part,
): Pick<
  PlannerFacts<"stages">,
  "part" | "inner" | "undone" | "bringsIn" | "second" | "back" | "searched"
> => ({
  part: p.kind,
  inner: p.kind === "lineUp" ? p.inner : "tuck",
  undone: p.kind === "lineUp" && p.undone,
  bringsIn: p.kind === "tuckMiddle" && p.bringsIn,
  second: p.kind === "small" && p.second,
  back: (p.kind === "small" || p.kind === "twist") && p.back,
  searched: p.kind === "plain" && p.searched,
});

/**
 * The moves of the staged plan from `p` toward `goal`, the finished board's
 * `layer`, each with its facts; `null` where the plan has none. `turned` is
 * the layer that turns the pieces and how many ways each faces, where they
 * turn. Each move the gesture makes is a generator, and its `back` with the
 * same block the inverse, which throws where it does not undo it.
 */
export function plannedStages<P extends Layers, M extends { readonly move: string }>(
  { stages, layer }: StagesMove,
  { block, back }: BlockGesture,
  rules: PositionRules<P, M>,
  goal: Layers[string],
  turned: { readonly layer: string; readonly ways: number } | null,
  p: P,
): Planned<M, "stages">[] | null {
  const size = p[layer].length;
  const spins = turned?.ways ?? 1;
  const blockOf = (m: M): number =>
    (m as Readonly<Record<string, unknown>>)[block] as number;
  const legal = rules.moves(p);
  const effect = (m: M): Effect =>
    moveEffect(rules, Object.keys(p), size, m, layer, turned?.layer ?? null, spins);
  // The planner numbers move `2i` generator `i` and `2i + 1` its inverse.
  const moves = legal
    .filter((m) => m.move === stages)
    .flatMap((m) => {
      const undo = legal.find((u) => u.move === back.move && blockOf(u) === blockOf(m));
      if (undo === undefined)
        throw new Error(`position: ${stages} at ${blockOf(m)}, and no ${back.move}`);
      const both = compose(effect(m), effect(undo), spins);
      if (both.src.some((s, c) => s !== c) || both.spin.some((t) => t !== 0))
        throw new Error(`position: ${back.move} does not undo ${stages}`);
      return [m, undo];
    });
  const effects = moves.map(effect);
  const plan = planByStage({
    generators: effects.filter((_, t) => t % 2 === 0),
    spins,
    values: Int32Array.from(p[layer]),
    turned: turned === null ? null : Uint8Array.from(p[turned.layer]),
    goal: Int32Array.from(goal),
  });
  if (plan.segments.length === 0) return null;

  /** Where the piece on `c` goes by move `t`. */
  const destOf = (t: Move, c: number): number => effects[t].src.indexOf(c);
  /** Each cell's label carried by `t`, in place. */
  const carry = (cells: Int32Array, t: Move) => {
    const was = Int32Array.from(cells);
    effects[t].src.forEach((from, c) => {
      cells[c] = was[from];
    });
  };
  const rightOn = (b: P, c: number) =>
    b[layer][c] === goal[c] && (turned === null || b[turned.layer][c] === 0);
  /** Whether `t` changes no cell before `stage`. */
  const clear = (t: Move, stage: number) => {
    const { src, spin } = effects[t];
    for (let c = 0; c < stage; c++) if (src[c] !== c || spin[c] !== 0) return false;
    return true;
  };

  // The board as the steps leave it.
  let board = p;
  const out: Planned<M, "stages">[] = [];
  const segs = plan.segments;
  for (let i = 0; i < segs.length; ) {
    const { stage } = segs[i];
    // A free move is its own step; anything else runs to the stage's end.
    const free =
      segs[i].moves.length === 1 &&
      Array.from({ length: stage }, (_, c) => c).every((c) => rightOn(board, c)) &&
      clear(segs[i].moves[0], stage);
    const run: Move[] = [];
    const parts: PartOf[] = [];
    const take = (seg: Segment) => {
      parts.push(...partsOf(seg, run.length));
      run.push(...seg.moves);
    };
    // The piece served: the one the stage's moves end on its cell. A free
    // move is one of several, so the rest are traced too.
    const track = Int32Array.from({ length: size }, (_, c) => c);
    for (let j = i; j < segs.length && segs[j].stage === stage; j++)
      for (const t of segs[j].moves) carry(track, t);
    if (free) take(segs[i++]);
    else for (; i < segs.length && segs[i].stage === stage; i++) take(segs[i]);

    // Which of the cells up to the stage's are right after each move of the
    // run (before it first): a finished piece is told of when the run first
    // lifts it, and any piece when it goes in for good. What happens to them
    // in between is the run's working, unsaid.
    const boards = [board];
    for (const t of run) boards.push(rules.play(boards[boards.length - 1], moves[t]));
    const settled = boards.map((b) =>
      Array.from({ length: stage + 1 }, (_, c) => rightOn(b, c)),
    );
    /** The move (from 1) after which `c` is right to the run's end, or
     * none where it is wrong at the end: a remainder may put back the
     * finished pieces and leave its stage's cell wrong. */
    const goesIn = (c: number) => {
      if (!settled[run.length][c]) return -1;
      let k = run.length;
      while (k > 0 && settled[k - 1][c]) k--;
      return k;
    };
    /** The move (from 1) that first takes `c`'s finished piece out, or 0. */
    const firstLift = (c: number) =>
      settled[0][c] ? settled.findIndex((row) => !row[c]) : -1;

    const ats = [track[stage]];
    for (const t of run) ats.push(destOf(t, ats[ats.length - 1]));
    const landsOn = run.map((_, k) => goesIn(stage) === k + 1);
    const told = linedUp(
      parts.map((part) => part(landsOn)),
      ats,
    );
    const before = Array.from({ length: stage }, (_, c) => c);
    run.forEach((t, k) => {
      const [at, to] = [ats[k], ats[k + 1]];
      board = boards[k + 1];
      const lands = free ? to === stage && rightOn(board, stage) : landsOn[k];
      out.push({
        move: moves[t],
        facts: {
          at,
          free,
          lands,
          carries: !lands && to !== at,
          // Where the pieces stand as the step is shown: a lifted one on its
          // own cell, a returning one on the cell it comes back from.
          lifts: free ? [] : before.filter((c) => firstLift(c) === k + 1),
          returns: free
            ? []
            : before
                .filter((c) => settled[0][c] && firstLift(c) > 0 && goesIn(c) === k + 1)
                .map((c) => effects[t].src[c]),
          inverse: t % 2 === 1,
          continues: k > 0,
          ...partFacts(free ? { kind: "plain", searched: false } : told[k]),
        },
      });
    });
  }
  return out;
}
