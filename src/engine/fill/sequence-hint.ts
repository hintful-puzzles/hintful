/**
 * The hint of a board numbered along one path (`play.sequence`): every step
 * places one number, or a whole run along its only route.
 *
 * **Every fact a step rests on is a number, a wall or an arrow on the board.**
 * The ladder reasons over candidates the player has no way to note, so none
 * survives between steps: each technique reads the player's board afresh
 * through the ladder's striking techniques, a *reading*, and places the one
 * number a placing technique finds on it. The description names which
 * techniques make each reading and which place; the sequence reasoning no
 * formula states (runs, their routes, what a number must be near) is
 * `sequence-premises.ts`, `sequence-arrows.ts` and `sequence-runs.ts`, and the
 * words are `sequence-words.ts`.
 *
 * The techniques, easiest first:
 *
 * - `touch`: a number must sit next to its placed neighbors on the path.
 * - `reach`: a number must be within as many steps of each placed number either
 *   side of it as they are apart.
 * - `deadEnd`: a square the path can reach from one neighbor only is an end of
 *   the path.
 * - `onlyBeside`, `only`: one missing number can reach a square, beside one
 *   already placed or not.
 * - `route`, `routeBeside`, `routeOnly`: the same three with reach counted
 *   along a route of empty squares, one step per number.
 * - `lines`, `pointers` (arrowed boards): the route placements the arrows'
 *   lines explain.
 * - `wholeRun`: a run with one route, placed at once. A count of routes is no
 *   technique of the ladder: its own placements reach every number of the run,
 *   one at a time, and the count is how a player sees them all together, so it
 *   stays a narration, checked against the placement that began it.
 *
 * A technique's tier is the higher of its reading's and its placer's, each the
 * description's, so a hint teaches nothing above what the board needs where it
 * stands.
 */

import type { HintStep, HintTrackVerdict } from "../contract/game.ts";
import { DEDUCTION_EXHAUSTED, type HintRefusal } from "../contract/hint-refusal.ts";
import { deduceHintPlan } from "../hint/hint-plan.ts";
import { PLACE } from "../solve/describe-runtime.ts";
import { type FrontierCandidate, HintFrontier } from "../solve/hint-frontier.ts";
import {
  type LadderEntry,
  ladderTechniques,
  runLadder,
} from "../solve/ladder-runtime.ts";
import type { Clues, FillBoard } from "./board.ts";
import type { Edit } from "./edit.ts";
import { applyMove, type FillMove } from "./notes.ts";
import type { FillRenderModule } from "./render/setup.ts";
import { positionsOf, sequenceFacts } from "./sequence.ts";
import { linesAt, linesCost, pointersAt } from "./sequence-arrows.ts";
import { type PathRead, readPath } from "./sequence-premises.ts";
import {
  leavesRoom,
  mustVisit,
  runRoutes,
  runsOf,
  runWith,
  WHOLE_RUN_MAX,
} from "./sequence-runs.ts";
import {
  cellsOf,
  openNeighbors,
  type SequenceFiring,
  type SequenceReason,
  sentenceOf,
  sequenceVoice,
} from "./sequence-words.ts";
import { capsOf, isAnswerOf, ladderOf, marksOf } from "./solving.ts";

/** How a description's `play.sequence` names the ladder for the planner. */
export interface SequencePlay {
  /** The clue kind at a cell that gives a square's number. */
  readonly number: string;
  /** The striking techniques each reading runs, weakest first: `touch`
   * measures a missing number from the placed numbers beside it on the path,
   * `reach` from the nearest placed either way, and `route` also asks that a
   * number touch squares the numbers before and after it may take. */
  readonly readings: Readonly<Record<Reading, readonly string[]>>;
  /** The placing techniques the planner asks of a reading. */
  readonly places: Readonly<Record<Placer, string>>;
}

export type Reading = "touch" | "reach" | "route";

/** A placing technique, as the planner asks it: a number with one square left,
 * a square the path ends in, a square with one number left beside a placed
 * neighbor, and any square with one number left. */
export type Placer = "onlySquare" | "deadEnd" | "beside" | "only";

const READINGS: readonly Reading[] = ["touch", "reach", "route"];

/**
 * How far ahead the plan is computed: a UX bound, not a correctness one. A
 * player rarely follows more than a handful of steps before going their own
 * way, and the plan is recomputed then anyway.
 */
const PLAN_CAP = 24;

