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
import { barButtons, cardsLayout, middle, stoneIn } from "./cards/geometry.ts";
import { promptedBy } from "./cards/input.ts";
import { lineFrom } from "./cards/plan.ts";
import { barWords, NOTHING_LEFT, promptWords } from "./cards/prompt.ts";
import { answersIn, dealtCards, playOf, shownCards } from "./cards/state.ts";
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
  /** What the band between the letters and the clues says. */
  const said = () => {
    const on = promptedBy(supposing as never, b, ui);
    return on.play.work === null ? promptWords(on) : barWords(on).over;
  };
  const press = (at: Point): string => {
    const made = game.interpretMove(b, ui, ds, at, LEFT_BUTTON);
    if (made !== null && made !== UI_UPDATE) {
      const was = b;
      b = game.executeMove(b, made);
      game.changedState?.(ui, was, b);
    }
    return said();
  };
  const on = () => cardsLayout(5, [...Array(6 + playOf(b).made.length).keys()], TS);
  return {
    board: () => b,
    play: () => playOf(b),
    status,
    said,
    /** A letter's stone, black in lower case. */
    stone: (ch: string) => {
      const x = ch.toLowerCase().charCodeAt(0) - 97;
      return press(stoneIn(on(), 2 * x + (ch === ch.toLowerCase() ? 0 : 1)));
    },
    between: (ch: string) => press(middle(on().letter(ch.charCodeAt(0) - 65))),
    /** A card, by the number written on it. */
    card: (n: number) => {
      const box = on().card(n - 1);
      if (box === null) throw new Error(`no card ${n}`);
      return press(middle(box));
    },
    traced: () => press(middle(on().traced)),
    skip: () => press(middle(barButtons(on().traced).skip)),
  };
}

describe("a board of cards", () => {
  it("is supposed, broken, traced and proved by presses", () => {
    const at = seated();
    at.stone("c");
    at.card(2);
    at.card(3);
    expect(at.play().work, "card 3 breaks").not.toBeNull();
    at.card(2);
    at.traced();
    expect(at.play().made).toEqual([[5]]);
    expect(at.play().guesses).toEqual([]);
    for (const n of [6, 4, 1, 5]) at.card(n);
    expect(game.status(at.board())).toBe("solved");
    expect(at.status()).toBe("Tries left: 1 · Proved: 5/5");
    expect(at.said()).toBe("Every letter is proved.");
  });

  it("is not solved by a guess that fits every card", () => {
    const at = seated();
    at.stone("C");
    for (const n of [6, 4, 1, 5]) at.card(n);
    expect(at.play().held).not.toContain(0);
    expect(game.status(at.board())).toBe("ongoing");
    expect(at.said()).toContain("black C might fit too");
    expect(at.status()).toContain("Tries left: 2");
    expect(at.stone("c"), "either half takes it back").toContain("try a color");
    expect(at.play().used).toBe(0);
  });

  it("reads no rule broken under a guess, only what is proved", () => {
    const at = seated();
    at.stone("c");
    at.card(2);
    at.card(3);
    expect([...ruledValues(supposing as never, at.board())]).toEqual([0, 0, 0, 0, 0]);
  });

  it("says why a press makes no move, and charges nothing for it", () => {
    const at = seated();
    expect(at.card(1)).toContain("Press a second clue");
    expect(at.card(3)).toContain("Clues 1 and 3 disagree on no letter");
    // Nothing but a try is needed for another: clue 2 is down to one meanwhile.
    at.stone("c");
    expect(at.card(1)).toContain("still has 3");
    expect(at.card(6)).toContain("already met");
    expect(at.card(2)).toBe(NOTHING_LEFT);
    expect(at.card(3)).toContain(
      "You caught a contradiction! Clue 3 has nothing left, so C can't be black",
    );
    expect(at.card(4)).toContain("ruled out none");
    expect(at.stone("d")).toContain("First follow up the contradiction");
    at.skip();
    expect(at.stone("d")).toContain("First press Prove C");
    expect(at.status()).toContain("Tries left: 1");
  });

  it("works out why by the bar alone, naming the clue at each step", () => {
    const at = seated();
    at.stone("c");
    at.card(2);
    at.card(3);
    expect(at.traced()).toContain("Clues 2 and 3 can't both rely on B");
    expect(at.said()).toContain("whatever you try");
    at.traced();
    expect(at.play().made).toEqual([[5]]);
  });

  it("works out why at once by Skip, to the clue the steps come to", () => {
    // Two letters follow before a clue fails, so there are steps to skip.
    const [stepped, skipped] = [
      seated(3, "ab.Ac.Cd.CD.be.dE.ABe"),
      seated(3, "ab.Ac.Cd.CD.be.dE.ABe"),
    ];
    for (const at of [stepped, skipped]) {
      at.stone("a");
      at.card(2);
      at.card(3);
      while (at.play().work === null) at.card(4);
      expect(at.play().work).not.toBeNull();
    }
    while (stepped.play().made.length === 0) stepped.traced();
    skipped.skip();
    expect(skipped.said()).toContain("this must hold");
    skipped.traced();
    expect(skipped.play().made).toEqual(stepped.play().made);
  });

  it("shows a letter proved as the letter, and lists no clue of it", () => {
    const at = seated();
    at.stone("c");
    at.card(2);
    at.card(3);
    at.skip();
    at.traced();
    expect(at.status()).toContain("Proved: 1/5");
    expect(shownCards(supposing as never, at.board())).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("aims between a letter's two stones at neither", () => {
    const at = seated();
    at.between("A");
    expect(at.play().used).toBe(0);
  });

  it("combines two cards pressed one after the other", () => {
    const at = seated();
    at.card(2);
    at.card(3);
    expect(at.play().made).toEqual([[5]]);
  });

  it("stops at the limit, which only a try that fails uses up", () => {
    const at = seated(1);
    at.stone("C");
    at.card(6);
    at.stone("C");
    expect(at.play().used).toBe(0);
    at.stone("c");
    at.card(2);
    at.card(3);
    at.traced();
    at.traced();
    expect(at.status()).toContain("Tries left: 0");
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
