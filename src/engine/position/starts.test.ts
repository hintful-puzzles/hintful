/**
 * Which kind of start each compiled planning game's deal gets. The population
 * is every compiled module that exports a `start`, games and fixtures alike.
 */

import { describe, expect, it } from "vitest";
import { startKinds } from "./starts.ts";

const modules = import.meta.glob<object>("../../generated/**/*.compiled.ts", {
  eager: true,
  import: "start",
});
const starts = Object.entries(modules).filter(([, start]) => start !== undefined);

describe("the start a description deals", () => {
  it("is one, in every compiled module, so the registry's order decides nothing", () => {
    for (const [path, start] of starts)
      expect(() => startKinds.keyOf(start), path).not.toThrow();
  });

  it("reaches every registered start from some compiled module", () => {
    const reached = new Set(starts.map(([, start]) => startKinds.keyOf(start)));
    expect([...reached].sort()).toEqual([...startKinds.keys].sort());
  });

  it("is refused where a start is told by no key, or by two", () => {
    expect(() => startKinds.keyOf({})).toThrow(/told by one key/);
    expect(() => startKinds.keyOf({ tubes: "a", split: "b" })).toThrow(
      /told by one key/,
    );
  });
});
