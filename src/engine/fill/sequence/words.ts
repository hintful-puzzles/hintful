/**
 * A firing of the numbered-path planner (`hint.ts`), said by the
 * description's `steps`. {@link SequenceSteps} is what a description of such a
 * board words: the planner picks the step and supplies its terms and marks.
 *
 * Every mark is on a square, a whole run's route drawn as a line inside its
 * rings.
 */

import { type Sentence, SQUARE } from "../../contract/hint-words.ts";
import { NARRATION_LIMIT } from "../../contract/wording-rules.ts";
import type {
  StepClause,
  StepVoice,
  Voice,
  WordedSteps,
} from "../../hint/step-voice.ts";
import { PATH_LINK, ROUTE_PATH } from "../marks.ts";
import type { StepsSpoken } from "../step-groups.ts";
import { lineOf, nearClauses, pointersSentence } from "./arrow-words.ts";
import type { RuledOut } from "./arrows.ts";
import type { LinkReading } from "./hint.ts";
import { type Linked, type Turned, whyTurned } from "./links.ts";
import {
  type PathRead,
  type Placed,
  type Premise,
  premisesOf,
  squaresMeeting,
  stepDistance,
} from "./premises.ts";
import { type Run, runShortfall, runsOf, runWith } from "./runs.ts";
import { NOWHERE } from "./sequence.ts";
import type { SEQUENCE_STEPS } from "./step-ids.ts";

type Shape = "row" | "column" | "diagonal";

/** What the planner supplies for each step it words, over the squares `E` it
 * marks: its terms, and the squares marked by role and sort. */
export interface SequenceSteps<E> extends LinkSteps<E> {
  run: End<E>;
  span: End<E>;
  touch: {
    ring: "square";
    terms: { n: number; m1: number; m2: number; pair: boolean; shape: Shape };
    marks: {
      outline: { at1: readonly E[]; at2: readonly E[]; arrow: readonly E[] };
      stripes: { line: readonly E[] };
    };
  };
  reach: {
    ring: "square";
    terms: { n: number; m1: number; d1: number; m2: number; d2: number; shape: Shape };
    marks: {
      outline: { at1: readonly E[]; at2: readonly E[]; arrow: readonly E[] };
      stripes: { line: readonly E[] };
    };
  };
  deadEnd: {
    ring: "square";
    terms: { n: number; other: number; why: number; last: boolean };
    marks: { outline: { open: readonly E[] } };
  };
  noneClose: Bare;
  noneReach: Bare;
  runFar: {
    ring: "square";
    terms: { run: StepClause<SequenceSteps<E>, "run", E> };
    marks: Record<never, never>;
  };
  oneMisses: {
    ring: "square";
    terms: { run: StepClause<SequenceSteps<E>, "run", E>; need: readonly number[] };
    marks: Record<never, never>;
  };
  fill: {
    ring: "square";
    terms: {
      n: number;
      others: StepClause<
        SequenceSteps<E>,
        "noneClose" | "noneReach" | "runFar" | "oneMisses",
        E
      >;
      counts: number;
      m1: number;
      d1: number;
      m2: number;
      d2: number;
      side: "lower" | "higher";
    };
    marks: { outline: { c1: readonly E[]; c2: readonly E[] } };
  };
  onlyRun: {
    ring: "square";
    terms: {
      n: number;
      run: StepClause<SequenceSteps<E>, "run", E>;
      byRoute: boolean;
    };
    marks: { stripes: { reach: readonly E[] } };
  };
  onlyOne: {
    ring: "square";
    terms: {
      n: number;
      span: StepClause<SequenceSteps<E>, "span", E>;
      byRoute: boolean;
    };
    marks: { stripes: { reach: readonly E[] } };
  };
  route: {
    ring: "square";
    terms: { n: number; run: StepClause<SequenceSteps<E>, "run", E> };
    marks: { outline: { through: readonly E[] } };
  };
  near: {
    ring: "square";
    terms: {
      d: number;
      targets: readonly StepClause<SequenceSteps<E>, "nearPlaced" | "nearLine", E>[];
    };
    marks: Record<never, never>;
  };
  nearPlaced: {
    ring: "square";
    terms: { m: number };
    marks: { outline: { at: readonly E[] } };
  };
  nearLine: {
    ring: "square";
    terms: { m: number; shape: Shape };
    marks: { outline: { arrow: readonly E[] }; stripes: { line: readonly E[] } };
  };
  lines: {
    ring: "square";
    terms: {
      n: number;
      shape: Shape;
      near: readonly StepClause<SequenceSteps<E>, "near", E>[];
    };
    marks: { outline: { arrow: readonly E[] } };
  };
  pointer: {
    ring: "square";
    terms: { m: number };
    marks: { outline: { arrow: readonly E[] } };
  };
  loose: { ring: "square"; terms: { m: number }; marks: Record<never, never> };
  named: { ring: "square"; terms: { m: number }; marks: Record<never, never> };
  tooFar: Far<E>;
  alsoFar: Far<E>;
  pointers: {
    ring: "square";
    terms: {
      n: number;
      rivals: number;
      form: number;
      loose: boolean;
      all: readonly StepClause<SequenceSteps<E>, "pointer" | "loose", E>[];
      why: readonly StepClause<SequenceSteps<E>, "tooFar" | "alsoFar", E>[];
    };
    marks: {
      outline: { own: readonly E[]; placed: readonly E[] };
      stripes: { lines: readonly E[] };
    };
  };
  wholeRun: {
    ring: "path";
    terms: { run: StepClause<SequenceSteps<E>, "run", E> };
    marks: { outline: { arrows: readonly E[] }; stripes: { must: readonly E[] } };
  };
  roomRun: {
    ring: "path";
    terms: {
      run: StepClause<SequenceSteps<E>, "run", E>;
      other: StepClause<SequenceSteps<E>, "run", E>;
    };
    marks: Record<never, never>;
  };
}

