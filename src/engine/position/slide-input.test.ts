/**
 * Sliding a line, by each control, on the `rolling` fixture, whose second row
 * no move rolls: the gesture its description states, as the compiler writes
 * it.
 */

import { describe, expect, it } from "vitest";
import * as rolling from "../../generated/engine/testing/fixtures/rolling/rolling.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_CTRL,
  MOD_SHFT,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { type PositionMove, positionPlay } from "./board.ts";
import { positionParts } from "./game.ts";
import { compiledSlide } from "./line-slide.ts";
import { slideInput } from "./slide-input.ts";

const game = positionParts("rolling", rolling);
/** The same game, whose squares slide nothing. */
const arrowsOnly = positionParts("rolling", {
  ...rolling,
  play: {
    ...rolling.play,
    gesture: { slides: "roll", line: "L", to: "t", by: "k" },
  },
});

const TS = game.preferredTileSize;
/** The middle of a square, or of an arrow's place one square off the grid: the
 * border is a tile. */
const middle = (x: number, y: number) => ({
  x: TS + x * TS + TS / 2,
  y: TS + y * TS + TS / 2,
});

const START = "4,1,3,2,8,6,5,7,9";

/** A board the player has touched nothing of, and what a player does. */
function play({ of = game, params = "3x3", desc = START } = {}) {
  const s = of.newState(of.decodeParams(params), desc);
  const ui = of.newUi(s);
  const ds = of.newDrawState(s, TS);
  const press = (p: { x: number; y: number }, button: number) =>
    of.interpretMove(s, ui, ds, p, button);
  return {
    s,
    ui,
    press,
    at: (x: number, y: number, button: number) => press(middle(x, y), button),
    // A key comes with no place, so anything read off this one shows.
    key: (button: number) => press({ x: 0, y: 0 }, button),
    cursor: () => [ui.cursor?.x, ui.cursor?.y, ui.cursor?.visible],
    put: (x: number, y: number) =>
      Object.assign(ui.cursor ?? {}, { x, y, visible: true }),
    /** Drags from a square by some tiles, and lets go. */
    drag(x: number, y: number, dx: number, dy: number, right = false) {
      const from = middle(x, y);
      const to = { x: from.x + dx * TS, y: from.y + dy * TS };
      press(from, right ? RIGHT_BUTTON : LEFT_BUTTON);
      press(to, right ? RIGHT_DRAG : LEFT_DRAG);
      return press(to, right ? RIGHT_RELEASE : LEFT_RELEASE);
    },
  };
}

type Move = PositionMove<rolling.Move>;
const drums = (m: Move, s = play().s) => game.executeMove(s, m).position.drum.join();
/** A move as a save holds it, which nothing has checked. */
const saved = (raw: unknown) => raw as Move;

describe("a line's slide", () => {
  it("goes the way it says, counts 1, and is kept with its way", () => {
    expect(drums({ slide: 0, by: 1 })).toBe("3,4,1,2,8,6,5,7,9");
    expect(drums({ slide: 0, by: -1 })).toBe("1,3,4,2,8,6,5,7,9");
    // The columns come after the rows.
    expect(drums({ slide: 3, by: 1 })).toBe("5,1,3,4,8,6,2,7,9");
    const next = game.executeMove(play().s, { slide: 0, by: -2 });
    expect([next.count, next.slid]).toEqual([1, { slide: 0, by: -2 }]);
  });

  it.each([
    ["no squares", { slide: 0, by: 0 }],
    ["a whole turn", { slide: 0, by: 3 }],
    ["a whole turn back", { slide: 0, by: -3 }],
    ["part of a square", { slide: 0, by: 0.5 }],
    ["no distance", { slide: 0 }],
    ["a line that never slides", { slide: 1, by: 1 }],
    ["no line of the grid", { slide: 6, by: 1 }],
    ["a line by its name", { slide: "0", by: 1 }],
  ])("is refused: %s", (_, raw) => {
    const { s } = play();
    expect(() => game.executeMove(s, saved(raw))).toThrow();
    expect(s.position.drum.join()).toBe(START);
  });

  it("is never a whole turn, even by rules that allow one", () => {
    const sp = describedSpace(rolling.units, 3, 3);
    const any = { ...rolling.rules(sp, {}, []), legal: () => true };
    const { position } = play().s;
    const of = (by: number) =>
      compiledSlide(rolling.play.gesture, any, sp, position, { slide: 0, by });
    expect([of(3), of(-3)]).toEqual([null, null]);
    expect(of(-2)).toEqual({ move: "roll", L: 0, t: 1, k: 1 });
  });

  it("is refused in a game whose lines do not slide", () => {
    const still = positionPlay("rolling", rolling);
    expect(() => still.executeMove(play().s, { slide: 0, by: 1 })).toThrow();
  });

  it("throws where the compiled move does something else", () => {
    const { slides, line, to, by } = rolling.play.gesture;
    const backward = positionPlay(
      "backward",
      {
        ...rolling,
        rules: (...on: Parameters<typeof rolling.rules>) => {
          const rules = rolling.rules(...on);
          const back = (m: rolling.Move): rolling.Move => ({ ...m, k: 3 - m.k });
          return { ...rules, play: (p, m) => rules.play(p, back(m)) };
        },
      } satisfies typeof rolling,
      null,
      null,
      false,
      { slides, line, to, by },
    );
    expect(() => backward.executeMove(play().s, { slide: 0, by: 1 })).toThrow(
      "does not slide one line whole",
    );
  });
});

