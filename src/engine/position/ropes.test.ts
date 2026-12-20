/**
 * A pile of ropes whose order is read at their dots, on the `roping`
 * fixture: its desc and the piles it refuses, the relations the desc reads
 * off the ropes, the rope deal, a press on a curve, the chain of dots a hint
 * names, and how the pile is drawn.
 */

import { describe, expect, it } from "vitest";
import * as roping from "../../generated/engine/testing/fixtures/roping/roping.compiled.ts";
import { COL_HINT_OUTLINE } from "../color/roles.ts";
import { DESC_HIDDEN_ORDER, loadDesc } from "../contract/desc-error.ts";
import { mark, phrase, unshaped } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import { LEFT_BUTTON, LEFT_RELEASE } from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { opsOfKind, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { encodePosition } from "./desc.ts";
import { positionParts } from "./game.ts";
import { ropedStart } from "./rope-deal.ts";
import {
  crossingsBetween,
  dotChain,
  dotsReadable,
  STICKS_SIDE,
  stickDistance2,
  sticksOf,
} from "./sticks.ts";
import { DOT, sticksLayout } from "./sticks-draw.ts";

const game = positionParts("roping", roping);
const TS = game.preferredTileSize;
const draw = roping.play.draw.sticks;

/**
 * Each rope from its first dot through its bend to its second dot, from the
 * bottom up. Rope 1's first dot sits on rope 0's bend, and rope 2's first dot
 * on rope 1's bend, so 2 lies over 1 over 0; rope 2 also crosses rope 0.
 * Rope 3 lies apart in a corner.
 */
const DESC =
  "100,500,500,450,900,500;500,450,600,300,800,150;600,300,300,400,200,700;800,750,850,800,900,900";
const start = () => game.newState(game.decodeParams("4"), DESC);
const layout = sticksLayout(draw, 4, TS);
const pixel = (p: Point): Point => layout.pixel(p);

describe("a pile of ropes' desc", () => {
  it("lists each rope's points, and writes them back", () => {
    const s = start();
    expect(Array.from(s.position.x2)).toEqual([500, 600, 300, 850]);
    expect(
      encodePosition(roping.play.id, s.board.w, { ...s.board, position: s.position }),
    ).toBe(DESC);
  });

  it("reads off the ropes which meet, and which have a dot on which", () => {
    const { dealt } = start().board;
    expect(dealt.meets).toEqual([[1, 2], [0, 2], [0, 1], []]);
    expect(dealt.dots).toEqual([[1], [2], [], []]);
  });

  it.each([
    [
      "two ropes that cross with no dot between them",
      "100,500,500,450,900,500;500,100,450,500,500,900",
    ],
    [
      "a dot on a rope where it does not bend",
      "100,500,500,450,900,500;300,475,350,300,400,100",
    ],
    [
      "a dot a fraction of a unit off a rope it is not on",
      "100,500,500,300,900,500;282,386,250,250,200,100",
    ],
    [
      "a dot on two ropes",
      "100,500,500,450,900,500;500,100,500,450,500,900;500,450,700,300,900,100",
    ],
  ])("is refused for %s", (_, desc) => {
    const n = desc.split(";").length;
    expect(loadDesc(game, game.decodeParams(String(n)), desc)).toEqual({
      ok: false,
      error: DESC_HIDDEN_ORDER,
    });
  });
});

describe("the pile a rope deal lays", () => {
  const seeds = Array.from({ length: 8 }, (_, k) => `ropes-${k}`);
  it.each(seeds)("can be read at its dots, and keeps its dots clear (%s)", (seed) => {
    const n = 8;
    const position = ropedStart(roping.start, n, randomNew(seed));
    const ropes = sticksOf(position, draw.ends);
    const read = dotsReadable(ropes);
    expect(read).not.toBeNull();
    const tile = STICKS_SIDE / sticksLayout(draw, n, TS).extent;
    // A dot on no rope keeps clear of every rope.
    for (const [i, s] of ropes.entries())
      for (const dot of [s.a, s.b])
        for (const [j, t] of ropes.entries())
          if (j !== i && !read?.dots[j].includes(i))
            expect(stickDistance2(dot, t)).toBeGreaterThan((0.4 * tile) ** 2);
    // Every rope is tied to the pile by a dot but the first.
    const tied = new Set(read?.dots.flatMap((d, j) => [j, ...d]));
    expect(tied.size).toBe(n);
  });

  it("lays ropes that cross, and not merely a chain of ties", () => {
    let crossings = 0;
    for (let k = 0; k < 4; k++) {
      const ropes = sticksOf(
        ropedStart(roping.start, 8, randomNew(`cross-${k}`)),
        draw.ends,
      );
      for (const [i, s] of ropes.entries())
        for (const t of ropes.slice(i + 1)) crossings += crossingsBetween(s, t).length;
    }
    expect(crossings).toBeGreaterThan(0);
  });
});

describe("a press on a rope", () => {
  function tap(p: Point, s = start()) {
    const ui = game.newUi(s);
    const ds = game.newDrawState(s, TS);
    const down = game.interpretMove(s, ui, ds, p, LEFT_BUTTON);
    return down === null ? null : game.interpretMove(s, ui, ds, p, LEFT_RELEASE);
  }

  it("takes the rope where it bends away from the line between its dots", () => {
    // Rope 2 bends through (300, 400), 71 units off the line from its first
    // dot (600, 300) to its second (200, 700): farther than a press reaches.
    const reach =
      (Math.max(layout.width, Math.round(TS * 0.3)) * STICKS_SIDE) / layout.area.w;
    expect(Math.abs(300 + 400 - 900) / Math.SQRT2).toBeGreaterThan(reach);
    expect(tap(pixel({ x: 300, y: 400 }))).toEqual({ move: "take", a: 2 });
  });
});

describe("a chain of dots", () => {
  it("shows a rope above one it crosses, a dot at a time from the top", () => {
    const s = start();
    const ropes = sticksOf(s.position, draw.ends);
    expect(dotChain(ropes, s.position.present, 2, 0)).toEqual([
      { of: 2, on: 1 },
      { of: 1, on: 0 },
    ]);
    expect(dotChain(ropes, s.position.present, 2, 3)).toEqual([]);
    // With rope 1 gone, nothing shows it.
    const gone = Float64Array.from([1, 0, 1, 1]);
    expect(dotChain(ropes, gone, 2, 0)).toEqual([]);
  });
});

describe("a pile of ropes, drawn", () => {
  function frame(hint?: Parameters<typeof game.redraw>[2]["hint"]) {
    const s = start();
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, game.newDrawState(s, TS), {
      prev: null,
      state: s,
      dir: 1,
      ui: game.newUi(s),
      animTime: 0,
      flash: NO_FLASH,
      ...(hint === undefined ? {} : { hint }),
    });
    return dr.ops;
  }
  const near = (p: { x: number; y: number }, q: Point) =>
    Math.abs(p.x - q.x) <= 1 && Math.abs(p.y - q.y) <= 1;

  it("paints every rope's edge before any body, so a crossing shows no order", () => {
    const lines = opsOfKind(frame(), "line");
    const widest = Math.max(...lines.map((l) => l.thickness));
    const lastEdge = lines.findLastIndex((l) => l.thickness === widest);
    const firstBody = lines.findIndex((l) => l.thickness < widest);
    expect(lastEdge).toBeLessThan(firstBody);
  });

  it("patches where two ropes cross, and not where they meet at a dot", () => {
    const ropes = sticksOf(start().position, draw.ends);
    const [crossing] = crossingsBetween(ropes[2], ropes[0]);
    const patches = opsOfKind(frame(), "polygon");
    const at = pixel(crossing.at);
    const center = (pts: readonly (readonly [number, number])[]) => ({
      x: pts.reduce((a, p) => a + p[0], 0) / pts.length,
      y: pts.reduce((a, p) => a + p[1], 0) / pts.length,
    });
    expect(patches.some((p) => near(center(p.points), at))).toBe(true);
    const tie = pixel({ x: 500, y: 450 });
    expect(patches.some((p) => near(center(p.points), tie))).toBe(false);
  });

  it("paints a dot under a higher rope, and that rope again over it", () => {
    const ops = frame();
    const tie = pixel({ x: 500, y: 450 });
    // Rope 1's dot lies over rope 0, so nothing clips round it; rope 2's dot
    // sits on rope 1's bend over it too. No rope lies over a lower one's dot
    // here, so no clip is made.
    expect(opsOfKind(ops, "circle").some((c) => near({ x: c.cx, y: c.cy }, tie))).toBe(
      true,
    );
    const clipsAt = (o: typeof ops, at: Point) =>
      opsOfKind(o, "clip").filter((c) =>
        near({ x: c.x + c.w / 2, y: c.y + c.h / 2 }, at),
      );
    expect(clipsAt(ops, tie)).toEqual([]);
    // Ropes 0 and 1 the other way up: rope 0 over rope 1 covers its dot.
    const s = game.newState(
      game.decodeParams("2"),
      "500,450,600,300,800,150;100,500,500,450,900,500",
    );
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, game.newDrawState(s, TS), {
      prev: null,
      state: s,
      dir: 1,
      ui: game.newUi(s),
      animTime: 0,
      flash: NO_FLASH,
    });
    const covered = sticksLayout(draw, 2, TS).pixel({ x: 500, y: 450 });
    expect(clipsAt(dr.ops, covered).length).toBe(1);
  });

  it("outlines the dots a step names", () => {
    const words = unshaped(
      phrase`${mark.as("outline", DOT, [{ of: 1, on: 0 }], "the outlined dot")}.`,
      "callout",
    );
    const ops = frame({
      move: { move: "take", a: 2 },
      rung: "test",
      explanation: words.text,
      words,
    });
    const tie = pixel({ x: 500, y: 450 });
    const outlined = opsOfKind(ops, "circle").filter(
      (c) => c.outline === COL_HINT_OUTLINE && near({ x: c.cx, y: c.cy }, tie),
    );
    expect(outlined.length).toBeGreaterThan(0);
  });
});
