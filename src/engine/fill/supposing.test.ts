/**
 * A board of cards (`play.cards`) on the `supposing` fixture: what a press on a
 * stone or a card makes and says, a board filled in by a guess and one proved,
 * what the rules read under a guess, the IDs refused, and the deal.
 */

import { describe, expect, it } from "vitest";
import * as supposing from "../../generated/engine/testing/fixtures/supposing/supposing.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { LEFT_BUTTON } from "../input/pointer.ts";
import { Midend } from "../midend/midend.ts";
import { randomNew } from "../random/index.ts";
import { gameOf } from "../testing/fixture-games.ts";
import { ruledValues } from "./board.ts";
import { cardsLayout, middle, stoneIn } from "./cards/geometry.ts";
import { lineFrom } from "./cards/plan.ts";
import { answersIn, dealtCards, playOf } from "./cards/state.ts";
import type { FillGame } from "./game.ts";
import type { FillParams } from "./game-id.ts";

const game = gameOf("supposing") as unknown as FillGame;
const params = (w: number, guesses: number): FillParams => ({
  w,
  h: 1,
  diff: 0,
  sizes: { w, guesses },
});

/** Cards 1 to 6. The answer has a black, and the rest white. */
const DESC = "ABd.bC.BC.AD.bE.ac";
const TS = 44;

/** A player at a board: each press is made as the pointer makes it. */
function seated(guesses = 2, desc = DESC) {
  let b = game.newState(params(5, guesses), desc);
  const ui = game.newUi(b);
  const ds = game.newDrawState(b, TS);
  const status = () => game.statusbarText?.(b, ui) ?? "";
  const press = (at: Point): string => {
    const made = game.interpretMove(b, ui, ds, at, LEFT_BUTTON);
    if (made !== null && made !== UI_UPDATE) {
      const was = b;
      b = game.executeMove(b, made);
      game.changedState?.(ui, was, b);
    }
    return status();
  };
  const on = () => cardsLayout(5, [...Array(6 + playOf(b).made.length).keys()], TS);
  return {
    board: () => b,
    play: () => playOf(b),
    status,
    /** A letter's stone, black in lower case. */
    stone: (ch: string) => {
      const x = ch.toLowerCase().charCodeAt(0) - 97;
      return press(stoneIn(on(), 2 * x + (ch === ch.toLowerCase() ? 0 : 1)));
    },
    /** A card, by the number written on it. */
    card: (n: number) => {
      const box = on().card(n - 1);
      if (box === null) throw new Error(`no card ${n}`);
      return press(middle(box));
    },
    traced: () => press(middle(on().traced)),
  };
}

describe("a board of cards", () => {
  it("is supposed, broken, traced and proved by presses", () => {
    const at = seated();
    at.stone("c");
    at.card(2);
    expect(at.play().work, "card 3 breaks").not.toBeNull();
    at.card(2);
    at.traced();
    expect(at.play().made).toEqual([[5]]);
    expect(at.play().guesses).toEqual([]);
    for (const n of [7, 6, 4, 1, 5]) at.card(n);
    expect(game.status(at.board())).toBe("solved");
    expect(at.status()).toBe("Guesses: 1/2");
  });

  it("is not solved by a guess that fits every card", () => {
    const at = seated();
    at.stone("C");
    for (const n of [6, 4, 1, 5]) at.card(n);
    expect(at.play().held).not.toContain(0);
    expect(game.status(at.board())).toBe("ongoing");
    expect(at.status()).toContain("rests on a guess");
  });

  it("reads no rule broken under a guess, only what is proved", () => {
    const at = seated();
    at.stone("c");
    at.card(2);
    expect([...ruledValues(supposing as never, at.board())]).toEqual([0, 0, 0, 0, 0]);
  });

  it("says why a press makes no move, and charges nothing for it", () => {
    const at = seated();
    expect(at.card(1)).toBe("Guesses: 0/2");
    expect(at.card(3)).toContain("Cards 1 and 3 disagree about no letter");
    at.stone("c");
    expect(at.stone("d")).toContain("fill it in first");
    expect(at.card(1)).toContain("still has 3 stones");
    expect(at.card(6)).toContain("already has a right stone");
    at.card(2);
    expect(at.card(4)).toContain("settled none");
    expect(at.traced()).toContain("More than one stone");
    expect(at.stone("d")).toContain("Trace the broken card back first");
    expect(at.play().used).toBe(1);
  });

  it("combines two cards pressed one after the other", () => {
    const at = seated();
    at.card(2);
    at.card(3);
    expect(at.play().made).toEqual([[5]]);
  });

  it("takes a guess back where it is pressed again, and stops at the limit", () => {
    const at = seated(1);
    at.stone("c");
    at.stone("c");
    expect(at.play().used).toBe(0);
    at.stone("c");
    at.card(2);
    at.card(2);
    at.traced();
    expect(at.stone("a")).toContain("fill it in first");
    const spent = seated(1, "ab.AB.cd.CD.de.DE.ac.bcd");
    spent.stone("a");
    spent.card(2);
    spent.stone("a");
    expect(spent.play().used).toBe(1);
  });

  it("solves from a position part of the way, within the guesses left", () => {
    const at = seated();
    at.stone("C");
    at.card(6);
    const solved = game.solve(at.board(), at.board());
    if (!solved.ok) throw new Error(solved.error);
    const end = game.executeMove(at.board(), solved.move);
    expect(game.status(end)).toBe("solved");
    expect(playOf(end).used).toBeLessThanOrEqual(2);
  });

  it("refuses cards that leave no answer, or several", () => {
    const load = (desc: string) =>
      new Midend(game as never).newGameFromId(`l5g2:${desc}`);
    expect(load(DESC)).toBeNull();
    expect(load("ab.cd.de")).not.toBeNull();
    expect(load("ab.aB.Ab.AB.cde")).not.toBeNull();
  });

  it.each([
    [5, 2],
    [6, 3],
    [8, 4],
  ])("deals %i letters whose line takes one of %i guesses fewer", (w, guesses) => {
    for (let seed = 0; seed < 12; seed++) {
      const { desc } = game.newDesc(params(w, guesses), randomNew(`cards ${seed}`));
      const b = game.newState(params(w, guesses), desc);
      const found = answersIn(supposing as never, b);
      if (found.kind !== "one") throw new Error(`${desc}: ${found.kind}`);
      const answer = Array.from(found.solution);
      const dealt = dealtCards(supposing as never, b);
      const { end } = lineFrom({ dealt, answer, limit: guesses }, playOf(b));
      expect(end.used, desc).toBe(guesses - 1);
    }
  });
});
