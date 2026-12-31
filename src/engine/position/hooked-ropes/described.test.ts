/**
 * A board of hooked ropes as a description states it, on the `hooking`
 * fixture: the compiled rules lay the rope a move carries and take out a
 * free rope, as the rope model does, and the drawing shows which rope lies
 * over at each crossing and hook.
 */

import { describe, expect, it } from "vitest";
import * as hooking from "../../../generated/engine/testing/fixtures/hooking/hooking.compiled.ts";
import { between, segDist2 } from "../../board/plane.ts";
import { FREE_TWELVE } from "../../color/colors.ts";
import { HELD } from "../../color/palette.ts";
import { UI_UPDATE } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../../input/pointer.ts";
import { randomNew, randomUpto } from "../../random/index.ts";
import { NO_FLASH } from "../../render/win-wave.ts";
import { describedSpace } from "../../solve/describe-runtime/space.ts";
import { opened as openedIn } from "../../testing/dealt.ts";
import { insidePolygon } from "../../testing/polygon-yardstick.ts";
import {
  opsOfKind,
  RecordingDrawing,
  rgbLabel,
} from "../../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../../testing/render-scenario.ts";
import { anyTangle, randomlyMoved } from "../../testing/ropes.ts";
import { statusAt } from "../../testing/status-at.ts";
import { LIFT, type Lifted } from "../carry-input.ts";
import { positionDeal } from "../deal.ts";
import { encodePosition } from "../desc.ts";
import { positionParts } from "../game.ts";
import { border } from "../render.ts";
import { type HookedBoard, liesOn } from "./board.ts";
import { pixelOn } from "./draw.ts";
import { drawnRopes, meetings, overAt, PEG_RADIUS } from "./drawn.ts";
import {
  CRAMPED_WORDS,
  hookedLayers,
  hookedOf,
  laidRopes,
  taskLayers,
  WOUND_WORDS,
} from "./layers.ts";
import { endMoves, moveEnd } from "./moves.ts";
import { type Picture, pictureOf } from "./picture.ts";
import { TAKE_OUT } from "./task.ts";

const game = positionParts("hooking", hooking);
const TS = 40;

/** The top row's ends and the bottom row's, hooked between them: each rope a
 * V, the first over the second on the left and under it on the right. */
const FACING = "0-3:200.225;12-15:200.180/10";

const opened = (desc: string, ropes = 2) =>
  game.newState(game.decodeParams(`4x4r${ropes}`), desc);

/** `board` as an ID writes it. */
const written = (board: HookedBoard): string =>
  encodePosition(hooking.play.id, socketsAcross(board), {
    position: {
      ...hookedLayers(board),
      ...taskLayers({ homes: "home", fixed: "fixed" }, board, TAKE_OUT),
    },
    dealt: {},
  });

/** How many sockets wide `board` is. */
const socketsAcross = ({ sockets }: HookedBoard): number =>
  sockets[sockets.length - 1].x + 1;

/** The fixture's rules on a 4 by 4 board of `ropes` ropes. */
const rulesOf = (ropes: number) =>
  hooking.rules(describedSpace(hooking.units, 4, 4), { ropes, mode: 0 }, []);