/** What the planner supplies for the steps it words only of a board dealt
 * links, whose marks `links` are on the links, by their edges. */
interface LinkSteps<E> {
  linked: {
    ring: "square";
    terms: {
      n: number;
      m: number;
      other: number;
      why: number;
      q: number;
      missing: number;
      below: boolean;
    };
    marks: {
      outline: { at: readonly E[]; placed: readonly E[]; links: readonly E[] };
      stripes: { chain: readonly E[] };
    };
  };
  turned: {
    ring: "square";
    terms: {
      n: number;
      m1: number;
      d1: number;
      m2: number;
      d2: number;
      one: boolean;
      single: boolean;
    };
    marks: {
      outline: { at1: readonly E[]; at2: readonly E[]; links: readonly E[] };
      stripes: { wrong: readonly E[] };
    };
  };
  along: {
    ring: "square";
    terms: { n: number; run: StepClause<SequenceSteps<E>, "run", E> };
    marks: { outline: { links: readonly E[]; through: readonly E[] } };
  };
  alongOnly: {
    ring: "square";
    terms: { n: number; run: StepClause<SequenceSteps<E>, "run", E>; one: boolean };
    marks: { outline: { links: readonly E[] }; stripes: { reach: readonly E[] } };
  };
  linkedRun: {
    ring: "path";
    terms: { run: StepClause<SequenceSteps<E>, "run", E> };
    marks: { outline: { links: readonly E[] } };
  };
}

interface End<E> {
  ring: "square";
  terms: { lo: number; hi: number };
  marks: { outline: { ends: readonly E[] } };
}

interface Bare {
  ring: "square";
  terms: Record<string, never>;
  marks: Record<never, never>;
}

interface Far<E> {
  ring: "square";
  terms: {
    who: StepClause<SequenceSteps<E>, "named" | "pointer" | "loose", E>;
    to: StepClause<SequenceSteps<E>, "nearPlaced" | "nearLine", E>;
  };
  marks: Record<never, never>;
}

export type SequenceVoice = StepVoice<SequenceSteps<number>, number>;

/** What the hint reads of a compiled module of such a board: its `steps`,
 * spoken. Those its planner never speaks there, the module may lack
 * ({@link SequenceWordsOf}). */
export interface SequenceWords {
  voice<E>(v: Voice<E>): StepVoice<SequenceSteps<E>, E>;
}

/** The same of a module that words the steps `K`. */
interface Worded<K extends keyof SequenceSteps<unknown>> {
  voice<E>(v: Voice<E>): StepVoice<WordedSteps<SequenceSteps<E>, K, E>, E>;
}

/** The words the module `M` must have, by whether its deal moves numbers out to
 * arrows and whether it deals links. */
