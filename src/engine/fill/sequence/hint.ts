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
 * `premises.ts`, `arrows.ts` and `runs.ts`, and the
 * words are `words.ts`.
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

import type { HintStep, HintTrackVerdict } from "../../contract/game.ts";
import { DEDUCTION_EXHAUSTED, type HintRefusal } from "../../contract/hint-refusal.ts";
import { deduceHintPlan } from "../../hint/hint-plan.ts";
import { clueList, PLACE } from "../../solve/describe-runtime.ts";
import { type FrontierCandidate, HintFrontier } from "../../solve/hint-frontier.ts";
import {
  type LadderEntry,
  ladderTechniques,
  runLadder,
} from "../../solve/ladder-runtime.ts";
import type { FillBoard } from "../board.ts";
import { listOf } from "../clues.ts";
import type { Edit } from "../edit.ts";
import { applyMove, type FillMove } from "../notes.ts";
import type { FillRenderModule } from "../render/setup.ts";
import { capsOf, isAnswerOf, ladderOf, marksOf } from "../solving.ts";
import { linesAt, linesCost, pointersAt } from "./arrows.ts";
import { fewestLinks, linkedRoute, whyLinked } from "./links.ts";
import { type PathRead, readPath } from "./premises.ts";
import {
  leavesRoom,
  mustVisit,
  type Run,
  runRoutes,
  runsOf,
  runWith,
  WHOLE_RUN_MAX,
} from "./runs.ts";
import { positionsOf, sequenceFacts } from "./sequence.ts";
import {
  type Along,
  cellsOf,
  openNeighbors,
  type SequenceFiring,
  type SequenceReason,
  type SequenceWords,
  sentenceOf,
  sequenceVoice,
} from "./words.ts";

/** How a description's `play.sequence` names the ladder for the planner. */
export interface SequencePlay {
  /** The clue kind at a cell that gives a square's number. */
  readonly number: string;
  /** The striking techniques each reading runs, weakest first: `touch`
   * measures a missing number from the placed numbers beside it on the path,
   * `reach` from the nearest placed either way, and `route` also asks that a
   * number touch squares the numbers before and after it may take. */
  readonly readings: Readonly<Record<StepReading, readonly string[]>>;
  /** The placing techniques the planner asks of a reading. */
  readonly places: Readonly<Record<Exclude<Placer, "linked">, string>>;
  /** Of a board dealt links (`links.ts`). */
  readonly links?: LinksPlay;
}

/** How a board's links are read. */
interface LinksPlay {
  /** The clue kind at an edge whose two squares hold a number and the next. */
  readonly clue: string;
  /** The striking techniques of the readings that keep to the links: `next`
   * strikes a square linked to a placed number, `along` follows the links from
   * square to square, and `full` also closes a square that has both its links
   * to the squares beside it. */
  readonly readings: Readonly<Record<LinkReading, readonly string[]>>;
  /** The placing technique of a square linked to a placed number. */
  readonly place: string;
}

export type LinkReading = "next" | "along" | "full";
type Reading = "touch" | "reach" | "route" | LinkReading;

/** A placing technique, as the planner asks it: a number with one square left,
 * a square the path ends in, a square with one number left beside a placed
 * neighbor, and any square with one number left. */
export type Placer = "onlySquare" | "deadEnd" | "beside" | "only" | "linked";

type StepReading = Exclude<Reading, LinkReading>;
const READINGS: readonly StepReading[] = ["touch", "reach", "route"];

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
  "linked",
  "along",
  "alongOnly",
] as const satisfies readonly SequenceReason["kind"][];

/** A technique that is one reading asked of one placer: every one but those
 * told apart by their own reasons. */
type PlainKind = Exclude<
  SequenceReason["kind"],
  "wholeRun" | "pointers" | "lines" | "linked" | "along" | "alongOnly"
>;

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

export interface SequenceHint {
  readonly rungs: readonly string[];
  plan(
    board: FillBoard,
  ): { ok: true; steps: SequenceStep[] } | { ok: false; error: HintRefusal };
  keepTrack(m: FillMove, step: HintStep<FillMove>, board: FillBoard): HintTrackVerdict;
}

