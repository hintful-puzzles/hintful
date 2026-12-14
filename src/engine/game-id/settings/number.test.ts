/** A number that bounds the balls a board has by another setting's value. */

import { describe, expect, it } from "vitest";
import { type NumberSetting, noBoardAt, number, numberRefusal } from "./number.ts";
import { type BoardParams, gridSize, type SettingContext } from "./setting.ts";

const size = (id: string, name: string, extra: Partial<NumberSetting> = {}) =>
  ({
    kind: "number",
    id,
    name,
    letter: id[0],
    gives: "size",
    min: 1,
    default: 2,
    ...extra,
  }) as NumberSetting;

const colors = size("colors", "Colors", {
  crowded: { with: "spare", by: "capacity", what: "balls", most: { 1: 48, 3: 30 } },
});
const cx: SettingContext = {
  deal: { settings: [colors, size("capacity", "Capacity"), size("spare", "Spare")] },
  tiers: [],
  usual: () => 1,
  size: gridSize,
};
const board = (c: number, capacity: number, spare: number): BoardParams => ({
  w: c + spare,
  h: capacity,
  diff: 0,
  sizes: { colors: c, capacity, spare },
});
const refused = (b: BoardParams, full = true) => numberRefusal(colors, b, full, cx);

describe("a bound on the count of a board, by another setting", () => {
  it("refuses a full board one ball past it, in words that name the setting", () => {
    expect(refused(board(10, 5, 1))).toBe(
      "With spare at 1, a board can have at most 48 balls.",
    );
    expect(refused(board(8, 6, 1))).toBeNull();
    expect(refused(board(7, 7, 1))).not.toBeNull();
    expect(refused(board(9, 6, 1))).not.toBeNull();
    expect(refused(board(7, 5, 3))).toBe(
      "With spare at 3, a board can have at most 30 balls.",
    );
    expect(refused(board(6, 5, 3))).toBeNull();
  });

  it("holds no bound where the other setting's value is not named", () => {
    expect(refused(board(10, 9, 2))).toBeNull();
  });

  it("holds a full ID alone to it", () => {
    expect(refused(board(10, 5, 1), false)).toBeNull();
  });
});

describe("a tier's least, refused in words for the board", () => {
  const large = size("large", "Large numbers", {
    letter: "l",
    min: 0,
    words: "{n} large",
    tiers: [{ tier: 1, min: 2 }],
  });
  const on = (sizeOf: SettingContext["size"]) =>
    numberRefusal(large, { w: 6, h: 1, diff: 1, sizes: { large: 1 } }, true, {
      ...cx,
      deal: { settings: [large] },
      tiers: ["Easy", "Hard"],
      size: sizeOf,
    });

  it("names a grid by its sides, and a list of fixed length by nothing", () => {
    expect(on(gridSize)).toBe("No 6x1 puzzle with 1 large is Hard.");
    expect(on(() => "")).toBe("No puzzle with 1 large is Hard.");
  });
});

describe("a number in a board's name", () => {
  const large = (unsaid?: NumberSetting["unsaid"]) =>
    ({
      kind: "number",
      id: "large",
      name: "Large numbers",
      letter: "l",
      min: 0,
      max: 4,
      default: 1,
      words: "{n} large",
      ...(unsaid === undefined ? {} : { unsaid }),
    }) as NumberSetting;
  const named = (s: NumberSetting, n: number) =>
    number
      .items(s, cx)[0]
      ?.label?.words?.({ w: 6, h: 1, diff: 0, settings: { large: n } });

  it("leaves a setting out at its usual value, and says it at every value where never", () => {
    expect(named(large(), 1)).toBeNull();
    expect(named(large(), 2)).toBe("2 large");
    expect(named(large("never"), 1)).toBe("1 large");
    expect(named(large("never"), 2)).toBe("2 large");
  });
});

describe("a region size, as upstream palisade.c reads and bounds it", () => {
  const k = size("k", "Region size", {
    letter: "n",
    default: 5,
    words: "regions of size {n}",
    absent: "w",
    under: "area",
  });
  const kcx: SettingContext = { ...cx, deal: { settings: [k] } };
  const at = (w: number, h: number, n: number): BoardParams => ({
    w,
    h,
    diff: 0,
    sizes: { k: n },
  });

  it("reads an ID that leaves it out as the board's width", () => {
    const [segment] = number.segments(k, [], kcx).here;
    const p = at(7, 9, 0);
    expect(segment?.decode("", 0, p)).toBe(0);
    expect(p.sizes?.["k"]).toBe(7);
    const q = at(7, 9, 0);
    segment?.decode("n3", 0, q);
    expect(q.sizes?.["k"]).toBe(3);
  });

  it("refuses the board's own squares, and takes one fewer", () => {
    expect(numberRefusal(k, at(4, 4, 16), false, kcx)).toBe(
      "Region size must be less than the number of squares, 16.",
    );
    expect(numberRefusal(k, at(4, 4, 8), false, kcx)).toBeNull();
  });

  it("says a board of sizes with none at it in the size's words", () => {
    expect(noBoardAt(k, at(4, 4, 2), kcx)).toBe("No 4x4 puzzle has regions of size 2.");
  });
});

describe("a count that leaves squares spare", () => {
  const mines = size("mines", "Mines", { spare: 9 });
  const of = (n: number) =>
    numberRefusal(mines, { w: 4, h: 4, diff: 0, sizes: { mines: n } }, true, cx);

  it("refuses one past the squares less the spare ones", () => {
    expect(of(7)).toBeNull();
    expect(of(8)).toBe("There must be at least 9 more squares than mines.");
  });
});
