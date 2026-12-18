/** A tiled board drawn (the `tumbling` fixture): its tiles, painted or plain,
 * the solid seated on its tile, a roll about the edge it crosses, an undo
 * rolling it back, a line of rolls played roll by roll and quickened, a
 * hint's ring and outline, and the win flash. */

import { describe, expect, it } from "vitest";
import * as tumbling from "../../generated/engine/testing/fixtures/tumbling/tumbling.compiled.ts";
import { COL_HINT_OUTLINE } from "../color/roles.ts";
import { CELL, mark, phrase, unshaped } from "../contract/hint-words.ts";
import { type Flash, NO_FLASH, WIN_BODY, WIN_NONE } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { positionParts } from "./game.ts";
import { boardTiling } from "./rolls.ts";
import { tilingLayout } from "./tiling.ts";
import {
  COL_BORDER,
  COL_CELL,
  COL_GRID,
  COL_PAINT,
  COL_SOLID,
  LINE_TIME,
  ROLL_TIME,
} from "./tiling-draw.ts";

const tumble = positionParts("tumbling", tumbling);
const TS = 48;
type Tumbled = ReturnType<typeof tumble.newState>;

/** Board `params` with tile 0 painted and the solid on tile `at`. */
function board(params: string, at: number) {
  const p = tumble.decodeParams(params);
  const tiled = boardTiling(tumbling.play, p);
  if (tiled === null) throw new Error("a tiled board");
  const hex = `8${"0".repeat(Math.ceil(tiled.tiles.length / 4) - 1)}`;
  return { p, tiled, s: tumble.newState(p, `${hex},${at}`) };
}

type Shown = {
  readonly flash?: Flash;
  readonly ring?: number;
  readonly outline?: number;
};

function ops(
  prev: Tumbled | null,
  state: Tumbled,
  dir: number,
  animTime: number,
  shown: Shown = {},
): DrawOp[] {
  const dr = new RecordingDrawing(tumble.colors(DEFAULT_BACKGROUND));
  const { ring, outline } = shown;
  const tile = (t: number | null) => (t === null ? [] : [{ x: t, y: 0 }]);
  const sentence = unshaped(
    phrase`${mark.as("ring", CELL, tile(ring ?? null), "the ring")} beside ${mark.as("outline", CELL, tile(outline ?? null), "the outline")}.`,
    "callout",
  );
  tumble.redraw(dr, tumble.newDrawState(state, TS), {
    prev,
    state,
    dir,
    ui: tumble.newUi(state),
    animTime,
    flash: shown.flash ?? NO_FLASH,
    ...(ring === undefined && outline === undefined
      ? {}
      : {
          hint: {
            move: { move: "roll", s: 0, r: 0 },
            rung: "test",
            explanation: sentence.text,
            words: sentence,
          },
        }),
  });
  return dr.ops;
}

/** The roll of the solid on `s` across side `r`. */
const roll = (s: Tumbled, r: number) => ({
  move: "roll" as const,
  s: s.position.at.indexOf(1),
  r,
});

