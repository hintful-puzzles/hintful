import { describe, expect, it } from "vitest";
import { CallLog } from "./call-log.ts";

const log = (...names: string[]): CallLog => {
  const l = new CallLog();
  for (const n of names) l.drawRect({ x: n.charCodeAt(0), y: 0, w: 1, h: 1 }, 0);
  return l;
};

describe("the calls another log does not make", () => {
  // Two rings that each hold the same line, as Untangle's are.
  it("are, of calls alike, the ones out of step with it", () => {
    const both = log("p", "line", "s", "line");
    expect(both.notIn(log("s", "line"))).toEqual([0, 1]);
    expect(both.notIn(log("p", "line"))).toEqual([2, 3]);
  });

  it("are counted with their repeats, and none is taken for another's", () => {
    expect(log("a", "a", "b").notIn(log("a", "b"))).toEqual([1]);
    // A call only the other makes puts no later one out of step.
    expect(log("a", "b", "c").notIn(log("x", "a", "c"))).toEqual([1]);
    expect(log("a", "b").notIn(log("b", "a"))).toEqual([]);
  });
});
