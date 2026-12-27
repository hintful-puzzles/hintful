/**
 * **A zoomed board can follow the keys in every game** (`canvas-sizing`,
 * "What the board points at is brought into view").
 *
 * The midend says where the keys act (`keysActIn`): the game's own answer
 * (`Game.keysActAt`), its targets' geometry, or the shown cursor, found by
 * drawing the board without it. Each game is walked with the keys, and a
 * digit is typed at a tapped square until one hides the cursor. After each
 * key taken in the walk, and after that digit:
 *
 * - there is an answer. A game that neither holds a `ui.cursor` nor declares
 *   `keysActAt` has none.
 * - a shown cursor draws something. One that draws nothing cannot be found,
 *   and the player cannot see it either.
 * - where the drawing is the answer, it is small. A cursor that also washes
 *   its run draws a box wider than a zoomed view, which would show the run's
 *   start and not the cursor.
 * - where something else is the answer, it lies on what the cursor draws.
 */
import { expect, it } from "vitest";
import "../generated/games.ts";
import { assertNever } from "../engine/contract/assert-never.ts";
import type { Rect } from "../engine/contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
  LEFT_BUTTON,
  LEFT_RELEASE,
} from "../engine/input/pointer.ts";
import { REGISTERED_GAMES } from "../engine/testing/enrollment.ts";
import { type AnyMidend, probeBoard } from "../engine/testing/input-probe.ts";
import { type DrawOp, RecordingDrawing } from "../engine/testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../engine/testing/render-scenario.ts";
import { itOverWholeSweep } from "../engine/testing/slow.ts";

const KEYS = [
  CURSOR_RIGHT,
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_UP,
  CURSOR_SELECT,
  CURSOR_RIGHT,
  CURSOR_DOWN,
  CURSOR_SELECT,
  CURSOR_LEFT,
];

/** Typed at a tapped square. */
const DIGIT = "1".charCodeAt(0);

/** How many points a side of the board is tapped at. */
const TAPS = 6;

/** The most tiles what a cursor draws may span and be followed by it. */
const WIDEST = 2;

/** The corners of what `op` paints. */
function corners(op: DrawOp): (readonly [number, number])[] {
  switch (op.op) {
    case "rect":
    case "hatch":
    case "ring":
      return [
        [op.x, op.y],
        [op.x + op.w, op.y + op.h],
      ];
    case "line":
      return [
        [op.x1, op.y1],
        [op.x2, op.y2],
      ];
    case "polygon":
      return [...op.points];
    case "circle":
      return [
        [op.cx - op.r, op.cy - op.r],
        [op.cx + op.r, op.cy + op.r],
      ];
    case "text":
      return [[op.x, op.y]];
    case "clip":
    case "unclip":
      return [];
    default:
      return assertNever(op, "a drawing op");
  }
}

/** What the board draws of its cursor, or `null` for nothing. */
function drawnOfCursor(m: AnyMidend): Rect | null {
  const frame = (hidden: "cursor" | null) => {
    const dr = new RecordingDrawing(m.getColorPalette(DEFAULT_BACKGROUND));
    m.drawApart(dr, hidden);
    return new Map(dr.ops.map((op) => [JSON.stringify(op), op]));
  };
  const [shown, without] = [frame(null), frame("cursor")];
  const at = [
    ...[...shown].filter(([key]) => !without.has(key)),
    ...[...without].filter(([key]) => !shown.has(key)),
  ].flatMap(([, op]) => corners(op));
  if (at.length === 0) return null;
  const x = Math.min(...at.map((p) => p[0]));
  const y = Math.min(...at.map((p) => p[1]));
  return {
    x,
    y,
    w: Math.max(...at.map((p) => p[0])) - x,
    h: Math.max(...at.map((p) => p[1])) - y,
  };
}

const overlap = (a: Rect, b: Rect): boolean =>
  a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;

/** Games in which a digit typed at a tapped square hid the cursor. */
const putAway = new Set<string>();
const answers = { own: 0, drawn: 0 };

for (const [id, game] of REGISTERED_GAMES)
  it(`${id}: says where the keys act after each key it takes`, () => {
    const wrong = new Set<string>();
    const b = probeBoard(game, id);
    const isShown = () =>
      (b.live().ui as { cursor?: { visible: boolean } }).cursor?.visible === true;
    /** Judges the answer after a key the game took, with the cursor `seen`. */
    const judge = (seen: boolean) => {
      const at = b.m.keysActIn();
      if (at === null) {
        wrong.add(`${id}: nowhere`);
        return;
      }
      if (at === "cursor") answers.drawn++;
      else answers.own++;
      if (!seen) return;
      const drawn = drawnOfCursor(b.m);
      if (drawn === null) wrong.add(`${id}: its cursor draws nothing`);
      else if (at !== "cursor") {
        if (!overlap(at, drawn)) wrong.add(`${id}: apart from its cursor`);
      } else if (Math.max(drawn.w, drawn.h) > WIDEST * b.tileSize)
        wrong.add(`${id}: its cursor draws more than itself; declare keysActAt`);
    };
    let taken = 0;
    for (const key of KEYS) {
      const before = b.answers();
      b.m.processInput(0, 0, key);
      if (b.answers() === before) continue;
      taken++;
      judge(isShown());
    }
    b.reset();
    for (let i = 0; i < TAPS * TAPS && !putAway.has(id); i++) {
      const x = Math.floor((((i % TAPS) + 0.5) / TAPS) * b.size.w);
      const y = Math.floor(((Math.floor(i / TAPS) + 0.5) / TAPS) * b.size.h);
      b.m.processInput(x, y, LEFT_BUTTON);
      b.m.processInput(x, y, LEFT_RELEASE);
      if (!isShown()) continue;
      const before = b.answers();
      b.m.processInput(0, 0, DIGIT);
      if (b.answers() === before || isShown()) continue;
      putAway.add(id);
      judge(true);
    }
    expect([...wrong]).toEqual([]);
    expect(taken, "it took no key, so was not looked at").toBeGreaterThan(0);
  });

itOverWholeSweep("looked at both ways of answering, and at hidden cursors", () => {
  expect(REGISTERED_GAMES.length).toBeGreaterThanOrEqual(60);
  expect(putAway.size, "games whose digit hid the cursor").toBeGreaterThanOrEqual(10);
  expect(answers.own).toBeGreaterThan(100);
  expect(answers.drawn).toBeGreaterThan(100);
});
