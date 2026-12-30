/**
 * **Every game paints the same board**, the engine's (`BOARD`), in both
 * schemes: the color at the index a game says it paints its board with, after
 * the whole pipeline the app runs.
 */
import { describe, expect, it } from "vitest";
import { paletteSchemeOf } from "../engine/color/color-mkhighlight.ts";
import { darkValue } from "../engine/color/color-token.ts";
import { BOARD } from "../engine/color/palette.ts";
import {
  REGISTERED_GAME_COUNT,
  REGISTERED_GAMES,
  REGISTERED_IDS,
} from "../engine/testing/enrollment.ts";
import { puzzleIds } from "./main/catalog.ts";
import { schemePalettes } from "./testing/scheme-palettes.ts";

describe("the board every game paints", () => {
  it("looks at every game the app lists", () => {
    // The registry is filled by importing the games, so an import that stopped
    // reaching them would leave nothing to run on. The catalog is the list
    // the app offers a player, kept apart from the registry.
    expect(REGISTERED_IDS).toEqual([...puzzleIds].sort());
    expect(REGISTERED_GAME_COUNT).toBeGreaterThan(0);
  });

  it.each(REGISTERED_GAMES)("%s paints the collection's board", (id, game) => {
    const { light, dark } = schemePalettes(id);
    const { board } = paletteSchemeOf(game);
    const inDark = darkValue(BOARD);
    if (inDark === null) throw new Error("the board authors no dark value");
    for (let c = 0; c < 3; c++) {
      expect(light[board][c]).toBeCloseTo(BOARD[c], 9);
      expect(dark[board][c]).toBeCloseTo(inDark[c], 5);
    }
  });
});
