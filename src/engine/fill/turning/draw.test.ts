/**
 * How a board of turned pieces (`play.turns`) is drawn, on the `turning`
 * fixture: the walls and the border that stands in for them, the box on a dead
 * end and on the source, a locked square's surface, the notes on the sides, a
 * turn's spin, the view's scroll, the breaking sides in red and the win flash
 * spreading from the source along the wires.
 */

import { describe, expect, it } from "vitest";
import * as turning from "../../../generated/engine/testing/fixtures/turning/turning.compiled.ts";
import { DIRECTIONS, dirX, dirY } from "../../board/square-edges.ts";
import { COL_ERROR, COL_FLASH, COL_FLASH_LEAD } from "../../color/roles.ts";
import { type Flash, NO_FLASH } from "../../render/win-wave.ts";
import { preferredDrawState } from "../../testing/preferred-draw-state.ts";
import { opsOfKind, RecordingDrawing } from "../../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND, renderScenario } from "../../testing/render-scenario.ts";
import { expectWinFlashTravels, winFlashRun } from "../../testing/win-flash.ts";
import { spaceOf } from "../board.ts";
import { fillGame } from "../game.ts";
import type { FillMove } from "../notes.ts";
import { TURN_TIME } from "./draw.ts";
import { boardMargin, COL_LOCKED, COL_PENCIL, COL_POWERED, COL_WALL } from "./tile.ts";
import { WIRE, wallsOf } from "./turning.ts";
import { turnedView, turningUi } from "./ui.ts";

const game = fillGame("turning", turning);
/** A comb: a spine down the middle column and a dead end each side of it,
 * the top left dead end dealt turned down. */
const ID = "3x3:8d41f4174";
const params = { w: 3, h: 3, diff: 0, sizes: { wrap: 0 } };
const fresh = () => game.newState(params, "8d41f4174");
/** The turn that solves the comb. */
const SOLVING: FillMove = { turn: [0, 1] };

const draw = (moves: FillMove[] = [], id = ID) =>
  renderScenario({ game, id, moves, settle: true }).recording.ops;
const rects = (ops: ReturnType<typeof draw>, color: number) =>
  opsOfKind(ops, "rect").filter((o) => o.color === color);
const polygons = (ops: ReturnType<typeof draw>, fill: number) =>
  opsOfKind(ops, "polygon").filter((o) => o.fill === fill);