describe("the deal of a board of ropes", () => {
  it("deals boards whose ID loads, with every rope on", () => {
    const deal = positionDeal(hooking);
    const p = game.decodeParams("6x6r6");
    for (let seed = 0; seed < 4; seed++) {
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
      const board = anyTangle(4, 4, 3, randomNew(`hooking ${seed}`));
      const p = opened(written(board), 3).position;
      const rules = rulesOf(3);
      for (const m of endMoves(board)) {
        const rope = board.ropes[m.rope];
        if (rope === null) continue;
        const move = { move: "carry", f: rope.ends[m.end], t: m.to } as const;
        const laid = moveEnd(board, m);
        // A carry is refused just where the model refuses it.
        expect(rules.legal(p, move)).toBe(typeof laid !== "string");
        if (typeof laid === "string") continue;
        const want = hookedLayers(laid);
        const got = rules.play(p, move);
        expect([...got.peg]).toEqual([...want.peg]);
        expect([...got.tangle]).toEqual([...want.tangle]);
        moves++;
      }
    }
    expect(moves).toBeGreaterThan(100);
  });

  it("free both ropes when one end lifted across the other lets the hook go, and take each out", () => {
    const s = opened(FACING);
    const rules = rulesOf(2);
    const takeOut = (f: number, t: number) => ({ move: "takeOut", f, t }) as const;
    // Hooked, neither rope may be taken out.
    expect(rules.moves(s.position, "takeOut")).toEqual([]);
    expect(rules.legal(s.position, takeOut(0, 3))).toBe(false);
    // The first rope's end over the leg it lies over, from the corner to
    // (1, 2): the hook lets go, and neither rope is then held, but both stay
    // until taken out.
    const after = rules.play(s.position, { move: "carry", f: 0, t: 9 });
    expect([...after.peg].filter((v) => v !== 0)).toHaveLength(4);
    expect(rules.finished(after)).toBe(false);
    expect(rules.moves(after, "takeOut")).toEqual([takeOut(9, 3), takeOut(12, 15)]);
    const one = rules.play(after, takeOut(9, 3));
    expect([...one.peg].filter((v) => v !== 0)).toHaveLength(2);
    expect(rules.finished(rules.play(one, takeOut(12, 15)))).toBe(true);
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
    const s = opened(FACING);
    const p = s.position;
    const swapped = Int32Array.from(p.peg);
    [swapped[0], swapped[3]] = [swapped[3], swapped[0]];
    expect(() => laidRopes(4, p, { ...p, peg: swapped }, "peg", "tangle")).toThrow();
    const tangle = Float64Array.from(p.tangle);
    const moved = Int32Array.from(p.peg);
    [moved[1], moved[0]] = [moved[0], 0];
    expect(() =>
      laidRopes(4, p, { ...p, peg: moved, tangle }, "peg", "tangle"),
    ).toThrow();
  });
});

describe("a board whose ends are to be brought home", () => {
  const plugged = (desc: string) => game.newState(game.decodeParams("4x4r2P"), desc);

  it("is finished with every end in a socket of its rope and no two ropes crossing", () => {
    const homes = "/0-3;12-15";
    // Hooked, though every end is home; then an end carried off and back.
    let s = plugged(`${FACING}${homes}`);
    expect(game.status(s)).toBe("ongoing");
    s = game.executeMove(s, { move: "carry", f: 0, t: 9 });
    expect(game.status(s)).toBe("ongoing");
    s = game.executeMove(s, { move: "carry", f: 9, t: 0 });
    expect(game.status(s)).toBe("solved");
    // Either end in either socket, and in another rope's in neither.
    expect(game.status(plugged(`3-0;12-15/${homes}`))).toBe("solved");
    expect(game.status(plugged("0-12;3-15//0-3;12-15"))).toBe("ongoing");
  });

  it("lets an end rest in another rope's socket, and no rope be taken out", () => {
    const s = plugged("0-1;14-15//0-3;12-15");
    const rules = hooking.rules(
      describedSpace(hooking.units, 4, 4),
      { ropes: 2, mode: 1 },
      [],
    );
    expect(rules.legal(s.position, { move: "carry", f: 1, t: 12 })).toBe(true);
    expect(rules.moves(s.position, "takeOut")).toEqual([]);
  });

  it("copies as text with each socket's rope and each fixed end", () => {
    expect(game.textFormat?.(plugged("0f-1;14-15//0-3;12-15"))).toContain("aA*");
    expect(game.textFormat?.(opened("0-3;12-15/"))).toMatch(/^a\.\.a\n/);
  });
});

const ROPE_LABELS = FREE_TWELVE.map(rgbLabel);

