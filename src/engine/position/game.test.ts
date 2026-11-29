/**
 * A planning game built from its compiled description, on the `stepping`
 * fixture: its params, its menu and its game ID.
 */

import { describe, expect, it } from "vitest";
import * as stepping from "../../generated/engine/testing/fixtures/stepping/stepping.compiled.ts";
import * as toggling from "../../generated/engine/testing/fixtures/toggling/toggling.compiled.ts";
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
    expect(encodePosition(id, { position: s.position, dealt: {} })).toBe("80,40");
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

describe("a relation in a planning game's desc", () => {
  const toggle = positionGame("toggling", toggling);

  it.each([
    // Each square's set in turn: `1100 0110 0011 0001`, then `1010`.
    ["2x2", "c631,a", [[0, 1], [1, 2], [2, 3], [3]], [1, 0, 1, 0]],
    // Rows that end inside a digit: `101 010 110`, then `011`.
    ["3x1", "ab0,6", [[0, 2], [1], [0, 1]], [0, 1, 1]],
  ])("is each cell's set, on %s", (params, desc, changes, shade) => {
    const { board, position } = toggle.newState(toggle.decodeParams(params), desc);
    expect(board.dealt).toEqual({ changes });
    expect([...position.shade]).toEqual(shade);
    expect(encodePosition(toggling.play.id, { position, dealt: board.dealt })).toBe(
      desc,
    );
  });

  it("is what its moves are played by", () => {
    const start = toggle.newState(toggle.decodeParams("2x2"), "c631,a");
    const next = toggle.executeMove(start, { move: "press", c: 1 });
    expect([...next.position.shade]).toEqual([1, 1, 0, 0]);
  });

  it("is refused cut short, or with a bit past its last pair", () => {
    expect(decodePosition(toggling.play.id, 4, "c63,a").ok).toBe(false);
    expect(decodePosition(toggling.play.id, 3, "ab1,6").ok).toBe(false);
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
