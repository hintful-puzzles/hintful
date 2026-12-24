/**
 * A pile of ropes whose order is read at their dots, on the `roping`
 * fixture: its desc and the piles it refuses, the relations the desc reads
 * off the ropes, the rope deal, a press on a curve, the chain of dots a hint
 * names, and how the pile is drawn. The fixture's other ruleset piles straight
 * sticks, and shows what a ruleset chooses of a pile.
 */

import { describe, expect, it } from "vitest";
import * as roping from "../../generated/engine/testing/fixtures/roping/roping.compiled.ts";
import { COL_HINT_OUTLINE } from "../color/roles.ts";
import { DESC_HIDDEN_ORDER, DESC_TOO_LONG, loadDesc } from "../contract/desc-error.ts";
import { mark, phrase, unshaped } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import { LEFT_BUTTON, LEFT_RELEASE } from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { opsOfKind, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { encodePosition } from "./desc.ts";
import { positionDeal, positionParts } from "./game.ts";
import { pileFor } from "./pile-deal.ts";
import { ropedStart } from "./rope-deal.ts";
import {
  crossingsBetween,
  dotChain,
  dotsReadable,
  pileReadable,
  STICKS_SIDE,
  stickDistance2,
  sticksOf,
} from "./sticks.ts";
import { DOT, pileDrawn, sticksLayout } from "./sticks-draw.ts";

const game = positionParts("roping", roping);
const TS = game.preferredTileSize;
const BENT = { mode: 0 };
const draw = pileDrawn(roping.play.draw, BENT);
const piled = pileFor(roping.start, BENT);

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
    const position = ropedStart(piled, n, randomNew(seed));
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
      const ropes = sticksOf(ropedStart(piled, 8, randomNew(`cross-${k}`)), draw.ends);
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

  it("paints each rope as a string of one width, with no rim", () => {
    const widths = new Set(opsOfKind(frame(), "line").map((l) => l.thickness));
    expect([...widths]).toEqual([layout.width]);
  });

  it("runs each rope's color into a crossing from its own sides, and not at a dot", () => {
    const ropes = sticksOf(start().position, draw.ends);
    const [crossing] = crossingsBetween(ropes[2], ropes[0]);
    const at = pixel(crossing.at);
    const from = (q: Point) =>
      opsOfKind(frame(), "polygon").filter((p) =>
        near({ x: p.points[0][0], y: p.points[0][1] }, q),
      );
    // Two pieces of each rope's color, so neither is drawn over the other.
    const colors = from(at).map((p) => p.fill);
    expect(colors.length).toBe(4);
    expect(new Set(colors).size).toBe(2);
    expect(colors.filter((c) => c === colors[0]).length).toBe(2);
    expect(from(pixel({ x: 500, y: 450 }))).toEqual([]);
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

describe("a ruleset whose pieces are straight sticks", () => {
  /** Stick 1 lies across stick 0, on top of it, and stick 2 apart. */
  const STICKS = "100,500,900,500;500,100,500,900;100,150,300,350";
  const params = () => game.decodeParams("3S");
  const straight = () => game.newState(params(), STICKS);
  const straightDraw = pileDrawn(roping.play.draw, { mode: 1 });

  it("writes and reads two points a piece, the other layers 0", () => {
    const s = straight();
    expect(Array.from(s.position.x2)).toEqual([900, 500, 300]);
    expect(Array.from(s.position.x3)).toEqual([0, 0, 0]);
    expect(
      encodePosition(roping.play.id, s.board.w, { ...s.board, position: s.position }),
    ).toBe(STICKS);
    expect(loadDesc(game, params(), DESC)).toMatchObject({ ok: false });
    expect(loadDesc(game, params(), `${STICKS};1,1,2,2`)).toEqual({
      ok: false,
      error: DESC_TOO_LONG,
    });
  });

  it("reads the order at the crossings, with no dots", () => {
    const { dealt } = straight().board;
    expect(dealt.meets).toEqual([[1], [0], []]);
    expect(dealt.dots).toEqual([[], [], []]);
    // An end on another stick, which a rope's bend may hold and a stick's
    // side may not.
    expect(loadDesc(game, params(), "100,500,900,500;500,500,500,900;1,1,2,2")).toEqual(
      { ok: false, error: DESC_HIDDEN_ORDER },
    );
  });

  it("is dealt straight, at its own density and length", () => {
    const n = 12;
    const newDesc = positionDeal(roping);
    let crossings = 0;
    for (let k = 0; k < 4; k++) {
      const p = game.decodeParams(`${n}S`);
      const s = game.newState(p, newDesc(p, randomNew(`straight-${k}`)).desc);
      const sticks = sticksOf(s.position, straightDraw.ends);
      expect(pileReadable(sticks)).toBe(true);
      crossings += s.board.dealt.meets.flat().length;
      const tile = STICKS_SIDE / sticksLayout(straightDraw, n, TS).extent;
      for (const { a, b } of sticks) {
        const len = Math.hypot(b.x - a.x, b.y - a.y) / tile;
        expect(len).toBeGreaterThan(3.9);
        expect(len).toBeLessThan(7.1);
      }
    }
    expect(crossings).toBeGreaterThan(0);
  });

  it("is drawn with the rim a crossing shows its order by, on its own square", () => {
    const s = straight();
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, game.newDrawState(s, TS), {
      prev: null,
      state: s,
      dir: 1,
      ui: game.newUi(s),
      animTime: 0,
      flash: NO_FLASH,
    });
    const { width } = sticksLayout(straightDraw, 3, TS);
    const widths = new Set(opsOfKind(dr.ops, "line").map((l) => l.thickness));
    expect([...widths]).toEqual([width + 2, width]);
    expect(opsOfKind(dr.ops, "circle")).toEqual([]);
    const sizeAt = (text: string) => game.computeSize(game.decodeParams(text), TS).w;
    // The side is the root of 24 pieces' 8 units each, or 6.
    expect(sizeAt("24")).toBeGreaterThan(sizeAt("24S"));
  });

  it("is called by its own name in the status bar", () => {
    const bent = start();
    expect(game.statusbarText(bent, game.newUi(bent))).toContain("Ropes left: 4");
    const s = straight();
    expect(game.statusbarText(s, game.newUi(s))).toContain("Sticks left: 3");
  });

  it("bounds the pieces a board of it has", () => {
    expect(game.validateParams(game.decodeParams("2"), true)).toBeNull();
    expect(game.validateParams(game.decodeParams("2S"), true)).toBe(
      "Straight: ropes must be at least 3.",
    );
    expect(game.validateParams(game.decodeParams("3S"), true)).toBeNull();
  });
});
