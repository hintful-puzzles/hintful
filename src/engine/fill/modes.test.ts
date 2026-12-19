/**
 * The order of `FILL_MODES` is behavior, the first mode that claims a board
 * taking it. These hold the order to deciding only what `modes.ts` says it
 * does, over every game on the fill board.
 */

import { describe, expect, it } from "vitest";
import { BORN_GAMES } from "../testing/born-games.ts";
import type { BornModule } from "./game.ts";
import { MODE_KEYS } from "./mode-keys.ts";
import { FILL_MODES } from "./modes.ts";

const claims = BORN_GAMES.filter((b) => !b.planning).map((b) => ({
  id: b.id,
  by: FILL_MODES.filter((m) => m.claims(b.compiled as unknown as BornModule)).map(
    (m) => m.name,
  ),
}));

describe("the fill modes", () => {
  it("ends with the two that claim what an earlier one may", () => {
    expect(FILL_MODES.slice(-3).map((m) => m.name)).toEqual([
      "parts",
      "numbers",
      "buttons",
    ]);
  });

  it("gives no board two modes that read a key of their own", () => {
    const own = new Set<string>(Object.keys(MODE_KEYS));
    const contested = claims.filter(
      ({ by }) =>
        by.some((n) => own.has(n)) &&
        by.filter((n) => own.has(n) || n === "parts" || n === "numbers").length > 1,
    );
    expect(contested).toEqual([]);
  });

  it("has a board each mode takes", () => {
    const taken = new Set(claims.map(({ by }) => by[0]));
    expect(FILL_MODES.map((m) => m.name).filter((n) => !taken.has(n))).toEqual([]);
  });
});
