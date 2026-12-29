/**
 * The hint of a board of lamps (`play.lamps`): the line that solves it
 * (`plan.ts`), a step at a time, in the words of `play.lamps.says`. Each step is
 * forced: a lamp's last wire, or what two lamps that want a switch opposite ways make.
 */

import type { HintStep, MoveVerdict } from "../../contract/game.ts";
import { narratedStep } from "../../contract/game.ts";
import { CELL, type MarkKind } from "../../contract/hint-words.ts";
import type { Point } from "../../contract/types.ts";
import { verdictOf } from "../../hint/move-judge.ts";
import { type Clauses, statedSentence } from "../../hint/stated.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { FillGame } from "../game.ts";
import type { FillHint } from "../hint.ts";
import type { FillMove } from "../notes.ts";
import {
  isDead,
  type Lamp,
  onlyWanted,
  rootOf,
  switchOf,
  UP,
  wayOf,
  wireOf,
} from "./lamps.ts";
import { type LampsStep, lineFrom, taken } from "./plan.ts";
import { dealtLamps, lampsOf, tiesOf } from "./state.ts";

/** What a board of lamps says in its hint, by the step. A note is said by what it
 * is for, since a player has many pairs to choose from. */
export interface LampsSays {
  /** A lamp's last wire. */
  readonly settle: Clauses;
  /** Two lamps that tie their switches. */
  readonly tie: Clauses;
  /** Two lamps with one other wire, the same: it settles a switch. */
  readonly shared: Clauses;
  /** Two lamps, all of whose other wires one of them has: it gets shorter. */
  readonly cut: Clauses;
  /** Two lamps whose note a later step combines with one on the board. */
  readonly onward: Clauses;
  /** Any other two. */
  readonly note: Clauses;
}

const RUNGS = [
  "settle",
  "tie",
  "shared",
  "cut",
  "onward",
  "note",
] as const satisfies readonly (keyof LampsSays)[];

/** A lamp, by its number, and a side of a switch, by its wire's, as marks. */
export const LAMP: MarkKind<Point> = { name: "lamp", key: ({ x }) => String(x) };
export const SIDE_OF: MarkKind<Point> = { name: "side", key: ({ x }) => String(x) };

const point = (x: number): Point => ({ x, y: 0 });

const COMMON = {
  kind: CELL,
  kinds: { switch: CELL, lamp: LAMP, side: SIDE_OF },
  at: point,
  ring: [],
};
const BARE = { area: [], targets: [], marks: [] };

type NoteStep = Extract<LampsStep, { readonly does: "note" }>;

interface Reason {
  readonly rung: "shared" | "cut" | "onward" | "note";
  /** The lamp that shows it: the one the note cuts short, or the one it is
   * combined with, `soon` where the very next step does it. */
  readonly by: readonly number[];
  readonly soon: boolean;
}

/** What the note of `step` is for, `after` being the steps that follow it. */
function reasonOf(
  lamps: readonly Lamp[],
  values: ArrayLike<number>,
  step: NoteStep,
  after: readonly LampsStep[],
): Reason {
  const left = (lamp: Lamp): Lamp => lamp.filter((s) => !isDead(values, s));
  const makes = left(step.makes);
  if (makes.length === 1) return { rung: "shared", by: [], soon: false };
  const cut = step.pair.find((i) => makes.every((s) => lamps[i].includes(s)));
  if (cut !== undefined) return { rung: "cut", by: [cut], soon: false };
  // The note is the lamp after the last. The first step to use it may join it to a
  // note not made yet, which no mark can show.
  const note = lamps.length;
  const used = after.findIndex((s) => s.does === "note" && s.pair.includes(note));
  const use = used < 0 ? null : (after[used] as NoteStep);
  const by = (use?.pair ?? []).filter((i) => i < note);
  return { rung: by.length > 0 ? "onward" : "note", by, soon: used === 0 };
}

interface Shown {
  readonly says: LampsSays;
  readonly way: (value: number) => string;
}

/** `step`, of two lamps, in the words of `rung`: the two ringed, and `switches` and
 * `lamps` outlined. */