/** A step marks squares through its words alone. */
export type SequenceHighlights = Readonly<Record<string, never>>;

type SequenceStep = HintStep<FillMove, SequenceHighlights, SequenceReason["kind"]>;

export const SEQUENCE_RUNGS = [
  "touch",
  "reach",
  "deadEnd",
  "onlyBeside",
  "only",
  "route",
  "routeBeside",
  "routeOnly",
  "lines",
  "pointers",
  "wholeRun",
] as const satisfies readonly SequenceReason["kind"][];

/** A technique that is one reading asked of one placer: every one but those
 * told apart by their own reasons. */
type PlainKind = Exclude<SequenceReason["kind"], "wholeRun" | "pointers" | "lines">;

/** A board read by one of the readings. */
interface BoardReading {
  /** Whether number `n` may still go in square `cell`; true of a number placed
   * there. */
  may(cell: number, n: number): boolean;
  /** Every placement `placer` makes on the reading, in its scan's order. */
  placements(placer: Placer): { cell: number; n: number }[];
}

/** What a technique found: the number, its square, and why. */
interface Found {
  reason: SequenceReason;
  n: number;
  cell: number;
}

/** The numbers of one run, when a technique is asked about that run alone. */
type Focus = { lo: number; hi: number } | null;

/** A placement a plan could take now, with the numbers it reads and writes. */
type Offer = FrontierCandidate<number> & { writes(): readonly number[] };

export interface SequenceHint<C> {
  readonly rungs: readonly string[];
  plan(
    board: FillBoard<C>,
  ): { ok: true; steps: SequenceStep[] } | { ok: false; error: HintRefusal };
  keepTrack(m: FillMove, step: HintStep<FillMove>): HintTrackVerdict;
}

/** What the plans of one game read beside its boards: the module, its play,
 * and each board's readings, read once: a plan asks the same board for every
 * run, and a board is never changed in place. */
interface SequenceCx<C extends Clues<C>> {
  readonly module: FillRenderModule<C>;
  readonly play: SequencePlay;
  readonly speak: ReturnType<typeof sequenceVoice>;
  /** The highest tier. */
  readonly tiers: number;
  readonly readings: WeakMap<FillBoard<C>, Map<Reading, BoardReading | null>>;
  readonly paths: WeakMap<FillBoard<C>, PathRead>;
  /** The board each path was read from. */
  readonly boardsOf: WeakMap<PathRead, FillBoard<C>>;
}

/** A plan as its firings: what the hint words, and what a test reads to hold
 * each premise to the board it was shown on. */
export function sequenceHint<C extends Clues<C>>(
  module: FillRenderModule<C>,
  play: SequencePlay,
): SequenceHint<C> & { firings(board: FillBoard<C>): SequenceFiring[] } {
  const cx: SequenceCx<C> = {
    module,
    play,
    speak: sequenceVoice(module),
    tiers: module.tiers.length - 1,
    readings: new WeakMap(),
    paths: new WeakMap(),
    boardsOf: new WeakMap(),
  };
  return {
    rungs: SEQUENCE_RUNGS,
    firings: (board) => firingsOf(cx, board),
    plan(board) {
      const firings = firingsOf(cx, board);
      if (firings.length === 0) return { ok: false, error: DEDUCTION_EXHAUSTED };
      return { ok: true, steps: firings.map((f) => stepOf(cx, f)) };
    },
    keepTrack: keepSequenceTrack,
  };
}

function pathOf<C extends Clues<C>>(cx: SequenceCx<C>, board: FillBoard<C>): PathRead {
  let read = cx.paths.get(board);
  if (read === undefined) {
    const f = sequenceFacts(cx.module, board);
    read = readPath(f, board.values, positionsOf(board.values, f));
    cx.paths.set(board, read);
    cx.boardsOf.set(read, board);
  }
  return read;
}

/** The board as reading `how` narrows it, from the board alone, so nothing it
 * holds outlives the board it was read from; `null` where its numbers
 * contradict one another, or the reading finds the marks inconsistent. */
