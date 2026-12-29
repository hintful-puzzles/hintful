/**
 * The hint of a board of lamps (`play.lamps`): the line that solves it
 * (`plan.ts`), a step at a time, in the words of `play.lamps.says`. Each step is
 * forced: a lamp's last wire, or two lamps that want one switch opposite ways.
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
import { isDead, type Lamp, onlyWanted, switchOf, wayOf, wireOf } from "./lamps.ts";
import { type LampsStep, lineFrom } from "./plan.ts";
import { dealtLamps, lampsOf } from "./state.ts";

/** What a board of lamps says in its hint, by the step. */
export interface LampsSays {
  /** A lamp's last wire. */
  readonly settle: Clauses;
  /** Two lamps joined. */
  readonly note: Clauses;
}

const RUNGS = ["settle", "note"] as const satisfies readonly (keyof LampsSays)[];

/** A lamp, by its number, and a side of a switch, by its wire's, as marks. */
export const LAMP: MarkKind<Point> = { name: "lamp", key: ({ x }) => String(x) };
export const SIDE_OF: MarkKind<Point> = { name: "side", key: ({ x }) => String(x) };

const point = (x: number): Point => ({ x, y: 0 });

/** `step` in the words of `says`, on a board of `lamps` with its switches at
 * `values`. */
function stepShown(
  says: LampsSays,
  way: (value: number) => string,
  values: ArrayLike<number>,
  step: LampsStep,
): HintStep<FillMove, FillHint, string> {
  const common = {
    kind: CELL,
    kinds: { switch: CELL, lamp: LAMP, side: SIDE_OF },
    at: point,
    ring: [],
    value: way,
  };
  const highlights = { area: [], targets: [], marks: [] };
  if (step.does === "settle") {
    const [x, v] = [switchOf(step.wire), wayOf(step.wire)];
    const words = statedSentence(says.settle, {
      ...common,
      marks: {
        ring: { side: [point(step.wire)] },
        outline: { lamp: [point(step.lamp)] },
      },
      terms: { way: v },
    });
    return narratedStep({ move: { set: [x, v] }, rung: "settle", words, highlights });
  }
  const left = step.makes.filter((s) => !isDead(values, s));
  const words = statedSentence(says.note, {
    ...common,
    marks: {
      ring: { lamp: step.pair.map(point) },
      outline: { switch: [point(step.over)] },
    },
    terms: { lone: left.length === 1 },
  });
  return narratedStep({
    move: { combine: step.pair },
    rung: "note",
    words,
    highlights,
  });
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
    const set = [...after.values.keys()].filter(
      (x) => after.values[x] !== 0 && after.values[x] !== before.values[x],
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
    const dealt = dealtLamps(module, before);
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
      const lamps: readonly Lamp[] = lampsOf(module, b);
      const values = Array.from(b.values);
      const steps = lineFrom(lamps, values).map((step) => {
        const shown = stepShown(says, way, values, step);
        if (step.does === "settle") values[switchOf(step.wire)] = wayOf(step.wire);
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
