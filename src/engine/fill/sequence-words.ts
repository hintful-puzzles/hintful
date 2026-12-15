/**
 * A firing of the numbered-path planner (`sequence-hint.ts`), said by the
 * description's `steps`. {@link SequenceSteps} is what a description of such a
 * board words: the planner picks the step and supplies its terms and marks.
 *
 * Every mark is on a square, a whole run's route drawn as a line inside its
 * rings.
 */

import { type Sentence, SQUARE } from "../contract/hint-words.ts";
import { NARRATION_LIMIT } from "../contract/wording-rules.ts";
import type { StepClause, StepVoice, Voice } from "../hint/step-voice.ts";
import { ROUTE_PATH } from "./marks.ts";
import { NOWHERE } from "./sequence.ts";
import type { RuledOut } from "./sequence-arrows.ts";
import {
  lineKind,
  lineSquares,
  type PathRead,
  type Placed,
  type Premise,
  premisesOf,
  squaresMeeting,
  stepDistance,
} from "./sequence-premises.ts";
import { type Run, runShortfall, runsOf, runWith } from "./sequence-runs.ts";

type Shape = "row" | "column" | "diagonal";

/** What the planner supplies for each step it words, over the squares `E` it
 * marks: its terms, and the squares marked by role and sort. */
export interface SequenceSteps<E> {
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

/** What a compiled module of a numbered path gives the words: its `steps`,
 * spoken. */
interface SequenceVoiceModule {
  voice<E>(v: Voice<E>): StepVoice<SequenceSteps<E>, E>;
}

/** The voice of the description's `steps`, speaking of squares by number. */
export const sequenceVoice = (module: object): SequenceVoice =>
  (module as SequenceVoiceModule).voice<number>({
    kind: SQUARE,
    kinds: { path: ROUTE_PATH },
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
      readonly tier: number;
    };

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

/** An arrow's line as a step's terms and marks name it: its shape, the arrow
 * outlined and the line striped; none where `arrow` is `NOWHERE`. */
function lineOf(b: PathRead, arrow: number) {
  return arrow === NOWHERE
    ? { shape: "row" as const, arrow: [], line: [] }
    : {
        shape: lineKind(b.f, arrow),
        arrow: [arrow],
        line: lineSquares(b.f, arrow),
      };
}

/** A premise as a sentence names it: a placed number, or a missing one's arrow
 * and its striped line. */
function targetOf(b: PathRead, p: Premise): Steps["tooFar"]["terms"]["to"] {
  if (p.arrow === null)
    return {
      step: "nearPlaced",
      said: { terms: { m: p.m }, marks: { outline: { at: [p.cell] } } },
    };
  const { shape, arrow, line } = lineOf(b, p.arrow);
  return {
    step: "nearLine",
    said: {
      terms: { m: p.m, shape },
      marks: { outline: { arrow }, stripes: { line } },
    },
  };
}

/** "a step of 11's row and 13's row and 3 steps of 20": the premises, those of
 * one distance sharing it. */
function nearClauses(
  b: PathRead,
  ps: readonly Premise[],
): Steps["lines"]["terms"]["near"] {
  const groups: { d: number; ps: Premise[] }[] = [];
  for (const p of [...ps].sort((x, y) => x.d - y.d)) {
    const g = groups.at(-1);
    if (g && g.d === p.d) g.ps.push(p);
    else groups.push({ d: p.d, ps: [p] });
  }
  return groups.map((g) => ({
    step: "near",
    said: { terms: { d: g.d, targets: g.ps.map((p) => targetOf(b, p)) } },
  }));
}

/** A missing number that could stand on a square, by its outlined arrow
 * (`NOWHERE` where it has none). */
const pointerClause = (
  m: number,
  arrow: number,
): Steps["pointers"]["terms"]["all"][number] =>
  arrow === NOWHERE
    ? { step: "loose", said: { terms: { m } } }
    : {
        step: "pointer",
        said: { terms: { m }, marks: { outline: { arrow: [arrow] } } },
      };

/** The sentence a pointers firing says: of the missing numbers, only `n` and
 * those of `ruledOut` can stand at `at` (their arrows point there, or they
 * have none), and each of `ruledOut` is too far from what it must be near. As
 * much is named as fits at a glance. */
function pointersSentence(
  speak: SequenceVoice,
  b: PathRead,
  at: readonly number[],
  n: number,
  ruledOut: readonly RuledOut[],
): Sentence {
  const own = b.arrows[n];
  const out = ruledOut.map((o) => ({
    m: o.m,
    arrow: o.arrowless ? NOWHERE : b.arrows[o.m],
    by: o.by,
  }));
  const all = [...out, { m: n, arrow: own }]
    .sort((x, y) => x.m - y.m)
    .map((o) => pointerClause(o.m, o.arrow));
  const why = (named: boolean): Steps["pointers"]["terms"]["why"] =>
    out.map((o, k) => ({
      step: k === 0 ? "tooFar" : "alsoFar",
      said: {
        terms: {
          who: named
            ? pointerClause(o.m, o.arrow)
            : { step: "named", said: { terms: { m: o.m } } },
          to: targetOf(b, o.by),
        },
      },
    }));
  const say = (form: number, named: boolean) =>
    speak.sentence("pointers", {
      ring: at,
      terms: {
        n,
        rivals: out.length,
        form,
        // A number without an arrow points nowhere, so it "could go" here.
        loose: own === NOWHERE || out.some((o) => o.arrow === NOWHERE),
        all,
        why: why(named),
      },
      marks: {
        outline: {
          own: own === NOWHERE ? [] : [own],
          placed: out.flatMap((o) => (o.by.arrow === null ? [o.by.cell] : [])),
        },
        stripes: {
          lines: out.flatMap((o) =>
            o.by.arrow === null ? [] : lineSquares(b.f, o.by.arrow),
          ),
        },
      },
    });
  for (const [form, named] of [
    [0, false],
    [1, true],
  ] as const) {
    const said = say(form, named);
    if (said.text.length <= NARRATION_LIMIT) return said;
  }
  // Too many to name each reason at a glance: they are drawn instead.
  return say(2, false);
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

/** The sentence a firing's step shows. `may` reads the board by the readings
 * the firing's technique was asked of. */
export function sentenceOf(
  speak: SequenceVoice,
  f: SequenceFiring,
  may: (byRoute: boolean) => May,
): Sentence {
  const { n, cell, before } = f;
  const { last } = before.f;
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
    case "deadEnd": {
      const other = n === 1 ? last : 1;
      const why = whyNotEnd(before, other, cell);
      return speak.sentence("deadEnd", {
        ring: at,
        terms: {
          n,
          other,
          why: why === "placed" ? 0 : why === "reach" ? 1 : 2,
          // The dead end gives "the path must end here", and the second reason
          // picks which end: 1 when the last is out of reach.
          last: n === 1,
        },
        marks: { outline: { open: [f.reason.open] } },
      });
    }
    case "onlyBeside":
    case "only":
    case "routeBeside":
    case "routeOnly": {
      // Say the reason in words when it fits at a glance: the counts are what
      // single the number out of its run, which the stripes cannot show.
      for (const { others, counts } of fillReasons(f)) {
        const [c1, c2] = counts;
        const said = speak.sentence("fill", {
          ring: at,
          terms: {
            n,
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
      // Otherwise the square is in one run's reach and no other's: stripe that
      // reach and outline the run's ends, so the run the sentence names is on
      // the board beside the others the player can compare it with.
      const byRoute = f.reason.kind === "routeBeside" || f.reason.kind === "routeOnly";
      const run = runSquares(f, may(byRoute));
      const ends = endsOf({ a: run.below, b: run.above });
      const marks = { stripes: { reach: run.squares } };
      // A single number is named for itself: "Only 3, between 2 and 4, …".
      return run.lo === run.hi
        ? speak.sentence("onlyOne", {
            ring: at,
            terms: {
              n,
              span: {
                step: "span",
                said: {
                  terms: { lo: ends.lo, hi: ends.hi },
                  marks: { outline: { ends: ends.cells } },
                },
              },
              byRoute,
            },
            marks,
          })
        : speak.sentence("onlyRun", {
            ring: at,
            terms: { n, run: runClause(ends), byRoute },
            marks,
          });
    }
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
