import { describe, expect, it } from "vitest";
import { isList, isRecord } from "./shapes.ts";

describe("isRecord", () => {
  it("takes an object of fields, and neither a list nor null", () => {
    expect([{}, { a: 1 }].every(isRecord)).toBe(true);
    expect([null, undefined, [], [1], "a", 1].some(isRecord)).toBe(false);
  });
});

describe("isList", () => {
  it("parts a readonly list from a map in the type", () => {
    const count = (of: readonly number[] | Readonly<Record<string, number>>): number =>
      isList(of) ? of.length : Object.values(of).length;
    expect(count([4, 5])).toBe(2);
    expect(count({ a: 4 })).toBe(1);
  });
});