function pairShown(
  { says, way }: Shown,
  { pair }: { readonly pair: readonly [number, number] },
  rung: Exclude<keyof LampsSays, "settle">,
  outline: { readonly switch: readonly number[]; readonly lamp: readonly number[] },
  terms: Readonly<Record<string, unknown>> = {},
): HintStep<FillMove, FillHint, string> {
  const words = statedSentence(says[rung], {
    ...COMMON,
    value: way,
    marks: {
      ring: { lamp: pair.map(point) },
      outline: { switch: outline.switch.map(point), lamp: outline.lamp.map(point) },
    },
    terms,
  });
  return narratedStep({ move: { combine: pair }, rung, words, highlights: BARE });
}

/** `step` in the words of `says`, on a board of `lamps` with its switches at
 * `values`, `after` being the steps that follow it. */
function stepShown(
  shown: Shown,
  lamps: readonly Lamp[],
  values: ArrayLike<number>,
  step: LampsStep,
  after: readonly LampsStep[],
): HintStep<FillMove, FillHint, string> {
  if (step.does === "tie") {
    const { kept, gone } = step.tie;
    const on = { switch: [kept, gone].map(switchOf), lamp: [] };
    return pairShown(shown, step, "tie", on, { alike: wayOf(kept) === wayOf(gone) });
  }
  if (step.does === "note") {
    const { rung, by, soon } = reasonOf(lamps, values, step, after);
    return pairShown(shown, step, rung, { switch: [step.over], lamp: by }, { soon });
  }
  const words = statedSentence(shown.says.settle, {
    ...COMMON,
    value: shown.way,
    marks: {
      ring: { side: [point(step.wire)] },
      outline: { lamp: [point(step.lamp)] },
    },
    terms: { way: wayOf(step.wire) },
  });
  const set = step.live.flatMap((s) => [switchOf(s), wayOf(s)]);
  return narratedStep({ move: { set }, rung: "settle", words, highlights: BARE });
}

const same = (a: readonly number[] = [], b: readonly number[] = []): boolean =>
  a.length === b.length && a.every((x) => b.includes(x));

/** What Check & save says of the last move, handed right switches: one that some
 * lamp's last wire set is forced, and so is one that no unlit lamp wants the
 * other way, since the board has one answer. Another takes a note first. A note alone
 * is never wrong, so it is not judged. */
const judgeMove =
  (module: FillModule) =>
  (before: FillBoard, after: FillBoard): MoveVerdict | null => {
    // A tied switch goes with the one it is read as, which the lamps name.
    const ties = tiesOf(before);
    const set = [...after.values.keys()].filter(
      (x) =>
        after.values[x] !== 0 &&
        after.values[x] !== before.values[x] &&
        switchOf(rootOf(ties, wireOf(x, UP))) === x,
    );
    if (set.length === 0) return null;
    const lastWire = (x: number): boolean =>
      lampsOf(module, before).some((lamp) => {
        const last = wireOf(x, after.values[x]);
        return (
          lamp.includes(last) &&
          lamp.every((s) => s === last || isDead(before.values, s))
        );
      });
    if (set.every(lastWire))
      return verdictOf({ kind: "direct", techniques: ["a lamp's last wire"] });
    // The notes say nothing the dealt lamps do not, so those alone decide.
    const dealt = lampsOf(module, before).slice(0, dealtLamps(module, before).length);
    return verdictOf(
      set.every((x) => onlyWanted(before.values, dealt, wireOf(x, after.values[x])))
        ? { kind: "direct", techniques: ["no unlit lamp wants it the other way"] }
        : { kind: "chained", technique: null },
    );
  };

export function lampsHint(
  module: FillModule,
  says: LampsSays,
  way: (value: number) => string,
): Omit<NonNullable<FillGame["hint"]>, "marks" | "play"> {
  return {
    rungs: RUNGS,
    judgeMove: judgeMove(module),
    plan(b: FillBoard) {
      let lamps = lampsOf(module, b);
      const values = Array.from(b.values);
      const line = lineFrom(lamps, values, tiesOf(b));
      const steps = line.map((step, k) => {
        const shown = stepShown({ says, way }, lamps, values, step, line.slice(k + 1));
        lamps = taken(lamps, values, step);
        return shown;
      });
      return { ok: true, steps };
    },
    keepTrack(made, step) {
      if ("type" in made || "type" in step.move) return "off";
      const asked = step.move;
      const kept =
        asked.combine === undefined
          ? JSON.stringify(made.set) === JSON.stringify(asked.set)
          : same(made.combine, asked.combine);
      return kept ? "completed" : "off";
    },
  };
}
