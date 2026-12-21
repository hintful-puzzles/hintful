/**
 * A board of hooked ropes as a description states it, on the `hooking`
 * fixture: the compiled rules lay the rope a move carries and take off what
 * comes off, as the rope model does, and the drawing shows which rope lies
 * over at each crossing and hook.
 */

import { describe, expect, it } from "vitest";
import * as hooking from "../../generated/engine/testing/fixtures/hooking/hooking.compiled.ts";
import { FREE } from "../color/colors.ts";
import { HELD } from "../color/palette.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { describedSpace } from "../solve/describe-runtime/space.ts";
import { opened as openedIn } from "../testing/dealt.ts";
import { opsOfKind, RecordingDrawing, rgbLabel } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { encodePosition } from "./desc.ts";
import { positionParts } from "./game.ts";
import { clear, moveEnd, renumbered } from "./hooked-ropes.ts";
import { hookedStart } from "./hooked-ropes-deal.ts";
import { hookedLayers, laidRopes } from "./hooked-ropes-layers.ts";
import { endMoves } from "./hooked-ropes-search.ts";
import type { Lifted } from "./input.ts";
import { border } from "./render.ts";

const game = positionParts("hooking", hooking);
const TS = 40;

/** Two diagonals of a 4 by 4 grid, hooked where they cross. */
const CROSSED = "0-15:0a;3-12:0b/1";
/** The top row's ends and the bottom row's, hooked between them: each rope a
 * V, the first's leg toward its first end over the second. */
const FACING = "0-3:0a;12-15:0b/1";

const opened = (desc: string, ropes = 2) =>
  game.newState(game.decodeParams(`4x4r${ropes}`), desc);

/** The fixture's rules on a 4 by 4 board of `ropes` ropes. */
const rulesOf = (ropes: number) =>
  hooking.rules(describedSpace(hooking.units, 4, 4), { ropes }, []);

describe("the compiled rules of a board of ropes", () => {
  it("lay the rope a move carries as the rope model does", () => {
    let moves = 0;
    for (let seed = 0; seed < 4; seed++) {
      const board = hookedStart(
        { w: 4, h: 4, ropes: 3, moves: 16, line: [3, 5], budget: 500 },
        randomNew(`hooking ${seed}`),
      );
      const desc = encodePosition(hooking.play.id, 4, {
        position: hookedLayers(board),
        dealt: {},
        par: null,
      });
      const p = opened(desc, 3).position;
      const rules = rulesOf(3);
      for (const m of endMoves(board)) {
        const rope = board.ropes[m.rope];
        if (rope === null) continue;
        const move = { move: "carry", f: rope.ends[m.end], t: m.to } as const;
        expect(rules.legal(p, move)).toBe(true);
        const laid = moveEnd(board, m);
        if (typeof laid === "string") throw new Error(laid);
        const want = hookedLayers(renumbered(clear(laid)));
        const got = rules.play(p, move);
        expect([...got.peg]).toEqual([...want.peg]);
        expect([...got.tangle]).toEqual([...want.tangle]);
        moves++;
      }
    }
    expect(moves).toBeGreaterThan(100);
  });

  it("take off both ropes when one end lifted across the other frees them", () => {
    const s = opened(CROSSED);
    const rules = rulesOf(2);
    expect(rules.finished(s.position)).toBe(false);
    // The first rope's end over its hook, from the corner across the second
    // rope to (2, 2): the hook lets go, and neither rope is then held.
    const after = rules.play(s.position, { move: "carry", f: 0, t: 10 });
    expect([...after.peg].every((v) => v === 0)).toBe(true);
    expect(rules.finished(after)).toBe(true);
  });

  it("refuse a move that does other than carry one peg to an empty hole", () => {
    const s = opened(CROSSED);
    const p = s.position;
    const swapped = Int32Array.from(p.peg);
    [swapped[0], swapped[15]] = [swapped[15], swapped[0]];
    expect(() => laidRopes(4, p, { ...p, peg: swapped }, "peg", "tangle")).toThrow();
    const tangle = Float64Array.from(p.tangle);
    const moved = Int32Array.from(p.peg);
    [moved[1], moved[0]] = [moved[0], 0];
    expect(() =>
      laidRopes(4, p, { ...p, peg: moved, tangle }, "peg", "tangle"),
    ).toThrow();
  });
});

const ROPE_LABELS = FREE.map(rgbLabel);

/** The ops of one frame of `desc`'s board, with `lifted` held. */
function frame(desc: string, lifted: Lifted | null = null) {
  const s = opened(desc);
  const ui = game.newUi(s);
  ui.lifted = lifted;
  const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
  game.redraw(dr, game.newDrawState(s, TS), {
    prev: null,
    state: s,
    dir: 1,
    ui,
    animTime: 0,
    flash: NO_FLASH,
  });
  return dr.ops;
}

/** The middle of the hole at `(x, y)`. */
const hole = (x: number, y: number): Point => ({
  x: border(TS) + x * TS + TS / 2,
  y: border(TS) + y * TS + TS / 2,
});

/** Where two segments meet, or `null`. */
function meet(a: Point, b: Point, c: Point, d: Point): Point | null {
  const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}

/** Where the bodies of ropes 0 and 1 cross in `ops`, and which rope's body
 * was painted there last: the one on top. */