/** The ops of one frame of `desc`'s board, with `lifted` held. */
function frame(desc: string, lifted: Lifted | null = null, ropes = 2) {
  return frameOf(opened(desc, ropes), lifted);
}

/** The ops of one frame of the state `s`, with `lifted` held. */
function frameOf(s: ReturnType<typeof opened>, lifted: Lifted | null = null) {
  const ui = game.newUi(s);
  LIFT.of(ui).lifted = lifted;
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
const near = (p: Point, a: Point, b: Point, r: number): boolean =>
  segDist2(p, a, b) < r * r;

/** Each rope drawn across another's peg, with the peg's socket and rope. */
function pegsCovered(
  board: HookedBoard,
): { rope: number; socket: number; pegged: number }[] {
  const out: { rope: number; socket: number; pegged: number }[] = [];
  for (const [rope, strand] of drawnRopes(board).entries())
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
 * painted over the peg, and whether that is right by the pair's order: over
 * where it lies over the peg's rope wherever they cross. */
function paintedOverAsOrdered(
  base: ReturnType<typeof opened>,
  board: HookedBoard,
): { over: boolean; right: boolean }[] {
  const covered = pegsCovered(board);
  if (covered.length === 0) return [];
  const ops = frameOf({
    ...base,
    position: { ...base.position, ...hookedLayers(board) },
  });
  return covered.map(({ rope, socket, pegged }) => {
    const over = paintedOver(ops, rope, socket, pegged);
    // Where the two lie over and under each other in turn, the crossing nearest
    // the peg says; the rest have one answer.
    const [on, under] = [liesOn(board, rope, pegged), liesOn(board, pegged, rope)];
    return { over, right: (on === under && !on) || over === on };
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

/** The board {@link FACING} writes. */
const facing = (): HookedBoard => {
  const { peg, tangle } = opened(FACING).position;
  return hookedOf(4, peg, tangle);
};

/** Where two ropes of `picture` cross, by column, and the rope `ops` paints
 * last there. */
const crossingTops = (ops: ReturnType<typeof frame>, { lines, meets }: Picture) =>
  meets
    .map(({ a, x }) => {
      const [line, i] = [lines[a] as readonly Point[], Math.floor(x)];
      const at = between(line[i], line[i + 1], x - i);
      return { at, top: paintedLastAt(ops, at) };
    })
    .sort((p, q) => p.at.x - q.at.x);

describe("a board of ropes, drawn", () => {
  it("shows a hook as two crossings, each rope over the other once", () => {
    const picture = pictureOf(facing(), pixelOn(TS), null);
    // The first rope's leg toward its first end, on the left, lies over.
    expect(crossingTops(frame(FACING), picture).map((t) => t.top)).toEqual([0, 1]);
  });

  it("paints a rope left over a peg over it where it lies over the peg's rope", () => {
    // A rope under the peg's rope anywhere lies under its peg.
    const rng = randomNew("over a peg, played");
    const base = opened(written(anyTangle(4, 4, 4, randomNew("over a peg"))), 4);
    const seen: { over: boolean; right: boolean }[] = [];
    for (let g = 0; g < 30; g++) {
      let board = anyTangle(4, 4, 4, rng);
      for (let k = 0; k < 6; k++) {
        board = randomlyMoved(board, rng);
        seen.push(...paintedOverAsOrdered(base, board));
      }
    }
    const over = seen.filter((s) => s.over).length;
    expect(over).toBeGreaterThan(30);
    expect(seen.length - over).toBeGreaterThan(30);
    // A crossing under a peg's own disc may cut the rope there: 92 of 3,288
    // on 400 boards.
    expect(seen.filter((s) => !s.right).length).toBeLessThan(seen.length / 25);
  });

  it("draws a peg dragged at the pointer, held, and its hole empty", () => {
    const pointer = { x: 50, y: 120 };
    const ops = frame(FACING, { from: 0, dragged: true, pointer, again: false });
    const circles = opsOfKind(ops, "circle");
    const at = (p: Point) =>
      circles.filter((o) => Math.hypot(o.cx - p.x, o.cy - p.y) < 1);
    expect(at(pointer).map((o) => o.fillRgb)).toContain(ROPE_LABELS[0]);
    expect(at(pointer).map((o) => o.outlineRgb)).toContain(rgbLabel(HELD));
    expect(at(hole(0, 0)).map((o) => o.fillRgb)).not.toContain(ROPE_LABELS[0]);
    // Its stretch lies over the other rope, where the rest lies under it.
    const corner = pixelOn(TS)({ x: 0, y: 0 });
    const held = { x: (pointer.x - corner.x) / TS, y: (pointer.y - corner.y) / TS };
    const pulled = { rope: 0, end: 0, at: held } as const;
    const tops = crossingTops(ops, pictureOf(facing(), pixelOn(TS), pulled));
    expect(tops.map((t) => t.top)).toEqual([0, 1]);
  });
});

/** The last body of a rope `ops` paints over the point `p`, by its color's
 * place in {@link ROPE_LABELS}: -1 for a rope's edge, and `null` where a peg
 * or no rope lies over it. */
function paintedLastAt(ops: ReturnType<typeof frameOf>, p: Point): number | null {
  let last: number | null = null;
  for (const o of ops) {
    if (o.op === "circle" && Math.hypot(o.cx - p.x, o.cy - p.y) <= o.r) last = null;
    if (
      o.op === "polygon" &&
      insidePolygon(
        o.points.map(([x, y]) => [x, y]),
        p.x,
        p.y,
      )
    )
      last = ROPE_LABELS.indexOf(o.fillRgb);
    if (o.op !== "line") continue;
    const at = [
      { x: o.x1, y: o.y1 },
      { x: o.x2, y: o.y2 },
    ] as const;
    if (near(p, ...at, o.thickness / 2)) last = ROPE_LABELS.indexOf(o.rgb);
  }
  return last;
}

/** A rope's body width at {@link TS}, as the drawing gives it. */
const BODY = Math.max(3, Math.round(TS / 9));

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
    .map((s) => between(a, b, s));
}

/** Whether `at` lies under the middle half of the body of the rope drawn
 * along `line`. */
const underBody = (at: Point, line: readonly Point[]): boolean =>
  line.some((e, n) => n > 0 && near(at, line[n - 1], e, BODY / 4 + 0.5));

/** For each crossing of two ropes drawn on `board`, the points of the lower
 * rope's middle line that lie under the top rope's body and near no third
 * rope, and the rope painted last over each. */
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
  const drawn = drawnRopes(board).map((s) =>
    s === null ? null : { at: s.at.map(px), of: s.of },
  );
  const beside = (at: Point, pair: readonly number[]) =>
    drawn.some(
      (o, r) =>
        o !== null &&
        !pair.includes(r) &&
        o.at.some((e, n) => n > 0 && near(at, o.at[n - 1], e, BODY / 2 + 2)),
    );
  const out: { top: number; last: (number | null)[]; at: string }[] = [];
  for (const [p, sp] of drawn.entries())
    for (const [q, sq] of drawn.entries()) {
      if (sp === null || sq === null || q <= p) continue;
      for (const [x, y] of meetings(sp.at, sq.at)) {
        const [i, j] = [Math.floor(x), Math.floor(y)];
        const here = between(sp.at[i], sp.at[i + 1], x - i);
        const over = overAt(board.crossings, p, sp.of[i], q, sq.of[j]);
        const [[under, k, t], [upper, m]] = over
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
          upper.at[m],
          upper.at[m + 1],
        )
          // A rounded corner leaves the line of its segment.
          .filter((at) => !beside(at, [p, q]) && underBody(at, upper.at))
          .map((at) => paintedLastAt(ops, at));
        const where = `ropes ${p} and ${q} at ${here.x},${here.y}`;
        out.push({ top: over ? p : q, last, at: where });
      }
    }
  return out;
}

describe("a board of ropes, painted at its crossings", () => {
  it("paints the top rope's body last where two ropes cross", () => {
    // Played 6x6 boards: two ropes crossing at a shallow angle, where a repaint
    // of a fixed length ended on the rope over it in a cap, or ran on over a
    // crossing nearby where it lies under.
    const rng = randomNew("crossings, played");
    const base = game.newState(
      game.decodeParams("6x6r6"),
      written(anyTangle(6, 6, 6, randomNew("crossings"))),
    );
    let points = 0;
    const wrong: string[] = [];
    for (let g = 0; g < 20; g++) {
      let board = anyTangle(6, 6, 6, rng);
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
    // A crossing's sample may lie a rounded pixel off its rope: 15 of 3,457.
    // With a rope cut halfway between two crossings, 37 did.
    expect(wrong.length, wrong.join("\n")).toBeLessThan(points / 200);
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

  it("lands on the nearest hole it may go to, let go of between holes or just off the board", () => {
    const dropped = (x: number, y: number) => {
      const { at } = play();
      at(0, 0, LEFT_BUTTON);
      at(x, y, LEFT_DRAG);
      return at(x, y, LEFT_RELEASE);
    };
    // Nearest the taken hole at (3, 0), then the free one beside it.
    expect(dropped(2.6, 0)).toEqual(carry(0, 2));
    expect(dropped(1.4, 1.45)).toEqual(carry(0, 5));
    expect(dropped(1.1, -0.8)).toEqual(carry(0, 1));
    // On a taken hole's middle, in its own hole's square, and far off the board.
    expect(dropped(3, 0.1)).toBe(UI_UPDATE);
    expect(dropped(0.3, 0.3)).toBe(UI_UPDATE);
    expect(dropped(1, -2)).toBe(UI_UPDATE);
  });

  it.each([
    ["wind a pair a third time", "wound", WOUND_WORDS],
    ["pull a hook too tight to show", "cramped", CRAMPED_WORDS],
  ])("is put back, the status line saying why, where it would %s", (_, why, words) => {
    // A played board and a carry on it that the model refuses so.
    const rng = randomNew(`${why} in play`);
    let board = anyTangle(4, 4, 3, rng);
    let refused: { f: number; t: number } | null = null;
    for (let k = 0; k < 200 && refused === null; k++) {
      const moves = endMoves(board);
      const move = moves.find((m) => moveEnd(board, m) === why);
      if (move !== undefined) {
        const rope = board.ropes[move.rope];
        if (rope !== null) refused = { f: rope.ends[move.end], t: move.to };
        break;
      }
      const after = moveEnd(board, moves[randomUpto(rng, moves.length)]);
      if (typeof after !== "string") board = after;
    }
    if (refused === null) throw new Error(`no carry refused as ${why}`);
    const { s, ui, press } = openedIn(game, "4x4r3", written(board), TS);
    const at = (c: number) => hole(c % 4, Math.floor(c / 4));
    expect(press(at(refused.f), LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(press(at(refused.t), LEFT_DRAG)).toBe(UI_UPDATE);
    expect(press(at(refused.t), LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(ui.refused).toBe(words);
    expect(statusAt(game, s, ui)).toContain(words);
    // Said until the next input.
    press(at(refused.f), LEFT_BUTTON);
    expect(ui.refused).toBeNull();
  });

  it("is tapped and then put down by a tap on an empty hole", () => {
    const { ui, at } = play();
    at(3, 3, LEFT_BUTTON);
    at(3, 3, LEFT_RELEASE);
    expect(LIFT.of(ui).lifted?.from).toBe(15);
    expect(at(1, 1, LEFT_BUTTON)).toEqual(carry(15, 5));
  });

  it("is carried by the keyboard: the arrows walk the cursor, and Enter puts it down", () => {
    const { ui, key } = play();
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(0);
    // An arrow walks the cursor with the end still lifted, past the empty
    // hole beside it and any other its way.
    for (const arrow of [CURSOR_RIGHT, CURSOR_DOWN, CURSOR_DOWN])
      expect(key(arrow)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(0);
    expect(key(CURSOR_SELECT)).toEqual(carry(0, 9));
    expect(LIFT.of(ui).lifted).toBeNull();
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
    expect(LIFT.of(board.ui).traced).toBe(3);
    expect(board.press(along, LEFT_RELEASE)).toEqual(takeOut);
    // Let go off the rope, the press takes nothing.
    board.press(along, LEFT_BUTTON);
    expect(board.press(hole(0, 1), LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(board.ui).traced).toBeNull();
    // A tap on either end, or Enter on it.
    board.press(hole(0, 3), LEFT_BUTTON);
    expect(board.press(hole(0, 3), LEFT_RELEASE)).toEqual(takeOut);
    for (let i = 0; i < 3; i++) board.key(CURSOR_RIGHT);
    expect(board.key(CURSOR_SELECT)).toEqual(takeOut);
  });

  it("moves an end after a press along a rope whose release never came", () => {
    const board = openedIn(game, "4x4r2", "0-15;3-12/0", TS);
    const along = {
      x: (hole(2, 1).x * 3 + hole(1, 2).x) / 4,
      y: (hole(2, 1).y * 3 + hole(1, 2).y) / 4,
    };
    board.press(along, LEFT_BUTTON);
    expect(LIFT.of(board.ui).traced).toBe(3);
    board.press(hole(3, 3), LEFT_BUTTON);
    expect(board.press(hole(1, 2), LEFT_RELEASE)).toEqual(carry(15, 9));
  });

  it("does not take out a rope that is not free: a tap on its end lifts it", () => {
    const board = openedIn(game, "4x4r2", "0-15;3-12/0", TS);
    board.press(hole(0, 0), LEFT_BUTTON);
    expect(board.press(hole(0, 0), LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(board.ui).lifted?.from).toBe(0);
  });

  it("stays put where it cannot be moved: dragged, tapped, or picked by the keyboard", () => {
    // Under the other rope, so neither end takes it out.
    const board = openedIn(game, "4x4r2", "0f-15;3-12/0", TS);
    for (const to of [hole(1, 1), hole(0, 0)]) {
      board.press(hole(0, 0), LEFT_BUTTON);
      expect(LIFT.of(board.ui).lifted).toBeNull();
      board.press(to, LEFT_DRAG);
      expect([UI_UPDATE, null]).toContain(board.press(to, LEFT_RELEASE));
    }
    board.key(CURSOR_SELECT);
    expect(LIFT.of(board.ui).lifted).toBeNull();
    // The rope's other end moves as any does.
    board.press(hole(3, 3), LEFT_BUTTON);
    expect(board.press(hole(1, 2), LEFT_RELEASE)).toEqual(carry(15, 9));
  });

  it("takes out a free rope at an end that cannot be moved", () => {
    const board = openedIn(game, "4x4r2", "0-15;3f-12/0", TS);
    const takeOut = { move: "takeOut", f: 3, t: 12 } as const;
    board.press(hole(3, 0), LEFT_BUTTON);
    expect(board.press(hole(3, 0), LEFT_RELEASE)).toEqual(takeOut);
    for (let i = 0; i < 3; i++) board.key(CURSOR_RIGHT);
    expect(board.key(CURSOR_SELECT)).toEqual(takeOut);
    // And the hole it was in keeps no end put in it later.
    const after = game.executeMove(board.s, takeOut);
    expect([...after.position.fixed].every((v) => v === 0)).toBe(true);
  });

  it("is put back by Enter on its own hole or on a hole that holds an end", () => {
    const { ui, key } = play();
    key(CURSOR_SELECT);
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
    key(CURSOR_SELECT);
    for (let i = 0; i < 3; i++) key(CURSOR_RIGHT);
    // `(3, 0)` holds the rope's other end.
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });
});
