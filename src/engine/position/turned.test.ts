/**
 * Pieces that may be alike and that turn as they move, on the `whirling`
 * fixture: its settings, its desc, its moves, its deal and its Solve, with
 * each ruleset and with its variation off and on.
 */

import { describe, expect, it } from "vitest";
import * as whirling from "../../generated/engine/testing/fixtures/whirling/whirling.compiled.ts";
import { DESC_REPEATED } from "../contract/desc-error.ts";
import { describeParams } from "../game-id/param-label.ts";
import { paramsError } from "../game-id/params.ts";
import { click } from "../input/hint-gesture.ts";
import { hintGesture } from "../input/target-verb.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import type { PositionMove } from "./board.ts";
import { shuffled } from "./deal.ts";
import { encodePosition } from "./desc.ts";
import { type BornPosition, positionGame } from "./game.ts";

// The fixture has no planner, so this one is never asked for a hint, and its
// Solve places the finished board.
const game = positionGame("whirling", {
  ...whirling,
  play: { ...whirling.play, places: "plate", hintMarks: {} },
  planner: { toggles: "left", cell: "b", layer: "plate", relation: "none" },
  voice: () => ({}),
} as unknown as BornPosition<
  whirling.Position,
  whirling.Move,
  whirling.Dealt,
  string,
  string
>);

const open = (id: string) => {
  const [params, desc] = id.split(":");
  return game.newState(game.decodeParams(params), desc);
};
const written = (s: ReturnType<typeof open>): string =>
  encodePosition(whirling.play.id, s.board.w, { position: s.position, ...s.board });

describe("the settings of a board whose block turns", () => {
  it.each([
    ["4x4n2or", "4x4n2ro"],
    ["4x4n2m5ro", "4x4n2rom5"],
    ["4x4n2om5r", "4x4n2rom5"],
    ["4x4n2rr", "4x4n2r"],
    ["4x4n2m5m6", "4x4n2m6"],
    ["4x4n0", "4x4n2"],
    ["4x4n", "4x4n2"],
    ["4n3", "4x4n3"],
    ["4x4n2m", "4x4n2"],
    ["120x3", "120x3n2"],
  ])("are read in any order, one given again as its last: %s", (id, as) => {
    const p = game.decodeParams(id);
    for (const full of [true, false]) expect(game.encodeParams(p, full)).toBe(as);
    expect(game.decodeParams(as)).toEqual(p);
  });

  it("are refused with a character none of them reads", () => {
    for (const id of ["4x4n2x", "4x4rx", "4x4n2r5"])
      expect(() => game.decodeParams(id)).toThrow(/^The parameters /);
  });

  it("hold the block to the shorter side, and it is never 0 when typed", () => {
    const refusal = (id: string) => paramsError(game, game.decodeParams(id), false);
    expect(refusal("3x4n3")).toBeNull();
    for (const id of ["3x4n4", "4x3n4"])
      expect(refusal(id)).toBe("Block must be at most the shorter side, 3.");
    expect(refusal("4x4n1")).toBe("Block must be at least 2.");
    const item = game.paramConfig.find((i) => i.kw === "block");
    if (item?.type !== "string") throw new Error("no block field");
    const p = game.defaultParams();
    item.set(p, "0");
    expect(paramsError(game, p, true)).toBe("Block must be at least 2.");
  });

  it("name the block where it is not its default", () => {
    const named = (id: string) => describeParams(game, game.decodeParams(id));
    expect(named("4x4n2r")).toBe("Alike: 4x4");
    expect(named("4x4n3o")).toBe("Apart: 4x4, 3x3 blocks, upright");
  });

  it("are a menu board's, its variation with them", () => {
    expect(game.menu?.boards.map((p) => game.encodeParams(p, true))).toEqual([
      "3x3n2",
      "3x3n2r",
      "3x3n2o",
      "4x3n3ro",
    ]);
  });
});