function narrowed<C extends Clues<C>>(
  { module, play, tiers }: SequenceCx<C>,
  board: FillBoard<C>,
  how: Reading,
): BoardReading | null {
  const { marks, ok, entries } = marksOf(module, board);
  if (!ok) return null;
  const ids = play.readings[how];
  const strikes = entries.filter((e) => ids.includes(e.id));
  if (runLadder(marks, ladderTechniques(marks, strikes, capsOf(module, tiers), {})))
    return null;
  return {
    may: (cell, n) => marks.has(cell, n),
    placements(placer) {
      const entry = entries.find((e) => e.id === play.places[placer]);
      const got = entry?.run.firings?.(marks);
      if (got === undefined || got === "contradiction") return [];
      const out: { cell: number; n: number }[] = [];
      for (const f of got)
        for (let i = 0; i < f.facts.length; i += 3)
          if (f.facts[i] === PLACE)
            out.push({ cell: f.facts[i + 1], n: f.facts[i + 2] });
      return out;
    },
  };
}

function reading<C extends Clues<C>>(
  cx: SequenceCx<C>,
  board: FillBoard<C>,
  how: Reading,
): BoardReading | null {
  let of = cx.readings.get(board);
  if (!of) {
    of = new Map();
    cx.readings.set(board, of);
  }
  if (!of.has(how)) of.set(how, narrowed(cx, board, how));
  return of.get(how) ?? null;
}

/** The tier of each technique on a board with `entries`. */
function tiersOf<C extends Clues<C>>(
  { play, tiers }: SequenceCx<C>,
  entries: readonly LadderEntry[],
) {
  /** The lowest tier a technique of `ids` runs at, `null` where the board has
   * none of them. */
  const lowest = (ids: readonly string[]): number | null => {
    const at = entries
      .filter((e) => ids.includes(e.id))
      .map((e) => Math.max(e.tier, e.from ?? e.tier));
    return at.length === 0 ? null : Math.min(...at);
  };
  // A reading is as hard as the techniques it adds to the one before it, the
  // easiest of them that the board has.
  const of: Record<Reading, number> = { touch: 0, reach: 0, route: 0 };
  let tier = 0;
  let before: readonly string[] = [];
  for (const how of READINGS) {
    const added = play.readings[how].filter((id) => !before.includes(id));
    tier = Math.max(tier, lowest(added) ?? tier);
    of[how] = tier;
    before = play.readings[how];
  }
  return (how: Reading, placer: Placer): number =>
    Math.max(of[how], lowest([play.places[placer]]) ?? tiers);
}

/** The reading and placer each plain technique is. */
const ASKS: Record<PlainKind, readonly [Reading, Placer]> = {
  touch: ["touch", "onlySquare"],
  reach: ["reach", "onlySquare"],
  deadEnd: ["reach", "deadEnd"],
  onlyBeside: ["reach", "beside"],
  only: ["reach", "only"],
  route: ["route", "onlySquare"],
  routeBeside: ["route", "beside"],
  routeOnly: ["route", "only"],
};

/** The placements `placer` makes on reading `how` of the board, within
 * `focus` when given, in its scan's order. */
function placementsBy<C extends Clues<C>>(
  cx: SequenceCx<C>,
  board: FillBoard<C>,
  [how, placer]: readonly [Reading, Placer],
  focus: Focus,
): { cell: number; n: number }[] {
  const all = reading(cx, board, how)?.placements(placer) ?? [];
  return focus ? all.filter(({ n }) => focus.lo <= n && n <= focus.hi) : all;
}

/** Find the next placement a technique makes, within `focus` when given. */
type Finder<C> = (board: FillBoard<C>, focus: Focus) => Found | null;

function plain<C extends Clues<C>>(
  cx: SequenceCx<C>,
  kind: Exclude<PlainKind, "deadEnd">,
): Finder<C> {
  return (board, focus) => {
    const [first] = placementsBy(cx, board, ASKS[kind], focus);
    return first ? { reason: { kind }, ...first } : null;
  };
}

function deadEnd<C extends Clues<C>>(cx: SequenceCx<C>): Finder<C> {
  return (board, focus) => {
    const [first] = placementsBy(cx, board, ASKS.deadEnd, focus);
    if (!first) return null;
    const [open] = openNeighbors(pathOf(cx, board), first.cell);
    return { reason: { kind: "deadEnd", open }, ...first };
  };
}

/** The route placement the lines explain most simply. */
function linesFinder<C extends Clues<C>>(cx: SequenceCx<C>): Finder<C> {
  return (board, focus) => {
    let best: Found | null = null;
    let cost = Number.POSITIVE_INFINITY;
    for (const p of placementsBy(cx, board, ["route", "onlySquare"], focus)) {
      const premises = linesAt(pathOf(cx, board), p.n, p.cell);
      if (premises && linesCost(premises) < cost) {
        cost = linesCost(premises);
        best = { reason: { kind: "lines", premises }, ...p };
      }
    }
    return best;
  };
}

