/**
 * A network of wires on the `wiring` fixture: its desc, and a start shuffled
 * from a tree the deal grows.
 */

import { describe, expect, it } from "vitest";
import * as wiring from "../../generated/engine/testing/fixtures/wiring/wiring.compiled.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { decodePosition, encodePosition } from "./desc.ts";
import { type Across, grownTree } from "./network.ts";
import { shuffledTree } from "./shuffle-deal.ts";

const id = [{ network: "wire", across: "beside", wraps: "round" }] as const;

/** `desc` on a board of this size, read and written back. */
function read(w: number, h: number, round: number, desc: string) {
  const start = decodePosition(id, { w, h, sizes: { round } }, desc);
  if (!start.ok) return null;
  const { position, dealt } = start.value;
  const written = encodePosition(id, w, { position, dealt: { round, ...dealt } });
  return { wire: [...position["wire"]], beside: dealt["beside"] as Across, written };
}

/** The cells across the right, upper, left and lower sides of cell `c`. */
const sidesOf = (board: ReturnType<typeof read>, c: number) =>
  [1, 2, 4, 8].map((k) => board?.beside[c][k]);

describe("a network in a planning game's desc", () => {
  it("is its wires, and the cell across each side but at a barrier", () => {
    const board = read(3, 2, 0, "1v23h45f");
    expect(board?.wire).toEqual([1, 2, 3, 4, 5, 15]);
    expect(board?.written).toBe("1v23h45f");
    expect([0, 1, 2, 5].map((c) => sidesOf(board, c))).toEqual([
      [-1, -1, -1, 3],
      [2, -1, -1, 4],
      [-1, -1, 1, -1],
      [-1, -1, 4, -1],
    ]);
  });

  it("meets itself round the edge where the board wraps", () => {
    const board = read(3, 2, 1, "123v45h6");
    expect(board?.written).toBe("123v45h6");
    expect([0, 1, 2].map((c) => sidesOf(board, c))).toEqual([
      [1, 3, -1, 3],
      [2, -1, 0, 4],
      [-1, 5, 1, 5],
    ]);
  });

  it.each([
    ["a barrier on the edge", "123v456"],
    ["a barrier under the last row", "12345h6"],
    ["its barriers in the other order", "1hv23456"],
    ["too few", "12345"],
    ["too many", "1234567"],
    ["no wires", "12345g"],
  ])("is refused with %s", (_, desc) => {
    expect(read(3, 2, 0, desc)).toBeNull();
  });
});

/** The start dealt on this board, its tree, and how many trees were grown. */
function dealt(
  [w, h, round, walls, turns]: readonly number[],
  seed: string,
  only = wiring.start.only,
) {
  const sp = describedSpace(wiring.units, w, h);
  let trees = 0;
  const made = shuffledTree<wiring.Move, wiring.Dealt>(
    { ...wiring.start, only },
    wiring.start.tree,
    { w, h, diff: 0, sizes: { round }, settings: { walls, turns } },
    (beside) => {
      trees++;
      return { rules: wiring.rules(sp, { beside }, []), dealt: { beside } };
    },
    sp,
    randomNew(seed),
  );
  const rules = wiring.rules(sp, { beside: made.across }, []);
  return { ...made, position: made.position as wiring.Position, rules, trees };
}

/** How many sides of twelve cells `is` holds of. */
const sides = (is: (c: number, k: number) => boolean): number =>
  Array.from({ length: 12 }, (_, c) => [1, 2, 4, 8].filter((k) => is(c, k))).flat()
    .length;

describe("a tree the deal grows", () => {
  it.each([
    [0, 0],
    [0, 0.5],
    [0, 1],
    [1, 0],
    [1, 0.5],
    [1, 1],
  ])(
    "is finished, with barriers on a share of its bare sides: round %d, walls %d",
    (round, walls) => {
      const sp = describedSpace(wiring.units, 4, 3);
      const p = { w: 4, h: 3, diff: 0, sizes: { round }, settings: { walls } };
      const { wires, across } = grownTree(wiring.start.tree, p, sp, randomNew("tree"));
      const rules = wiring.rules(sp, { beside: across }, []);
      expect(rules.finished({ wire: wires })).toBe(true);
      // A tree of twelve squares has eleven joins, an arm on each end.
      expect(sides((c, k) => (wires[c] & k) !== 0)).toBe(22);
      // Of 24 joins round the edge, or of 17 and the 14 sides of the wall,
      // those the tree leaves bare.
      const [wall, bare] = round === 1 ? [0, 13] : [14, 6];
      const barred = wall + 2 * Math.floor(walls * bare);
      expect(sides((c, k) => across[c][k] < 0)).toBe(barred);
    },
  );
});

describe("a start shuffled from a tree the deal grows", () => {
  it("is unfinished, with the tree's wires in another order", () => {
    for (const seed of ["a", "b", "c"]) {
      const { position, wires, rules } = dealt([4, 3, 0, 0.5, 0], seed);
      expect(rules.finished({ wire: wires })).toBe(true);
      expect(rules.finished(position)).toBe(false);
      expect([...position.wire].sort()).toEqual([...wires].sort());
    }
  });

  it("is as many moves away as the setting says, or as the size says at 0", () => {
    const one = dealt([4, 3, 0, 1, 1], "one");
    const back = one.rules
      .moves(one.position)
      .map((m) => one.rules.play(one.position, m).wire.join());
    expect(back).toContain(one.wires.join());

    expect(wiring.start.unset(describedSpace(wiring.units, 4, 3))).toBe(12);
    // At 0 moves every start would be its tree.
    expect(() => dealt([4, 3, 0, 1, 0], "unset")).not.toThrow();
  });

  it("grows another tree where its moves leave one finished", () => {
    // On some trees of two squares by three, the one move does nothing.
    const most = Array.from(
      { length: 40 },
      (_, i) => dealt([2, 3, 0, 0, 1], `again ${i}`, (m) => m.L < 3).trees,
    );
    expect(Math.max(...most)).toBeGreaterThan(1);
  });

  it("takes moves back where no start is unfinished without", () => {
    // Two moves that undo themselves alternate, and six of them do nothing.
    for (const turns of [6, 12]) {
      const { position, rules } = dealt([2, 2, 0, 0, turns], "stuck");
      expect(rules.finished(position)).toBe(false);
    }
  });

  it("throws where the rules do not call the tree finished", () => {
    const sp = describedSpace(wiring.units, 3, 3);
    const p = { w: 3, h: 3, diff: 0, sizes: { round: 0 } };
    const unjoined = Array.from({ length: 9 }, () => new Array<number>(9).fill(-1));
    const on = () => ({
      rules: wiring.rules(sp, { beside: unjoined }, []),
      dealt: { beside: unjoined },
    });
    expect(() =>
      shuffledTree(wiring.start, wiring.start.tree, p, on, sp, randomNew("no")),
    ).toThrow("a tree the rules do not call finished");
  });
});