export type SequenceWordsOf<M> = M extends {
  readonly play: { readonly sequence: infer Sequence };
  readonly deal: infer Deal;
}
  ? Worded<
      StepsSpoken<
        typeof SEQUENCE_STEPS,
        | ("move" extends keyof Deal ? "arrows" : never)
        | ("links" extends keyof Sequence ? "links" : never)
      >
    >
  : unknown;

/** The voice of the description's `steps`, speaking of squares by number. */
export const sequenceVoice = (module: SequenceWords): SequenceVoice =>
  module.voice<number>({
    kind: SQUARE,
    kinds: { path: ROUTE_PATH, links: PATH_LINK },
    value: String,
  });

/** Why a number goes where it does. */
export type SequenceReason =
  | { readonly kind: "touch" }
  | { readonly kind: "reach" }
  | { readonly kind: "deadEnd"; readonly open: number }
  | { readonly kind: "onlyBeside" }
  | { readonly kind: "only" }
  | { readonly kind: "route" }
  | { readonly kind: "routeBeside" }
  | { readonly kind: "routeOnly" }
  /** Arrowed boards only: its own line and `premises` single the square out. */
  | { readonly kind: "lines"; readonly premises: readonly Premise[] }
  /** Arrowed boards only: every other number that could stand here fails a
   * premise, at `tier`. */
  | {
      readonly kind: "pointers";
      readonly ruledOut: readonly RuledOut[];
      readonly tier: number;
    }
  /**
   * A whole run placed at once along its only route: `cells` in order, and
   * `must` the squares no other run reaches, when the route is only unique
   * because it has to take them. `tier` is that of the technique that began
   * the run, whose own deductions reach the same numbers.
   */
  | {
      readonly kind: "wholeRun";
      readonly cells: readonly { readonly cell: number; readonly n: number }[];
      readonly must: readonly number[];
      /** The neighboring run, by its first number, when the route is the only
       * one leaving that run a way through the squares that remain. */
      readonly room: number | null;
      /** The route is the only one because each number keeps to its arrow's
       * line; ignoring the arrows, there are more. */
      readonly arrows: boolean;
      /** The links the route is the only one keeping to, none where it is the
       * only one without them. */
      readonly links: readonly number[];
      readonly tier: number;
    }
  /** Linked boards only: a placed number's link leads to the square, and one
   * fact rules out the number on its other side. */
  | { readonly kind: "linked"; readonly by: Linked; readonly tier: number }
  | Along;

/** Linked boards only: keeping to the links, the number has only this square,
 * or the square only this number. */
export interface Along {
  readonly kind: "along" | "alongOnly";
  readonly how: LinkReading;
  readonly placer: "onlySquare" | "beside" | "only" | "linked";
  readonly tier: number;
}

/** One placement, with the board it was read from. */
export interface SequenceFiring {
  readonly reason: SequenceReason;
  readonly n: number;
  readonly cell: number;
  readonly before: PathRead;
  /** It carries on the run the step before it began, as one journey. */
  readonly joins: boolean;
}

/** The squares a firing fills. */
export function cellsOf(f: SequenceFiring): number[] {
  return f.reason.kind === "wholeRun" ? f.reason.cells.map((c) => c.cell) : [f.cell];
}

/** The placed numbers a `touch` or `reach` firing measured `n` from: those
 * either side of it, and for `touch` only a neighbor on the path. */
function boundsOf(f: SequenceFiring): Placed[] {
  const touch = f.reason.kind === "touch";
  return premisesOf(f.before, f.n).filter(
    (p): p is Placed => p.cell !== null && (!touch || p.d === 1),
  );
}

/**
 * The neighbors of `c` still open to the path: empty, or holding a number with
 * a neighbor on the path not yet placed; walls, arrows, and numbers already
 * joined on both sides are closed, as the dead-end technique counts them.
 */
export function openNeighbors(b: PathRead, c: number): number[] {
  const { last } = b.f;
  const placed = (m: number) => b.positions[m] !== NOWHERE;
  const joinsMore = (m: number) =>
    (m > 1 && !placed(m - 1)) || (m < last && !placed(m + 1));
  return b.f.steps[c].filter((j) => {
    if (!b.f.open(j)) return false;
    const v = b.values[j];
    return v === 0 || joinsMore(v);
  });
}

