/**
 * The gesture `pick`, on the `combining` fixture: a card, a button and
 * another card make the button's move in either order, as the hand-written
 * Numgame's input did; the keys, Escape and the cursor's row of buttons; and
 * the hint's taps, played through the input from every pick a player can
 * hold. How the buttons are drawn is `cards-draw.test.ts`'s.
 */

import { describe, expect, it } from "vitest";
import { numgameGame } from "../../games/numgame/index.ts";
import { layout as numgameLayout } from "../../games/numgame/render.ts";
import * as combining from "../../generated/engine/testing/fixtures/combining/combining.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  ESCAPE,
  LEFT_BUTTON,
} from "../input/pointer.ts";
import { controlsMarkdown } from "../input/target-verb.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { cardsLayout, middleOf } from "./cards-layout.ts";
import { positionParts } from "./game.ts";
import type { PositionUi } from "./input.ts";
import { type Picked, pickGesture } from "./pick-input.ts";

const fixture = positionParts("combining", combining);
const { gesture } = combining.play;
const TS = 64;
const NUMBERS = "25,50,3,7,8,1=952";
const dealt = fixture.newState(fixture.decodeParams("6"), NUMBERS);
const ds = fixture.newDrawState(dealt, TS);
const layout = cardsLayout({ places: 6, row: 3, target: true, buttons: 4 }, TS);

const atCard = (c: number): Point => middleOf(layout.places[c]);
const atButton = (k: number): Point => middleOf(layout.buttons[k]);

/** Presses at each point in turn, from `ui`, and what the last made. */
function press(points: readonly Point[], ui: PositionUi = fixture.newUi(dealt)) {
  let made: ReturnType<typeof fixture.interpretMove> = null;
  for (const p of points) made = fixture.interpretMove(dealt, ui, ds, p, LEFT_BUTTON);
  return { made, ui };
}

