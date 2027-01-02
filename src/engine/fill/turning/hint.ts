/**
 * The hint of a board of turned pieces (`play.turns`, upstream Net's): the
 * description's ladder walked one firing a step from the player's locks,
 * notes and walls (`ladderWalk`), each idea only where every easier one has
 * nothing left, and its words from why each way of turning the square is ruled
 * out (`reasons.ts`), said by the description's `steps`
 * (`step-ids.ts`). A note step places a side note; a lock step turns a
 * square and locks it, as one journey of two legs.
 */

import {
  anticlockwise,
  clockwise,
  D,
  DIRECTIONS,
  dirCount,
  dirX,
  dirY,
  L,
  R,
  U,
} from "../../board/square-edges.ts";
import type {
  HintResult,
  HintStep,
  HintTrackVerdict,
  MoveVerdict,
} from "../../contract/game.ts";
import { DEDUCTION_EXHAUSTED } from "../../contract/hint-refusal.ts";
import { type Sentence, SQUARE } from "../../contract/hint-words.ts";
import { type Judging, judgeWalked } from "../../hint/move-judge.ts";
import {
  type Replaying,
  servedPlan,
  type WalkedFiring,
  type WalkedSteps,
} from "../../hint/serving.ts";
import type { StepVoice } from "../../hint/step-voice.ts";
import type { CellMarks } from "../../solve/cell-marks.ts";
import { PLACE } from "../../solve/describe-runtime.ts";
import { TIERS } from "../../solve/ladder-runtime.ts";
import { type Along, ladderWalk, type Taken } from "../../solve/ladder-walk.ts";
import type { FillBoard, LadderedFillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import { DEFAULT_PLAN, spokenOf, techniqueOf } from "../hint/described-hint.ts";
import { ASKED_WIRE, type AskedWire, WIRE_SIDE } from "../marks.ts";
import type { FillMove } from "../notes.ts";
import { marksOf } from "../solving.ts";
import {
  Facts,
  type Fired,
  type Rung,
  record,
  type Side,
  type Step,
  survey,
} from "./reasons.ts";
import {
  geometryOfBoard,
  LOCKED,
  NO_WIRE,
  recordedValues,
  turn,
  turnedOf,
  WIRE,
} from "./turning.ts";
import type { TurningSteps, TurningWords } from "./words.ts";

/** What keep-track compares a move against. The marks are the step's words'. */
export type TurnedHighlights =
  | {
      readonly kind: "note";
      readonly edge: number;
      readonly value: typeof WIRE | typeof NO_WIRE;
    }
  | { readonly kind: "turn" | "lock"; readonly cell: number; readonly wires: number };

/** What a step marks: a square or a side by its number, or a side with the
 * note a step places there. */
type Marked = number | AskedWire;

const DIR_WORD: Readonly<Record<number, string>> = {
  [R]: "right",
  [U]: "up",
  [L]: "left",
  [D]: "down",
};

type Steps = TurningSteps<Marked>;
/** The known sides a turning must agree with, said in place. */
type Known = Steps["tileFits"]["terms"]["known"];
/** How the turning that fails lies, said in place. */
type Way = Steps["tileTrapped"]["terms"]["way"];
/** What the turnings that fail would do, said in place. */
type Trap = Steps["tileTrapped"]["terms"]["trap"];
/** What a square is called, by its wires: the pieces the help names. */
type Shape = Steps["tileFits"]["terms"]["shape"];

function shapeOf(wires: number): Shape {
  const n = dirCount(wires);
  if (n === 1) return "dead end";
  if (n === 3) return "T";
  if (n === 4) return "cross";
  return wires === (R | L) || wires === (U | D) ? "straight" : "corner";
}

/** The known sides a square's turnings are held to. */
interface Fit {
  /** How many wall sides are cited. */
  readonly walls: number;
  readonly notes: readonly number[];
  /** The locked squares cited. */
  readonly locks: readonly number[];
}

/** A square beside the step's square that one turning of the square would leave
 * no way to turn: what it would still have to fit besides the square, and the
 * loops, through the striped squares, that its ways that fit would close. */
interface Stranded extends Fit {
  readonly at: number;
  /** Its wires, which name the piece. */
  readonly wires: number;
  /** How many of its ways would close a loop. */
  readonly loops: number;
  /** Whether it is beside the square only across the edge of a wrapping grid. */
  readonly acrossEdge: boolean;
}

/** The reasons one step rests on, gathered for its sentence. */
interface Premises extends Fit {
  /** The squares some turning would leave with no way to turn. */
  readonly stranded: readonly Stranded[];
  /** Whether some turning would close a loop, and whether some would seal a
   * group off, through the striped squares or keeping them from the rest. */
  readonly loop: boolean;
  readonly seal: boolean;
  readonly striped: readonly number[];
  /** Whether every striped square is a dead end the square would join, which is
   * what closes a group off: a dead end has no other wire to lead out with. */
  readonly deadEnds: boolean;
  /** Whether a striped square is the square's neighbor only across the edge of
   * a wrapping grid, which nothing on screen shows. */
  readonly acrossEdge: boolean;
  /** How the turnings that loop or seal point, when there is one of them:
   * its wires, or `null` for several. */
  readonly only: number | null;
}

/** The known sides `p` cites, or null where it cites none; `it`, the step's
 * square, first where a square beside it must fit it too. */
function knownOf(p: Fit, it: boolean): Known | null {
  const outline = { note: p.notes, lock: p.locks };
  const marked = p.notes.length + p.locks.length > 0;
  if (p.walls > 0 && marked)
    return {
      step: "fitBoth",
      said: { terms: { walls: p.walls, it }, marks: { outline } },
    };
  if (p.walls > 0) return { step: "fitWalls", said: { terms: { walls: p.walls, it } } };
  if (marked) return { step: "fitMarks", said: { terms: { it }, marks: { outline } } };
  return null;
}

/** How a square turned to `wires` lies: a straight lies across or stands
 * upright, and anything else points somewhere. */
function lying(wires: number): Way {
  if (wires === (R | L)) return { step: "lyingAcross", said: {} };
  if (wires === (U | D)) return { step: "standingUpright", said: {} };
  return {
    step: "pointing",
    said: { terms: { dirs: [U, R, D, L].filter((d) => wires & d) } },
  };
}

const verbOf = (p: Premises) =>
  p.loop && p.seal
    ? ("loop through or seal off" as const)
    : p.loop
      ? ("close a loop through" as const)
      : ("seal off" as const);

/** What the turnings `p` rules out by a loop, a seal or a stranded square
 * would do. `shape` names the step's own square where it is outlined too, so
 * that a neighbor of the same piece is "the other". */
function trapOf(p: Premises, shape: Shape | null): Trap {
  const stripes = { cell: p.striped };
  const n = p.striped.length;
  const wrap = p.acrossEdge;
  // Several turnings each close off a group of their own, so the stripes are
  // their union and no one count or "join them" is true of every turning.
  if (p.only === null) {
    if (p.stranded.length === 0)
      return {
        step: "trapSome",
        said: { terms: { verb: verbOf(p), n, wrap }, marks: { stripes } },
      };
    const left = p.stranded.map((s) => s.at);
    const marks = { stripes, outline: { left } };
    return p.loop || p.seal
      ? {
          step: "trapOrLeave",
          said: { terms: { verb: verbOf(p), n, wrap, left: left.length }, marks },
        }
      : { step: "trapLeave", said: { terms: { n, left: left.length }, marks } };
  }
  const [s] = p.stranded;
  if (s) {
    const stranded = shapeOf(s.wires);
    return {
      step: "trapStrands",
      said: {
        terms: {
          stranded,
          other: stranded === shape,
          edge: s.acrossEdge,
          several: s.loops > 1,
          n,
          known: knownOf(s, true) ?? { step: "fitIt", said: {} },
        },
        marks: { stripes, outline: { square: [s.at] } },
      },
    };
  }
  if (p.seal && !p.loop && p.deadEnds)
    return n === 1
      ? { step: "trapFace", said: { terms: { wrap }, marks: { stripes } } }
      : { step: "trapJoin", said: { terms: { wrap, all: n + 1 }, marks: { stripes } } };
  return {
    step: "trapThrough",
    said: { terms: { verb: verbOf(p), n, wrap }, marks: { stripes } },
  };
}

/**
 * How a step's sentence is shaped by what rules its other ways out. With no
 * loop, seal or stranded square, the square must fit its known sides. Where one
 * turning is trapped, how it lies comes first ("Lying across, this straight
 * would …"), so it cannot be read as describing the striped squares after
 * it, and the fit rules out the other ways where the conclusion does its
 * work. Several trapped turnings are named by what sets them apart (`others`)
 * or, beside a fit, only among the ways that fit, since the rest fall to the
 * fit and need not loop or seal at all.
 */
type Form =
  | { readonly kind: "fits"; readonly known: Known }
  | {
      readonly kind: "trapped";
      readonly way: Way;
      readonly trap: Trap;
      readonly known: Known | null;
    }
  | { readonly kind: "fitting"; readonly trap: Trap; readonly known: Known };

function formOf(p: Premises, others: Way, shape: Shape | null): Form {
  const known = knownOf(p, false);
  if (!p.loop && !p.seal && p.stranded.length === 0) {
    if (known === null) throw new Error("turning hint: a step that cites nothing");
    return { kind: "fits", known };
  }
  const trap = trapOf(p, shape);
  if (p.only !== null) return { kind: "trapped", way: lying(p.only), trap, known };
  if (known === null) return { kind: "trapped", way: others, trap, known: null };
  return { kind: "fitting", trap, known };
}

/** Every sentence the hint speaks, from what its planner found. */
const sayer = (speak: StepVoice<Steps, Marked>) => ({
  /** A square left one way to turn, `wires`: turned to it, or locked where it
   * already shows it (`lock`). */
  tile: (at: number, wires: number, p: Premises, lock: boolean): Sentence => {
    const ring = [at];
    // A cross lies one way however it is turned, so nothing need be cited.
    if (dirCount(wires) === 4) return speak.sentence("crossLock", { ring });
    const base = {
      shape: shapeOf(wires),
      lock,
      across: wires === (R | L),
      upright: wires === (U | D),
    };
    const form = formOf(p, { step: "pointingOther", said: {} }, null);
    if (form.kind === "fits")
      return speak.sentence("tileFits", {
        ring,
        terms: { ...base, known: form.known },
      });
    if (form.kind === "fitting")
      return speak.sentence("tileFitting", {
        ring,
        terms: { ...base, trap: form.trap, known: form.known },
      });
    const { way, trap, known } = form;
    return known === null
      ? speak.sentence("tileTrapped", { ring, terms: { ...base, way, trap } })
      : speak.sentence("tileTrappedFit", {
          ring,
          terms: { ...base, way, trap, known },
        });
  },

  /** The lock after the turn, for the turn's reason. */
  thenLock: (at: number, wires: number): Sentence =>
    speak.sentence("thenLock", {
      ring: [at],
      terms: { shape: shapeOf(wires) },
      later: true,
    }),

  /** A side every surviving turning of the outlined `square`, showing `wires`,
   * agrees on: `facing` is the direction from the square to the ringed side. */
  note: (
    tile: number,
    wires: number,
    side: AskedWire,
    facing: number,
    p: Premises,
  ): Sentence => {
    const ring = [side];
    const shape = shapeOf(wires);
    const wire = side.value === WIRE;
    const base = { shape, wire, d: facing };
    const marks = { outline: { tile: [tile] } };
    if (dirCount(wires) === 4) return speak.sentence("crossNote", { ring, marks });
    const others: Way = wire
      ? { step: "pointingBut", said: { terms: { d: facing } } }
      : { step: "pointing", said: { terms: { dirs: [facing] } } };
    const form = formOf(p, others, shape);
    if (form.kind === "fits")
      return speak.sentence("noteFits", {
        ring,
        terms: { ...base, known: form.known },
        marks,
      });
    if (form.kind === "fitting")
      return speak.sentence("noteFitting", {
        ring,
        terms: { ...base, trap: form.trap, known: form.known },
        marks,
      });
    const { way, trap, known } = form;
    return known === null
      ? speak.sentence("noteTrapped", { ring, terms: { ...base, way, trap }, marks })
      : speak.sentence("noteTrappedFit", {
          ring,
          terms: { ...base, way, trap, known },
          marks,
        });
  },
});

// --- the reasons -------------------------------------------------------------

/** The known sides some turnings contradict, by where each is known from. */
class Cited {
  private readonly walls = new Set<string>();
  private readonly notes = new Set<number>();
  private readonly locks = new Set<number>();

  constructor(private readonly f: Facts) {}

  cite(s: Side): void {
    const src = this.f.from(s.at, s.dir);
    const e = this.f.g.sideEdge[s.at * 16 + s.dir];
    // A wall round the grid is no edge, and is one square's side alone.
    if (src.kind === "wall") this.walls.add(e < 0 ? `${s.at}:${s.dir}` : `${e}`);
    else if (src.kind === "note") this.notes.add(e);
    else this.locks.add(src.at);
  }

  fit(): Fit {
    return { walls: this.walls.size, notes: [...this.notes], locks: [...this.locks] };
  }
}

/** A neighbor of square `at` that a turning would strand, with the reasons
 * each of its own ways is ruled out: a loop's squares go to `stripe`, and the
 * sides it shares with `at` are the sentence's "it", so are not cited. */
function strandedBy(
  f: Facts,
  at: number,
  why: Extract<Step["because"][number]["why"], { kind: "neighbor" }>,
  stripe: (t: number) => void,
): Omit<Stranded, "acrossEdge"> {
  const fit = new Cited(f);
  let loops = 0;
  for (const way of why.ways) {
    if (way.why.kind === "loop") {
      loops++;
      for (const t of way.why.path) if (t !== why.at) stripe(t);
    } else
      for (const s of way.why.sides) if (f.neighbor(s.at, s.dir) !== at) fit.cite(s);
  }
  return { at: why.at, wires: f.wires[why.at], ...fit.fit(), loops };
}

/** Whether square `t` is beside square `at` across the edge of a wrapping
 * grid. */
function acrossEdge(f: Facts, at: number, t: number): boolean {
  const x = at % f.w;
  const y = Math.floor(at / f.w);
  return (
    f.wraps &&
    [R, U, L, D].some((d) => {
      const nx = x + dirX(d);
      const ny = y + dirY(d);
      const off = nx < 0 || ny < 0 || nx >= f.w || ny >= f.h;
      return off && f.neighbor(at, d) === t;
    })
  );
}

/** The reasons `step` cites, as its sentence names them. Read before the step
 * is recorded, so each side's source is the one the board shows now. */
function premisesOf(f: Facts, step: Step): Premises {
  const own = new Cited(f);
  const stranded: Stranded[] = [];
  const trapping: number[] = [];
  let loop = false;
  let seal = false;
  let joined = true;
  const striped = new Set<number>();
  const stripe = (t: number) => {
    if (t !== step.at) striped.add(t);
  };
  const overEdge = (t: number) => acrossEdge(f, step.at, t);
  for (const { wires, why } of step.because) {
    if (why.kind === "side") {
      for (const s of why.sides) own.cite(s);
      continue;
    }
    trapping.push(wires);
    if (why.kind === "loop") {
      loop = true;
      for (const t of why.path) stripe(t);
    } else if (why.kind === "neighbor") {
      stranded.push({
        ...strandedBy(f, step.at, why, stripe),
        acrossEdge: overEdge(why.at),
      });
    } else {
      seal = true;
      joined &&= why.joined;
      for (const t of why.group) stripe(t);
    }
  }
  return {
    ...own.fit(),
    stranded,
    loop,
    seal,
    striped: [...striped],
    deadEnds:
      joined &&
      striped.size > 0 &&
      [...striped].every((t) => dirCount(f.wires[t]) === 1),
    // A striped neighbor reached by stepping off one edge and on at the other.
    acrossEdge: [...striped].some(overEdge),
    only: trapping.length === 1 ? trapping[0] : null,
  };
}

/**
 * The step a firing of the ladder is, with why each way of turning its square
 * is ruled out at the firing's rung, read before the step is recorded. A
 * lock leaves its square one way to turn, which sets every side it placed; a
 * note leaves ways that all agree about its side. A firing whose ways
 * `reasons.ts` does not rule out so is refused: the words would not be why
 * the step holds.
 */
function stepOf(
  f: Facts,
  fired: Fired,
  id: string,
  rung: Rung,
  facts: readonly number[],
): Step {
  const { c } = fired;
  const r = survey(f, c, rung);
  const placed = new Map<number, number>();
  for (let i = 0; i < facts.length; i += 3)
    if (facts[i] === PLACE) placed.set(facts[i + 1], facts[i + 2]);
  const sideOfEdge = (e: number): number => {
    const d = [R, U, L, D].find((x) => f.g.sideEdge[c * 16 + x] === e);
    if (d === undefined)
      throw new Error(`turning hint: edge ${e} is no side of tile ${c}`);
    return d;
  };
  const agrees = (wires: number): boolean =>
    [...placed].every(([e, v]) => ((wires & sideOfEdge(e)) !== 0) === (v === WIRE));
  if (fired.e === undefined) {
    const [wires] = r.alive;
    if (r.alive.length !== 1 || !agrees(wires))
      throw new Error(`turning hint: ${id} at ${c} leaves ${r.alive.length} ways`);
    return { kind: "lock", at: c, wires, because: r.ruledOut };
  }
  const dir = sideOfEdge(fired.e);
  const wire = placed.get(fired.e) === WIRE;
  if (placed.get(fired.e) !== WIRE && placed.get(fired.e) !== NO_WIRE)
    throw new Error(`turning hint: ${id} at ${c} placed nothing on its side`);
  if (r.alive.length === 0 || !r.alive.every(agrees))
    throw new Error(`turning hint: ${id} at ${c} leaves ways that disagree`);
  return {
    kind: "note",
    at: c,
    dir,
    value: wire ? WIRE : NO_WIRE,
    alive: r.alive,
    // Only the ways that would say otherwise about this side need a reason.
    because: r.ruledOut.filter((b) => ((b.wires & dir) !== 0) !== wire),
  };
}

/** The one turn taking `from`'s wires to `to`'s. */
const turnTo = (from: number, to: number): number =>
  anticlockwise(from) === to ? 1 : clockwise(from) === to ? -1 : 2;

type TurnStep = HintStep<FillMove, TurnedHighlights, string>;

/** What a turning hint's steps are told into: the facts, the voice, the
 * squares as the steps so far leave them, and the steps. */
interface Telling {
  readonly f: Facts;
  readonly say: ReturnType<typeof sayer>;
  readonly tiles: Uint8Array;
  readonly steps: TurnStep[];
}

/** Tells `step` as rung `id`'s: a note placed, or a square turned where it
 * shows another way and then locked. */
function tellStep({ f, say, tiles, steps }: Telling, step: Step, id: string): void {
  const push = (
    move: Edit,
    words: Sentence,
    highlights: TurnedHighlights,
    continuesPrevious?: boolean,
  ) =>
    steps.push({
      move,
      rung: id,
      explanation: words.text,
      words,
      highlights,
      ...(continuesPrevious === undefined ? {} : { continuesPrevious }),
    });
  const p = premisesOf(f, step);
  const { at } = step;
  if (step.kind === "note") {
    const edge = f.g.sideEdge[at * 16 + step.dir];
    const side = { edge, value: step.value };
    push(
      { set: [edge, step.value] },
      say.note(at, tiles[at] & 0xf, side, step.dir, p),
      { kind: "note", ...side },
    );
  } else {
    const { wires } = step;
    const shows = tiles[at] & 0xf;
    const turned = shows !== wires;
    if (turned) {
      push({ turn: [at, turnTo(shows, wires)] }, say.tile(at, wires, p, false), {
        kind: "turn",
        cell: at,
        wires,
      });
    }
    push(
      { lock: [at, 1] },
      turned ? say.thenLock(at, wires) : say.tile(at, wires, p, true),
      { kind: "lock", cell: at, wires },
      turned,
    );
    tiles[at] = wires | LOCKED;
  }
  record(f, step);
}

/** The ladder `ladder` with each idea, and a note after a lock, asked only
 * once every one before it has nothing anywhere: the easiest reason first, as
 * a player would look. */
const easiestFirst = <E extends object>(ladder: readonly E[]) =>
  ladder.map((e, i) => (i === 0 ? e : { ...e, asked: "last" as const }));

const firedOf = (taken: Taken): Fired => spokenOf(taken).binding as unknown as Fired;

/** The squares a firing reads: its own, and those across its sides. */
function firingReads(g: ReturnType<typeof geometryOfBoard>, taken: Taken): number[] {
  const { c } = firedOf(taken);
  const out = [c];
  for (const e of g.sp.cellEdges[c]) {
    const a = g.sp.edgeEnds[2 * e];
    out.push(a === c ? g.sp.edgeEnds[2 * e + 1] : a);
  }
  return out;
}

/** Firing `taken` as a plan weighs it, by the steps it made: a square turned
 * and locked is some of the answer, and a side noted is a note beside it. */
function walkedAs(
  g: ReturnType<typeof geometryOfBoard>,
  taken: Taken,
  made: readonly TurnStep[],
): WalkedFiring<Taken> {
  const locked = made.flatMap(({ highlights: h }) =>
    h?.kind === "lock" ? [h.cell] : [],
  );
  return {
    firing: taken,
    is: locked.length > 0 ? "builds" : "note",
    // A square is locked once every side of it is known, which the firing's
    // own sides may be only the last of.
    leaves: (m) =>
      locked.every((c) => g.sp.cellEdges[c].every((e) => e < 0 || m.grid[e] !== 0)),
  };
}

/** What a walk's firings are made again on, from the marks `fresh` makes. */
const replayingOn = (
  g: ReturnType<typeof geometryOfBoard>,
  fresh: () => CellMarks,
): Replaying<Taken> => ({
  fresh,
  rank: ({ entry }) => entry.tier,
  reads: (firing) => {
    const reads = new Set(firingReads(g, firing));
    const { edgeEnds } = g.sp;
    return (_kind, e) => reads.has(edgeEnds[2 * e]) || reads.has(edgeEnds[2 * e + 1]);
  },
});

/** A square whose every side its neighbors settled gives the ladder nothing
 * to place, so it is locked here, as the one way its known sides fit, under
 * the reason `settled`. */
function settledLocker(telling: Telling, settled: string): (c: number) => void {
  const { f } = telling;
  return (c) => {
    if (f.locked[c] || DIRECTIONS.some((d) => f.get(c, d) === 0)) return;
    const r = survey(f, c, "fit");
    if (r.alive.length !== 1)
      throw new Error(
        `turning hint: square ${c} has every side known and ${r.alive.length} ways`,
      );
    tellStep(
      telling,
      { kind: "lock", at: c, wires: r.alive[0], because: r.ruledOut },
      settled,
    );
  };
}

/** Tells firing `taken` as its step. The walk returns with the firing's sides
 * on the marks; its sentence finds them open. */
function tellFiring(
  telling: Telling,
  taken: Taken,
  rungFor: (id: string) => Rung,
): void {
  const { f } = telling;
  const fired = firedOf(taken);
  const id = techniqueOf(taken);
  const placed = new Set<number>();
  for (let i = 0; i < taken.facts.length; i += 3)
    if (taken.facts[i] === PLACE) placed.add(taken.facts[i + 1]);
  f.before(placed, () =>
    tellStep(telling, stepOf(f, fired, id, rungFor(id), taken.facts), id),
  );
}

/** The rung each technique fires as, of the ones `reasons` lists under it. */
function rungTeller(
  reasons: Readonly<Partial<Record<Rung, readonly string[]>>>,
): (id: string) => Rung {
  const rungOf = new Map<string, Rung>(
    (Object.entries(reasons) as [Rung, readonly string[]][]).flatMap(([rung, ids]) =>
      ids.map((id) => [id, rung] as const),
    ),
  );
  return (id) => {
    const rung = rungOf.get(id);
    if (rung === undefined) throw new Error(`turning hint: ${id} gives no reason`);
    return rung;
  };
}

/** The marks read off the player's walls, notes and locks, which a judged
 * move's facts are the difference of. */
const shownMarksOf = (module: LadderedFillModule, board: FillBoard) =>
  marksOf(module, { ...board, values: recordedValues(module, board) });

/** What a board's turning steps are made by. */
interface TurnCx {
  readonly module: LadderedFillModule;
  readonly say: ReturnType<typeof sayer>;
  /** The rung each technique gives its reasons as. */
  readonly rungFor: (id: string) => Rung;
  /** The technique a square every side of which is known is locked by. */
  readonly settled: string;
}

/** The hint's steps from `board`, aimed at a judged move's facts with
 * `judging`, or `among` the firings a plan shows. */
function stepsFrom(
  { module, say, rungFor, settled }: TurnCx,
  board: FillBoard,
  { judging, along }: { judging?: Judging; along?: Along<Taken> } = {},
): WalkedSteps<TurnStep, Taken> {
  const { marks: m, entries: ladder } = shownMarksOf(module, board);
  const g = geometryOfBoard(module, board);
  // The firings the walk takes, by their place in its graph.
  const firings: Fired[] = [];
  const reads = (taken: Taken): number[] => firingReads(g, taken);
  const walk = ladderWalk(m, easiestFirst(ladder), { [TIERS]: 0 }, reads, {
    ...(judging ? { aim: judging.aim } : {}),
    ...(along ? { along } : {}),
  });
  const walked: WalkedFiring<Taken>[] = [];
  if (judging) judging.traced = walk.trace(() => shownMarksOf(module, board).marks);
  const f = new Facts(module, board, m, walk.graph, firings);
  // The squares as the steps so far leave them turned and locked.
  const tiles = Uint8Array.from(turnedOf(board).tiles);
  const steps: TurnStep[] = [];
  const telling: Telling = { f, say, tiles, steps };
  const lockIfSettled = settledLocker(telling, settled);
  for (let c = 0; c < f.area; c++) lockIfSettled(c);
  // A plan is found as far as its length, and past it to the first step that
  // settles a square.
  const goesOn = (): boolean =>
    judging !== undefined
      ? !judging.done(m)
      : along !== undefined ||
        steps.length < DEFAULT_PLAN ||
        !walked.some((t) => t.is === "builds");
  while (goesOn()) {
    const known = walk.graph.facts.length;
    const from = steps.length;
    const taken = walk.next();
    if (taken === null || taken === "contradiction") break;
    firings.push(firedOf(taken));
    tellFiring(telling, taken, rungFor);
    // The squares it settled are locked as its steps: they are what it decided.
    for (const c of reads(taken)) lockIfSettled(c);
    judging?.took(walk.graph, known, taken.entry.name, steps.length > from);
    walked.push(walkedAs(g, taken, steps.slice(from)));
  }
  return { steps, taken: walked };
}

export function turningHint(module: LadderedFillModule & TurningWords) {
  const reasons = module.play?.turns?.reasons;
  if (reasons === undefined) throw new Error("turning hint: no board of turned pieces");
  const rungFor = rungTeller(reasons);
  /** A side every fitting way shares, which a square every side of which is
   * known is locked by. */
  const [settled] = reasons.fit;
  const say = sayer(
    module.voice<Marked>({
      kind: SQUARE,
      kinds: {
        side: ASKED_WIRE,
        note: WIRE_SIDE,
      },
      value: (d) => DIR_WORD[d],
    }),
  );

  const cx: TurnCx = { module, say, rungFor, settled };
  const shownMarks = (board: FillBoard) => shownMarksOf(module, board);

  return {
    rungs: module.ladder.map((e) => e.id),

    plan(board: FillBoard): HintResult<FillMove, TurnedHighlights, string> {
      const { steps } = servedPlan(
        (along?: Along<Taken>) =>
          stepsFrom(cx, board, along === undefined ? {} : { along }),
        replayingOn(geometryOfBoard(module, board), () => shownMarks(board).marks),
      );
      return steps.length === 0
        ? { ok: false, error: DEDUCTION_EXHAUSTED }
        : { ok: true, steps };
    },

    /** What Check & save says of the last move: a lock or a note the player
     * made. */
    judgeMove: (before: FillBoard, after: FillBoard): MoveVerdict | null =>
      judgeWalked(
        before,
        after,
        (b) => shownMarks(b).marks,
        (judging) => {
          stepsFrom(cx, before, { judging });
        },
      ),

    keepTrack: turnTrack,
  };
}

/**
 * A note step completes when the move places its note; a turn when the
 * square ends up showing the step's wiring, and is on track when it is
 * turned some other way (the step then asks for the rest of the turn); a
 * lock when the square is locked showing it. Anything else drops the plan.
 */
function turnTrack(
  m: FillMove,
  step: HintStep<FillMove, TurnedHighlights>,
  board: FillBoard,
): HintTrackVerdict {
  const h = step.highlights;
  if (!h || "type" in m) return "off";
  if (h.kind === "note")
    return m.set?.length === 2 && m.set[0] === h.edge && m.set[1] === h.value
      ? "completed"
      : "off";
  const { tiles } = turnedOf(board);
  if (h.kind === "turn") {
    if (m.turn?.length !== 2 || m.turn[0] !== h.cell) return "off";
    const turned = turn(tiles[h.cell] & 0xf, m.turn[1]);
    if (turned === h.wires) return "completed";
    step.move = { turn: [h.cell, turnTo(turned, h.wires)] };
    return "onTrack";
  }
  return m.lock?.length === 2 &&
    m.lock[0] === h.cell &&
    m.lock[1] === 1 &&
    m.turn === undefined &&
    (tiles[h.cell] & 0xf) === h.wires &&
    !(tiles[h.cell] & LOCKED)
    ? "completed"
    : "off";
}