/** What the plans of one game read beside its boards: the module, its play,
 * and each board's readings, read once: a plan asks the same board for every
 * run, and a board is never changed in place. */
interface SequenceCx {
  readonly module: FillRenderModule;
  readonly play: SequencePlay;
  readonly speak: ReturnType<typeof sequenceVoice>;
  /** The highest tier. */
  readonly tiers: number;
  readonly readings: WeakMap<FillBoard, Map<Reading, BoardReading | null>>;
  readonly paths: WeakMap<FillBoard, PathRead>;
  /** The board each path was read from. */
  readonly boardsOf: WeakMap<PathRead, FillBoard>;
}

/** A plan as its firings: what the hint words, and what a test reads to hold
 * each premise to the board it was shown on. */
export function sequenceHint(
  module: FillRenderModule & SequenceWords,
  play: SequencePlay,
): SequenceHint & { firings(board: FillBoard): SequenceFiring[] } {
  const cx: SequenceCx = {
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
    keepTrack: (m, step, board) => keepSequenceTrack(module, m, step, board),
  };
}

function pathOf(cx: SequenceCx, board: FillBoard): PathRead {
  let read = cx.paths.get(board);
  if (read === undefined) {
    const f = sequenceFacts(cx.module, board);
    read = readPath(f, board.values, positionsOf(board.values, f));
    cx.paths.set(board, read);
    cx.boardsOf.set(read, board);
  }
  return read;
}

/** The striking techniques of reading `how`. */
function techniquesOf(play: SequencePlay, how: Reading): readonly string[] {
  if (how === "next" || how === "along" || how === "full")
    return play.links?.readings[how] ?? [];
  return play.readings[how];
}

/** The technique placer `p` is. */
const placerOf = (play: SequencePlay, p: Placer): string | null =>
  p === "linked" ? (play.links?.place ?? null) : play.places[p];

/** The board as reading `how` narrows it, from the board alone, so nothing it
 * holds outlives the board it was read from; `null` where its numbers
 * contradict one another, or the reading finds the marks inconsistent. */
