import { describe, expect, it } from "vitest";
import { entryOf } from "./entry-of.ts";

describe("entryOf", () => {
  const table = { wall: 1, line: 2 };

  it("gives what the table holds under a name", () => {
    expect(entryOf(table, "line")).toBe(2);
  });

  it("gives nothing for a name that is no key of its own", () => {
    expect(entryOf(table, "door")).toBeNull();
    expect(entryOf(table, "toString")).toBeNull();
  });
});
