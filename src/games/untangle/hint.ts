/**
 * Untangle hint: the sentences its moves are told by. The search that plans
 * them, and measures what each sentence says, is `engine/points/untangle.ts`.
 */

import type {
  HintResult,
  HintStep,
  HintTrackVerdict,
} from "../../engine/contract/game.ts";
import { NO_MOVE_WORTH_MAKING } from "../../engine/contract/hint-refusal.ts";
import type { MarkKind, Sentence } from "../../engine/contract/hint-words.ts";
import {
  followsSpot,
  solvedPlaces as placesOf,
  type UntangleFacts,
  untanglePlan,
} from "../../engine/points/untangle.ts";
import * as untangle from "../../generated/games/untangle/untangle.compiled.ts";
import {
  CROSSING,
  type Crossing,
  SPOT,
  type UntangleMarks,
  VERTEX,
} from "./hint-marks.ts";
import {
  type Edge,
  placeMove,
  type RationalPoint,
  type UntangleMove,
  type UntangleState,
} from "./state.ts";

/** What a step is, by the sentence its move earns: a move that removes
 * crossings of its point, one that removes none, and a leg of an endgame's
 * journey of several points. */
export const UNTANGLE_RUNGS = ["clear", "rearrange", "journey"] as const;
export type UntangleRung = (typeof UNTANGLE_RUNGS)[number];

type Step = HintStep<UntangleMove, unknown, UntangleRung>;
type Said = { rung: UntangleRung; words: Sentence };

/** What a step's marks are drawn on: points, the spot a point goes to, and
 * crossings. */
type Marked = number | RationalPoint | Crossing;

/** The steps of `untangle.description.yaml`, spoken. */
const speak = untangle.voice<Marked>({
  kind: VERTEX as MarkKind<Marked>,
  kinds: {
    spot: SPOT as MarkKind<Marked>,
    cleared: CROSSING as MarkKind<Marked>,
  },
  value: String,
});

type Steps = untangle.StepsById<Marked>;

/** What a move does to its point's crossings, as the step's clause says it. */
const changeOf = (
  m: UntangleMarks,
  how: Steps["change"]["terms"]["how"],
  before: number,
  after: number,
): Steps["clear"]["terms"]["change"] => ({
  step: "change",
  said: {
    terms: { how, before, after, n: m.cleared.length, some: m.cleared.length > 0 },
    marks: { outline: { cleared: m.cleared } },
  },
});

/** Every step's sentence, by what it measured. */
export const say = {
  /** A move that leaves the point's lines in fewer crossings than before. */
  clear: (m: UntangleMarks, before: number, after: number): Sentence =>
    speak.sentence("clear", {
      ring: { point: [m.vertex], spot: [m.to] },
      terms: {
        better: after < before,
        change: changeOf(m, after > 0 ? "cuts" : "all", before, after),
      },
    }),

  /**
   * A move taken when the search found none that removes a crossing: what it
   * does to the point's own crossings (never fewer — that would be `clear`),
   * and, when the very next step removes some, how many (`opens`). Only what
   * the player can see on the board: the solved layout the move heads for is
   * not.
   */
  rearrange: (
    m: UntangleMarks,
    before: number,
    after: number,
    opens: number | null,
  ): Sentence =>
    speak.sentence("rearrange", {
      ring: { point: [m.vertex], spot: [m.to] },
      terms: {
        better: after < before,
        change: changeOf(
          m,
          after !== before ? "rises" : before === 0 ? "keepsClear" : "keeps",
          before,
          after,
        ),
        opens: opens ?? 0,
      },
    }),

  /**
   * A leg of a journey that moves several marked points so that none of their
   * lines crosses anything: the first says what the whole journey does, each
   * what its own move does to its point's crossings.
   */
  journey: (
    m: UntangleMarks,
    leg: number,
    legs: number,
    finishes: boolean,
    before: number,
    after: number,
  ): Sentence => {
    const change = changeOf(
      m,
      after === 0
        ? before === 0
          ? "stay"
          : "all"
        : after < before && m.cleared.length > 0
          ? "some"
          : after < before
            ? "cuts"
            : after === before
              ? "keeps"
              : "rises",
      before,
      after,
    );
    const better = after < before;
    const ring = { point: [m.vertex], spot: [m.to] };
    if (leg === 0)
      return speak.sentence("journeyFirst", {
        ring: { ...ring, all: [m.vertex, ...m.marked] },
        terms: { better, change, legs, finishes },
        relation: { kind: "sequence", at: "first" },
      });
    return m.marked.length === 0
      ? speak.sentence("journeyLast", {
          ring,
          terms: { better, change },
          relation: { kind: "sequence", at: "last" },
        })
      : speak.sentence("journeyNext", {
          ring: { ...ring, rest: m.marked },
          terms: { better, change, left: m.marked.length },
          relation: { kind: "sequence", at: "next" },
        });
  },
};

const linesOfState = (s: UntangleState) => ({
  n: s.n,
  w: s.w,
  lines: s.edges as readonly Edge[],
  pts: s.pts,
});

/** Each point's place, as the hint measures "on its place", on `state`: `null`
 * when there is no solved layout. */
export function solvedPlaces(
  state: UntangleState,
  aux?: string,
  snap = false,
): (RationalPoint | null)[] | null {
  return placesOf(linesOfState(state), aux, snap);
}

/** A measured move, said. */
function narrate(f: UntangleFacts): Said {
  const m: UntangleMarks = {
    vertex: f.point,
    to: f.spot[0],
    cleared: f.cleared,
    marked: f.rest,
  };
  if (f.told !== "move") {
    const leg = f.legs - 1 - f.left;
    return {
      rung: "journey",
      words: say.journey(m, leg, f.legs, f.finishes, f.before, f.after),
    };
  }
  return f.better
    ? { rung: "clear", words: say.clear(m, f.before, f.after) }
    : {
        rung: "rearrange",
        words: say.rearrange(m, f.before, f.after, f.opens || null),
      };
}

export function deduceUntangleHintPlan(
  state: UntangleState,
  aux?: string,
  snap = false,
): HintResult<UntangleMove, unknown, UntangleRung> {
  const plan = untanglePlan(linesOfState(state), aux, snap);
  if (plan === null) return { ok: false, error: NO_MOVE_WORTH_MAKING };
  const steps = plan.map((f): Step => {
    const { rung, words } = narrate(f);
    return {
      move: placeMove(f.point, f.spot[0]),
      rung,
      explanation: words.text,
      words,
      ...(f.continues ? { continuesPrevious: true } : {}),
    };
  });
  return { ok: true, steps };
}

export function untangleKeepTrack(
  m: UntangleMove,
  step: HintStep<UntangleMove>,
  state: UntangleState,
): HintTrackVerdict {
  const want = step.move;
  if (m.solving || m.points.length !== 1 || want.points.length !== 1) return "off";
  const [got] = m.points;
  const [to] = want.points;
  if (got.i !== to.i) return "off";
  return followsSpot(linesOfState(state), to.i, got, to) ? "completed" : "off";
}