describe("an arrow at a line's end", () => {
  it.each([
    ["left", -1, 0, { slide: 0, by: -1 }],
    ["right", 3, 2, { slide: 2, by: 1 }],
    ["top", 1, -1, { slide: 4, by: -1 }],
    ["bottom", 2, 3, { slide: 5, by: 1 }],
  ])("at the %s slides it that way, and by the right button the other", (_, x, y, m) => {
    expect(play().at(x, y, LEFT_BUTTON)).toEqual(m);
    expect(play().at(x, y, RIGHT_BUTTON)).toEqual({ ...m, by: -m.by });
  });

  it("is not there for a line no move slides, nor off a corner", () => {
    for (const button of [LEFT_BUTTON, RIGHT_BUTTON]) {
      expect(play().at(-1, 1, button)).toBeNull();
      expect(play().at(3, 1, button)).toBeNull();
      expect(play().at(-1, -1, button)).toBeNull();
    }
  });

  it("takes the cursor off the board, even where it is not there", () => {
    const { at, put, cursor } = play();
    put(0, 0);
    expect(at(-1, 1, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(cursor()).toEqual([0, 0, false]);
  });

  it("is pressed by Enter and Space, once the cursor shows", () => {
    const { key, put, ui } = play();
    put(-1, 0);
    expect(key(CURSOR_SELECT)).toEqual({ slide: 0, by: -1 });
    expect(key(CURSOR_SELECT2)).toEqual({ slide: 0, by: 1 });
    if (ui.cursor) ui.cursor.visible = false;
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
  });
});

describe("a line dragged by a square", () => {
  it("slides by the nearest whole number of squares", () => {
    expect(play().drag(0, 0, 1.2, 0)).toEqual({ slide: 0, by: 1 });
    expect(play().drag(1, 2, 0.1, -0.8)).toEqual({ slide: 4, by: -1 });
    expect(play().drag(0, 0, 0.3, 0)).toBe(UI_UPDATE);
  });

  it("goes the shorter way round, and nowhere for a whole turn", () => {
    const four = { params: "4x3", desc: "4,1,3,2,8,6,5,7,9,10,11,12" };
    expect(play(four).drag(0, 0, 3, 0)).toEqual({ slide: 0, by: -1 });
    expect(play(four).drag(3, 0, -3, 0)).toEqual({ slide: 0, by: 1 });
    expect(play(four).drag(0, 0, 4, 0)).toBe(UI_UPDATE);
    expect(play(four).drag(0, 0, 2, 0)).toEqual({ slide: 0, by: 2 });
  });

  it("is dragged by a finger held until it is the right button", () => {
    expect(play().drag(0, 0, 1, 0, true)).toEqual({ slide: 0, by: 1 });
    const { at } = play();
    expect(at(0, 0, RIGHT_BUTTON)).toBe(UI_UPDATE);
    expect(at(0, 0, RIGHT_RELEASE)).toBe(UI_UPDATE);
  });

  it("keeps the line it took first", () => {
    const { at } = play();
    at(0, 0, LEFT_BUTTON);
    at(1, 0, LEFT_DRAG);
    at(1, 2, LEFT_DRAG);
    expect(at(1, 2, LEFT_RELEASE)).toEqual({ slide: 0, by: 1 });
  });

  it("stays where no move slides it, and its column still slides", () => {
    expect(play().drag(0, 1, 1, 0)).toBe(UI_UPDATE);
    expect(play().drag(0, 1, 0, 1)).toEqual({ slide: 3, by: 1 });
  });

  it("has no animation after it, and the next change has one", () => {
    const { s, ui, drag } = play();
    const made = drag(0, 0, 1, 0);
    if (made === null || made === UI_UPDATE) throw new Error("no move");
    const next = game.executeMove(s, made);
    game.changedState?.(ui, s, next);
    expect(game.animLength(s, next, 1, ui)).toBe(0);
    game.changedState?.(ui, next, s);
    expect(game.animLength(next, s, -1, ui)).toBeGreaterThan(0);
  });

  it("is let go of by a key's move, which has its animation", () => {
    const { s, ui, at } = play();
    at(0, 0, LEFT_BUTTON);
    at(1, 0, LEFT_DRAG);
    const next = game.executeMove(s, { slide: 3, by: 1 });
    game.changedState?.(ui, s, next);
    expect(ui.dragged).toBeNull();
    expect(game.animLength(s, next, 1, ui)).toBeGreaterThan(0);
  });

  it("is not, where the squares slide nothing", () => {
    const { at } = play({ of: arrowsOnly });
    expect(at(0, 0, LEFT_BUTTON)).toBeNull();
    expect(at(1, 0, LEFT_DRAG)).toBeNull();
    expect(at(1, 0, LEFT_RELEASE)).toBeNull();
  });
});

describe("the cursor of a board whose squares slide their lines", () => {
  it("walks the squares and the arrows, turning each corner", () => {
    const { key, cursor } = play();
    const walked = [
      CURSOR_LEFT,
      CURSOR_UP,
      CURSOR_RIGHT,
      CURSOR_RIGHT,
      CURSOR_RIGHT,
      CURSOR_LEFT,
    ].map((k) => {
      key(k);
      return cursor().slice(0, 2).join();
    });
    expect(walked).toEqual(["-1,0", "0,-1", "1,-1", "2,-1", "3,0", "2,0"]);
  });

  it("passes over an arrow that is not there", () => {
    const { key, cursor, put } = play();
    put(-1, 0);
    key(CURSOR_DOWN);
    expect(cursor()).toEqual([-1, 2, true]);
    key(CURSOR_UP);
    expect(cursor()).toEqual([-1, 0, true]);
    // Beside the second row there is none to step out to.
    put(0, 1);
    expect(key(CURSOR_LEFT)).toBeNull();
    expect(cursor()).toEqual([0, 1, true]);
  });

  it("does not step away from the grid", () => {
    const { key, cursor, put } = play();
    put(0, -1);
    expect(key(CURSOR_UP)).toBeNull();
    expect(cursor()).toEqual([0, -1, true]);
  });

  it.each([
    ["Ctrl, round the edge with its piece", MOD_CTRL, [2, 0, true]],
    ["Shift, and stays", MOD_SHFT, [0, 0, true]],
  ])("slides its line with %s", (_, modifier, after) => {
    const { key, cursor } = play();
    expect(key(CURSOR_LEFT | modifier)).toBe(UI_UPDATE);
    expect(key(CURSOR_LEFT | modifier)).toEqual({ slide: 0, by: -1 });
    expect(cursor()).toEqual(after);
  });

  it("slides nothing from an arrow, and stays by a line no move slides", () => {
    const { key, cursor, put } = play();
    put(-1, 0);
    expect(key(CURSOR_DOWN | MOD_CTRL)).toBeNull();
    put(0, 1);
    expect(key(CURSOR_RIGHT | MOD_CTRL)).toBeNull();
    expect(cursor()).toEqual([0, 1, true]);
  });

  it("is locked to its piece by Enter and to its place by Space", () => {
    const { key, cursor, put, ui } = play();
    put(0, 0);
    key(CURSOR_SELECT);
    expect(key(CURSOR_RIGHT)).toEqual({ slide: 0, by: 1 });
    expect(cursor()).toEqual([1, 0, true]);
    key(CURSOR_SELECT2);
    expect(key(CURSOR_DOWN)).toEqual({ slide: 4, by: 1 });
    expect(cursor()).toEqual([1, 0, true]);
    key(CURSOR_SELECT2);
    expect(ui.lock).toBeNull();
    expect(key(CURSOR_DOWN)).toBe(UI_UPDATE);
    expect(cursor()).toEqual([1, 1, true]);
  });

  it("stays under Shift where it is locked to its piece", () => {
    const { key, cursor, put } = play();
    put(0, 0);
    key(CURSOR_SELECT);
    expect(key(CURSOR_RIGHT | MOD_SHFT)).toEqual({ slide: 0, by: 1 });
    expect(cursor()).toEqual([0, 0, true]);
  });
});

describe("the cursor of a board with arrows alone", () => {
  it("starts on the first arrow there is", () => {
    const { cursor } = play({ of: arrowsOnly });
    expect(cursor()).toEqual([0, -1, false]);
    // With no column that slides, the first is at the right of the first row.
    const { s } = play();
    const rowsOnly = slideInput(
      { slides: "roll", line: "L", to: "t", by: "k" },
      {
        spaceOf: () => describedSpace(rolling.units, 3, 3),
        rulesOf: () => {
          const rules = rolling.rules(describedSpace(rolling.units, 3, 3), {}, []);
          return { ...rules, legal: (p, m) => m.L < 3 && rules.legal(p, m) };
        },
      },
    );
    expect(rowsOnly.newUi(s).cursor).toMatchObject({ x: 3, y: 0 });
  });

  it("goes round them both ways, turning a corner by either key", () => {
    const { key, cursor } = play({ of: arrowsOnly });
    const go = (k: number) => {
      key(k);
      return cursor().slice(0, 2).join();
    };
    expect(go(CURSOR_LEFT)).toBe("-1,0");
    expect(go(CURSOR_DOWN)).toBe("-1,2");
    expect(go(CURSOR_RIGHT)).toBe("0,3");
    expect(go(CURSOR_UP)).toBe("-1,2");
    expect(go(CURSOR_DOWN)).toBe("0,3");
    expect(go(CURSOR_RIGHT)).toBe("1,3");
    // From the middle of a side, a step onto the grid goes nowhere.
    expect(go(CURSOR_UP)).toBe("1,3");
  });
});