/** The route placement by `placer` the arrows explain with fewest rivals. */
function pointersFinder<C extends Clues<C>>(
  cx: SequenceCx<C>,
  placer: Placer,
  tier: number,
): Finder<C> {
  return (board, focus) => {
    let best: Found | null = null;
    let rivals = Number.POSITIVE_INFINITY;
    for (const p of placementsBy(cx, board, ["route", placer], focus)) {
      const ruledOut = pointersAt(pathOf(cx, board), p.n, p.cell);
      if (ruledOut && ruledOut.length < rivals) {
        rivals = ruledOut.length;
        best = { reason: { kind: "pointers", ruledOut, tier }, ...p };
      }
    }
    return best;
  };
}

const moveOf = (cells: readonly { cell: number; n: number }[]): Edit => ({
  set: cells.flatMap((c) => [c.cell, c.n]),
});

const filled = (f: SequenceFiring): { cell: number; n: number }[] =>
  f.reason.kind === "wholeRun" ? [...f.reason.cells] : [{ cell: f.cell, n: f.n }];

/** Whether writing `own` changed more than its squares: a number a line the
 * player drew filled in. */
const spilled = <C>(
  before: FillBoard<C>,
  after: FillBoard<C>,
  own: readonly number[],
): boolean => after.values.some((v, i) => v !== before.values[i] && !own.includes(i));

/**
 * The whole run `first` belongs to as one step, when the run has exactly one
 * route: through the empty squares at all, or through every square no other
 * run can reach, which would otherwise be left empty. Checked by counting the
 * routes, and the route must put `first` where the ladder did; `null` when
 * there is more than one.
 *
 * `tier` is the ladder technique's that found `first`. The route count is not
 * a rung of the ladder, so a board may meet it where its own techniques would
 * have placed the run a number at a time: it is the way a player sees the run.
 */
function wholeRun(first: SequenceFiring, tier: number): SequenceFiring | null {
  const { before } = first;
  const run = runWith(before, first.n);
  if (!run || run.lo === run.hi || run.hi - run.lo + 1 > WHOLE_RUN_MAX) return null;
  const agrees = (route: readonly number[] | null) =>
    route !== null && route[first.n - run.lo] === first.cell;
  // The one route, if there is one; it must agree with the step that began it.
  const one = (must: number[]) => {
    const routes = runRoutes(before, run, must);
    const route = routes !== null && routes.length === 1 ? routes[0] : null;
    return agrees(route) ? route : null;
  };
  let must: number[] = [];
  let room: number | null = null;
  let route = one(must);
  if (!route) {
    must = mustVisit(before, run);
    route = must.length > 0 ? one(must) : null;
  }
  if (!route) {
    must = [];
    const left = leavesRoom(before, run, (values) =>
      readPath(before.f, values, positionsOf(values, before.f)),
    );
    if (left && agrees(left.route)) {
      route = left.route;
      room = left.other.lo;
    }
  }
  if (!route) return null;
  // Say the arrows decide it only when a count without them finds another
  // route; a count that gave up has shown nothing either way.
  const loose =
    before.f.arrows.size > 0 && room === null
      ? runRoutes(before, run, must, 2, false)
      : null;
  const arrows = loose !== null && loose.length > 1;
  const cells = route.map((cell, k) => ({ cell, n: run.lo + k }));
  return {
    reason: { kind: "wholeRun", cells, must, room, arrows, tier },
    n: first.n,
    cell: first.cell,
    before,
    joins: false,
  };
}

/** The working board the plan advances. */
interface Working<C> {
  board: FillBoard<C>;
  /** A step filled in more than its own squares. */
  spilled: boolean;
}

/** A technique of the plan's ladder, at its tier on the board. */
interface Tech<C> {
  readonly kind: SequenceReason["kind"];
  readonly tier: number;
  readonly find: Finder<C>;
}

/** The techniques a plan from `start` tries, easiest first, and the tier of a
 * firing one of them made. */
