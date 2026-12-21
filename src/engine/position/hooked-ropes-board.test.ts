/**
 * A board of hooked ropes as a description states it, on the `hooking`
 * fixture: the compiled rules lay the rope a move carries and take out a
 * free rope, as the rope model does, and the drawing shows which rope lies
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
import { randomNew, randomUpto } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { describedSpace } from "../solve/describe-runtime/space.ts";
import { opened as openedIn } from "../testing/dealt.ts";
import { opsOfKind, RecordingDrawing, rgbLabel } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { encodePosition } from "./desc.ts";
import { positionDeal, positionParts } from "./game.ts";
import {
  crossings,
  type HookedBoard,
  moveEnd,
  renumbered,
  tauten,
} from "./hooked-ropes.ts";
import { hookedStart } from "./hooked-ropes-deal.ts";
import {
  hookedLayers,
  hookedOf,
  laidRopes,
  WOUND_WORDS,
} from "./hooked-ropes-layers.ts";
import { endMoves } from "./hooked-ropes-search.ts";
import { PEG_RADIUS, twistedStrands, twistsOf } from "./hooked-ropes-twist.ts";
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

describe("the deal of a board of ropes", () => {
  it("deals boards whose ID loads, with every rope on", () => {
    const deal = positionDeal(hooking);
    // A tangled board with a straight rope over a peg, which the ID refuses,
    // came of 7 deals in 60 here, and of none in 60 at 5x5 with four ropes.
    const p = game.decodeParams("6x6r6");
    for (let seed = 0; seed < 20; seed++) {
      const { desc } = deal(p, randomNew(`hooking deal ${seed}`));
      const pegs = game.newState(p, desc).position.peg;
      expect(pegs.filter((v) => v !== 0).length).toBe(12);
    }
  });
});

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
        const laid = moveEnd(board, m);
        // A carry is refused just where the model refuses it.
        expect(rules.legal(p, move)).toBe(typeof laid !== "string");
        if (typeof laid === "string") continue;
        const want = hookedLayers(renumbered(laid));
        const got = rules.play(p, move);
        expect([...got.peg]).toEqual([...want.peg]);
        expect([...got.tangle]).toEqual([...want.tangle]);
        moves++;
      }
    }
    expect(moves).toBeGreaterThan(100);
  });

  it("free both ropes when one end lifted across the other lets the hook go, and take each out", () => {
    const s = opened(CROSSED);
    const rules = rulesOf(2);
    const takeOut = (f: number, t: number) => ({ move: "takeOut", f, t }) as const;
    // Hooked, neither rope may be taken out.
    expect(rules.moves(s.position, "takeOut")).toEqual([]);
    expect(rules.legal(s.position, takeOut(0, 15))).toBe(false);
    // The first rope's end over its hook, from the corner across the second
    // rope to (2, 2): the hook lets go, and neither rope is then held, but
    // both stay until taken out.
    const after = rules.play(s.position, { move: "carry", f: 0, t: 10 });
    expect([...after.peg].filter((v) => v !== 0)).toHaveLength(4);
    expect(rules.finished(after)).toBe(false);
    expect(rules.moves(after, "takeOut")).toEqual([takeOut(3, 12), takeOut(10, 15)]);
    const one = rules.play(after, takeOut(10, 15));
    expect([...one.peg].filter((v) => v !== 0)).toHaveLength(2);
    expect(rules.finished(rules.play(one, takeOut(3, 12)))).toBe(true);
  });

  it("refuse to take out a rope that lies under one it crosses", () => {
    // The second diagonal over the first, neither hooked: the second is
    // free, and the first under it is not until the second is out.
    const s = opened("0-15;3-12/0");
    const rules = rulesOf(2);
    expect(rules.moves(s.position, "takeOut")).toEqual([
      { move: "takeOut", f: 3, t: 12 },
    ]);
    const after = rules.play(s.position, { move: "takeOut", f: 3, t: 12 });
    expect(rules.moves(after, "takeOut")).toEqual([{ move: "takeOut", f: 0, t: 15 }]);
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
function frame(desc: string, lifted: Lifted | null = null, ropes = 2) {
  return frameOf(opened(desc, ropes), lifted);
}

/** The ops of one frame of the state `s`, with `lifted` held. */
function frameOf(s: ReturnType<typeof opened>, lifted: Lifted | null = null) {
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

/** A peg's radius as drawn, in pixels. */
const PEG_PX = Math.round(TS * PEG_RADIUS);

/** Whether `p` lies within `r` of the segment from `a` to `b`. */
function near(p: Point, a: Point, b: Point, r: number): boolean {
  const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t =
    len2 === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2),
        );
  return Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y) < r;
}

