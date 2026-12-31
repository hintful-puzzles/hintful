/**
 * A board of strings, tubes that hang, on the `hanging` fixture: a run picked
 * up at any bead by pointer and by keyboard, and what each frame shows.
 */

import { describe, expect, it } from "vitest";
import * as hanging from "../../generated/engine/testing/fixtures/hanging/hanging.compiled.ts";
import { FREE } from "../color/colors.ts";
import { HELD } from "../color/palette.ts";
import { COL_CURSOR } from "../color/roles.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../input/pointer.ts";
import { easeOut } from "../render/easing.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { opened } from "../testing/dealt.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
  rgbLabel,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { LIFT } from "./carry-input.ts";
import { positionParts } from "./game.ts";
import type { PositionUi } from "./input.ts";
import { STRING_SECONDS, strungSeconds } from "./strings-draw.ts";
import { slotMiddle, stringDrop, tubeAt } from "./tubes-layout.ts";

const game = positionParts("hanging", hanging);
const TS = game.preferredTileSize;
const PARAMS = "2h3e1";
/** Strings 0: a a b, 1: b b a, 2 free. */
const DESC = "aab,bba,";
const W = 3;
const B = { w: W, h: 3, hangs: true };
const cell = (t: number, y: number): number => y * W + t;
const middle = (t: number, y: number): Point => slotMiddle(B, TS, cell(t, y));

function play(params = PARAMS, desc = DESC) {
  const board = opened(game, params, desc, TS);
  return {
    ...board,
    at: (t: number, y: number, button: number) => board.press(middle(t, y), button),
  };
}

const hang = (f: number, t: number) => ({ move: "hang", f, t }) as const;
const made = play().s;
const aside = game.executeMove(made, hang(cell(0, 2), cell(2, 0)));
const done = game.executeMove(aside, hang(cell(1, 2), cell(0, 2)));

