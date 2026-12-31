import { describe, expect, it } from "vitest";
import { kindsByFirstKey, kindsByOneKey } from "./kinds.ts";

interface Shapes {
  readonly circle: { readonly circle: number };
  readonly box: { readonly box: readonly [number, number]; readonly circle?: number };
}

const AREAS: { readonly [K in keyof Shapes]: (shape: Shapes[K]) => number } = {
  box: ({ box: [w, h] }) => w * h,
  circle: ({ circle }) => circle * circle * 3,
};

const areaBy =
  (kinds: ReturnType<typeof kindsByOneKey<Shapes>>) =>
  (shape: Shapes[keyof Shapes]): number =>
    kinds.read(shape, (key, told) => AREAS[key](told));

describe("kinds told by one key", () => {
  const kinds = kindsByOneKey<Shapes>(AREAS, "a shape is told");

  it("reads an entry with its own kind's record", () => {
    expect(areaBy(kinds)({ circle: 2 })).toBe(12);
    expect(areaBy(kinds)({ box: [2, 3] })).toBe(6);
  });

  it("refuses an entry of no kind, and one of two", () => {
    expect(() => kinds.keyOf({})).toThrow("a shape is told by one key, and this by []");
    expect(() => kinds.keyOf({ circle: 1, box: [1, 1] })).toThrow(
      "a shape is told by one key, and this by [box,circle]",
    );
  });

  it("does not compile a call of one kind's record with another's entry", () => {
    kinds.read({ circle: 1 }, (key) => {
      // @ts-expect-error a circle may not be what `key` tells
      return () => AREAS[key]({ circle: 1 });
    });
  });

  it("does not compile an entry kept under a key it does not hold", () => {
    interface Astray {
      readonly circle: { readonly radius: number };
    }
    // @ts-expect-error the entry holds `radius`, and its key is `circle`
    expect(kindsByOneKey<Astray>({ circle: null }, "").keys).toEqual(["circle"]);
  });
});

describe("kinds told by the first key", () => {
  const kinds = kindsByFirstKey<Shapes>(AREAS, () => new RangeError("no shape"));

  it("takes the first of the table's keys that an entry holds", () => {
    expect(kinds.keyOf({ circle: 1, box: [2, 3] })).toBe("box");
    expect(areaBy(kinds)({ circle: 1, box: [2, 3] })).toBe(6);
  });

  it("throws the table's own error for an entry of no kind", () => {
    expect(() => kinds.keyOf({ radius: 1 })).toThrow(RangeError);
  });
});
