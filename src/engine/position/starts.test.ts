/**
 * Which kind of start each compiled planning game's deal gets. The population
 * is every compiled module that exports a `start`, games and fixtures alike.
 */

import { describe, expect, it } from "vitest";
import { START_KEYS, startKey } from "./starts.ts";

const modules = import.meta.glob<object>("../../generated/**/*.compiled.ts", {
  eager: true,
  import: "start",
});
const starts = Object.entries(modules).filter(([, start]) => start !== undefined);

describe("the start a description deals", () => {
  it("is one, in every compiled module, so the registry's order decides nothing", () => {
    for (const [path, start] of starts)
      expect(() => startKey(start), path).not.toThrow();
  });

  it("reaches every registered start from some compiled module", () => {
    const reached = new Set(starts.map(([, start]) => startKey(start)));
    expect([...reached].sort()).toEqual([...START_KEYS].sort());
  });

  it("is refused where a start is told by no key, or by two", () => {
    expect(() => startKey({})).toThrow(/told by one key/);
    expect(() => startKey({ tubes: "a", split: "b" })).toThrow(/told by one key/);
  });
});
