/**
 * Which firings of a walk a plan keeps (`servedPlan`), on a row of squares and
 * techniques made for it: what builds the answer, and the notes it cannot be
 * made without.
 */
import { describe, expect, it } from "vitest";
import { CellMarks } from "../solve/cell-marks.ts";
import { describedSpace, PLACE, STRIKE } from "../solve/describe-runtime.ts";
import type { Firing } from "../solve/ladder-runtime.ts";
import { type Along, firingMaking } from "../solve/ladder-walk.ts";
import { type Replayable, servedPlan, type WalkedFiring } from "./serving.ts";

type Fact = readonly [kind: number, at: number, value: number];

/** A firing that makes `facts` once the marks pass `when`. */
const firing = (
  id: string,
  facts: readonly Fact[],
  when: (m: CellMarks) => boolean = () => true,
): Replayable => {
  const made = { facts: facts.flat(), reasons: facts.map(() => ({})) };
  return {
    ...made,
    entry: { id, run: { firings: (m) => (when(m) ? [made as Firing] : []) } },
  };
};
const builds = (f: Replayable): WalkedFiring<Replayable> => ({
  firing: f,
  is: "builds",
});
const note = (f: Replayable): WalkedFiring<Replayable> => ({ firing: f, is: "note" });

const fresh = (): CellMarks => {
  const grid = new Uint8Array(6);
  const m = new CellMarks(describedSpace([], 6, 1), 0b110, grid);
  m.seed(grid);
  return m;
};

/** The techniques of the plan `ladder` gives: walked in its order, each once
 * the marks offer it. `reads` ties nothing unless stated. */
const planOf = (
  ladder: readonly WalkedFiring<Replayable>[],
  reads: (of: Replayable) => (kind: number, at: number) => boolean = () => () => false,
): { ids: string[]; walks: number } => {
  let walks = 0;
  const { taken } = servedPlan(
    (along?: Along<Replayable>) => {
      walks++;
      const m = fresh();
      const out: WalkedFiring<Replayable>[] = [];
      const found = (f: Replayable) => ladder.filter((w) => w.firing === f);
      for (const w of along?.flatMap(found) ?? ladder) {
        const made = firingMaking(m, w.firing);
        if (made === null || made === "held") continue;
        m.applyFacts(made.facts, (i) => made.reasons[i / 3]);
        out.push(w);
      }
      return { taken: out };
    },
    { fresh, reads, rank: () => 0 },
  );
  return { ids: taken.map((w) => w.firing.entry.id), walks };
};

const struck = (at: number) => (m: CellMarks) => !m.has(at, 2);

const noteA = note(firing("noteA", [[STRIKE, 0, 2]]));
const noteB = note(firing("noteB", [[STRIKE, 1, 2]]));
const noteC = note(firing("noteC", [[STRIKE, 2, 2]], struck(1)));

describe("the firings a plan keeps", () => {
  it("drops a note no later firing needs", () => {
    const free = builds(firing("free", [[PLACE, 5, 1]]));
    expect(planOf([noteA, noteB, free]).ids).toEqual(["free"]);
  });

  it("keeps the notes an answer rests on, one behind another, and no other", () => {
    const rests = builds(firing("rests", [[PLACE, 5, 1]], struck(2)));
    expect(planOf([noteA, noteB, noteC, rests]).ids).toEqual([
      "noteB",
      "noteC",
      "rests",
    ]);
  });

  it("finds what a firing needs by replay, whatever it is said to read", () => {
    const rests = builds(firing("rests", [[PLACE, 5, 1]], struck(2)));
    const wrong = () => (_: number, at: number) => at === 0;
    expect(planOf([noteA, noteB, noteC, rests], wrong).ids).toEqual([
      "noteB",
      "noteC",
      "rests",
    ]);
  });

  it("ends at the last step that builds the answer", () => {
    const free = builds(firing("free", [[PLACE, 5, 1]]));
    expect(planOf([free, noteA]).ids).toEqual(["free"]);
  });

  it("gives every note where nothing builds the answer", () => {
    expect(planOf([noteA, noteB, noteC]).ids).toEqual(["noteA", "noteB", "noteC"]);
  });

  it("walks once where every step serves", () => {
    const first = builds(firing("first", [[PLACE, 4, 1]]));
    const free = builds(firing("free", [[PLACE, 5, 1]]));
    expect(planOf([first, free])).toEqual({ ids: ["first", "free"], walks: 1 });
  });
});
