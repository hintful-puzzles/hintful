/**
 * A game's move target is one its own play reaches: the line it was read off
 * finishes the board in that many moves, counted as the status bar counts them.
 * A target counted in one unit and played in another (Sokoban's walks and
 * pushes) would never be met. And no line of the game's own is shorter than a
 * target it calls proved.
 */

import { describe, expect, it } from "vitest";
import { randomNew } from "../engine/random/index.ts";
import { type AnyGame, REGISTERED_GAMES } from "../engine/testing/enrollment.ts";

const BOARDS = 3;
/** The most moves a game is played by its hint. */
const MOST = 400;

const AIMING = REGISTERED_GAMES.filter(([, game]) => game.moveTarget !== undefined);

/** The moves counted when Solve's line, where Solve makes one, has finished
 * the board, or `null`. */
function solved(game: AnyGame, start: unknown, aux?: string): number | null {
  const found = game.solve?.(start, start, aux);
  if (!found?.ok || !Object.hasOwn(found.move as object, "line")) return null;
  const end = game.executeMove(start, found.move);
  expect(game.status(end)).toBe("solved");
  return game.moveTarget?.count(end) ?? null;
}

/** The moves counted when the hint, asked again after each plan, has finished
 * the board. */
function hinted(game: AnyGame, start: unknown, aux?: string): number | null {
  let s = start;
  for (let made = 0; game.status(s) !== "solved"; ) {
    const plan = game.hint.plan(s, aux);
    if (!plan.ok || made > MOST) return null;
    for (const { move } of plan.steps) {
      s = game.executeMove(s, move);
      made++;
    }
  }
  return game.moveTarget?.count(s) ?? null;
}

describe("a game's move target", () => {
  /** What each kind of target was met by, over every game. */
  const met = { proved: 0, par: 0 };

  it.each(AIMING)("%s: is a count its own line meets", (_, game) => {
    const p = game.menu?.boards[0] ?? game.defaultParams();
    for (let n = 0; n < BOARDS; n++) {
      const { desc, aux } = game.newDesc(p, randomNew(`target ${n}`));
      const s = game.newState(p, desc);
      expect(game.moveTarget?.count(s)).toBe(0);
      const target = game.moveTarget?.of(s, aux) ?? null;
      // None where the search is out of reach, or the deal states no shuffle.
      if (target === null) continue;
      expect(target.moves).toBeGreaterThan(0);
      const [line, played] = [solved(game, s, aux), hinted(game, s, aux)];
      expect(line ?? played).toBe(target.moves);
      if (target.proved) expect(played).toBe(target.moves);
      met[target.proved ? "proved" : "par"]++;
    }
  });

  it("was met by boards of both kinds", () => {
    expect(met.proved).toBeGreaterThan(BOARDS * 3);
    expect(met.par).toBeGreaterThan(BOARDS);
  });
});