describe("a pick", () => {
  it("lays its buttons where Numgame laid its operators", () => {
    const theirs = numgameLayout(TS);
    expect(layout.buttons).toEqual(theirs.rects.slice(6, 10));
    expect(layout.size).toEqual(theirs.size);
    expect(fixture.computeSize(fixture.decodeParams("6"), TS)).toEqual(theirs.size);
  });

  it("says its controls as Numgame did", () => {
    const [ours, theirs] = [fixture.targetVerbs, numgameGame.targetVerbs];
    if (ours === undefined || theirs === undefined) throw new Error("no verbs");
    expect(controlsMarkdown(ours)).toBe(controlsMarkdown(theirs));
  });

  it("makes a button's move from a card, the button and another card, in either order", () => {
    // 7 ÷ 1: the 7 is on place 3, the 1 on place 5.
    const divide = { move: "divide", a: 3, b: 5 };
    expect(press([atCard(3), atButton(3), atCard(5)]).made).toEqual(divide);
    expect(press([atCard(5), atButton(3), atCard(3)]).made).toEqual(divide);
    // Another card moves the pick while no button is chosen.
    expect(press([atCard(0), atCard(3), atButton(3), atCard(5)]).made).toEqual(divide);
  });

  it("puts the pick down, chooses and unchooses, and refuses what joins nothing", () => {
    expect(press([atButton(0)]).made).toBeNull();
    const { made, ui } = press([atCard(3), atCard(3)]);
    expect([made, ui.pick]).toEqual([UI_UPDATE, null]);
    expect(press([atCard(3), atButton(3), atButton(3)]).ui.pick).toEqual({
      at: 3,
      button: null,
    });
    // 7 ÷ 25 is no whole number either way round.
    const refused = press([atCard(3), atButton(3), atCard(0)]);
    expect([refused.made, refused.ui.pick]).toEqual([null, { at: 3, button: 3 }]);
    // An emptied place is no card to pick.
    const after = fixture.executeMove(dealt, { move: "add", a: 1, b: 2 });
    const next = fixture.newUi(after);
    expect(fixture.interpretMove(after, next, ds, atCard(2), LEFT_BUTTON)).toBeNull();
    fixture.interpretMove(after, next, ds, atCard(1), LEFT_BUTTON);
    expect(next.pick).toEqual({ at: 1, button: null });
    fixture.changedState?.(next, after, after);
    expect(next.pick).toBeNull();
  });

  it("chooses a button by its keys, picking the card at the cursor, and puts down on Escape", () => {
    const ui = fixture.newUi(dealt);
    const key = (button: number) =>
      fixture.interpretMove(dealt, ui, ds, atCard(0), button);
    // The cursor to place 3, the first of the second row.
    key(CURSOR_DOWN);
    expect(key("/".charCodeAt(0))).toBe(UI_UPDATE);
    expect(ui.pick).toEqual({ at: 3, button: 3 });
    expect(key("x".charCodeAt(0))).toBe(UI_UPDATE);
    expect(ui.pick).toEqual({ at: 3, button: 2 });
    key(CURSOR_RIGHT);
    key(CURSOR_RIGHT);
    expect(key(CURSOR_SELECT)).toEqual({ move: "multiply", a: 3, b: 5 });
    expect(key(ESCAPE)).toBe(UI_UPDATE);
    expect(ui.pick).toBeNull();
    // On the buttons' row, a button's key has no card to pick.
    key(CURSOR_DOWN);
    expect(ui.cursor).toMatchObject({ x: 2, y: 1 });
    expect(key("+".charCodeAt(0))).toBeNull();
    expect(key(CURSOR_SELECT)).toBeNull();
  });

  it("walks the cursor down the rows and along the buttons as Numgame's did", () => {
    const ours = fixture.newUi(dealt);
    const theirs = numgameGame.newUi(
      numgameGame.newState({ large: 2, diff: 1 }, NUMBERS),
    );
    for (const button of [
      CURSOR_RIGHT,
      CURSOR_DOWN,
      CURSOR_DOWN,
      CURSOR_RIGHT,
      CURSOR_RIGHT,
    ]) {
      fixture.interpretMove(dealt, ours, ds, { x: 0, y: 0 }, button);
      numgameGame.targetVerbs?.geometry.moveCursor(dealt as never, theirs, button);
      const t = fixture.targetVerbs?.geometry.cursorTarget(dealt, ours);
      expect(
        t === null || t === undefined
          ? null
          : fixture.targetVerbs?.geometry.pointAt(dealt, ds, t, ours),
      ).toEqual(
        numgameGame.targetVerbs?.geometry.pointAt(
          dealt as never,
          numgameGame.newDrawState(dealt as never, TS),
          numgameGame.targetVerbs.geometry.cursorTarget(
            dealt as never,
            theirs,
          ) as number,
          theirs,
        ),
      );
    }
  });

  it("taps a hint's move from every pick a player can hold", () => {
    const at = (t: Point): Point => (t.y === 0 ? atCard(t.x) : atButton(t.x));
    const moves = combining
      .rules(describedSpace(combining.units, 6, 1), dealt.board.dealt, [])
      .moves(dealt.position);
    const picks: (Picked | null)[] = [null];
    for (let c = 0; c < 6; c++)
      for (const button of [null, 0, 1, 2, 3]) picks.push({ at: c, button });
    let played = 0;
    for (const m of moves)
      for (const pick of picks) {
        const ui = fixture.newUi(dealt);
        ui.pick = pick;
        const taps = pickGesture(gesture, m, pick, at);
        const made = press(
          taps.map((a) => (a.kind === "click" ? a.at : { x: -1, y: -1 })),
          ui,
        ).made;
        expect(made, `${JSON.stringify(m)} from ${JSON.stringify(pick)}`).toEqual(m);
        played++;
      }
    expect(played).toBeGreaterThan(400);
  });
});
