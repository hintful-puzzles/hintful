/**
 * Which planner each compiled planning game gets. The population is every
 * compiled module that exports a `planner`, games and fixtures alike.
 */

import { describe, expect, it } from "vitest";
import { describedSpace } from "../../solve/describe-runtime.ts";
import { PLANNER_FACTS } from "../planners.ts";
import { plannerKinds, sorterBy } from "./registry.ts";

const modules = import.meta.glob<object>("../../../generated/**/*.compiled.ts", {
  eager: true,
  import: "planner",
});
const planners = Object.entries(modules).filter(([, how]) => how !== undefined);

describe("the planner a description names", () => {
  it("is one, in every compiled module, so the registry's order decides nothing", () => {
    for (const [path, how] of planners)
      expect(() => plannerKinds.keyOf(how), path).not.toThrow();
  });

  it("reaches every registered planner from some compiled module", () => {
    const reached = new Set(planners.map(([, how]) => plannerKinds.keyOf(how)));
    expect([...reached].sort()).toEqual(Object.keys(PLANNER_FACTS).sort());
  });

  it("is refused where a move is named by no key, or by two", () => {
    expect(() => plannerKinds.keyOf({})).toThrow(/named by one key/);
    expect(() => plannerKinds.keyOf({ tours: "a", folds: "b" })).toThrow(
      /named by one key/,
    );
  });
});

describe("whether a start can be sorted", () => {
  it("is refused by a planner that cannot say, and not taken for yes", () => {
    const cx = { sp: describedSpace([], 2, 2), rules: {} as never, views: null };
    expect(() => sorterBy({ toggles: "press" } as never, cx)).toThrow(
      /toggles cannot say what can be sorted/,
    );
  });
});