function narrowed(
  { module, play, tiers }: SequenceCx,
  board: FillBoard,
  how: Reading,
): BoardReading | null {
  const { marks, ok, entries } = marksOf(module, board);
  if (!ok) return null;
  const ids = techniquesOf(play, how);
  const strikes = entries.filter((e) => ids.includes(e.id));
  if (runLadder(marks, ladderTechniques(marks, strikes, capsOf(module, tiers), {})))
    return null;
  return {
    may: (cell, n) => marks.has(cell, n),
    placements(placer) {
      const entry = entries.find((e) => e.id === placerOf(play, placer));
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

function reading(cx: SequenceCx, board: FillBoard, how: Reading): BoardReading | null {
  let of = cx.readings.get(board);
  if (!of) {
    of = new Map();
    cx.readings.set(board, of);
  }
  if (!of.has(how)) of.set(how, narrowed(cx, board, how));
  return of.get(how) ?? null;
}

/** The tier of each technique on a board with `entries`. */
function tiersOf({ play, tiers }: SequenceCx, entries: readonly LadderEntry[]) {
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
  const of = { touch: 0, reach: 0, route: 0, next: 0, along: 0, full: 0 };
  const climb = (readings: readonly Reading[]): void => {
    let tier = 0;
    let before: readonly string[] = [];
    for (const how of readings) {
      const ids = techniquesOf(play, how);
      tier = Math.max(tier, lowest(ids.filter((id) => !before.includes(id))) ?? tier);
      of[how] = tier;
      before = ids;
    }
  };
  climb(READINGS);
  climb(["next", "along", "full"]);
  return (how: Reading, placer: Placer): number =>
    Math.max(of[how], lowest([placerOf(play, placer) ?? ""]) ?? tiers);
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
function placementsBy(
  cx: SequenceCx,
  board: FillBoard,
  [how, placer]: readonly [Reading, Placer],
  focus: Focus,
): { cell: number; n: number }[] {
  const all = reading(cx, board, how)?.placements(placer) ?? [];
  return focus ? all.filter(({ n }) => focus.lo <= n && n <= focus.hi) : all;
}

/** Find the next placement a technique makes, within `focus` when given. */
type Finder = (board: FillBoard, focus: Focus) => Found | null;

function plain(cx: SequenceCx, kind: Exclude<PlainKind, "deadEnd">): Finder {
  return (board, focus) => {
    const [first] = placementsBy(cx, board, ASKS[kind], focus);
    return first ? { reason: { kind }, ...first } : null;
  };
}

function deadEnd(cx: SequenceCx): Finder {
  return (board, focus) => {
    const [first] = placementsBy(cx, board, ASKS.deadEnd, focus);
    if (!first) return null;
    const [open] = openNeighbors(pathOf(cx, board), first.cell);
    return { reason: { kind: "deadEnd", open }, ...first };
  };
}

/** A square a link from a placed number leaves one number for, where a fact on
 * the board says which. */
function linkedFinder(cx: SequenceCx, how: LinkReading, tier: number): Finder {
  return (board, focus) => {
    for (const p of placementsBy(cx, board, [how, "linked"], focus)) {
      const by = whyLinked(pathOf(cx, board), p.n, p.cell);
      if (by) return { reason: { kind: "linked", by, tier }, ...p };
    }
    return null;
  };
}

/** A placement the links make, by a number's squares or a square's numbers. */
function alongFinder(
  cx: SequenceCx,
  how: LinkReading,
  placer: "onlySquare" | "beside" | "only" | "linked",
  tier: number,
): Finder {
  const kind = placer === "onlySquare" ? "along" : "alongOnly";
  return (board, focus) => {
    const [first] = placementsBy(cx, board, [how, placer], focus);
    return first ? { reason: { kind, how, placer, tier }, ...first } : null;
  };
}

/** The links an `along` placement rests on: as few of the board's as still
 * make it. */
function linksOf(
  cx: SequenceCx,
  f: SequenceFiring,
  { how, placer }: Along,
): readonly number[] {
  const board = cx.boardsOf.get(f.before);
  const clue = cx.play.links?.clue;
  if (board === undefined || clue === undefined) return [];
  const { byAt } = listOf(board.dealt, clue);
  return fewestLinks([...f.before.f.links.keys()], (kept) => {
    const dealt = {
      ...board.dealt,
      [clue]: clueList(
        [...kept],
        kept.map(() => 1),
        byAt.length,
      ),
    };
    const got = narrowed(cx, { ...board, dealt }, how);
    return (
      got?.placements(placer).some((p) => p.n === f.n && p.cell === f.cell) === true
    );
  });
}

/** The route placement the lines explain most simply. */
function linesFinder(cx: SequenceCx): Finder {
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
function pointersFinder(cx: SequenceCx, placer: Placer, tier: number): Finder {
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
const spilled = (
  before: FillBoard,
  after: FillBoard,
  own: readonly number[],
): boolean => after.values.some((v, i) => v !== before.values[i] && !own.includes(i));

/** A run's one route, and why there is no other. */
interface OnlyRoute {
  readonly route: readonly number[];
  /** The squares no other run reaches, where it is the only one to take them. */
  readonly must: readonly number[];
  /** The first number of the run it leaves a way through, where that is why. */
  readonly room: number | null;
  /** The links it is the only one keeping to, where that is why. */
  readonly links: readonly number[];
}

/** The one route `run` could take that `agrees`, by the simplest reason there is
 * only one; `null` where none leaves one. */
function onlyRoute(
  before: PathRead,
  run: Run,
  agrees: (route: readonly number[]) => boolean,
): OnlyRoute | null {
  const plainly = { must: [], room: null, links: [] };
  const one = (must: number[]): readonly number[] | null => {
    const routes = runRoutes(before, run, must);
    return routes?.length === 1 && agrees(routes[0]) ? routes[0] : null;
  };
  const free = one([]);
  if (free) return { ...plainly, route: free };
  const must = mustVisit(before, run);
  const taking = must.length > 0 ? one(must) : null;
  if (taking) return { ...plainly, route: taking, must };
  const kept = before.f.links.size > 0 ? linkedRoute(before, run) : null;
  if (kept && agrees(kept.route)) return { ...plainly, ...kept };
  const left = leavesRoom(before, run, (values) =>
    readPath(before.f, values, positionsOf(values, before.f)),
  );
  if (left && agrees(left.route))
    return { ...plainly, route: left.route, room: left.other.lo };
  return null;
}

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
  const only = onlyRoute(before, run, (r) => r[first.n - run.lo] === first.cell);
  if (!only) return null;
  const { route, must, room, links } = only;
  // Say the arrows decide it only when a count without them finds another
  // route; a count that gave up has shown nothing either way.
  const loose =
    before.f.arrows.size > 0 && room === null
      ? runRoutes(before, run, must, { onArrows: false })
      : null;
  const arrows = loose !== null && loose.length > 1;
  const cells = route.map((cell, k) => ({ cell, n: run.lo + k }));
  return {
    reason: { kind: "wholeRun", cells, must, room, arrows, links, tier },
    n: first.n,
    cell: first.cell,
    before,
    joins: false,
  };
}

/** The working board the plan advances. */
interface Working {
  board: FillBoard;
  /** A step filled in more than its own squares. */
  spilled: boolean;
}

/** A technique of the plan's ladder, at its tier on the board. */
interface Tech {
  readonly kind: SequenceReason["kind"];
  readonly tier: number;
  readonly find: Finder;
}

type TierOf = ReturnType<typeof tiersOf>;

/** The techniques of a board with arrows, none on any other. */
function arrowTechs(cx: SequenceCx, tierOf: TierOf, arrowed: boolean): Tech[] {
  if (!arrowed) return [];
  const pointers = (placer: Placer): Tech => {
    const tier = tierOf("route", placer);
    return { kind: "pointers", tier, find: pointersFinder(cx, placer, tier) };
  };
  return [
    { kind: "lines", tier: tierOf("route", "onlySquare"), find: linesFinder(cx) },
    pointers("beside"),
    pointers("only"),
  ];
}

/** The techniques of a board with links, none on any other: by each of the
 * links' readings, a square linked to a placed number, then the rest. */
function linkTechs(cx: SequenceCx, tierOf: TierOf, linked: boolean): Tech[] {
  if (!linked) return [];
  const onLink = (how: LinkReading): Tech => {
    const tier = tierOf(how, "linked");
    return { kind: "linked", tier, find: linkedFinder(cx, how, tier) };
  };
  const along = (how: LinkReading): Tech[] =>
    (["onlySquare", "linked", "beside", "only"] as const).map((placer) => {
      const tier = tierOf(how, placer);
      const find = alongFinder(cx, how, placer, tier);
      return { kind: placer === "onlySquare" ? "along" : "alongOnly", tier, find };
    });
  return [
    onLink("next"),
    onLink("along"),
    ...along("along"),
    onLink("full"),
    ...along("full"),
  ];
}

/** The techniques a plan from `start` tries, easiest first, and the tier of a
 * firing one of them made. */
function sequenceLadder(cx: SequenceCx, start: FillBoard) {
  const tierOf = tiersOf(cx, ladderOf(cx.module, start).entries);
  const tech = (kind: PlainKind, find: Finder): Tech => ({
    kind,
    tier: tierOf(...ASKS[kind]),
    find,
  });
  // Easiest first; the sort is stable, so within a tier the order is as
  // listed. The arrows' techniques are listed ahead of the run techniques of
  // their tier: on an arrowed board the arrows decide more than the runs do.
  // On any other board they are absent.
  const ladder: Tech[] = [
    tech("touch", plain(cx, "touch")),
    tech("reach", plain(cx, "reach")),
    tech("deadEnd", deadEnd(cx)),
    ...arrowTechs(cx, tierOf, pathOf(cx, start).f.arrows.size > 0),
    tech("onlyBeside", plain(cx, "onlyBeside")),
    tech("only", plain(cx, "only")),
    tech("route", plain(cx, "route")),
    tech("routeBeside", plain(cx, "routeBeside")),
    tech("routeOnly", plain(cx, "routeOnly")),
    ...linkTechs(cx, tierOf, pathOf(cx, start).f.links.size > 0),
  ].sort((a, b) => a.tier - b.tier);
  const tierOfFiring = (f: SequenceFiring): number =>
    "tier" in f.reason
      ? f.reason.tier
      : (ladder.find((t) => t.kind === f.reason.kind)?.tier ?? cx.tiers);
  return { ladder, tierOfFiring };
}

/** No tier cap on the plan: a shared game ID carries no difficulty, and the
 * techniques are tried easiest first, which is the order a hint wants. */
function firingsOf(cx: SequenceCx, start: FillBoard): SequenceFiring[] {
  const { module } = cx;
  const { ladder, tierOfFiring } = sequenceLadder(cx, start);
  const working: Working = { board: start, spilled: false };
  const solved = (board: FillBoard) => isAnswerOf(module, board, board.values);
  // The plan continues from the numbers its latest steps placed, the order of
  // the techniques breaking ties (`hint-frontier.ts`).
  const frontier = new HintFrontier<number>((n) => n);
  let following: Found[] = [];
  const { plan: firings } = deduceHintPlan<Working, SequenceFiring, "open" | "done">({
    board: working,
    // A step that spilled past its own squares ends the plan: the numbers a
    // player's line filled in are theirs to vouch for, so the next hint reads
    // them afresh, after the mistake check has seen them.
    status: (w) => (w.spilled || solved(w.board) ? "done" : "open"),
    incomplete: "open",
    next: () => {
      const queued = following.shift();
      if (queued) return { ...queued, before: pathOf(cx, working.board), joins: true };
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
  });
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
function nextFiring(
  cx: SequenceCx,
  board: FillBoard,
  ladder: readonly Tech[],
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
function offered(
  cx: SequenceCx,
  board: FillBoard,
  find: Finder,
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
function followRun(
  { module }: SequenceCx,
  from: FillBoard,
  ladder: readonly Tech[],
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
function stepOf(cx: SequenceCx, f: SequenceFiring): SequenceStep {
  const { reason } = f;
  const isAlong = reason.kind === "along" || reason.kind === "alongOnly";
  const words = sentenceOf(cx.speak, f, {
    may(byRoute) {
      const board = cx.boardsOf.get(f.before);
      const how = isAlong ? reason.how : byRoute ? "route" : "reach";
      const read = board === undefined ? null : reading(cx, board, how);
      return (cell, n) => read?.may(cell, n) ?? false;
    },
    links: isAlong ? linksOf(cx, f, reason) : [],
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
 * number at a time, in any order, and the step shrinks to what is left: less
 * than they placed, where a line they drew fills in the numbers along it. */
function keepSequenceTrack(
  module: FillRenderModule,
  m: FillMove,
  step: HintStep<FillMove>,
  board: FillBoard,
): HintTrackVerdict {
  const want = step.move as Edit;
  if (!("set" in m) || m.set === undefined) return "off";
  const pairs = (set: readonly number[]) =>
    Array.from({ length: set.length / 2 }, (_, i) => `${set[2 * i]}:${set[2 * i + 1]}`);
  const wanted = pairs(want.set ?? []);
  const made = pairs(m.set);
  if (!made.every((p) => wanted.includes(p))) return "off";
  const { values } = applyMove(module, board, m);
  const left = wanted.filter((p) => {
    const [cell, n] = p.split(":").map(Number);
    return values[cell] !== n;
  });
  if (left.length === 0) return "completed";
  if (made.length > 1) return "off";
  step.move = { set: left.flatMap((p) => p.split(":").map(Number)) };
  return "onTrack";
}
