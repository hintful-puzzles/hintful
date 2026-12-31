/**
 * The start of a board whose moves permute its pieces, on the `rolling`
 * fixture: shuffled by a number of its moves, or arranged where that is none.
 */

import { describe, expect, it } from "vitest";
import * as rolling from "../../generated/engine/testing/fixtures/rolling/rolling.compiled.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { shuffled } from "./shuffle-deal.ts";

/** The board `w` by `h`: its rules, its finish, and its deals. */
function board(w: number, h: number) {
  const sp = describedSpace(rolling.units, w, h);
  const rules = rolling.rules(sp, {}, []);
  const finished = rolling.finishedLayers(sp, {});
  const moves = rules.moves(finished);
  /** What `line`, played from the finish, gives. */
  const dealtBy = (...line: readonly rolling.Move[]): string =>
    line.reduce((p, m) => rules.play(p, m), finished).drum.join();
  /** `n` starts of `times` moves, as `over` changes how they are dealt. */
  const deals = (n: number, times: number, over: Partial<typeof rolling.start> = {}) =>
    Array.from(
      { length: n },
      (_, i) =>
        shuffled(
          { ...rolling.start, ...over },
          { w, h, diff: 0, settings: { rolls: times } },
          finished,
          { rules, sp, dealt: {} },
          randomNew(`rolls-${i}`),
        ) as rolling.Position,
    );
  return { sp, rules, finished, moves, dealtBy, deals };
}

describe("a start shuffled by a number of moves", () => {
  it("is each board one of its moves leads to, of those the deal may play", () => {
    const { sp, moves, dealtBy, deals } = board(5, 4);
    const single = moves.filter((m) => rolling.start.only(m, sp, {}));
    // Each way along 5 columns and 3 rows, of the 27 rolls.
    expect([single.length, moves.length]).toEqual([16, 27]);
    expect(new Set(deals(400, 1).map((p) => p.drum.join()))).toEqual(
      new Set(single.map((m) => dealtBy(m))),
    );
  });

  it.each([2, 3])(
    "is no nearer the finish for a move taken back: %i moves",
    (times) => {
      const { rules, moves, deals } = board(3, 3);
      for (const p of deals(300, times)) {
        expect(rules.finished(p)).toBe(false);
        expect(moves.some((m) => rules.finished(rules.play(p, m)))).toBe(false);
      }
    },
  );

  it("goes half of the way round a line, and takes a move back once another crosses it", () => {
    const four = board(4, 4);
    const halves = new Set(
      four.moves.filter((m) => m.k === 2).map((m) => four.dealtBy(m)),
    );
    expect(four.deals(300, 2).some((p) => halves.has(p.drum.join()))).toBe(true);

    const three = board(3, 3);
    const crossed = new Set<string>();
    for (const a of three.moves)
      for (const back of three.moves)
        for (const x of three.moves)
          if (back.L === a.L && back.k === 3 - a.k && x.L !== a.L)
            crossed.add(three.dealtBy(a, x, back));
    // A roll beside the first is left where it was, one move away.
    for (const m of three.moves) crossed.delete(three.dealtBy(m));
    expect(three.deals(300, 3).some((p) => crossed.has(p.drum.join()))).toBe(true);
  });

  it("plays any move where none is left, and is refused where there is none", () => {
    const { moves, dealtBy, deals } = board(2, 2);
    const [first] = moves;
    const only = (m: rolling.Move): boolean => m.L === first.L;
    for (const p of deals(3, 3, { only })) expect(p.drum.join()).toBe(dealtBy(first));
    expect(() => deals(1, 1, { only: () => false })).toThrow("no move to shuffle by");
  });

  it("is dealt again while it is finished", () => {
    // Two moves of one line of two are always back at the finish.
    const { moves, deals } = board(2, 2);
    const only = (m: rolling.Move): boolean => m.L === moves[0].L;
    expect(() => deals(1, 2, { only })).toThrow();
  });
});

describe("a start of no moves", () => {
  it("is arranged from 1, as each unfinished order", () => {
    const { rules, deals } = board(2, 2);
    const starts = deals(400, 0);
    for (const p of starts) expect(rules.finished(p)).toBe(false);
    expect(new Set(starts.map((p) => p.drum.join())).size).toBe(23);
    for (const p of starts) expect([...p.drum].sort()).toEqual([1, 2, 3, 4]);
  });

  it("is mended where its claim holds", () => {
    const { rules, deals } = board(3, 3);
    for (const p of deals(50, 0)) expect(rules.deadEnd(p)).toBeNull();
  });
});
