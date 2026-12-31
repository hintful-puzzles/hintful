/**
 * The ties of a hint whose step is a firing (`described-firing-hint.ts`): a
 * firing that ties two squares whole (`play.tie`) is a step of its own, one
 * the plan shows only where a later step cites its tie, and places before the
 * first that does.
 */

import type { HintStep } from "../../contract/game.ts";
import type { MarkKind } from "../../contract/hint-words.ts";
import type { CellMarks } from "../../solve/cell-marks.ts";
import { STRIKE_EDGE } from "../../solve/describe-runtime.ts";
import type { FillBoard } from "../board.ts";
import type { FillMove } from "../notes.ts";
import type { FillTarget, FiringFillHint } from "./described-firing-hint.ts";

/** How a game holds a tie, for the walk to ask for one. */
export interface Ties {
  /** The one meaning a tie states of its side's mark on the edges. */
  readonly value: number;
  /** The target that asks for edge `e` to be tied. */
  target(board: FillBoard, e: number): FillTarget;
  isTie(target: FillTarget): boolean;
  /** The edge a tie target names, and how many edges there are. */
  edgeAt(board: FillBoard, target: FillTarget): number;
  edges(board: FillBoard): number;
  /** Whether the player has edge `e` tied. */
  held(board: FillBoard, e: number): boolean;
  /** How a tie target's `{ring mark}` reference draws it. */
  ring: { kind: MarkKind<unknown>; of(target: FillTarget, board: FillBoard): unknown };
}

/** The elements of a role that marks several sorts, by sort. */
interface Sorts {
  readonly cell?: readonly number[];
  readonly edge?: readonly number[];
}

/** A firing's marks by role, each one set of squares or a set by sort. */
type Marked = Readonly<Record<string, readonly number[] | Sorts>>;

/** What the ties read of what a firing says. */
interface TieSays {
  readonly marks: object;
  readonly facts?: readonly { readonly marks: object }[];
}

const everyMarks = (says: TieSays): readonly Marked[] =>
  [says.marks, ...(says.facts ?? []).map((f) => f.marks)] as readonly Marked[];

/** The edges a firing's marks draw: the ties it cites. */
function citedEdges(says: TieSays): readonly number[] {
  const out = new Set<number>();
  for (const marks of everyMarks(says))
    for (const role of Object.values(marks))
      if (!Array.isArray(role)) for (const e of (role as Sorts).edge ?? []) out.add(e);
  return [...out];
}

/** The squares a firing's marks name, drawn or only read (`says.marks.reads`). */
function markedCells(says: TieSays): readonly number[] {
  const out = new Set<number>();
  for (const marks of everyMarks(says))
    for (const role of Object.values(marks))
      for (const c of Array.isArray(role)
        ? (role as readonly number[])
        : ((role as Sorts).cell ?? []))
        out.add(c);
  return [...out];
}

/** What a sentence was said of: the values as its firing found them. */
type Grid = ArrayLike<number>;

/** A tie the walk made. */
interface TieRecord<Step> {
  readonly edge: number;
  /** The step that asks for it. */
  readonly step: Step;
  /** The ties its own sentence cites. */
  readonly cites: readonly number[];
  /** The squares its sentence speaks of, and the values as it found them. */
  readonly reads: readonly number[];
  readonly grid: Grid;
  /** How many steps the plan held when the walk found it. */
  readonly tick: number;
}

/** A step of the plan that cites ties: its place, and the values as its
 * firing found them. */
interface TieUse {
  readonly at: number;
  readonly cites: readonly number[];
  readonly grid: Grid;
}

/**
 * `steps` with each tie of `made` (in the order found) that one of `uses`
 * cites, and the player does not hold, placed before the first step that
 * cites it, after the ties it cites itself, as one journey with that step.
 * A tie whose sentence has expired by then, a square it speaks of filled
 * since the walk found it, goes where the walk found it instead: a sentence
 * never quotes a board that has moved on.
 */
export function placeTies<Move, H, Kind extends string>(
  steps: readonly HintStep<Move, H, Kind>[],
  made: readonly TieRecord<HintStep<Move, H, Kind>>[],
  uses: readonly TieUse[],
  held: (e: number) => boolean,
): HintStep<Move, H, Kind>[] {
  const byEdge = new Map(made.map((t) => [t.edge, t]));
  const place = new Map<number, number>();
  const gridAt = new Map<number, Grid>();
  const cite = (e: number, at: number): void => {
    if (held(e)) return;
    if (!byEdge.has(e))
      throw new Error(`a step cites the tie on edge ${e}, which nothing made`);
    const there = place.get(e);
    if (there === undefined || there > at) place.set(e, at);
  };
  for (const use of uses) {
    gridAt.set(use.at, use.grid);
    for (const e of use.cites) cite(e, use.at);
  }
  // Latest found first, so a tie's place is final before those it cites,
  // found earlier, are moved by it.
  for (let i = made.length - 1; i >= 0; i--) {
    const tie = made[i];
    let at = place.get(tie.edge);
    if (at === undefined) continue;
    const grid = gridAt.get(at) ?? tie.grid;
    if (tie.reads.some((c) => tie.grid[c] === 0 && grid[c] !== 0)) {
      at = tie.tick;
      place.set(tie.edge, at);
    }
    for (const e of tie.cites) cite(e, at);
  }
  const out: HintStep<Move, H, Kind>[] = [];
  steps.forEach((step, i) => {
    const before = made.filter((t) => place.get(t.edge) === i).map((t) => t.step);
    [...before, step].forEach((s, k) => {
      out.push(k === 0 ? s : { ...s, continuesPrevious: true });
    });
  });
  return out;
}

/** What a walk keeps of its ties, asked about each firing in turn on the
 * marks `m` it walks. */
export function tieWalk(ties: Ties, board: FillBoard, m: CellMarks) {
  type Step = HintStep<FillMove, FiringFillHint, string>;
  const made: TieRecord<Step>[] = [];
  const uses: TieUse[] = [];
  const mask = 1 << ties.value;
  let edges = m.edgeCands.slice();
  return {
    /** Ask before each firing. */
    before(): void {
      edges = m.edgeCands.slice();
    },
    /** The side the firing that made `facts` left its mark the one meaning a
     * tie states, or `null`. A firing ties one side at most. */
    tied(facts: ArrayLike<number>): number | null {
      let tied: number | null = null;
      for (let i = 0; i < facts.length; i += 3) {
        const e = facts[i + 1];
        if (facts[i] !== STRIKE_EDGE || edges[e] === mask || m.edgeCand(e) !== mask)
          continue;
        if (tied !== null && tied !== e) throw new Error("a firing ties two sides");
        tied = e;
      }
      return tied;
    },
    /** Take `step`, said by `says` of the values `grid`: a tie's own where
     * its firing tied `edge`, else one of `steps`. */
    take(
      steps: Step[],
      step: Step,
      edge: number | null,
      says: TieSays,
      grid: Grid,
    ): void {
      const cites = citedEdges(says);
      if (edge === null) {
        uses.push({ at: steps.length, cites, grid });
        steps.push(step);
        return;
      }
      const reads = [
        ...markedCells(says),
        m.sp.edgeEnds[2 * edge],
        m.sp.edgeEnds[2 * edge + 1],
      ];
      made.push({ edge, step, cites, reads, grid, tick: steps.length });
    },
    /** `steps` with the ties they cite placed among them. */
    plan: (steps: readonly Step[]): Step[] =>
      placeTies(steps, made, uses, (e) => ties.held(board, e)),
  };
}