describe("a tiled board", () => {
  it.each([
    ["c4x4", 5],
    ["t1x2", 3],
    ["o2x2", 4],
    ["i3x3", 9],
  ] as const)(
    "draws %s's tiles, then its solid seated, inside the board's size",
    (params, at) => {
      const { p, tiled, s } = board(params, at);
      const drawn = ops(null, s, 1, 0);
      const size = tumble.computeSize(p, TS);
      expect(size).toEqual(tilingLayout(tiled, TS).size);
      expect(drawn[0]).toMatchObject({ op: "rect", x: 0, y: 0, ...size });
      const polys = opsOfKind(drawn, "polygon");
      const tiles = polys.slice(0, tiled.tiles.length);
      expect(tiles.map((o) => [o.fill, o.outline])).toEqual(
        tiled.tiles.map((_, i) => [i === 0 ? COL_PAINT : COL_CELL, COL_GRID]),
      );
      // Some of the solid's faces, the rest culled, all plain, on its tile.
      const faces = polys.slice(tiled.tiles.length);
      expect(faces.length).toBeGreaterThan(0);
      expect(faces.length).toBeLessThan(tiled.solid.nfaces);
      expect(faces.every((o) => o.fill === COL_SOLID && o.outline === COL_BORDER)).toBe(
        true,
      );
      for (const { points } of polys)
        for (const [x, y] of points) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(size.w);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(size.h);
        }
    },
  );

  it("paints the faces that carry paint", () => {
    const { s } = board("c4x4", 1);
    // Rolling left from tile 1 onto the painted tile 0 picks its paint up.
    const picked = tumble.executeMove(s, roll(s, 0));
    expect([...picked.position.paint]).toContain(1);
    // Each face painted alone shows on the face drawn for it, or on none
    // where it is culled: every face shown is painted once.
    const shown = opsOfKind(ops(null, s, 1, 0), "polygon").slice(16).length;
    const painted = Array.from(s.position.paint, (_, f) => {
      const paint = Int32Array.from(s.position.paint, (_, g) => (g === f ? 1 : 0));
      const one = { ...s, position: { ...s.position, paint } };
      return opsOfKind(ops(null, one, 1, 0), "polygon")
        .slice(16)
        .filter((o) => o.fill === COL_PAINT).length;
    });
    expect(painted.every((n) => n <= 1)).toBe(true);
    expect(painted.reduce((a, n) => a + n, 0)).toBe(shown);
    // Mid-roll it is drawn as it was, the tile still painted.
    const rolling = opsOfKind(ops(s, picked, 1, ROLL_TIME / 2), "polygon");
    expect(rolling[0].fill).toBe(COL_PAINT);
    expect(rolling.slice(16).every((o) => o.fill === COL_SOLID)).toBe(true);
  });

  it("rolls the solid about the edge it crosses, and an undo rolls it back", () => {
    const { s } = board("c4x4", 5);
    const rolled = tumble.executeMove(s, roll(s, 1));
    expect(tumble.animLength?.(s, rolled, 1, {})).toBeCloseTo(ROLL_TIME);
    expect(tumble.animLength?.(rolled, s, -1, {})).toBeCloseTo(ROLL_TIME);
    const faces = (o: DrawOp[]) => opsOfKind(o, "polygon").slice(16);
    const before = faces(ops(null, s, 1, 0));
    const after = faces(ops(null, rolled, 1, 0));
    const mid = faces(ops(s, rolled, 1, ROLL_TIME / 2));
    // Started, it is where it stood; halfway it is neither there nor landed.
    expect(faces(ops(s, rolled, 1, 0))).toEqual(before);
    expect(mid).not.toEqual(before);
    expect(mid).not.toEqual(after);
    // Its right edge stays on the line between the two squares.
    const edge = Math.max(...before.flatMap((o) => o.points.map(([x]) => x)));
    const xs = mid.flatMap((o) => o.points.map(([x]) => x));
    expect(Math.min(...xs)).toBeLessThan(edge);
    expect(Math.max(...xs)).toBeGreaterThan(edge);
    // Undone, the same roll is played backwards.
    for (const t of [0.02, 0.05, 0.1])
      expect(ops(rolled, s, -1, t)).toEqual(ops(s, rolled, 1, ROLL_TIME - t));
  });

  it.each([
    ["a short line at a roll's own pace", 3],
    ["a long line, quickened", 60],
  ])("plays %s one roll after another, forward and undone", (_name, length) => {
    const { s } = board("c4x4", 5);
    const states = [s];
    for (let k = 0; k < length; k++) {
      const last = states[states.length - 1];
      states.push(tumble.executeMove(last, roll(last, k % 2)));
    }
    const line = tumble.executeMove(s, {
      line: states.slice(0, -1).map((t, k) => roll(t, k % 2)),
    });
    expect(line.via).toHaveLength(length - 1);
    const total = Math.min(length * ROLL_TIME, LINE_TIME);
    const each = total / length;
    expect(tumble.animLength?.(s, line, 1, {})).toBeCloseTo(total);
    expect(tumble.animLength?.(line, s, -1, {})).toBeCloseTo(total);
    for (const k of [0, 1, length - 1]) {
      // A roll of the line, 40% through, is the single roll 40% through.
      const single = ops(states[k], states[k + 1], 1, ROLL_TIME * 0.4);
      expect(ops(s, line, 1, (k + 0.4) * each)).toEqual(single);
      // Undone, the last roll first.
      const undone = ops(states[k + 1], states[k], -1, ROLL_TIME * 0.6);
      expect(ops(line, s, -1, total - (k + 0.4) * each)).toEqual(undone);
    }
  });

  it("rings and outlines a tile, over the solid", () => {
    const { s, tiled } = board("c4x4", 5);
    const drawn = ops(null, s, 1, 0, { ring: 6, outline: 5 });
    const rings = opsOfKind(drawn, "ring");
    expect(rings).toHaveLength(1);
    const ring = rings[0];
    const center = { x: ring.x + ring.w / 2, y: ring.y + ring.h / 2 };
    const { ox, oy } = tilingLayout(tiled, TS);
    expect(center).toEqual({ x: 2 * TS + ox, y: 1 * TS + oy });
    // The outline's four sides, drawn after the solid's faces.
    const lines = opsOfKind(drawn, "line");
    expect(lines).toHaveLength(4);
    expect(lines.every((l) => l.color === COL_HINT_OUTLINE)).toBe(true);
    const lastFace = drawn.findLastIndex((o) => o.op === "polygon");
    expect(drawn.findIndex((o) => o.op === "line")).toBeGreaterThan(lastFace);
  });

  it("sweeps the win flash over the tiles by their centers", () => {
    const { s, tiled } = board("c4x4", 5);
    const flash: Flash = {
      time: 0.1,
      winning: true,
      win: (step) => (step > 0 ? WIN_BODY : WIN_NONE),
    };
    const lit = opsOfKind(ops(null, s, 1, 0, { flash }), "polygon")
      .slice(0, tiled.tiles.length)
      .map((o) => o.fill !== COL_CELL && o.fill !== COL_PAINT);
    // Tile 0 is painted, which the flash leaves as it is.
    expect(lit).toEqual(tiled.tiles.map((t, i) => i !== 0 && t.x - t.y > 0));
    expect(lit.some((l) => l)).toBe(true);
  });

  it("has no text format", () => {
    expect(tumble.textFormat(board("c4x4", 5).s)).toBeNull();
  });
});
