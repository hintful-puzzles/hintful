/**
 * A board of lamps (`play.lamps`) on the `lighting` fixture: what a press on a
 * switch or a lamp makes and says, the note that hides longer lamps, the check
 * of a switch set wrong, the IDs refused, and the deal.
 */

import { describe, expect, it } from "vitest";
import * as lighting from "../../generated/engine/testing/fixtures/lighting/lighting.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { LEFT_BUTTON } from "../input/pointer.ts";
import { Midend } from "../midend/midend.ts";
import { randomNew } from "../random/index.ts";
import { gameOf } from "../testing/fixture-games.ts";
import { lampsOfText } from "../testing/lamps-text.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import type { FillGame } from "./game.ts";
import type { FillParams } from "./game-id.ts";
import { middle, rowsFor } from "./lamps/geometry.ts";
import { layoutOf } from "./lamps/input.ts";
import { DOWN, shownLamps, UP, wireOf } from "./lamps/lamps.ts";
import { LAMP_TIERS, onlyWantedMet, tierOfLamps } from "./lamps/plan.ts";
import { COL_DOWN, COL_UP } from "./lamps/row-draw.ts";
import { answersIn, dealtLamps, lampsOf } from "./lamps/state.ts";

const game = gameOf("lighting") as unknown as FillGame;
const params = (w: number, diff = 0): FillParams => ({ w, h: 1, diff, sizes: { w } });

/** Switch a goes down and the rest up. */
const DESC = "aBd.AB.bD.aBc.bd";
const TS = 44;

/** A player at a board: each press is made as the pointer makes it. */
function seated() {
  let b = game.newState(params(4, 1), DESC);
  const ui = game.newUi(b);
  const ds = game.newDrawState(b, TS);
  const press = (at: Point): void => {
    const made = game.interpretMove(b, ui, ds, at, LEFT_BUTTON);
    if (made === null || made === UI_UPDATE) return;
    const was = b;
    b = game.executeMove(b, made);
    game.changedState?.(ui, was, b);
  };
  const on = () => layoutOf(lighting as never, b, TS);
  return {
    board: () => b,
    shown: () => shownLamps(lampsOf(lighting as never, b)),
    says: () => statusAt(game, b, ui) ?? "",
    flip: (x: number, way: number) => press(middle(on().side(wireOf(x, way)))),
    lamp: (i: number) => {
      const box = on().bulb(i);
      if (box === null) throw new Error(`lamp ${i} is not shown`);
      press(middle(box));
    },
  };
}

