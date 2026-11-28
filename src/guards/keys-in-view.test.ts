/**
 * **A zoomed board can follow the keys in every game** (`canvas-sizing`,
 * "What the board points at is brought into view").
 *
 * The midend says where the keys act (`keysActIn`): the game's own answer
 * (`Game.keysActAt`), its targets' geometry, or the shown cursor, found by
 * drawing the board without it. Each game is walked with the keys, and after
 * each it takes:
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
import "../games/index.ts";
import { assertNever } from "../engine/contract/assert-never.ts";
import type { Rect } from "../engine/contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
} from "../engine/input/pointer.ts";
import { builtGames } from "../engine/testing/enrollment.ts";
import { type AnyMidend, probeBoard } from "../engine/testing/input-probe.ts";
import { type DrawOp, RecordingDrawing } from "../engine/testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../engine/testing/render-scenario.ts";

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

it("says where the keys act after each key a game takes", () => {
  const wrong = new Set<string>();
  const unmoved: string[] = [];
  let games = 0;
  const answers = { own: 0, drawn: 0 };
  for (const { id, game } of builtGames()) {
    games++;
    const b = probeBoard(game, id);
    let taken = 0;
    for (const key of KEYS) {
      const before = b.answers();
      b.m.processInput(0, 0, key);
      if (b.answers() === before) continue;
      taken++;
      const at = b.m.keysActIn();
      if (at === null) {
        wrong.add(`${id}: nowhere`);
        continue;
      }
      if (at === "cursor") answers.drawn++;
      else answers.own++;
      const { cursor } = b.live().ui as { cursor?: { visible: boolean } };
      if (cursor?.visible !== true) continue;
      const drawn = drawnOfCursor(b.m);
      if (drawn === null) wrong.add(`${id}: its cursor draws nothing`);
      else if (at !== "cursor") {
        if (!overlap(at, drawn)) wrong.add(`${id}: apart from its cursor`);
      } else if (Math.max(drawn.w, drawn.h) > WIDEST * b.tileSize)
        wrong.add(`${id}: its cursor draws more than itself; declare keysActAt`);
    }
    if (taken === 0) unmoved.push(id);
  }
  expect([...wrong]).toEqual([]);
  expect(unmoved, "games that took no key, so were not looked at").toEqual([]);
  expect(games).toBeGreaterThanOrEqual(60);
  // Both ways of answering were looked at.
  expect(answers.own).toBeGreaterThan(100);
  expect(answers.drawn).toBeGreaterThan(100);
});
