/** What the hint of a board of turned pieces (`turning-hint.ts`) supplies for
 * each step it words, over the elements `E` it marks: its terms, and the
 * elements marked by role. */

import type { StepClause } from "../hint/step-voice.ts";

export interface TurningSteps<E> {
  tileFits: {
    ring: "cell";
    terms: {
      shape: "dead end" | "straight" | "corner" | "T" | "cross";
      lock: boolean;
      across: boolean;
      upright: boolean;
      known: StepClause<TurningSteps<E>, "fitWalls" | "fitMarks" | "fitBoth", E>;
    };
    marks: Record<never, never>;
  };
  tileTrapped: {
    ring: "cell";
    terms: {
      shape: "dead end" | "straight" | "corner" | "T" | "cross";
      lock: boolean;
      across: boolean;
      upright: boolean;
      way: StepClause<
        TurningSteps<E>,
        | "lyingAcross"
        | "standingUpright"
        | "pointing"
        | "pointingOther"
        | "pointingBut",
        E
      >;
      trap: StepClause<
        TurningSteps<E>,
        | "trapThrough"
        | "trapSome"
        | "trapOrLeave"
        | "trapLeave"
        | "trapStrands"
        | "trapFace"
        | "trapJoin",
        E
      >;
    };
    marks: Record<never, never>;
  };
  tileTrappedFit: {
    ring: "cell";
    terms: {
      shape: "dead end" | "straight" | "corner" | "T" | "cross";
      lock: boolean;
      across: boolean;
      upright: boolean;
      way: StepClause<
        TurningSteps<E>,
        | "lyingAcross"
        | "standingUpright"
        | "pointing"
        | "pointingOther"
        | "pointingBut",
        E
      >;
      trap: StepClause<
        TurningSteps<E>,
        | "trapThrough"
        | "trapSome"
        | "trapOrLeave"
        | "trapLeave"
        | "trapStrands"
        | "trapFace"
        | "trapJoin",
        E
      >;
      known: StepClause<TurningSteps<E>, "fitWalls" | "fitMarks" | "fitBoth", E>;
    };
    marks: Record<never, never>;
  };
  tileFitting: {
    ring: "cell";
    terms: {
      shape: "dead end" | "straight" | "corner" | "T" | "cross";
      lock: boolean;
      across: boolean;
      upright: boolean;
      trap: StepClause<
        TurningSteps<E>,
        | "trapThrough"
        | "trapSome"
        | "trapOrLeave"
        | "trapLeave"
        | "trapStrands"
        | "trapFace"
        | "trapJoin",
        E
      >;
      known: StepClause<TurningSteps<E>, "fitWalls" | "fitMarks" | "fitBoth", E>;
    };
    marks: Record<never, never>;
  };
  crossLock: {
    ring: "cell";
    terms: Record<string, never>;
    marks: Record<never, never>;
  };
  crossNote: {
    ring: "side";
    terms: Record<string, never>;
    marks: { outline: { tile: readonly E[] } };
  };
  thenLock: {
    ring: "cell";
    terms: { shape: "dead end" | "straight" | "corner" | "T" | "cross" };
    marks: Record<never, never>;
  };
  noteFits: {
    ring: "side";
    terms: {
      shape: "dead end" | "straight" | "corner" | "T" | "cross";
      wire: boolean;
      d: number;
      known: StepClause<TurningSteps<E>, "fitWalls" | "fitMarks" | "fitBoth", E>;
    };
    marks: { outline: { tile: readonly E[] } };
  };
  noteTrapped: {
    ring: "side";
    terms: {
      shape: "dead end" | "straight" | "corner" | "T" | "cross";
      wire: boolean;
      d: number;
      way: StepClause<
        TurningSteps<E>,
        | "lyingAcross"
        | "standingUpright"
        | "pointing"
        | "pointingOther"
        | "pointingBut",
        E
      >;
      trap: StepClause<
        TurningSteps<E>,
        | "trapThrough"
        | "trapSome"
        | "trapOrLeave"
        | "trapLeave"
        | "trapStrands"
        | "trapFace"
        | "trapJoin",
        E
      >;
    };
    marks: { outline: { tile: readonly E[] } };
  };
  noteTrappedFit: {
    ring: "side";
    terms: {
      shape: "dead end" | "straight" | "corner" | "T" | "cross";
      wire: boolean;
      d: number;
      way: StepClause<
        TurningSteps<E>,
        | "lyingAcross"
        | "standingUpright"
        | "pointing"
        | "pointingOther"
        | "pointingBut",
        E
      >;
      trap: StepClause<
        TurningSteps<E>,
        | "trapThrough"
        | "trapSome"
        | "trapOrLeave"
        | "trapLeave"
        | "trapStrands"
        | "trapFace"
        | "trapJoin",
        E
      >;
      known: StepClause<TurningSteps<E>, "fitWalls" | "fitMarks" | "fitBoth", E>;
    };
    marks: { outline: { tile: readonly E[] } };
  };
  noteFitting: {
    ring: "side";
    terms: {
      shape: "dead end" | "straight" | "corner" | "T" | "cross";
      wire: boolean;
      d: number;
      trap: StepClause<
        TurningSteps<E>,
        | "trapThrough"
        | "trapSome"
        | "trapOrLeave"
        | "trapLeave"
        | "trapStrands"
        | "trapFace"
        | "trapJoin",
        E
      >;
      known: StepClause<TurningSteps<E>, "fitWalls" | "fitMarks" | "fitBoth", E>;
    };
    marks: { outline: { tile: readonly E[] } };
  };
  fitWalls: {
    ring: "cell";
    terms: { walls: number; it: boolean };
    marks: Record<never, never>;
  };
  fitMarks: {
    ring: "cell";
    terms: { it: boolean };
    marks: { outline: { note: readonly E[]; lock: readonly E[] } };
  };
  fitBoth: {
    ring: "cell";
    terms: { walls: number; it: boolean };
    marks: { outline: { note: readonly E[]; lock: readonly E[] } };
  };
  fitIt: { ring: "cell"; terms: Record<string, never>; marks: Record<never, never> };
  lyingAcross: {
    ring: "cell";
    terms: Record<string, never>;
    marks: Record<never, never>;
  };
  standingUpright: {
    ring: "cell";
    terms: Record<string, never>;
    marks: Record<never, never>;
  };
  pointing: {
    ring: "cell";
    terms: { dirs: readonly number[] };
    marks: Record<never, never>;
  };
  pointingOther: {
    ring: "cell";
    terms: Record<string, never>;
    marks: Record<never, never>;
  };
  pointingBut: { ring: "cell"; terms: { d: number }; marks: Record<never, never> };
  trapThrough: {
    ring: "cell";
    terms: {
      verb: "close a loop through or seal off" | "close a loop through" | "seal off";
      n: number;
      wrap: boolean;
    };
    marks: { stripes: { cell: readonly E[] } };
  };
  trapSome: {
    ring: "cell";
    terms: {
      verb: "close a loop through or seal off" | "close a loop through" | "seal off";
      n: number;
      wrap: boolean;
    };
    marks: { stripes: { cell: readonly E[] } };
  };
  trapOrLeave: {
    ring: "cell";
    terms: {
      verb: "close a loop through or seal off" | "close a loop through" | "seal off";
      n: number;
      wrap: boolean;
      left: number;
    };
    marks: { stripes: { cell: readonly E[] }; outline: { left: readonly E[] } };
  };
  trapLeave: {
    ring: "cell";
    terms: { n: number; left: number };
    marks: { stripes: { cell: readonly E[] }; outline: { left: readonly E[] } };
  };
  trapStrands: {
    ring: "cell";
    terms: {
      stranded: "dead end" | "straight" | "corner" | "T" | "cross";
      other: boolean;
      edge: boolean;
      several: boolean;
      n: number;
      known: StepClause<
        TurningSteps<E>,
        "fitIt" | "fitWalls" | "fitMarks" | "fitBoth",
        E
      >;
    };
    marks: { stripes: { cell: readonly E[] }; outline: { square: readonly E[] } };
  };
  trapFace: {
    ring: "cell";
    terms: { wrap: boolean };
    marks: { stripes: { cell: readonly E[] } };
  };
  trapJoin: {
    ring: "cell";
    terms: { wrap: boolean; all: number };
    marks: { stripes: { cell: readonly E[] } };
  };
}