/** The arrow's square needed to single the square out, or `NOWHERE`. */
function arrowNeeded(f: SequenceFiring, bounds: readonly Placed[]): number {
  const arrow = f.before.arrows[f.n];
  if (arrow === NOWHERE) return NOWHERE;
  return squaresMeeting(f.before, NOWHERE, bounds).length > 1 ? arrow : NOWHERE;
}

/** The placed numbers nearest `n` below and above it, and where they sit. */
function bracket(b: PathRead, n: number) {
  let lo = n - 1;
  while (lo >= 1 && b.positions[lo] === NOWHERE) lo--;
  let hi = n + 1;
  while (hi <= b.f.last && b.positions[hi] === NOWHERE) hi++;
  return {
    below: lo >= 1 ? { m: lo, cell: b.positions[lo] } : null,
    above: hi <= b.f.last ? { m: hi, cell: b.positions[hi] } : null,
  };
}

/** Whether number `n` may still go in square `cell`, by one reading. */
export type May = (cell: number, n: number) => boolean;

/** The run of missing numbers `n` belongs to, its ends' squares, and every
 * square its numbers may use by a reading. */
function runSquares(f: SequenceFiring, may: May) {
  const { n, before } = f;
  const { below, above } = bracket(before, n);
  const lo = below ? below.m + 1 : 1;
  const hi = above ? above.m - 1 : before.f.last;
  const squares: number[] = [];
  for (let c = 0; c < before.f.w * before.f.h; c++)
    for (let k = lo; k <= hi; k++)
      if (may(c, k)) {
        squares.push(c);
        break;
      }
  return {
    lo,
    hi,
    below,
    above,
    squares,
  };
}

/** A run of missing numbers, named by the placed numbers at its ends, 0 for an
 * end the path does not have, and their squares. */
interface RunEnds {
  lo: number;
  hi: number;
  cells: readonly number[];
}

const endsOf = (r: { a: Run["a"]; b: Run["b"] }): RunEnds => ({
  lo: r.a ? r.a.m : 0,
  hi: r.b ? r.b.m : 0,
  cells: [r.a, r.b].flatMap((e) => (e ? [e.cell] : [])),
});

/**
 * Why no other run fills a square: none comes within two steps of it (`none`),
 * several come close and each falls short (`unnamed`), too many to name at a
 * glance, or the one that does fails: a run too far away, or a run of one
 * number, which must touch both ends, missing those of `need`. Only placed
 * numbers are named: a sentence speaks of what is on the board, and of the
 * number it places.
 */
type Others =
  | { kind: "none" }
  | { kind: "unnamed" }
  | { kind: "run"; run: RunEnds }
  | { kind: "one"; run: RunEnds; need: number[] };

/** A step count to one of the run's own ends that rules out the rest of the
 * run on the side away from it (`side`): this square is `d` steps from `m`. */
interface Count {
  m: number;
  d: number;
  cell: number;
  side: "lower" | "higher";
}

/** A way to say why only `n` can fill its square. */
interface Fill {
  others: Others;
  counts: Count[];
}

/**
 * The "only this number can fill it" reasons that can be said plainly, most
 * helpful first: the one other run that comes within two steps and why it
 * fails (or that none does), then, when several come close, only that none
 * reaches the square; each with the step counts to the run's own ends that
 * rule out its other numbers. Empty when a rival is ruled out by more than
 * straight reach, or when the counts alone do not single the number out; the
 * step then stripes the run's reach instead. A run of one number has no counts
 * to say, so its striped reach, two or three squares, is the better picture
 * than an unnamed "no other run".
 */
function fillReasons(f: SequenceFiring): Fill[] {
  const { n, cell, before } = f;
  const dist = (other: number) => stepDistance(before.f, cell, other);
  const runs = runsOf(before);
  const own = runs.find((r) => r.lo <= n && n <= r.hi);
  if (!own) return [];

  const shortfalls = runs
    .filter((r) => r !== own)
    .map((r) => ({ r, by: runShortfall(before.f, r, cell) }));
  if (shortfalls.some(({ by }) => by <= 0)) return [];

  const counts: Count[] = [];
  if (n > own.lo) {
    const a = own.a;
    if (!a || a.m + dist(a.cell) !== n) return [];
    counts.push({ m: a.m, d: n - a.m, cell: a.cell, side: "lower" });
  }
  if (n < own.hi) {
    const b = own.b;
    if (!b || b.m - dist(b.cell) !== n) return [];
    counts.push({ m: b.m, d: b.m - n, cell: b.cell, side: "higher" });
  }

  const out: Fill[] = [];
  const close = shortfalls.filter(({ by }) => by <= 2);
  if (close.length === 0) out.push({ others: { kind: "none" }, counts });
  if (close.length === 1) {
    const r = close[0].r;
    const ends = [r.a, r.b].filter((e) => e !== null);
    const others: Others =
      r.lo === r.hi
        ? {
            kind: "one",
            run: endsOf(r),
            need: ends.filter((e) => dist(e.cell) > 1).map((e) => e.m),
          }
        : { kind: "run", run: endsOf(r) };
    out.push({ others, counts });
  }
  if (close.length > 0 && counts.length > 0)
    out.push({ others: { kind: "unnamed" }, counts });
  return out;
}