describe("a run of beads carried by the pointer", () => {
  it("is every bead from the one pressed, dropped on a string anywhere in it", () => {
    const { ui, at } = play();
    expect(at(1, 1, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(cell(1, 1));
    at(2, 2, LEFT_DRAG);
    expect(at(2, 2, LEFT_RELEASE)).toEqual(hang(cell(1, 1), cell(2, 0)));
  });

  it("is put back by a tap on any of its beads, where they hang picked up", () => {
    for (const y of [1, 2]) {
      const { ui, at, press } = play();
      at(1, 1, LEFT_BUTTON);
      at(1, 1, LEFT_RELEASE);
      expect(LIFT.of(ui).lifted?.dragged).toBe(false);
      const p = { x: middle(1, y).x, y: middle(1, y).y + stringDrop(TS) };
      press(p, LEFT_BUTTON);
      expect(press(p, LEFT_RELEASE)).toBe(UI_UPDATE);
      expect(LIFT.of(ui).lifted).toBeNull();
    }
  });

  it("is taken from higher up by a tap above it", () => {
    const { ui, at } = play();
    at(1, 2, LEFT_BUTTON);
    at(1, 2, LEFT_RELEASE);
    at(1, 0, LEFT_BUTTON);
    at(1, 0, LEFT_RELEASE);
    expect(LIFT.of(ui).lifted?.from).toBe(cell(1, 0));
  });

  it("goes to no string that is gone", () => {
    const { ui } = play();
    const send = (t: number, button: number) =>
      game.interpretMove(done, ui, game.newDrawState(done, TS), middle(t, 0), button);
    // String 0 is finished, and string 1 holds two beads.
    send(1, LEFT_BUTTON);
    expect(LIFT.of(ui).lifted?.from).toBe(cell(1, 0));
    expect(send(0, LEFT_RELEASE)).toBe(UI_UPDATE);
    send(1, LEFT_BUTTON);
    expect(send(2, LEFT_RELEASE)).toEqual(hang(cell(1, 0), cell(2, 1)));
  });

  it("begins at the last bead where the press is below it", () => {
    const { ui, at } = play(PARAMS, "ba,bb,aa");
    at(0, 2, LEFT_BUTTON);
    expect(LIFT.of(ui).lifted?.from).toBe(cell(0, 1));
  });

  it("is picked up at a bead with nowhere to go, and goes back", () => {
    // String 0 has room, under an a, and string 1 has none.
    const { ui, at } = play(PARAMS, "aa,bba,b");
    expect(at(2, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(cell(2, 0));
    expect(at(1, 0, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("is nothing on a string with no beads", () => {
    const { ui, at } = play();
    expect(at(2, 0, LEFT_BUTTON)).toBeNull();
    expect(LIFT.of(ui).lifted ?? null).toBeNull();
  });
});

describe("a run of beads carried by the keyboard", () => {
  it("is picked up at the cursor's bead and put down on the cursor's string", () => {
    const { s, ui, key, ds } = play();
    key(CURSOR_RIGHT);
    key(CURSOR_DOWN);
    expect(game.input.keysActAt?.(s, ui, ds)).toEqual(middle(1, 1));
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(cell(1, 1));
    key(CURSOR_RIGHT);
    // Where the run would land.
    expect(game.input.keysActAt?.(s, ui, ds)).toEqual(middle(2, 0));
    expect(key(CURSOR_SELECT)).toEqual(hang(cell(1, 1), cell(2, 0)));
  });

  it("stops at the ends of a string with no row beyond it", () => {
    const { ui, key } = play();
    key(CURSOR_DOWN);
    key(CURSOR_DOWN);
    expect(key(CURSOR_DOWN)).toBeNull();
    expect(ui.cursor).toMatchObject({ x: 0, y: 2 });
    expect(key(CURSOR_LEFT)).toBeNull();
  });

  it("goes past a string that is gone, and off the one its run finished", () => {
    const { ui } = play();
    // The cursor is on string 0, which the last move finished.
    game.changedState?.(ui, aside, done);
    expect(ui.cursor?.x).toBe(1);
    const press = (button: number) =>
      game.interpretMove(done, ui, game.newDrawState(done, TS), middle(0, 0), button);
    press(CURSOR_RIGHT);
    expect(ui.cursor?.x).toBe(2);
    press(CURSOR_LEFT);
    press(CURSOR_LEFT);
    expect(ui.cursor?.x).toBe(1);
  });

  it("goes past the ends of a string to the near end of the one beyond", () => {
    const { ui, key } = play("4h2e1", "ab,cd,ba,dc,");
    const perRow = 3;
    key(CURSOR_DOWN);
    key(CURSOR_DOWN);
    expect(ui.cursor).toMatchObject({ x: perRow, y: 0 });
    key(CURSOR_UP);
    expect(ui.cursor?.x).toBe(0);
    // Its last bead: another step up is its first.
    key(CURSOR_UP);
    expect(ui.cursor).toMatchObject({ x: 0, y: 0 });
  });
});

const LABELS = FREE.map(rgbLabel);
type State = typeof made;

function drawn(
  state: State,
  {
    prev = null,
    time = 0,
    dir = 1,
    ui = {},
  }: {
    prev?: State | null;
    time?: number;
    dir?: number;
    ui?: Partial<PositionUi>;
  } = {},
): readonly DrawOp[] {
  const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
  game.redraw(dr, game.newDrawState(state, TS), {
    prev,
    state,
    dir,
    ui: { ...game.newUi(state), ...ui },
    animTime: time,
    flash: NO_FLASH,
  });
  return dr.ops;
}

/** The beads drawn: where, their color as the board's value, and how big. */
const beads = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "circle")
    .filter((o) => LABELS.includes(o.fillRgb))
    .map((o) => ({ x: o.cx, y: o.cy, v: LABELS.indexOf(o.fillRgb) + 1, r: o.r }));
const places = (ops: readonly DrawOp[]) =>
  beads(ops).map(({ x, y, v }) => ({ x, y, v }));

/** The color each string's tie shows, 0 where it is plain. */
const ties = (ops: readonly DrawOp[]): number[] =>
  [0, 1, 2].map((t) => {
    const { inside } = tubeAt(B, TS, t);
    const tie = opsOfKind(ops, "polygon").find(
      (o) =>
        LABELS.includes(o.fillRgb) &&
        o.points.every(
          ([x, y]) => x >= inside.x && x <= inside.x + TS && y <= inside.y,
        ),
    );
    return tie === undefined ? 0 : LABELS.indexOf(tie.fillRgb) + 1;
  });

/** The rects drawn within string 0's width: its lane and its wire. */
const across = (ops: readonly DrawOp[]) => {
  const { inside } = tubeAt(B, TS, 0);
  return opsOfKind(ops, "rect").filter(
    (o) => o.x >= inside.x && o.x + o.w <= inside.x + TS,
  );
};
/** How long string 0's lane is drawn. */
const lane = (ops: readonly DrawOp[]): number =>
  across(ops).find((o) => o.w === TS)?.h ?? 0;

describe("a board of strings, drawn", () => {
  it("hangs each bead from its string's first slot, each string tied to its color", () => {
    const ops = drawn(made);
    expect(places(ops)).toEqual(
      [
        [1, 1, 2],
        [2, 2, 1],
      ].flatMap((string, t) => string.map((v, y) => ({ ...middle(t, y), v }))),
    );
    expect(ties(ops)).toEqual([1, 2, 0]);
  });

  it("drops the run picked up, ringed, whatever its colors", () => {
    const ops = drawn(made, {
      ui: LIFT.start(
        {},
        {
          dropped: null,
          traced: null,
          lifted: { from: cell(1, 1), dragged: false, pointer: null, again: false },
        },
      ),
    });
    const drop = stringDrop(TS);
    expect(places(ops).slice(3)).toEqual([
      { ...middle(1, 0), v: 2 },
      { x: middle(1, 1).x, y: middle(1, 1).y + drop, v: 2 },
      { x: middle(1, 2).x, y: middle(1, 2).y + drop, v: 1 },
    ]);
    const held = opsOfKind(ops, "circle").filter((o) => o.fillRgb === rgbLabel(HELD));
    expect(held).toHaveLength(2);
  });

  it("hangs a dragged run from the pointer, in its own colors", () => {
    const pointer = middle(2, 1);
    const ops = drawn(made, {
      ui: LIFT.start(
        {},
        {
          dropped: null,
          traced: null,
          lifted: { from: cell(1, 1), dragged: true, pointer, again: false },
        },
      ),
    });
    expect(places(ops).slice(-2)).toEqual([
      { ...pointer, v: 2 },
      { x: pointer.x, y: pointer.y + TS, v: 1 },
    ]);
  });

  it("shows the cursor round the bead it is on", () => {
    const at = (visible: boolean) =>
      drawn(made, { ui: { cursor: { x: 1, y: 1, visible } } }).filter(
        (o) => "color" in o && o.color === COL_CURSOR,
      ).length;
    expect(at(true)).toBeGreaterThan(0);
    expect(at(false)).toBe(0);
  });

  it("moves a run from slot to slot, and an undo back the same way", () => {
    const { moved } = STRING_SECONDS;
    expect(game.animLength(made, aside, 1, game.newUi(aside))).toBe(moved);
    const [a, z] = [middle(0, 2), middle(2, 0)];
    const half = { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2, v: 2 };
    const out = drawn(aside, { prev: made, time: moved / 2 });
    const back = drawn(made, { prev: aside, time: moved / 2, dir: -1 });
    expect(places(out).at(-1)).toEqual(half);
    expect(places(out)).toHaveLength(6);
    expect(places(back)).toEqual(places(out));
  });

  it("moves a run let go of by a drag from there, and an undo to its slot", () => {
    const { ui, at } = play();
    at(0, 2, LEFT_BUTTON);
    at(2, 1, LEFT_DRAG);
    const move = at(2, 1, LEFT_RELEASE);
    expect(move).toEqual(hang(cell(0, 2), cell(2, 0)));
    game.changedState?.(ui, made, aside);
    expect(LIFT.of(ui).dropped).toEqual(middle(2, 1));
    const first = places(drawn(aside, { prev: made, time: 1e-6, ui })).at(-1);
    expect(first?.x).toBeCloseTo(middle(2, 1).x, 0);
    expect(first?.y).toBeCloseTo(middle(2, 1).y, 0);
    game.changedState?.(ui, aside, made);
    expect(LIFT.of(ui).dropped).toBeNull();
  });

  it("takes a finished string up into its square, its beads one by one, and leaves nothing", () => {
    const { moved, full, gathered } = STRING_SECONDS;
    const whole = moved + full + 4 * gathered;
    expect(game.animLength(aside, done, 1, game.newUi(done))).toBeCloseTo(whole);
    /** The beads of the string `seconds` into the move by the player's clock,
     * which the midend eases. */
    const at = (seconds: number, back = false) =>
      drawn(back ? aside : done, {
        prev: back ? done : aside,
        time: easeOut(seconds / whole) * whole,
        dir: back ? -1 : 1,
      });
    const own = (ops: readonly DrawOp[]) => beads(ops).filter(({ v }) => v === 1);
    const size = Math.max(...beads(drawn(made)).map(({ r }) => r));
    // The full string is seen before any bead goes.
    expect(own(at(moved + full / 2))).toEqual(
      [0, 1, 2].map((y) => ({ ...middle(0, y), v: 1, r: size })),
    );
    // Half a bead in: each half a slot up, the first going into the square.
    const half = own(at(moved + full + gathered / 2));
    expect(half.map(({ y }) => y)).toEqual(
      [0, 1, 2].map((y) => expect.closeTo(middle(0, y).y - TS / 2, 0)),
    );
    expect(half[0].r).toBeLessThan(size);
    expect(half[1].r).toBe(size);
    // Then two are left, then one, and the square is still theirs.
    expect(own(at(moved + full + 1.5 * gathered))).toHaveLength(2);
    const last = at(moved + full + 2.5 * gathered);
    expect(own(last)).toHaveLength(1);
    expect(ties(last)).toEqual([1, 2, 0]);
    expect(lane(last)).toBeCloseTo(TS / 2, 0);
    // The square goes last.
    const bare = at(moved + full + 3.5 * gathered);
    expect(own(bare)).toHaveLength(0);
    expect(ties(bare)).toEqual([1, 2, 0]);
    // An undo gives them back the same way.
    expect(places(at(1.5 * gathered, true))).toEqual(places(last));
    expect(ties(drawn(done))).toEqual([0, 2, 0]);
    // Nothing of the string is left: no lane, no wire.
    expect(across(drawn(done))).toEqual([]);
    expect(lane(drawn(aside))).toBe(3 * TS);
    expect(places(drawn(done)).every(({ v }) => v === 2)).toBe(true);
  });

  it("gathers them on their own string where the other is left empty too", () => {
    // The last color's beads, two on the free string and one on its own.
    const last = game.newState(game.decodeParams(PARAMS), DESC);
    const at = (strings: number[][]): State => ({
      ...last,
      position: {
        ...last.position,
        bead: Int32Array.from(
          { length: 9 },
          (_, i) => strings[i % W][Math.floor(i / W)] ?? 0,
        ),
      },
    });
    const { moved, full } = STRING_SECONDS;
    const whole = strungSeconds(3, true);
    const time = easeOut((moved + full / 2) / whole) * whole;
    const over = at([[], [], []]);
    for (const [mine, free] of [
      [[2], [2, 2]],
      [[2, 2], [2]],
      // All of them at once, onto a string empty before and after.
      [[], [2, 2, 2]],
    ]) {
      const prev = at([[], mine, free]);
      expect(game.animLength(prev, over, 1, game.newUi(over))).toBeCloseTo(whole);
      const ops = drawn(over, { prev, time });
      expect(places(ops)).toEqual([0, 1, 2].map((y) => ({ ...middle(1, y), v: 2 })));
    }
  });

  it("shows a Solve's line at once", () => {
    const solved = game.executeMove(done, hang(cell(2, 0), cell(1, 2)));
    expect(game.animLength(made, solved, 1, game.newUi(solved))).toBe(0);
  });
});
