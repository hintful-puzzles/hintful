/**
 * **Whether a drag means anything is asked of a game without touching it**
 * (`InputSession.dragAddsNothing`), swept through the real registry, so a game
 * is covered the day it is registered: asking leaves the board, the `Ui`, the
 * history and the frame as they were, and the press open.
 *
 * And the answer is the game's own: a drag that does only what a tap does
 * (at its start, or where it lifts) pans, and one that marks the board does
 * not.
 */

import { describe, expect, it } from "vitest";
import "../generated/games.ts";
import type { Point } from "../engine/contract/types.ts";
import { LEFT_BUTTON, LEFT_RELEASE } from "../engine/input/pointer.ts";
import { REGISTERED_GAMES } from "../engine/testing/enrollment.ts";
import { probeBoard, probePoints } from "../engine/testing/input-probe.ts";

function gameOf(id: string) {
  const game = REGISTERED_GAMES.find(([name]) => name === id)?.[1];
  if (!game) throw new Error(`${id} is not registered`);
  return game;
}

/** The answers at the middle of every square of `id`'s opening board, for a
 * drag two squares to the right. */
function answers(id: string): boolean[] {
  const b = probeBoard(gameOf(id), id);
  const t = b.tileSize;
  const found: boolean[] = [];
  for (const p of probePoints(b.size)) {
    b.reset();
    if (!b.m.processInput(p.x, p.y, LEFT_BUTTON)) continue;
    found.push(b.m.dragAddsNothing(p, { x: p.x + 2 * t, y: p.y }, LEFT_BUTTON));
    b.m.cancelPress();
  }
  return found;
}

describe("whether a drag means anything is the game's own answer", () => {
  it("a Thrums drag from one thread onto another marks a wait", () => {
    const found = answers("thrums");
    expect(found.length).toBeGreaterThan(50);
    // Most squares hold a thread, so a drag two squares long mostly reaches
    // another; one that runs along its own thread lets it go.
    expect(found.filter(Boolean).length / found.length).toBeLessThan(0.5);
  });

  it("a Solo drag does nothing", () => {
    const found = answers("solo");
    expect(found.length).toBeGreaterThan(50);
    expect(found.every(Boolean)).toBe(true);
  });

  it("a Light Up drag puts a bulb only where it began, as a tap does", () => {
    const found = answers("lightup");
    expect(found.length).toBeGreaterThan(30);
    expect(found.every(Boolean)).toBe(true);
  });

  it("a Mosaic drag paints the squares it crosses", () => {
    const found = answers("mosaic");
    expect(found.length).toBeGreaterThan(50);
    expect(found.filter(Boolean).length / found.length).toBeLessThan(0.25);
  });
});

describe("asking leaves the game as it was", () => {
  for (const [id, game] of REGISTERED_GAMES) {
    it(`${id}: board, Ui, history and frame, with the press still open`, () => {
      const b = probeBoard(game, id);
      const t = b.tileSize;
      let asked = 0;
      for (const p of probePoints(b.size)) {
        if (asked === 30) break;
        b.reset();
        if (!b.m.processInput(p.x, p.y, LEFT_BUTTON)) {
          b.m.processInput(p.x, p.y, LEFT_RELEASE);
          continue;
        }
        const held = b.held();
        const redraws = b.redraws();
        const to: Point = { x: p.x + 3 * t, y: p.y + t };
        b.m.dragAddsNothing(p, to, LEFT_BUTTON);
        expect(b.held(), `asked at ${p.x},${p.y}`).toBe(held);
        expect(b.redraws()).toBe(redraws);
        b.m.processInput(p.x, p.y, LEFT_RELEASE);
        asked++;
      }
      expect(asked, "no press was claimed, so nothing was asked").toBeGreaterThan(0);
    });
  }
});