describe("a list of pieces the finished board says", () => {
  it.each([
    "3x3n2:3,1,2,4,5,6,7,9,8",
    "3x3n2r:3,1,3,1,1,2,2,3,2",
    "2x2n2o:1d2d3u4l",
    "2x2n2ro:1r1u2l2d",
  ])("is read and written back, turned where its variation is on: %s", (id) => {
    expect(`${id.split(":")[0]}:${written(open(id))}`).toBe(id);
  });

  it("is turned by its letters' places, and by none with the variation off", () => {
    expect([...open("2x2n2o:1u2l3d4r").position.lean]).toEqual([0, 1, 2, 3]);
    expect([...open("2x2n2:4,3,2,1").position.lean]).toEqual([0, 0, 0, 0]);
  });

  it.each([
    ["one more than there are", "3x3n2r:3,1,3,1,1,2,2,3,3"],
    ["a piece again, where each is another", "3x3n2:3,1,3,1,1,2,2,3,2"],
  ])("is refused as repeating: %s", (_, id) => {
    expect(() => open(id)).toThrow(DESC_REPEATED);
  });

  it.each([
    ["a number past the largest", "3x3n2r:3,1,4,1,1,2,2,3,2"],
    ["a number below the least", "2x2n2:0,1,2,3"],
    ["letters, with the variation off", "2x2n2:1u2u3u4l"],
    ["commas, with it on", "2x2n2o:1,2,4,3"],
    ["a letter of no turn", "2x2n2o:1u2u3u4x"],
    ["no last letter", "2x2n2o:1u2u3l4"],
    ["too many", "2x2n2o:1u2u3l4u1u"],
  ])("is refused with %s", (_, id) => {
    expect(() => open(id)).toThrow();
  });
});

describe("a board with its variation off and on", () => {
  const left: PositionMove<whirling.Move> = { move: "left", b: 0 };
  const right: PositionMove<whirling.Move> = { move: "right", b: 0 };

  it.each([
    ["2x2n2:1,2,3,4", "2,4,1,3"],
    ["2x2n2r:1,1,2,2", "1,2,1,2"],
    ["2x2n2o:1u2u3u4u", "2l4l1l3l"],
    ["2x2n2ro:1u1u2u2u", "1l2l1l2l"],
  ])("turns its pieces only where it is on, and back: %s", (id, after) => {
    const start = open(id);
    expect(game.status(start)).toBe("solved");
    const turned = game.executeMove(start, left);
    expect(written(turned)).toBe(after);
    expect(game.status(turned)).toBe("ongoing");
    expect(game.status(game.executeMove(turned, right))).toBe("solved");
  });

  it("is finished only upright where it is on", () => {
    expect(game.status(open("2x2n2o:1u2u3u4l"))).toBe("ongoing");
  });
});

describe("a Solve that places pieces that turn and may be alike", () => {
  it.each([
    ["3x3n2:3,1,2,4,5,6,7,9,8", "1,2,3,4,5,6,7,8,9"],
    ["3x3n2r:3,1,3,1,1,2,2,3,2", "1,1,1,2,2,2,3,3,3"],
    ["2x2n2o:2d1u4l3r", "1u2u3u4u"],
    ["2x2n2ro:2d1u1l2r", "1u1u2u2u"],
  ])("puts each in its place and upright: %s", (id, finished) => {
    const start = open(id);
    const found = game.solve(start, start);
    if (!found.ok) throw new Error(found.error);
    // As a save gives it back.
    const end = game.executeMove(start, JSON.parse(JSON.stringify(found.move)));
    expect([game.status(end), end.count, written(end)]).toEqual([
      "solved",
      1,
      finished,
    ]);
  });

  it("refuses a saved one that changes how many of a piece there are", () => {
    const start = open("2x2n2ro:2d1u1l2r");
    for (const place of [
      [1, 1, 1, 2],
      [1, 2, 1, 2],
    ])
      expect(() => game.executeMove(start, { place })).toThrow(
        /^whirling: executeMove: unrecognized /,
      );
  });
});

describe("a hint's move of a block", () => {
  it.each([
    ["left", "primary"],
    ["right", "secondary"],
  ] as const)("is one click on the block, by its own button: %s", (move, button) => {
    const s = open("4x3n2:2,1,3,4,5,6,7,8,9,10,11,12");
    const ds = game.newDrawState(s, 48);
    const ui = game.newUi(s);
    const step = { move: { move, b: 5 }, explanation: "" } as Parameters<
      typeof game.hint.keepTrack
    >[1];
    // The middle of the block whose first cell is the second row's second.
    expect(hintGesture(game, s, ui, ds, step)).toEqual([
      click({ x: 24 + 2 * 48, y: 24 + 2 * 48 }, button),
    ]);
  });
});

