/**
 * A planning game built from its compiled description, on the `stepping`
 * fixture: its params, its menu and its game ID.
 */

import { describe, expect, it } from "vitest";
import * as stepping from "../../generated/engine/testing/fixtures/stepping/stepping.compiled.ts";
import { DESC_MALFORMED, DESC_TOO_SHORT } from "../contract/desc-error.ts";
import { decodePosition, encodePosition } from "./desc.ts";
import { positionGame } from "./game.ts";

const game = positionGame("stepping", stepping);
const { id } = stepping.play;

describe("a planning game from its description", () => {
  it("has the menu's boards, and the default it names", () => {
    expect(game.menu.boards.map((p) => game.encodeParams(p, true))).toEqual([
      "3x2",
      "3x4",
    ]);
    expect(game.encodeParams(game.defaultParams(), true)).toBe("3x4");
    expect(game.decodeParams("5x7")).toMatchObject({ w: 5, h: 7 });
  });

  it("loads a game ID and plays it to the finish", () => {
    // The piece on the first square, a pit on the second: `100000,010000`.
    let s = game.newState(game.decodeParams("3x2"), "80,40");
    expect([...s.position.piece]).toEqual([1, 0, 0, 0, 0, 0]);
    expect([...s.position.pit]).toEqual([0, 1, 0, 0, 0, 0]);
    expect(encodePosition(id, s.position)).toBe("80,40");
    for (const [a, b] of [
      [0, 3],
      [3, 4],
      [4, 5],
    ])
      s = game.executeMove(s, { move: "step", a, b });
    expect(game.status(s)).toBe("solved");
    expect(game.statusbarText(s)).toBe("Moves: 3");
  });
});

describe("a planning game's desc", () => {
  it.each([
    ["cut short", "80,4", DESC_TOO_SHORT],
    ["with no piece", "00,40", DESC_MALFORMED],
    ["with two pieces, where the layer holds one", "c0,40", DESC_MALFORMED],
  ])("is refused %s", (_, desc, error) => {
    expect(decodePosition(id, 6, desc)).toEqual({ ok: false, error });
  });

  it.each([
    ["a set bit past the board", "81,40"],
    ["no separator", "8040"],
    ["more after the board", "80,400"],
    ["an uppercase digit", "80,4A"],
  ])("is refused with %s", (_, desc) => {
    expect(decodePosition(id, 6, desc).ok).toBe(false);
  });
});