function sequenceLadder<C extends Clues<C>>(cx: SequenceCx<C>, start: FillBoard<C>) {
  const tierOf = tiersOf(cx, ladderOf(cx.module, start).entries);
  const arrowed = pathOf(cx, start).f.arrows.size > 0;
  const tech = (kind: PlainKind, find: Finder<C>): Tech<C> => ({
    kind,
    tier: tierOf(...ASKS[kind]),
    find,
  });
  const pointers = (placer: Placer): Tech<C> => {
    const tier = tierOf("route", placer);
    return { kind: "pointers", tier, find: pointersFinder(cx, placer, tier) };
  };
  // Easiest first; the sort is stable, so within a tier the order is as
  // listed. The arrows' techniques are listed ahead of the run techniques of
  // their tier: on an arrowed board the arrows decide more than the runs do.
  // On any other board they are absent.
  const ladder: Tech<C>[] = [
    tech("touch", plain(cx, "touch")),
    tech("reach", plain(cx, "reach")),
    tech("deadEnd", deadEnd(cx)),
    ...(arrowed
      ? [
          {
            kind: "lines" as const,
            tier: tierOf("route", "onlySquare"),
            find: linesFinder(cx),
          },
          pointers("beside"),
          pointers("only"),
        ]
      : []),
    tech("onlyBeside", plain(cx, "onlyBeside")),
    tech("only", plain(cx, "only")),
    tech("route", plain(cx, "route")),
    tech("routeBeside", plain(cx, "routeBeside")),
    tech("routeOnly", plain(cx, "routeOnly")),
  ].sort((a, b) => a.tier - b.tier);
  const tierOfFiring = (f: SequenceFiring): number =>
    f.reason.kind === "wholeRun" || f.reason.kind === "pointers"
      ? f.reason.tier
      : (ladder.find((t) => t.kind === f.reason.kind)?.tier ?? cx.tiers);
  return { ladder, tierOfFiring };
}

/** No tier cap on the plan: a shared game ID carries no difficulty, and the
 * techniques are tried easiest first, which is the order a hint wants. */
function firingsOf<C extends Clues<C>>(
  cx: SequenceCx<C>,
  start: FillBoard<C>,
): SequenceFiring[] {
  const { module } = cx;
  const { ladder, tierOfFiring } = sequenceLadder(cx, start);
  const working: Working<C> = { board: start, spilled: false };
  const solved = (board: FillBoard<C>) => isAnswerOf(module, board, board.values);
  // The plan continues from the numbers its latest steps placed, the order of
  // the techniques breaking ties (`hint-frontier.ts`).
  const frontier = new HintFrontier<number>((n) => n);
  let following: Found[] = [];
  const { plan: firings } = deduceHintPlan<Working<C>, SequenceFiring, "open" | "done">(
    {
      board: working,
      // A step that spilled past its own squares ends the plan: the numbers a
      // player's line filled in are theirs to vouch for, so the next hint reads
      // them afresh, after the mistake check has seen them.
      status: (w) => (w.spilled || solved(w.board) ? "done" : "open"),
      incomplete: "open",
      next: () => {
        const queued = following.shift();
        if (queued)
          return { ...queued, before: pathOf(cx, working.board), joins: true };
        const first = nextFiring(cx, working.board, ladder, frontier);
        if (first === null) return null;
        // When the run has only one route that leaves no gap, it is one
        // deduction, and the player's: say that, once.
        const whole = wholeRun(first, tierOfFiring(first));
        if (whole) return whole;
        following = followRun(cx, working.board, ladder, first, tierOfFiring(first));
        return first;
      },
      apply: (w, f) => {
        const after = applyMove(module, w.board, moveOf(filled(f)));
        w.spilled = spilled(w.board, after, cellsOf(f));
        w.board = after;
      },
      planCap: PLAN_CAP,
    },
  );
  // The cap never ends a plan partway through a run it is following.
  for (const f of following) {
    if (working.spilled || solved(working.board)) break;
    const firing = { ...f, before: pathOf(cx, working.board), joins: true };
    firings.push(firing);
    const after = applyMove(module, working.board, moveOf(filled(firing)));
    working.spilled = spilled(working.board, after, [f.cell]);
    working.board = after;
  }
  return firings;
}

/** The plan's next firing on `board`, or `null` where no technique makes one.
 * The plan never takes a firing of a higher tier than the first the ladder's
 * order would, so it teaches no harder reasoning than the board needs where it
 * stands. */