/**
 * Why the path's other end, `other`, cannot be at `cell`: it is placed, it is
 * out of reach of the placed numbers beside it, or its arrow points elsewhere.
 */
function whyNotEnd(
  b: PathRead,
  other: number,
  cell: number,
): "placed" | "reach" | "arrow" {
  if (b.positions[other] !== NOWHERE) return "placed";
  const bounds = boundsOf({
    reason: { kind: "reach" },
    n: other,
    cell,
    before: b,
    joins: false,
  });
  return squaresMeeting(b, NOWHERE, bounds).includes(cell) ? "arrow" : "reach";
}

type Steps = SequenceSteps<number>;

/** A run, as a step's clause names it. */
const runClause = (r: RunEnds): Steps["route"]["terms"]["run"] => ({
  step: "run",
  said: { terms: { lo: r.lo, hi: r.hi }, marks: { outline: { ends: r.cells } } },
});

/** Why no other run fills the square at `at`, as the fill step's clause. */
function othersClause(
  o: Others,
  at: readonly number[],
): Steps["fill"]["terms"]["others"] {
  if (o.kind === "none") return { step: "noneClose", said: { ring: at } };
  if (o.kind === "unnamed") return { step: "noneReach", said: { ring: at } };
  if (o.kind === "run")
    return { step: "runFar", said: { ring: at, terms: { run: runClause(o.run) } } };
  return {
    step: "oneMisses",
    said: { ring: at, terms: { run: runClause(o.run), need: o.need } },
  };
}

/** A run that must take a whole route: by the room it leaves a neighboring
 * run where that is the reason, else by its route and the arrows that fit. */
function wholeRunSentence(
  speak: SequenceVoice,
  before: SequenceFiring["before"],
  n: number,
  reason: Extract<SequenceFiring["reason"], { kind: "wholeRun" }>,
): Sentence {
  const run = runWith(before, n);
  if (!run) throw new Error("sequence hint: a whole run that is not a run");
  const path = reason.cells.map((c) => c.cell);
  const { room, must } = reason;
  const other = room === null ? null : runsOf(before).find((r) => r.lo === room);
  // The arrows that keep the run to its route, when they are the reason.
  const arrows = reason.arrows
    ? reason.cells.map(({ n: m }) => before.arrows[m]).filter((a) => a !== NOWHERE)
    : null;
  const route = [
    ...(run.a ? [run.a.cell] : []),
    ...path,
    ...(run.b ? [run.b.cell] : []),
  ];
  if (reason.links.length > 0)
    return speak.sentence("linkedRun", {
      ring: route,
      terms: { run: runClause(endsOf(run)) },
      marks: { outline: { links: reason.links } },
    });
  // The neighboring run the route leaves room for is named by its ends,
  // so they are outlined too.
  if (other)
    return speak.sentence("roomRun", {
      ring: route,
      terms: { run: runClause(endsOf(run)), other: runClause(endsOf(other)) },
    });
  const say = (arrowed: readonly number[]) =>
    speak.sentence("wholeRun", {
      ring: route,
      terms: { run: runClause(endsOf(run)) },
      marks: { outline: { arrows: arrowed }, stripes: { must } },
    });
  const said = say(arrows ?? []);
  // Taking every striped square is what singles the route out, so the
  // arrows are dropped where naming them too would not fit at a glance.
  return said.text.length <= NARRATION_LIMIT || must.length === 0 ? said : say([]);
}