function crossingTops(ops: ReturnType<typeof frame>): { at: Point; top: number }[] {
  const bodies = opsOfKind(ops, "line")
    .map((o, k) => ({ o, k, rope: ROPE_LABELS.indexOf(o.rgb) }))
    .filter(({ rope }) => rope >= 0);
  const ends = ({ o }: (typeof bodies)[number]) =>
    [
      { x: o.x1, y: o.y1 },
      { x: o.x2, y: o.y2 },
    ] as const;
  const found: { at: Point; top: number }[] = [];
  for (const p of bodies.filter((b) => b.rope === 0))
    for (const q of bodies.filter((b) => b.rope === 1)) {
      const at = meet(...ends(p), ...ends(q));
      if (
        at === null ||
        found.some((f) => Math.hypot(f.at.x - at.x, f.at.y - at.y) < 4)
      )
        continue;
      const over = bodies.filter(({ o }) => {
        const [a, b] = ends({ o } as (typeof bodies)[number]);
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const t = ((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / len ** 2;
        const near = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
        return t >= 0 && t <= 1 && Math.hypot(near.x - at.x, near.y - at.y) < 1;
      });
      found.push({ at, top: over[over.length - 1].rope });
    }
  return found;
}

describe("a board of ropes, drawn", () => {
  it("shows a hook as two V's caught in each other, each over the other once", () => {
    const tops = crossingTops(frame(FACING));
    expect(tops).toHaveLength(2);
    // The first rope's leg toward its first end, on the left, lies over.
    const [left, right] = [...tops].sort((p, q) => p.at.x - q.at.x);
    expect(left.top).toBe(0);
    expect(right.top).toBe(1);
  });

  it("shows a hook where both ropes run straight through it as a knot", () => {
    const ops = frame(CROSSED);
    const mid = {
      x: (hole(0, 0).x + hole(3, 3).x) / 2,
      y: (hole(0, 0).y + hole(3, 3).y) / 2,
    };
    const bead = opsOfKind(ops, "circle").filter(
      (o) => Math.hypot(o.cx - mid.x, o.cy - mid.y) < 1 && o.fillRgb === ROPE_LABELS[0],
    );
    expect(bead).toHaveLength(1);
    const half = opsOfKind(ops, "polygon").filter((o) => o.fillRgb === ROPE_LABELS[1]);
    expect(half).toHaveLength(1);
  });

  it("draws a peg dragged at the pointer, held, and its hole empty", () => {
    const pointer = { x: 70, y: 150 };
    const ops = frame(FACING, { from: 0, dragged: true, pointer, again: false });
    const circles = opsOfKind(ops, "circle");
    const at = (p: Point) =>
      circles.filter((o) => Math.hypot(o.cx - p.x, o.cy - p.y) < 1);
    expect(at(pointer).map((o) => o.fillRgb)).toContain(ROPE_LABELS[0]);
    expect(at(pointer).map((o) => o.outlineRgb)).toContain(rgbLabel(HELD));
    expect(at(hole(0, 0)).map((o) => o.fillRgb)).not.toContain(ROPE_LABELS[0]);
    // The dragged rope is painted last of the ropes, over the other.
    const bodies = opsOfKind(ops, "line").filter((o) => ROPE_LABELS.includes(o.rgb));
    expect(bodies[bodies.length - 1].rgb).toBe(ROPE_LABELS[0]);
  });
});

describe("a rope's end, carried", () => {
  const play = () => {
    const board = openedIn(game, "4x4r2", FACING, TS);
    const at = (x: number, y: number, button: number) =>
      board.press(hole(x, y), button);
    return { ...board, at };
  };
  const carry = (f: number, t: number) => ({ move: "carry", f, t });

  it("is dragged from its hole to an empty one anywhere on the board", () => {
    const { at } = play();
    expect(at(0, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(at(1, 2, LEFT_DRAG)).toBe(UI_UPDATE);
    expect(at(2, 2, LEFT_RELEASE)).toEqual(carry(0, 10));
  });

  it("is tapped and then put down by a tap on an empty hole", () => {
    const { ui, at } = play();
    at(3, 3, LEFT_BUTTON);
    at(3, 3, LEFT_RELEASE);
    expect(ui.lifted?.from).toBe(15);
    expect(at(1, 1, LEFT_BUTTON)).toEqual(carry(15, 5));
  });

  it("is carried by the keyboard: the arrows walk the cursor, and Enter puts it down", () => {
    const { ui, key } = play();
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(ui.lifted?.from).toBe(0);
    // An arrow walks the cursor with the end still lifted, past the empty
    // hole beside it and any other its way.
    for (const arrow of [CURSOR_RIGHT, CURSOR_RIGHT, CURSOR_DOWN])
      expect(key(arrow)).toBe(UI_UPDATE);
    expect(ui.lifted?.from).toBe(0);
    expect(key(CURSOR_SELECT)).toEqual(carry(0, 6));
    expect(ui.lifted).toBeNull();
  });

  it("is put back by Enter on its own hole or on a hole that holds an end", () => {
    const { ui, key } = play();
    key(CURSOR_SELECT);
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(ui.lifted).toBeNull();
    key(CURSOR_SELECT);
    for (let i = 0; i < 3; i++) key(CURSOR_RIGHT);
    // `(3, 0)` holds the rope's other end.
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(ui.lifted).toBeNull();
  });
});