describe("a board of turned pieces, drawn", () => {
  it("walls the edge of a grid that does not wrap, and each dealt wall", () => {
    const b = fresh();
    // Every outer side is walled, and no inner one.
    const walls = wallsOf(turning, b);
    for (let i = 0; i < 9; i++)
      for (const d of DIRECTIONS) {
        const x = (i % 3) + dirX(d);
        const y = Math.floor(i / 3) + dirY(d);
        expect((walls[i] & d) !== 0).toBe(x < 0 || x > 2 || y < 0 || y > 2);
      }
    expect(rects(draw(), COL_WALL).length).toBeGreaterThan(0);
    // A wrapping board with no dealt wall has none.
    const open = draw([], "3x3w:8d41f4174");
    expect(rects(open, COL_WALL)).toEqual([]);
    const walled = draw([], "3x3w:8d4v1f4174");
    expect(rects(walled, COL_WALL).length).toBeGreaterThan(0);
  });

  it("boxes each dead end and the source, and lights the wires joined to it", () => {
    const ops = draw();
    // Five squares are lit from the middle: the spine and the three squares
    // joined to it. A box is one outline and one fill.
    expect(polygons(ops, COL_POWERED).length).toBeGreaterThan(0);
    const before = polygons(ops, COL_POWERED).length;
    expect(polygons(draw([SOLVING]), COL_POWERED).length).toBeGreaterThan(before);
  });

  it("draws a locked square, and no other, on the lifted surface", () => {
    expect(rects(draw(), COL_LOCKED)).toEqual([]);
    expect(rects(draw([{ lock: [4, 1] }]), COL_LOCKED)).toHaveLength(1);
  });

  it("draws a side note on both its squares, and none on a wall", () => {
    const sp = spaceOf(turning, fresh());
    const side = sp.edgeOf(0, 3);
    expect(rects(draw(), COL_PENCIL)).toEqual([]);
    expect(rects(draw([{ set: [side, WIRE] }]), COL_PENCIL)).toHaveLength(2);
  });

  it("spins a turned square, and nothing else animates", () => {
    const turned = game.executeMove(fresh(), SOLVING);
    expect(game.animLength?.(fresh(), turned, 1, game.newUi(turned))).toBe(TURN_TIME);
    expect(game.animLength?.(turned, fresh(), -1, game.newUi(turned))).toBe(TURN_TIME);
    const locked = game.executeMove(turned, { lock: [0, 1] });
    expect(game.animLength?.(turned, locked, 1, game.newUi(turned))).toBe(0);

    // Half way through, the square's box is drawn at an angle.
    const ds = preferredDrawState(game, fresh());
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    const frame = {
      prev: fresh(),
      state: turned,
      dir: 1,
      ui: game.newUi(turned),
      animTime: TURN_TIME / 2,
      flash: NO_FLASH,
    };
    game.redraw(dr, ds, frame);
    const boxes = opsOfKind(dr.ops, "polygon").filter((o) => o.points.length === 4);
    const tilted = boxes.filter((o) => new Set(o.points.map(([x]) => x)).size > 2);
    expect(tilted.length).toBeGreaterThan(0);
  });

  it("draws the squares scrolled by the view's origin", () => {
    const b = game.newState({ ...params, sizes: { wrap: 1 } }, "8d41f4174");
    const at = (x: number) => {
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      const ui = game.newUi(b);
      turningUi.of(ui).view = { ...turnedView(ui), origin: { x, y: 0 } };
      game.redraw(dr, preferredDrawState(game, b), {
        prev: null,
        state: b,
        dir: 1,
        ui,
        animTime: 0,
        flash: NO_FLASH,
      });
      return dr.ops;
    };
    expect(at(1)).not.toEqual(at(0));
    expect(at(3)).toEqual(at(0));
  });

  it("draws a broken rule's sides in the error red", () => {
    expect(polygons(draw(), COL_ERROR)).toEqual([]);
    const sp = spaceOf(turning, fresh());
    // A dead end noted with a wire on both its sides.
    const both = draw([{ set: [sp.edgeOf(0, 1), WIRE, sp.edgeOf(0, 3), WIRE] }]);
    expect(polygons(both, COL_ERROR).length).toBeGreaterThan(0);
  });

  it("circles a loop of squares not yet locked, unless the preference is off", () => {
    // The middle column of the wrapping comb, its two T pieces turned to
    // wire up and down: a loop round the grid's edge.
    const id = "3x3w:8d41f4174";
    const moves: FillMove[] = [{ turn: [1, 1] }, { turn: [7, 1] }];
    const red = (preferences?: Record<string, boolean>) =>
      polygons(
        renderScenario({ game, id, moves, settle: true, preferences }).recording.ops,
        COL_ERROR,
      ).length;
    expect(red()).toBeGreaterThan(0);
    expect(red({ "unlocked-loops": false })).toBe(0);
  });

  it("flashes the wires from the source outward when the board is solved", () => {
    const solved = game.executeMove(fresh(), SOLVING);
    expect(game.status(solved)).toBe("solved");
    const ds = preferredDrawState(game, solved);
    const ts = ds.tileSize;
    const ui = game.newUi(solved);
    const slots = new Set<number>();
    const lit = (flash: Flash): number[] => {
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      game.redraw(dr, preferredDrawState(game, solved), {
        prev: null,
        state: solved,
        dir: 1,
        ui,
        animTime: 0,
        flash,
      });
      const m = boardMargin(ts);
      const cells = opsOfKind(dr.ops, "polygon")
        .filter((o) => o.fill === COL_FLASH || o.fill === COL_FLASH_LEAD)
        .map((o) => {
          slots.add(o.fill as number);
          const xs = o.points.map(([x]) => x);
          const ys = o.points.map(([, y]) => y);
          const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
          const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
          return Math.floor((cy - m) / ts) * 3 + Math.floor((cx - m) / ts);
        });
      return [...new Set(cells)];
    };
    expect(lit(NO_FLASH)).toEqual([]);
    // The comb from its middle: one step to the spine's ends and the middle
    // row's dead ends, two to the other four.
    const distance = [2, 1, 2, 1, 0, 1, 2, 1, 2];
    const run = winFlashRun(lit, (frame) => frame, 150);
    expectWinFlashTravels(run, 9, (i) => distance[i]);
    expect(run.frames[0]).toEqual([4]);
    expect(slots).toEqual(new Set([COL_FLASH, COL_FLASH_LEAD]));
  });
});
