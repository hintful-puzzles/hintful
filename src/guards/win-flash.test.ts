/**
 * Every game's win is the engine's traveling highlight.
 *
 * The engine owns the clock and the pace, and a game joins by asking
 * `flash.win` about its elements. A game that asks nothing compiles, plays, and
 * celebrates with nothing: so this paints each game's solved board through a
 * win flash and looks at the frames.
 */

import { beforeAll, describe, expect, it } from "vitest";
import { FLASH, FLASH_LEAD } from "../engine/color/palette.ts";
import type { Color } from "../engine/contract/types.ts";
import { LEFT_BUTTON, LEFT_RELEASE } from "../engine/input/pointer.ts";
import {
  type Flash,
  NO_FLASH,
  WIN_BODY,
  WIN_FLASH_S,
  WIN_LEAD,
  WIN_NONE,
  WIN_STILL_S,
} from "../engine/render/win-wave.ts";
import {
  REGISTERED_GAME_COUNT,
  REGISTERED_GAMES,
} from "../engine/testing/enrollment.ts";
import { type AnyGame, probeBoard } from "../engine/testing/input-probe.ts";
import { RecordingDrawing, rgbLabel } from "../engine/testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../engine/testing/render-scenario.ts";
import { winFlashAt } from "../engine/testing/win-flash.ts";

/** The games a solved board can be reached in without playing one: those with
 * a solver. The others pin their flash in their own tests. */
const solvable = REGISTERED_GAMES.filter(([, g]) => g.solve !== undefined);

/** A solved board of `id`, and a painter of it from a draw state that has
 * never painted, so a tile cache hides nothing. */
function solvedBoard(id: string, game: AnyGame): (flash: Flash) => string {
  const pb = probeBoard(game, id);
  pb.reset();
  if (pb.m.solve() !== null) {
    // A board that has no answer until it is opened (Mines): open it.
    const { w, h } = pb.size;
    pb.m.processInput(w / 2, h / 2, LEFT_BUTTON);
    pb.m.processInput(w / 2, h / 2, LEFT_RELEASE);
    if (pb.m.solve() !== null) throw new Error(`${id}: Solve refused its own deal`);
  }
  const { state, ui } = pb.live();
  expect(game.status(state)).toBe("solved");
  const tileSize = game.preferredTileSize;
  return (flash) => {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, game.newDrawState(state, tileSize), {
      prev: null,
      state,
      dir: 1,
      ui,
      animTime: 0,
      flash,
    });
    // What is seen, so without the palette indices: an element lit in a
    // color it already rests in (Path's yellow pair under the body) has not
    // changed, and only its other tone shows it.
    return JSON.stringify(dr.ops, (key, value: unknown) =>
      key === "color" || key === "fill" || key === "outline" ? undefined : value,
    );
  };
}

describe("the win flash, in every game", () => {
  it("has a population", () => {
    // Vacuity: derived from the registry, and nearly all of it.
    expect(solvable.length).toBeGreaterThanOrEqual(REGISTERED_GAME_COUNT - 2);
  });

  describe.each(solvable)("%s:", (id, game) => {
    let paint: (flash: Flash) => string;
    let settled: string;
    let frames: string[];
    const at = (seconds: number, still = false) =>
      paint(winFlashAt(seconds, paint, still));
    beforeAll(() => {
      paint = solvedBoard(id, game);
      settled = paint(NO_FLASH);
      // Instants across the flash, neither end among them.
      frames = Array.from({ length: 16 }, (_, i) => at((WIN_FLASH_S * (i + 1)) / 17));
    });

    it("lights something at every instant", () => {
      // Compared as booleans throughout: a frame is a board's worth of ops, and
      // a failure that prints two of them says nothing.
      expect(frames.map((frame) => frame !== settled)).not.toContain(false);
    });

    it("travels: what is lit early is not what is lit late", () => {
      expect(frames[1] === frames[13]).toBe(false);
      // And it is not a blink of the whole board: no two of these are alike.
      expect(new Set([frames[1], frames[5], frames[9], frames[13]]).size).toBe(4);
    });

    // The band test above passes a game whose highlight shows on some
    // elements and is invisible on others, and one that lights in a color of
    // its own. So each element is lit alone, in each tone. A tone that
    // changes the frame at all must paint something in its own color that
    // the settled board does not: a new shape, or one in that color wider
    // (Net's powered wire is the body's color, and a lit one swells). The two
    // tones must paint differently, which is what shows an element where one
    // of them is the color it rests in. A game asks once per element, in one
    // order every frame, which makes the nth question of a frame the nth
    // element.
    it("lights every element it asks about in the flash's two colors", () => {
      const opsOf = (frame: string): string[] =>
        (JSON.parse(frame) as unknown[]).map((op) => JSON.stringify(op));
      const settledOps = new Set(opsOf(settled));
      const anew = (color: Color) => (frame: string) =>
        opsOf(frame).some((op) => op.includes(rgbLabel(color)) && !settledOps.has(op));
      const tones = [
        { tone: WIN_BODY, inColor: anew(FLASH) },
        { tone: WIN_LEAD, inColor: anew(FLASH_LEAD) },
      ] as const;
      let asked = 0;
      paint({
        time: 0,
        winning: true,
        win: () => {
          asked++;
          return WIN_NONE;
        },
      });
      expect(asked).toBeGreaterThan(0);
      const unseen: string[] = [];
      for (let only = 0; only < asked; only++) {
        const [body, lead] = tones.map(({ tone, inColor }) => {
          let n = 0;
          const lit = paint({
            time: 0,
            winning: true,
            win: () => (n++ === only ? tone : WIN_NONE),
          });
          if (lit !== settled && !inColor(lit))
            unseen.push(`${only}: tone ${tone} paints another color`);
          return lit;
        });
        if (body === lead) unseen.push(`${only}: the two tones paint alike`);
      }
      expect(unseen).toEqual([]);
    });

    it("ends with nothing lit", () => {
      expect(at(WIN_FLASH_S) === settled).toBe(true);
    });

    it("paints nothing of a win during a flash that is not one", () => {
      expect(paint({ time: 0, winning: false, win: () => WIN_NONE }) === settled).toBe(
        true,
      );
    });

    it("holds still for a player who asked for reduced motion", () => {
      // The lead's tone, then the body's, each over the whole board at once.
      const lead = at(WIN_STILL_S * 0.1, true);
      const body = at(WIN_STILL_S * 0.5, true);
      expect(lead === body).toBe(false);
      expect(at(WIN_STILL_S * 0.8, true) === body).toBe(true);
      expect(lead === settled && body === settled).toBe(false);
    });
  });
});
