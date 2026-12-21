/** The search over boards of hooked ropes: its lines clear the board, its
 * positions are told apart only by what a rule reads, and its budget. */

import { describe, expect, it } from "vitest";
import {
  contactsAfter,
  type Hook,
  type HookedBoard,
  laidEnd,
  moveEnd,
  type Rope,
} from "./hooked-ropes.ts";
import {
  cleared,
  clearing,
  endMoves,
  isTakeOut,
  played,
  positionKey,
  type SearchWork,
  ShapeMemo,
} from "./hooked-ropes-search.ts";

const at = (x: number, y: number) => x + y * 4;
const sockets = Array.from({ length: 16 }, (_, s) => ({
  x: s % 4,
  y: Math.floor(s / 4),
}));
const hook = (id: number, rope: number, overLeg: 0 | 1): Hook => ({
  id,
  rope,
  overLeg,
});

/** A board on the 4 by 4 grid, `over` the pairs `[a, b]` with `a` above `b`;
 * the rest have the lower index above. */
function board(ropes: Rope[], over: [number, number][] = []): HookedBoard {
  const above = ropes.map((_, a) => ropes.map((_, b) => a < b));
  for (const [a, b] of over) {
    above[a][b] = true;
    above[b][a] = false;
  }
  return { sockets, ropes, above };
}

// The owner's screenshot: yellow (0) hooked on red (1) and then blue (2).
const SCREENSHOT = board([
  { ends: [at(1, 1), at(2, 1)], hooks: [hook(0, 1, 0), hook(1, 2, 1)] },
  { ends: [at(0, 2), at(1, 3)], hooks: [hook(0, 0, 0)] },
  { ends: [at(3, 2), at(2, 3)], hooks: [hook(1, 0, 1)] },
]);

describe("clearing", () => {
  it("clears the screenshot in two moves of an end, which no one move does, each rope taken out once free", () => {
    const memo = new ShapeMemo();
    const out = clearing(SCREENSHOT, 200, memo);
    if (out.kind !== "found") throw new Error(out.kind);
    // The first frees red, which is taken out before the second move.
    expect(out.line.map(isTakeOut)).toEqual([false, true, false, true, true]);
    const end = out.line.reduce((b, m) => played(b, m, memo), SCREENSHOT);
    expect(cleared(end)).toBe(true);
  });

  it("takes out free ropes one by one, a board whose ropes are free with no other move", () => {
    const apart = board([
      { ends: [at(0, 0), at(0, 3)], hooks: [] },
      { ends: [at(3, 0), at(3, 3)], hooks: [] },
    ]);
    expect(clearing(apart, 3)).toEqual({
      kind: "found",
      line: [{ takeOut: 0 }, { takeOut: 1 }],
    });
  });

  it("is out of reach once its budget of positions is spent", () => {
    const work: SearchWork = { expanded: 0, children: 0 };
    expect(clearing(SCREENSHOT, 1, new ShapeMemo(), work)).toEqual({
      kind: "out-of-reach",
    });
    expect(work.expanded).toBe(2);
  });
});

describe("contactsAfter", () => {
  it("counts the contacts every move leaves, as laying the board does", () => {
    // Every move from the screenshot, and from each board it leads to.
    const memo = new ShapeMemo();
    const boards = [
      SCREENSHOT,
      ...endMoves(SCREENSHOT).flatMap((m) => {
        const after = moveEnd(SCREENSHOT, m, memo.taut);
        return typeof after === "string" ? [] : [after];
      }),
    ];
    const counted = new Map<number, number>();
    for (const b of boards)
      for (const m of endMoves(b)) {
        const laid = laidEnd(b, m, memo.taut);
        if (typeof laid === "string") throw new Error(laid);
        const n = laid.ropes.reduce((sum, r) => sum + (r?.hooks.length ?? 0), 0) / 2;
        expect(contactsAfter(b, m, memo.taut)).toBe(n);
        counted.set(n, (counted.get(n) ?? 0) + 1);
      }
    // The moves make, keep and let go of contacts.
    expect([...counted.keys()]).toEqual(expect.arrayContaining([0, 1, 2, 3, 4]));
  });
});

describe("positionKey", () => {
  // A (0) runs down from (1,0) to (1,2), across B (1) from (0,1) to (2,1);
  // C (2) lies apart in the far column.
  const ropes: Rope[] = [
    { ends: [at(1, 0), at(1, 2)], hooks: [] },
    { ends: [at(0, 1), at(2, 1)], hooks: [] },
    { ends: [at(3, 0), at(3, 3)], hooks: [] },
  ];

  it("reads the order of a pair that crosses", () => {
    const memo = new ShapeMemo();
    expect(positionKey(board(ropes), memo)).not.toBe(
      positionKey(board(ropes, [[1, 0]]), memo),
    );
  });

  it("ignores the order of a pair that does not cross", () => {
    const memo = new ShapeMemo();
    expect(positionKey(board(ropes), memo)).toBe(
      positionKey(board(ropes, [[2, 0]]), memo),
    );
  });

  it("solves a board's shapes once, whatever its height order", () => {
    const memo = new ShapeMemo();
    positionKey(SCREENSHOT, memo);
    positionKey(
      { ...SCREENSHOT, above: SCREENSHOT.above.map((r) => r.map((x) => !x)) },
      memo,
    );
    expect(memo.solved).toBe(1);
  });
});