describe("a board of lamps", () => {
  it("is won when every lamp is lit, by switches set in any order", () => {
    const at = seated();
    at.flip(0, DOWN);
    at.flip(3, UP);
    at.flip(2, UP);
    expect(game.status(at.board())).toBe("ongoing");
    at.flip(1, UP);
    expect(game.status(at.board())).toBe("solved");
  });

  it("lets go of a switch pressed again the same way, and turns it the other", () => {
    const at = seated();
    at.flip(2, UP);
    at.flip(2, UP);
    expect(at.board().values[2]).toBe(0);
    at.flip(2, UP);
    at.flip(2, DOWN);
    expect(at.board().values[2]).toBe(DOWN);
  });

  it("joins two lamps into a note, which hides the longer lamps", () => {
    const at = seated();
    at.lamp(2);
    at.lamp(4);
    expect(lampsOf(lighting as never, at.board()).at(-1)).toEqual(lampsOfText("b")[0]);
    expect(at.shown()).toEqual([0, 1, 5, 3]);
  });

  it("says why two lamps make nothing, and picks the second", () => {
    const at = seated();
    at.lamp(0);
    at.lamp(3);
    expect(at.says()).toBe("No switch sets those two apart");
    // The second is the one picked, so this pair is lamps 3 and 2.
    at.lamp(2);
    expect(lampsOf(lighting as never, at.board()).at(-1)).toEqual(
      lampsOfText("acD")[0],
    );
    expect(at.says()).toBe("");
  });

  it("ties two switches, which then go together, and undoes it", () => {
    // `ab` and `AB`: b is a the other way, and `aBc` is `ac`.
    const start = game.newState(params(4, 1), "ab.AB.aBc.aC.AcD.Ad");
    const after = game.executeMove(start, { combine: [0, 1] });
    expect(shownLamps(lampsOf(lighting as never, after))).toEqual([2, 3, 4, 5]);
    expect(lampsOf(lighting as never, after)[2]).toEqual(lampsOfText("ac")[0]);
    const ui = game.newUi(after);
    const ds = game.newDrawState(after, TS);
    const side = middle(layoutOf(lighting as never, after, TS).side(wireOf(1, DOWN)));
    const flip = game.interpretMove(after, ui, ds, side, LEFT_BUTTON);
    expect(flip).toEqual({ set: [0, UP, 1, DOWN] });
    expect(game.animLength(start, after, 1, ui)).toBeGreaterThan(0);
    const held = game.executeMove(start, { set: [0, UP] });
    expect(() => game.executeMove(held, { combine: [0, 1] })).toThrow();
  });

  it("grays the arrows a lit lamp no longer needs", () => {
    /** How many arrows on the rows are drawn in each side's color, up then down. */
    const colored = (moves: { set: number[] }[]) => {
      const { ops } = renderScenario({ game, id: `s4:${DESC}`, moves }).recording;
      return [COL_UP, COL_DOWN].map(
        (c) => ops.filter((o) => o.op === "polygon" && o.outline === c).length,
      );
    };
    expect(colored([])).toEqual([7, 5]);
    // d up lights two lamps, whose a, b and B turn gray, and D is dead.
    expect(colored([{ set: [3, UP] }])).toEqual([5, 3]);
  });

  it("shows a note being made, and one undone at once", () => {
    const before = game.newState(params(4, 1), DESC);
    const after = game.executeMove(before, { combine: [2, 4] });
    const ui = game.newUi(before);
    expect(game.animLength(before, after, 1, ui)).toBeGreaterThan(0);
    expect(game.animLength(after, before, -1, ui)).toBe(0);
    expect(
      game.animLength(before, game.executeMove(before, { set: [0, UP] }), 1, ui),
    ).toBe(0);
  });

  it("finds a switch set wrong, and no note", () => {
    const at = seated();
    at.lamp(2);
    at.lamp(4);
    at.flip(0, UP);
    at.flip(1, UP);
    expect(game.mistakes?.find?.(at.board())).toEqual([{ cell: 0, kind: "value" }]);
  });

  it("says of a right switch whether a lamp, the other lamps or nothing forced it", () => {
    const verdict = (x: number, way: number) => {
      const before = game.newState(params(4, 1), DESC);
      const after = game.executeMove(before, { set: [x, way] });
      return game.hint?.judgeMove?.(before, after)?.words.text;
    };
    // Only one lamp has c, which wants it up.
    expect(verdict(2, UP)).toBe(
      "Correct, and forced: no unlit lamp wants it the other way.",
    );
    expect(verdict(1, UP)).toMatch(/more than one step/);
  });

  it("refuses lamps that leave no answer, or several", () => {
    const load = (desc: string) =>
      new Midend(game as never).newGameFromId(`s4:${desc}`);
    expect(load(DESC)).toBeNull();
    expect(load("ab.cd")).not.toBeNull();
    expect(load("ab.aB.Ab.AB.cd")).not.toBeNull();
  });

  it.each(
    [5, 8].flatMap((w) =>
      [0, 1, 2].map((diff) => [w, LAMP_TIERS[diff], diff] as const),
    ),
  )("deals %i switches at %s, with one answer and none to spare", (w, _, diff) => {
    for (let seed = 0; seed < 8; seed++) {
      const { desc } = game.newDesc(params(w, diff), randomNew(`lamps ${seed}`));
      const b = game.newState(params(w, diff), desc);
      expect(answersIn(lighting as never, b).kind, desc).toBe("one");
      const lamps = dealtLamps(lighting as never, b);
      expect(tierOfLamps(w, lamps), desc).toBe(diff);
      // Above Easy, no switch is there for the taking where a note is due.
      if (diff > 0) expect(onlyWantedMet(w, lamps), desc).toBe(false);
      expect(lamps.length, desc).toBeLessThanOrEqual(rowsFor(w));
    }
  });
});