/** A square a number touches or reaches from its bounds. */
function boundsSentence(
  speak: SequenceVoice,
  f: SequenceFiring,
  at: readonly number[],
): Sentence {
  const bounds = boundsOf(f);
  const { shape, arrow, line } = lineOf(f.before, arrowNeeded(f, bounds));
  const [b1, b2] = bounds;
  const marks = {
    outline: { at1: b1 ? [b1.cell] : [], at2: b2 ? [b2.cell] : [], arrow },
    stripes: { line },
  };
  return f.reason.kind === "touch"
    ? speak.sentence("touch", {
        ring: at,
        terms: {
          n: f.n,
          m1: b1 ? b1.m : 0,
          m2: b2 ? b2.m : 0,
          pair: b2 !== undefined,
          shape,
        },
        marks,
      })
    : speak.sentence("reach", {
        ring: at,
        terms: {
          n: f.n,
          m1: b1.m,
          d1: b1.d,
          m2: b2 ? b2.m : 0,
          d2: b2 ? b2.d : 0,
          shape,
        },
        marks,
      });
}

/** A square's only number, with the reason in words where one fits at a
 * glance: the counts are what single the number out of its run, which the
 * stripes cannot show. `null` where none fits. */
function countedSentence(
  speak: SequenceVoice,
  f: SequenceFiring,
  at: readonly number[],
): Sentence | null {
  for (const { others, counts } of fillReasons(f)) {
    const [c1, c2] = counts;
    const said = speak.sentence("fill", {
      ring: at,
      terms: {
        n: f.n,
        others: othersClause(others, at),
        counts: counts.length,
        m1: c1?.m ?? 0,
        d1: c1?.d ?? 0,
        m2: c2?.m ?? 0,
        d2: c2?.d ?? 0,
        side: c1?.side ?? "lower",
      },
      marks: {
        outline: { c1: c1 ? [c1.cell] : [], c2: c2 ? [c2.cell] : [] },
      },
    });
    if (said.text.length <= NARRATION_LIMIT) return said;
  }
  return null;
}

/** A square in one run's reach and no other's: that reach striped and the
 * run's ends outlined, so the run the sentence names is on the board beside
 * the others the player can compare it with. */
function onlyRunSentence(
  speak: SequenceVoice,
  f: SequenceFiring,
  at: readonly number[],
  may: (byRoute: boolean) => May,
): Sentence {
  const { n } = f;
  const byRoute = f.reason.kind === "routeBeside" || f.reason.kind === "routeOnly";
  const run = runSquares(f, may(byRoute));
  const ends = endsOf({ a: run.below, b: run.above });
  const marks = { stripes: { reach: run.squares } };
  // A single number is named for itself: "Only 3, between 2 and 4, …".
  if (run.lo !== run.hi)
    return speak.sentence("onlyRun", {
      ring: at,
      terms: { n, run: runClause(ends), byRoute },
      marks,
    });
  const span = {
    step: "span",
    said: {
      terms: { lo: ends.lo, hi: ends.hi },
      marks: { outline: { ends: ends.cells } },
    },
  } as const;
  return speak.sentence("onlyOne", { ring: at, terms: { n, span, byRoute }, marks });
}

const WHYS = ["end", "placed", "far", "room", "leads"] as const;

/** A number that a placed one's link leaves a square. */
function linkedSentence(
  speak: SequenceVoice,
  { f }: PathRead,
  n: number,
  { m, at, why }: Linked,
  ring: readonly number[],
): Sentence {
  // The links the sentence follows: out of the placed number, and on.
  const along = [at, ...ring, ...("chain" in why ? why.chain : [])];
  if (why.why === "leads") along.push(why.cell);
  const links = [...f.links]
    .filter(([, ends]) => ends.every((c) => along.includes(c)))
    .map(([e]) => e);
  return speak.sentence("linked", {
    ring,
    terms: {
      n,
      m,
      other: 2 * m - n,
      why: WHYS.indexOf(why.why),
      q: "q" in why ? why.q : 0,
      missing: why.why === "room" ? why.missing : 0,
      below: n > m,
    },
    marks: {
      outline: { at: [at], placed: "cell" in why ? [why.cell] : [], links },
      // The square itself is ringed.
      stripes: {
        chain: "chain" in why ? why.chain.filter((c) => !ring.includes(c)) : [],
      },
    },
  });
}