/** Each rope drawn across another's peg, with the peg's socket and rope. */
function pegsCovered(
  board: HookedBoard,
): { rope: number; socket: number; pegged: number }[] {
  const out: { rope: number; socket: number; pegged: number }[] = [];
  for (const [rope, strand] of twistedStrands(board, tauten(board)).entries())
    for (const [pegged, other] of board.ropes.entries()) {
      if (strand === null || other === null || pegged === rope) continue;
      for (const socket of other.ends) {
        const q = board.sockets[socket];
        if (
          strand.at.some((v, i) => i > 0 && near(q, strand.at[i - 1], v, PEG_PX / TS))
        )
          out.push({ rope, socket, pegged });
      }
    }
  return out;
}

/** For each rope drawn across another's peg on `board`, whether it is
 * painted over the peg, checked against the pair's order: over where it
 * lies over the peg's rope, and under where it is hooked on it. */
function paintedOverAsOrdered(
  base: ReturnType<typeof opened>,
  board: HookedBoard,
): boolean[] {
  const covered = pegsCovered(board);
  if (covered.length === 0) return [];
  const ops = frameOf({
    ...base,
    position: { ...base.position, ...hookedLayers(board) },
  });
  return covered.map(({ rope, socket, pegged }) => {
    const over = paintedOver(ops, rope, socket, pegged);
    const caught = board.ropes[rope]?.hooks.some((h) => h.rope === pegged);
    expect(over).toBe(!caught && board.above[rope][pegged]);
    return over;
  });
}

/** Whether `rope` is painted over the peg of `pegged` in `socket`. */
function paintedOver(
  ops: ReturnType<typeof frameOf>,
  rope: number,
  socket: number,
  pegged: number,
): boolean {
  const peg = hole(socket % 4, Math.floor(socket / 4));
  const pegAt = ops.findIndex(
    (o) =>
      o.op === "circle" &&
      Math.hypot(o.cx - peg.x, o.cy - peg.y) < 1 &&
      o.fillRgb === ROPE_LABELS[pegged],
  );
  expect(pegAt).toBeGreaterThanOrEqual(0);
  return opsOfKind(ops, "line").some(
    (o) =>
      o.rgb === ROPE_LABELS[rope] &&
      // The ops are whole pixels, the strand's distance not.
      near(peg, { x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }, PEG_PX + 2) &&
      ops.indexOf(o) > pegAt,
  );
}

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

describe("a rope run exactly through another's peg", () => {
  // The owner's playtest: pink (3) runs taut from its hook with purple
  // through yellow's (0) peg at (3, 3). Drawn beside the peg, it crossed
  // nothing there, but the touch was counted, and again as yellow's end
  // left the peg, and the move hooked the two.
  const s = game.newState(
    game.decodeParams("6x6r5"),
    "11-21;15-25:0a;18-19:1b;32-17:0a;12-34:1a/1101101000",
  );
  const board = hookedOf(6, s.position.peg, s.position.tangle);
  const shapes = tauten(board);

  it("lies beside it, crossing nothing there", () => {
    expect(crossings(shapes[0] as Point[], shapes[3] as Point[])).toEqual([]);
  });

  it("is crossed by the peg's end only where the end goes to its other side", () => {
    const up = moveEnd(board, { rope: 0, end: 1, to: 3 });
    const down = moveEnd(board, { rope: 0, end: 1, to: 33 });
    if (typeof up === "string" || typeof down === "string") throw new Error("refused");
    expect(up.ropes[0]?.hooks).toEqual([]);
    expect(crossings(tauten(up)[0] as Point[], tauten(up)[3] as Point[])).toEqual([]);
    expect(down.ropes[0]?.hooks).toEqual([]);
    expect(down.above[0][3]).toBe(true);
  });
});