function nextFiring<C extends Clues<C>>(
  cx: SequenceCx<C>,
  board: FillBoard<C>,
  ladder: readonly Tech<C>[],
  frontier: HintFrontier<number>,
): SequenceFiring | null {
  let found: SequenceFiring | null = null;
  const take = (f: Found): void => {
    found = { ...f, before: pathOf(cx, board), joins: false };
  };
  const asked = new Map<number, Offer[]>();
  const ask = (k: number): Offer[] => {
    let list = asked.get(k);
    if (!list) {
      list = offered(cx, board, ladder[k].find, take);
      asked.set(k, list);
    }
    return list;
  };
  const first = ladder.findIndex((_, k) => ask(k).length > 0);
  if (first < 0) return null;
  const ceiling = ladder[first].tier;
  const rungs = ladder.map(
    ({ tier }, k) =>
      () =>
        tier > ceiling ? [] : ask(k),
  );
  if (frontier.takeContinuing(rungs) === null) return null;
  return found as SequenceFiring | null;
}

/** A technique's first firing in each run, the one its scan meets first
 * leading: a player follows the path along its numbers, so a plan finishes a
 * stretch of it, and goes on to the next stretch from the number that ends
 * this one. Each reads and writes the run's numbers and the two beside it. */
function offered<C extends Clues<C>>(
  cx: SequenceCx<C>,
  board: FillBoard<C>,
  find: Finder<C>,
  take: (f: Found) => void,
): Offer[] {
  const first = find(board, null);
  if (!first) return [];
  const runs = runsOf(pathOf(cx, board));
  const ofFirst = runs.find((r) => r.lo <= first.n && first.n <= r.hi);
  return (ofFirst ? [ofFirst, ...runs.filter((r) => r !== ofFirst)] : runs).flatMap(
    (run) => {
      const f = run === ofFirst ? first : find(board, { lo: run.lo, hi: run.hi });
      if (!f) return [];
      const span = Array.from(
        { length: run.hi - run.lo + 3 },
        (_, k) => run.lo - 1 + k,
      );
      return [{ reads: () => span, writes: () => span, take: () => take(f) }];
    },
  );
}

/** The rest of the run `f` began, when the step lets it be finished there and
 * then: the same techniques, asked about that run alone and none harder than
 * `cap`, the one that began it, so the journey teaches nothing above it. */
function followRun<C extends Clues<C>>(
  { module }: SequenceCx<C>,
  from: FillBoard<C>,
  ladder: readonly Tech<C>[],
  f: SequenceFiring,
  cap: number,
): Found[] {
  const run = runWith(f.before, f.n);
  if (!run || run.lo === run.hi) return [];
  const focus = { lo: run.lo, hi: run.hi };
  const out: Found[] = [];
  let board = applyMove(module, from, moveOf(filled(f)));
  for (let left = run.hi - run.lo; left > 0; left--) {
    let next: Found | null = null;
    for (const t of ladder) {
      if (t.tier > cap) continue;
      next = t.find(board, focus);
      if (next) break;
    }
    if (!next) return [];
    const after = applyMove(module, board, moveOf([next]));
    if (spilled(board, after, [next.cell])) return [];
    out.push(next);
    board = after;
  }
  return out;
}

/** The step a firing shows: its move, its sentence and its marks. */
function stepOf<C extends Clues<C>>(
  cx: SequenceCx<C>,
  f: SequenceFiring,
): SequenceStep {
  const words = sentenceOf(cx.speak, f, (byRoute) => {
    const board = cx.boardsOf.get(f.before);
    const read =
      board === undefined ? null : reading(cx, board, byRoute ? "route" : "reach");
    return (cell, n) => read?.may(cell, n) ?? false;
  });
  return {
    move: moveOf(filled(f)),
    rung: f.reason.kind,
    explanation: words.text,
    words,
    highlights: {},
    ...(f.joins ? { continuesPrevious: true } : {}),
  };
}

/** A step is followed by placing its numbers in their squares, by any
 * gesture. The hint's own move takes a whole run at once; a player places it a
 * number at a time, in any order, and the step shrinks to what is left. */
function keepSequenceTrack(m: FillMove, step: HintStep<FillMove>): HintTrackVerdict {
  const want = step.move as Edit;
  if (!("set" in m) || m.set === undefined) return "off";
  const pairs = (set: readonly number[]) =>
    Array.from({ length: set.length / 2 }, (_, i) => `${set[2 * i]}:${set[2 * i + 1]}`);
  const wanted = pairs(want.set ?? []);
  const made = pairs(m.set);
  if (!made.every((p) => wanted.includes(p))) return "off";
  const left = wanted.filter((p) => !made.includes(p));
  if (left.length === 0) return "completed";
  if (made.length > 1) return "off";
  step.move = { set: left.flatMap((p) => p.split(":").map(Number)) };
  return "onTrack";
}
