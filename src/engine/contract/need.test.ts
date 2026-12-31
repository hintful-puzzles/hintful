import { describe, expect, it } from "vitest";
import { need, needAt } from "./need.ts";

describe("need", () => {
  it("gives a value that is there, one that reads as false included", () => {
    expect([need(0, "a"), need("", "a"), need(false, "a")]).toEqual([0, "", false]);
  });

  it.each([null, undefined])("names what is missing for %s", (absent) => {
    expect(() => need(absent, "play primary")).toThrow("missing: play primary");
  });
});

describe("needAt", () => {
  it("gives what the map holds", () => {
    expect(needAt(new Map([["a", 0]]), "a", "the count")).toBe(0);
  });

  it("names the key it found nothing at", () => {
    const map = new Map([["a", 1]]);
    expect(() => needAt(map, "b", "the count")).toThrow("missing: the count at b");
  });

  it("throws the same where there is no map", () => {
    expect(() => needAt(null, "b", "the count")).toThrow("missing: the count at b");
  });
});
