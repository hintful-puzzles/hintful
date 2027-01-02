/**
 * The order a plan gives its steps in (`arranged`), on steps made for it: each
 * makes one fact, numbered as the step is, and `readers` says which steps read
 * it.
 */
import { describe, expect, it } from "vitest";
import { type Arranging, arranged } from "./arranging.ts";

const step = (at: number, more: Partial<Arranging> = {}): Arranging => ({
  ...{ needs: [], facts: [at], leaves: [at], rank: 0, silent: false },
  ...more,
});

describe("the order a plan gives its steps in", () => {
  it("gives the whole of one run of steps before another it does not meet", () => {
    // 0, 2, 4 follow on from each other, and so do 1, 3, 5.
    const steps = [0, 1, 2, 3, 4, 5].map((i) =>
      step(i, { needs: i < 2 ? [] : [i - 2] }),
    );
    expect(arranged(steps, [[2], [3], [4], [5], [], []])).toEqual([0, 2, 4, 1, 3, 5]);
  });

  it("gives a step after what it needs, though that leaves the ground at hand", () => {
    const steps = [step(0), step(1, { needs: [0] }), step(2, { needs: [1] })];
    expect(arranged(steps, [[2], [], []])).toEqual([0, 1, 2]);
  });

  it("sees past the next step", () => {
    // Both 1 and 2 follow on from 0. Only after 2 does 1 lead on to 3, so
    // taking 1 first, as it comes, costs a jump.
    const steps = [step(0), step(1), step(2), step(3, { needs: [2] })];
    expect(arranged(steps, [[1, 2], [3], [1], []])).toEqual([0, 2, 1, 3]);
  });

  it("puts no harder step before an easier one that could be given then", () => {
    // 2 follows on from 0, so 1 goes before them both and not between.
    const steps = [step(0), step(1), step(2, { rank: 1 })];
    expect(arranged(steps, [[2], [], []])).toEqual([1, 0, 2]);
  });

  it("passes over a step whose facts others have left already", () => {
    const steps = [step(0, { leaves: [0, 1] }), step(1), step(2)];
    expect(arranged(steps, [[2], [], []])).toEqual([0, 2]);
  });

  it("counts a fact for the first step that leaves it", () => {
    // 0 and 1 both leave fact 1, which 2 reads: after 0, 1 writes nothing 2
    // reads, so 2 comes straight after 0.
    const steps = [step(0, { leaves: [0, 3] }), step(1, { leaves: [1, 3] }), step(2)];
    expect(arranged(steps, [[], [], [], [2]])).toEqual([0, 2, 1]);
  });

  it("makes a step the player is not shown as soon as it can be", () => {
    // So 3, which needs it, can follow straight on from 0.
    const silent = step(2, { silent: true });
    const steps = [step(0), step(1), silent, step(3, { needs: [2] })];
    expect(arranged(steps, [[3], [], [], []])).toEqual([2, 0, 3, 1]);
  });

  it("keeps the order given where none is better", () => {
    expect(arranged([step(0), step(1), step(2)], [[], [], []])).toEqual([0, 1, 2]);
  });
});