/** A number whose other squares each have a link that leads the wrong way. */
function turnedSentence(
  speak: SequenceVoice,
  { f }: PathRead,
  n: number,
  { bounds: [b1, b2], wrong }: Turned,
  ring: readonly number[],
): Sentence {
  const links = [...f.links].filter(([, ends]) => ends.some((c) => wrong.includes(c)));
  return speak.sentence("turned", {
    ring,
    terms: {
      n,
      m1: b1.m,
      d1: b1.d,
      m2: b2?.m ?? 0,
      d2: b2?.d ?? 0,
      one: wrong.length === 1,
      single: links.length === 1,
    },
    marks: {
      outline: {
        at1: [b1.cell],
        at2: b2 === undefined ? [] : [b2.cell],
        links: links.map(([e]) => e),
      },
      stripes: { wrong },
    },
  });
}

/** A square the path ends in, and which of its ends that is. */
function deadEndSentence(
  speak: SequenceVoice,
  before: PathRead,
  n: number,
  open: number,
  ring: readonly number[],
): Sentence {
  const other = n === 1 ? before.f.last : 1;
  const why = whyNotEnd(before, other, ring[0]);
  return speak.sentence("deadEnd", {
    ring,
    terms: {
      n,
      other,
      why: why === "placed" ? 0 : why === "reach" ? 1 : 2,
      // The dead end gives "the path must end here", and the second reason
      // picks which end: 1 when the last is out of reach.
      last: n === 1,
    },
    marks: { outline: { open: [open] } },
  });
}

/** A placement keeping to `links`: by the other squares' links where they say it,
 * else by what the run can still use. */
function alongSentence(
  speak: SequenceVoice,
  f: SequenceFiring,
  ring: readonly number[],
  may: May,
  links: readonly number[],
): Sentence {
  const { n, cell, before } = f;
  const turned = whyTurned(before, n, cell);
  if (turned) return turnedSentence(speak, before, n, turned, ring);
  const run = runSquares(f, may);
  const clause = runClause(endsOf({ a: run.below, b: run.above }));
  return f.reason.kind === "along"
    ? speak.sentence("along", {
        ring,
        terms: { n, run: clause },
        marks: {
          outline: { links, through: run.squares.filter((i) => i !== cell) },
        },
      })
    : speak.sentence("alongOnly", {
        ring,
        terms: { n, run: clause, one: run.lo === run.hi },
        marks: { outline: { links }, stripes: { reach: run.squares } },
      });
}

/** The sentence a firing's step shows. `may` reads the board by the readings
 * the firing's technique was asked of, and `links` are those an `along`
 * placement rests on. */
export function sentenceOf(
  speak: SequenceVoice,
  f: SequenceFiring,
  { may, links }: { may: (byRoute: boolean) => May; links: readonly number[] },
): Sentence {
  const { n, cell, before } = f;
  const at = cellsOf(f);
  switch (f.reason.kind) {
    case "wholeRun":
      return wholeRunSentence(speak, before, n, f.reason);
    case "touch":
    case "reach":
      return boundsSentence(speak, f, at);
    case "lines": {
      // Its own line is named by its outlined arrow; the lines it must be
      // near are striped, so the square is where they cross it.
      const own = before.arrows[n];
      return speak.sentence("lines", {
        ring: at,
        terms: {
          n,
          shape: lineOf(before, own).shape,
          near: nearClauses(before, f.reason.premises),
        },
        marks: { outline: { arrow: own === NOWHERE ? [] : [own] } },
      });
    }
    case "pointers":
      // Every arrow pointing here is outlined, the rivals' reasons with them.
      return pointersSentence(speak, before, at, n, f.reason.ruledOut);
    case "deadEnd":
      return deadEndSentence(speak, before, n, f.reason.open, at);
    case "onlyBeside":
    case "only":
    case "routeBeside":
    case "routeOnly":
      return countedSentence(speak, f, at) ?? onlyRunSentence(speak, f, at, may);
    case "linked":
      return linkedSentence(speak, before, n, f.reason.by, at);
    case "along":
    case "alongOnly":
      return alongSentence(speak, f, at, may(true), links);
    case "route": {
      const run = runSquares(f, may(true));
      return speak.sentence("route", {
        ring: at,
        terms: { n, run: runClause(endsOf({ a: run.below, b: run.above })) },
        marks: { outline: { through: run.squares.filter((i) => i !== cell) } },
      });
    }
  }
}
