/**
 * A Solve that places the finished board, on the `rolling` fixture, and what a
 * save may place.
 */

import { describe, expect, it } from "vitest";
import * as rolling from "../../generated/engine/testing/fixtures/rolling/rolling.compiled.ts";
import { NO_SOLUTION } from "../contract/solve-failure.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { type PositionMove, type PositionState, positionPlay } from "./board.ts";
import { positionParts } from "./game.ts";
import { slideBetween } from "./line-slide.ts";

const game = positionParts("rolling", rolling);

const START = "4,1,3,2,8,6,5,7,9";
const FINISHED = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const start = game.newState(game.decodeParams("3x3"), START);

/** A move as a save holds it, which nothing has checked. */
const saved = (raw: unknown) => raw as PositionMove<rolling.Move>;

/** The same position, its first two drums the same piece. */
const doubled: typeof start = {
  ...start,
  position: { drum: Int32Array.of(1, 1, 3, 4, 5, 6, 7, 8, 9) },
};

describe("a Solve that places the finished board", () => {
  it("is one move, which counts 1, and leaves its state as it was", () => {
    const found = game.solve?.(start, start);
    expect(found).toEqual({ ok: true, move: { place: FINISHED } });
    if (!found?.ok) return;
    // As a save gives it back.
    const end = game.executeMove(start, JSON.parse(JSON.stringify(found.move)));
    expect(end.position.drum).toEqual(Int32Array.from(FINISHED));
    expect([game.status(end), end.count]).toEqual(["solved", 1]);
    expect(start.position.drum.join()).toBe(START);
  });

  it("is no slide, though a slide came before it", () => {
    const slid = game.executeMove(start, { slide: 0, by: 1 });
    const end = game.executeMove(slid, { place: FINISHED });
    expect([end.count, end.slid]).toEqual([2, null]);
    const sp = describedSpace(rolling.units, 3, 3);
    expect(slideBetween(slid, end, false, sp)).toBeNull();
    expect(slideBetween(end, slid, true, sp)).toBeNull();
  });

  it("fails where the finished board has other pieces", () => {
    expect(game.solve?.(doubled, doubled)).toEqual({ ok: false, error: NO_SOLUTION });
  });

  it("is there only where the game says so", () => {
    const { places, ...play } = rolling.play;
    expect(places).toBe("drum");
    expect(positionParts("rolling", { ...rolling, play }).solve).toBeUndefined();
    const own = positionPlay("rolling", rolling);
    expect(() => own.executeMove(start, { place: FINISHED })).toThrow(
      /^rolling: executeMove: unrecognized /,
    );
  });
});

describe("a saved move that places a board", () => {
  it.each([
    ["a piece the position does not have", start, [1, 2, 3, 4, 5, 6, 7, 8, 10]],
    ["the position's pieces, unfinished", start, [2, 1, 3, 4, 5, 6, 7, 8, 9]],
    ["too few pieces", start, FINISHED.slice(1)],
    ["too many pieces", start, [...FINISHED, 10]],
    ["pieces as text", start, FINISHED.map(String)],
    ["no list", start, "1,2,3,4,5,6,7,8,9"],
    ["nothing", start, null],
    // Finished by the rules, but one of its two 1s has become a 2.
    ["a finished board of other pieces", doubled, FINISHED],
  ])("is refused where it places %s", (_, from, place) => {
    const before = from.position.drum.join();
    expect(() => game.executeMove(from, saved({ place }))).toThrow(
      /^rolling: executeMove: unrecognized /,
    );
    expect(from.position.drum.join()).toBe(before);
  });

  it("is refused in a line, which plays moves alone", () => {
    const line = [{ place: FINISHED }];
    expect(() => game.executeMove(start, saved({ line }))).toThrow(
      /^rolling: executeMove: unrecognized /,
    );
  });
});

describe("a compiled move whose binders are called `line` and `place`", () => {
  it("is played as the compiled move it is", () => {
    interface Named {
      readonly move: "roll";
      readonly line: number;
      readonly place: number;
    }
    const named = positionPlay("named", {
      units: rolling.units,
      rules(...on: Parameters<typeof rolling.rules>) {
        const rules = rolling.rules(...on);
        const own = ({ line, place }: Named): rolling.Move => ({
          move: "roll",
          L: line,
          t:
            rules.moves(start.position).find((m) => m.L === line && m.k === place)?.t ??
            -1,
          k: place,
        });
        // Every member typed by the move is the test's own.
        const { refusal: _, ...unmoved } = rules;
        return {
          ...unmoved,
          moves: () => [],
          legal: (p: rolling.Position, m: Named) => rules.legal(p, own(m)),
          play: (p: rolling.Position, m: Named) => rules.play(p, own(m)),
        };
      },
    });
    const from: PositionState<rolling.Position, rolling.Dealt> = start;
    const next = named.executeMove(from, { move: "roll", line: 0, place: 1 });
    expect(next.position.drum.join()).toBe("3,4,1,2,8,6,5,7,9");
  });
});
