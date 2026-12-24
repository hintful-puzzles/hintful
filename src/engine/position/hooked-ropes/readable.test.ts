import { describe, expect, it } from "vitest";
import { roomFor, weaveOf } from "./readable.ts";

/** A crossing at `x` of rope 0, which runs level, with rope `other`, `turn`
 * from level, rope 0 on top or not. */
function met(x: number, other: number, turn: number, over: boolean) {
  const at = { x, y: 0 };
  const level = [0, { x: 0, y: 0 }, { x: 9, y: 0 }] as const;
  const slant = [other, at, { x: x + Math.cos(turn), y: Math.sin(turn) }] as const;
  return over ? weaveOf(at, level, slant) : weaveOf(at, slant, level);
}

describe("the room two crossings are asked for", () => {
  const square = Math.PI / 2;

  it("is more the more aslant, where a rope goes over one and under the next", () => {
    const room = [square, square / 2, square / 4].map((turn) =>
      roomFor(met(1, 1, turn, true), met(2, 2, turn, false)),
    );
    expect(room[1]).toBeGreaterThan(room[0]);
    expect(room[2]).toBeGreaterThan(room[1]);
  });

  it("is the same however aslant, where it goes over both, or the two are one hook's", () => {
    const plain = roomFor(met(1, 1, square, true), met(2, 2, square, true));
    const turn = square / 4;
    expect(roomFor(met(1, 1, turn, true), met(2, 2, turn, true))).toBe(plain);
    expect(roomFor(met(1, 1, turn, true), met(2, 1, turn, false))).toBe(plain);
  });
});