describe("a deal of pieces that turn and may be alike", () => {
  it.each([
    "3x3n2",
    "3x3n2r",
    "3x3n2o",
    "4x3n3ro",
    "2x2n2",
    "2x2n2rom3",
  ])("is unfinished, and is read back as it was written: %s", (id) => {
    const p = game.decodeParams(id);
    for (let i = 0; i < 20; i++) {
      const { desc } = game.newDesc(p, randomNew(`whirl-${i}`));
      const s = game.newState(p, desc);
      expect(game.status(s)).toBe("ongoing");
      expect(written(s)).toBe(desc);
      expect([...s.position.lean].some((t) => t !== 0)).toBe(id.includes("o"));
    }
  });

  /** The starts of `n` deals on a 3x3 board of `times` whirls with these
   * variations on, whose shuffle `over` changes. */
  const starts = (
    n: number,
    times: number,
    variations: readonly string[],
    over: Partial<typeof whirling.start> = {},
  ) => {
    const sp = describedSpace(whirling.units, 3, 3);
    const dealt = { n: 2, alike: 0 };
    const rules = whirling.rules(sp, dealt, variations);
    const finished = whirling.finishedLayers(sp, dealt, variations);
    return Array.from({ length: n }, (_, i) =>
      shuffled(
        { ...whirling.start, ...over },
        { w: 3, h: 3, diff: 0, sizes: dealt, settings: { whirls: times } },
        finished,
        rules,
        sp,
        dealt,
        randomNew(`whirls-${i}`),
      ),
    );
  };
  /** Whether `p`'s plates are an odd permutation of the finished board's. */
  const isOdd = ({ plate }: whirling.Position): boolean => {
    let pairs = 0;
    for (let a = 0; a < plate.length; a++)
      for (let b = a + 1; b < plate.length; b++) if (plate[a] > plate[b]) pairs++;
    return pairs % 2 === 1;
  };

  it("is of either parity where no number is chosen, and of one where it is", () => {
    const parities = (times: number) =>
      new Set(starts(40, times, [], { unset: () => 6 }).map(isOdd));
    expect(parities(0)).toEqual(new Set([true, false]));
    expect(parities(6)).toEqual(new Set([false]));
  });

  it("gives `unset` the board's own sizes", () => {
    const given: unknown[] = [];
    starts(1, 0, [], {
      unset: (_sp, sizes) => {
        given.push(sizes);
        return 4;
      },
    });
    expect(given).toEqual([{ n: 2, alike: 0 }]);
  });

  it("takes no move back, turned or not", () => {
    const sp = describedSpace(whirling.units, 3, 3);
    for (const on of [[], ["upright"]]) {
      const rules = whirling.rules(sp, { n: 2, alike: 0 }, on);
      // Every two blocks of a 3x3 board share a square, so one taken back is
      // taken back at once, and a third move would leave the board a move from
      // finished. Of two it would be finished, which the deal plays again.
      for (const p of starts(60, 3, on))
        expect(rules.moves(p).some((m) => rules.finished(rules.play(p, m)))).toBe(
          false,
        );
    }
  });

  it("counts each move that only turns its pieces as one", () => {
    // Every move leaves each plate on its square, and turns the first.
    const sp = describedSpace(whirling.units, 2, 2);
    const dealt = { n: 2, alike: 0 };
    const real = whirling.rules(sp, dealt, ["upright"]);
    const spun = {
      ...real,
      play: (p: whirling.Position, m: whirling.Move) => ({
        ...p,
        lean: p.lean.map((t, c) => (c > 0 ? t : (t + (m.move === "left" ? 1 : 3)) % 4)),
      }),
    };
    const finished = whirling.finishedLayers(sp, dealt, ["upright"]);
    const ends = (whirls: number) => {
      const on = { w: 2, h: 2, diff: 0, sizes: dealt, settings: { whirls } };
      return new Set(
        Array.from({ length: 20 }, (_, i) => {
          const rng = randomNew(`spun-${i}`);
          return shuffled(whirling.start, on, finished, spun, sp, dealt, rng).lean[0];
        }),
      );
    };
    expect(ends(1)).toEqual(new Set([1, 3]));
    // Two the same way, since the other would take the first back.
    expect(ends(2)).toEqual(new Set([2]));
  });
});