describe("a board of ropes, drawn", () => {
  it("shows a hook as a twist, each rope over the other once", () => {
    const tops = crossingTops(frame(FACING));
    expect(tops).toHaveLength(2);
    // The first rope's leg toward its first end, on the left, lies over.
    const [left, right] = [...tops].sort((p, q) => p.at.x - q.at.x);
    expect(left.top).toBe(0);
    expect(right.top).toBe(1);
  });

  it("draws a twist pulled onto a peg of its pair clear of the peg", () => {
    // Dealt boards, a twist of a rope round another's end pulled onto its
    // peg, which a peg painted over it hid. Four ropes: three deal ten times
    // slower, and these ten boards hold 13 such twists.
    let seen = 0;
    for (let seed = 0; seed < 10; seed++) {
      const board = hookedStart(
        { w: 4, h: 4, ropes: 4, moves: 16, line: [3, 5], budget: 500 },
        randomNew(`hooking twist ${seed}`),
      );
      for (const t of twistsOf(board, tauten(board))) {
        const pegs = t.ropes.flatMap((r) => board.ropes[r]?.ends ?? []);
        const on = pegs.filter((s) => {
          const q = board.sockets[s];
          return Math.hypot(q.x - t.point.x, q.y - t.point.y) < 1e-3;
        });
        if (on.length === 0) continue;
        seen++;
        for (const strand of t.strands)
          for (const p of strand) {
            const q = board.sockets[on[0]];
            expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(PEG_RADIUS);
          }
      }
    }
    expect(seen).toBeGreaterThanOrEqual(10);
  });

  it("paints a rope left over a peg over it where it lies over the peg's rope", () => {
    // A rope is drawn round another's peg, and a twist off it, where there is
    // room; where there is none, the painter's order says which lies on top,
    // and a rope hooked on the peg's rope lies under its peg.
    const p = game.decodeParams("4x4r4");
    const base = opened(positionDeal(hooking)(p, randomNew("over a peg")).desc, 4);
    const rng = randomNew("over a peg, played");
    const seen = { over: 0, under: 0 };
    for (let g = 0; g < 60; g++) {
      let board = hookedStart(
        { w: 4, h: 4, ropes: 4, moves: 16, line: [3, 5], budget: 500 },
        rng,
      );
      for (let k = 0; k < 20; k++) {
        const moves = endMoves(board);
        if (moves.length === 0) break;
        const after = moveEnd(board, moves[randomUpto(rng, moves.length)]);
        if (typeof after === "string") continue;
        board = after;
        for (const over of paintedOverAsOrdered(base, board))
          seen[over ? "over" : "under"]++;
      }
    }
    expect(seen.over + seen.under).toBeGreaterThan(0);
  });

  it("shows a hook both ropes run straight through as a twist of three crossings", () => {
    // Each rope leaves on the side it came in by the other's: two crossings
    // cannot show that, so a third, over and under still in turn.
    const tops = crossingTops(frame(CROSSED));
    expect(tops).toHaveLength(3);
    const along = [...tops].sort((p, q) => p.at.x + p.at.y - (q.at.x + q.at.y));
    expect(along.map((t) => t.top)).toEqual([0, 1, 0]);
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

/** The last body of a rope `ops` paints over the point `p`, by its color's
 * place in {@link ROPE_LABELS}: -1 for a rope's edge, and `null` where a peg
 * or no rope lies over it. */
function paintedLastAt(ops: ReturnType<typeof frameOf>, p: Point): number | null {
  let last: number | null = null;
  for (const o of ops) {
    if (o.op === "circle" && Math.hypot(o.cx - p.x, o.cy - p.y) <= o.r) last = null;
    if (o.op !== "line") continue;
    const at = [
      { x: o.x1, y: o.y1 },
      { x: o.x2, y: o.y2 },
    ] as const;
    if (near(p, ...at, o.thickness / 2)) last = ROPE_LABELS.indexOf(o.rgb);
  }
  return last;
}

type Drawn = { readonly at: readonly Point[]; readonly over: readonly unknown[] };

/** A rope's body width at {@link TS}, as the drawing gives it. */
const BODY = Math.max(3, Math.round(TS / 9));

/** The point `t` of the way along the segment `a b`. */
const lerp = (a: Point, b: Point, t: number): Point => ({
  x: a.x + t * (b.x - a.x),
  y: a.y + t * (b.y - a.y),
});

/** The sine of the angle between the segments `a b` and `u v`. */
const sineOf = (a: Point, b: Point, u: Point, v: Point): number =>
  Math.abs((b.x - a.x) * (v.y - u.y) - (b.y - a.y) * (v.x - u.x)) /
  (Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(v.x - u.x, v.y - u.y));

/** Points of the lower rope's segment `a b`, about the point `t` of the way
 * along it where the top rope's segment `u v` crosses, that lie under the
 * middle half of the top rope's body: ops are whole pixels, so a repaint's
 * edge may stand a pixel off the body it runs beside. */
function underTop(a: Point, b: Point, t: number, u: Point, v: Point): Point[] {
  const half = BODY / 4 / Math.max(sineOf(a, b, u, v), 1e-3);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  return [-1, -0.5, 0, 0.5, 1]
    .map((f) => t + (f * half) / len)
    .filter((s) => s >= 0 && s <= 1)
    .map((s) => lerp(a, b, s));
}

/** Whether `at` lies under the middle half of the body of the rope drawn
 * along `line`. */
const underBody = (at: Point, line: readonly Point[]): boolean =>
  line.some((e, n) => n > 0 && near(at, line[n - 1], e, BODY / 4 + 0.5));

/** For each crossing of two ropes drawn on `board` outside a twist, the
 * points of the lower rope's middle line that lie under the top rope's body
 * and near no third rope, and the rope painted last over each. */
function lastOverCrossings(
  base: ReturnType<typeof opened>,
  board: HookedBoard,
): { top: number; last: (number | null)[]; at: string }[] {
  const ops = frameOf({
    ...base,
    position: { ...base.position, ...hookedLayers(board) },
  });
  const px = (p: Point): Point => ({
    x: border(TS) + p.x * TS + TS / 2,
    y: border(TS) + p.y * TS + TS / 2,
  });
  const shapes = tauten(board);
  const twists = twistsOf(board, shapes);
  const drawn: (Drawn | null)[] = twistedStrands(board, shapes, twists).map((s) =>
    s === null ? null : { at: s.at.map(px), over: s.over },
  );
  // Where a rope runs into a twist, the twist's own painting decides.
  const byTwist = (here: Point) =>
    twists.some((tw) => {
      const c = px(tw.center);
      return Math.hypot(c.x - here.x, c.y - here.y) < (tw.half + 0.3) * TS;
    });
  const crowded = (at: Point, pair: readonly number[]) =>
    drawn.some(
      (o, r) =>
        o !== null &&
        !pair.includes(r) &&
        o.at.some((e, n) => n > 0 && near(at, o.at[n - 1], e, 2 * BODY)),
    );
  const out: { top: number; last: (number | null)[]; at: string }[] = [];
  for (const [p, sp] of drawn.entries())
    for (const [q, sq] of drawn.entries()) {
      if (sp === null || sq === null || q <= p) continue;
      for (const [x, y] of crossings(sp.at, sq.at)) {
        const [i, j] = [Math.floor(x), Math.floor(y)];
        const here = lerp(sp.at[i], sp.at[i + 1], x - i);
        if (sp.over[i] !== null || sq.over[j] !== null || byTwist(here)) continue;
        const top = board.above[p][q] ? p : q;
        const [[under, k, t], [over, m]] =
          top === p
            ? [
                [sq, j, y - j],
                [sp, i],
              ]
            : [
                [sp, i, x - i],
                [sq, j],
              ];
        const last = underTop(
          under.at[k],
          under.at[k + 1],
          t,
          over.at[m],
          over.at[m + 1],
        )
          // A rope bent round a peg leaves the line of its segment.
          .filter((at) => !crowded(at, [p, q]) && underBody(at, over.at))
          .map((at) => paintedLastAt(ops, at));
        out.push({ top, last, at: `ropes ${p} and ${q} at ${here.x},${here.y}` });
      }
    }
  return out;
}

describe("a board of ropes, painted at its crossings", () => {
  it("paints the top rope's body last where two ropes cross", () => {
    // Played 6x6 boards: two ropes crossing at a shallow angle, where a repaint
    // of a fixed length ended on the rope over it in a cap, or ran on over a
    // crossing nearby where it lies under.
    const p = game.decodeParams("6x6r6");
    const base = game.newState(
      p,
      positionDeal(hooking)(p, randomNew("crossings")).desc,
    );
    const rng = randomNew("crossings, played");
    let points = 0;
    const wrong: string[] = [];
    for (let g = 0; g < 6; g++) {
      let board = hookedStart(
        { w: 6, h: 6, ropes: 6, moves: 16, line: [3, 5], budget: 500 },
        rng,
      );
      for (let k = 0; k < 4; k++) {
        for (const { top, last, at } of lastOverCrossings(base, board))
          for (const l of last) {
            points++;
            if (l !== null && l !== top)
              wrong.push(`${at}: painted last ${last}, ${top} on top`);
          }
        const moves = endMoves(board);
        const after = moveEnd(board, moves[randomUpto(rng, moves.length)]);
        if (typeof after !== "string") board = after;
      }
    }
    expect(wrong).toEqual([]);
    expect(points).toBeGreaterThan(100);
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

  it("is put back, the status line saying why, where it would wind a pair a third time", () => {
    // A played board and a carry on it that the model refuses so.
    const rng = randomNew("wound in play");
    let board = hookedStart(
      { w: 4, h: 4, ropes: 3, moves: 16, line: [3, 5], budget: 500 },
      rng,
    );
    let refused: { f: number; t: number } | null = null;
    for (let k = 0; k < 200 && refused === null; k++) {
      const moves = endMoves(board);
      const wound = moves.find((m) => moveEnd(board, m) === "wound");
      if (wound !== undefined) {
        const rope = board.ropes[wound.rope];
        if (rope !== null) refused = { f: rope.ends[wound.end], t: wound.to };
        break;
      }
      const after = moveEnd(board, moves[randomUpto(rng, moves.length)]);
      if (typeof after !== "string") board = after;
    }
    if (refused === null) throw new Error("no carry winding a pair a third time");
    const desc = encodePosition(hooking.play.id, 4, {
      position: hookedLayers(board),
      dealt: {},
      par: null,
    });
    const { s, ui, press } = openedIn(game, "4x4r3", desc, TS);
    const at = (c: number) => hole(c % 4, Math.floor(c / 4));
    expect(press(at(refused.f), LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(press(at(refused.t), LEFT_DRAG)).toBe(UI_UPDATE);
    expect(press(at(refused.t), LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(ui.refused).toBe(WOUND_WORDS);
    expect(game.statusbarText?.(s, ui)).toContain(WOUND_WORDS);
    // Said until the next input.
    press(at(refused.f), LEFT_BUTTON);
    expect(ui.refused).toBeNull();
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
    for (const arrow of [CURSOR_RIGHT, CURSOR_DOWN, CURSOR_DOWN])
      expect(key(arrow)).toBe(UI_UPDATE);
    expect(ui.lifted?.from).toBe(0);
    expect(key(CURSOR_SELECT)).toEqual(carry(0, 9));
    expect(ui.lifted).toBeNull();
  });

  it("takes out a free rope by a tap anywhere along it, or Enter on its end", () => {
    // Two diagonals, the second over the first and free.
    const board = openedIn(game, "4x4r2", "0-15;3-12/0", TS);
    const takeOut = { move: "takeOut", f: 3, t: 12 };
    // Along the second rope, between the holes at (2, 1) and (1, 2), clear
    // of the first rope's crossing at the middle.
    const along = {
      x: (hole(2, 1).x * 3 + hole(1, 2).x) / 4,
      y: (hole(2, 1).y * 3 + hole(1, 2).y) / 4,
    };
    expect(board.press(along, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(board.ui.traced).toBe(3);
    expect(board.press(along, LEFT_RELEASE)).toEqual(takeOut);
    // Let go off the rope, the press takes nothing.
    board.press(along, LEFT_BUTTON);
    expect(board.press(hole(0, 1), LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(board.ui.traced).toBeNull();
    // A tap on either end, or Enter on it.
    board.press(hole(0, 3), LEFT_BUTTON);
    expect(board.press(hole(0, 3), LEFT_RELEASE)).toEqual(takeOut);
    for (let i = 0; i < 3; i++) board.key(CURSOR_RIGHT);
    expect(board.key(CURSOR_SELECT)).toEqual(takeOut);
  });

  it("does not take out a rope that is not free: a tap on its end lifts it", () => {
    const board = openedIn(game, "4x4r2", "0-15;3-12/0", TS);
    board.press(hole(0, 0), LEFT_BUTTON);
    expect(board.press(hole(0, 0), LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(board.ui.lifted?.from).toBe(0);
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
