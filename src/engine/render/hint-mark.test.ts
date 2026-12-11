/**
 * The cross-game guard on how a hint marks the board: **a ring is round, and
 * a mark goes beside the content, never behind it**.
 *
 * One sweep over the `hint-games.ts` enrollment, so a newly ported game with a
 * `hint()` is covered by adding the one line it already has to add. The ring's
 * ink is the engine's (`resolvePalette`), so its index is known for every game;
 * the outline's slots are the palette's entries holding `HINT_OUTLINE`.
 *
 * The ring cannot be drawn in another shape (`GameDrawing.drawRing` is the
 * only way to its ink), so the sweep holds the frames to what that promises:
 * nothing in the ring's ink but a ring and the move's shape inside one. And
 * **shape, not color**, for the outline: no rect in its ink is *cell-sized and
 * thick in both directions*, a fill over the digits a hint is talking about.
 *
 * The measurement behind the rule is in `hint-mark.ts`; the per-game calls are
 * in `docs/hints-marks.md` § "Shade vs ring".
 */
import { describe, expect, it } from "vitest";
import { HINT_OUTLINE } from "../color/palette.ts";
import { CELL, mark, phrase, StepMarks, stepMarks } from "../contract/hint-words.ts";
import type { Color, Rect } from "../contract/types.ts";
import { HINT_GAMES } from "../testing/hint-games.ts";
import { walkHints } from "../testing/hint-walk.ts";
import { outsideRings, ringCrossings, ringsOf } from "../testing/mark-shape.ts";
import {
  type DrawOp,
  paintsWith,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import {
  drawRings,
  evidenceSides,
  type HintMarkStyle,
  HintMarks,
  MARK_ALL,
  type MarkCell,
  MarkOutlines,
} from "./hint-mark.ts";
import { NOTHING_TO_CLEAR, RING_MIN_ROUNDNESS, type RingClear } from "./ring.ts";

/** The slots of a game's palette that hold the outline's ink. Found by value,
 * never by an export's name, which a game is free to choose and a guard keyed
 * on would skip unseen. */
function outlineSlots(game: (typeof HINT_GAMES)[number][1]): number[] {
  const [r, g, b] = HINT_OUTLINE;
  return game
    .colors(DEFAULT_BACKGROUND)
    .flatMap((c, i) => (c[0] === r && c[1] === g && c[2] === b ? [i] : []));
}

interface Op {
  op: string;
  color?: number;
  w?: number;
  h?: number;
}

/** A rect that is thick in both directions and at least half a cell across —
 * i.e. a fill, not a mark. */
function solidFills(ops: readonly Op[], color: number, cell: number): Op[] {
  return ops.filter((o) => {
    if (o.op !== "rect" || o.color !== color) return false;
    const w = o.w ?? 0;
    const h = o.h ?? 0;
    return Math.min(w, h) * 4 >= Math.max(w, h) && Math.min(w, h) >= cell / 2;
  });
}

/**
 * Walk a game's hint plan and hand back every frame it paints.
 *
 * **Every board the gate slice offers, one board each** — and that ordering is
 * the point. A fill hides in a rung the opener never reaches, which is why this
 * walks six steps deep (a chain frame, Clusters' on a Tricky board, can first
 * appear past the third step); but it also hides in a *renderer branch* the
 * first preset never enters. Boards of `2x2 Trivial` say nothing about how Solo
 * marks a Killer cage, nor about Loopy's other tilings, each of which is a
 * different geometry drawn by a different branch. Breadth of board is what
 * this guard's subject varies with, not seeds.
 *
 * Most of its cost is that breadth — Loopy's tilings and Solo's modes and
 * tiers.
 */
function hintFrames(
  game: (typeof HINT_GAMES)[number][1],
): { ops: DrawOp[]; cell: number }[] {
  const palette = game.colors(DEFAULT_BACKGROUND);
  const frames: { ops: DrawOp[]; cell: number }[] = [];
  walkHints(
    game,
    { steps: 6 },
    {
      shown(_, __, { midend, size }) {
        const frame = new RecordingDrawing(palette);
        midend.redraw(frame);
        frames.push({ ops: frame.ops, cell: Math.min(size.w, size.h) / 20 });
      },
    },
  );
  return frames;
}

describe("a hint marks beside the content, never behind it", () => {
  it("finds the outline's ink in most hinting games' palettes", () => {
    // The "how many things did I look at?" guard. A game that outlines
    // nothing holds no `HINT_OUTLINE` and has nothing to wash with it, so it
    // is not required to; but a lookup that stopped finding the ink would
    // pass every game vacuously, and this floor is where that shows.
    const checked = HINT_GAMES.filter(([, game]) => outlineSlots(game).length > 0);
    expect(checked.length).toBeGreaterThanOrEqual(50);
  });

  for (const [id, game] of HINT_GAMES) {
    it(`${id}: a ring is round, and nothing is filled`, () => {
      const frames = hintFrames(game);
      expect(frames.length, `${id} produced no hint frame to check`).toBeGreaterThan(0);
      // The ring's ink follows the game's palette (`resolvePalette`).
      const ringInk = game.colors(DEFAULT_BACKGROUND).length;
      for (const { ops, cell } of frames) {
        const stray = outsideRings(ops).filter((o) => paintsWith(o, ringInk));
        expect(
          stray,
          `${id} draws in the ring's ink outside a ring: ${JSON.stringify(stray[0])}`,
        ).toHaveLength(0);
        for (const r of ringsOf(ops))
          expect(
            r.radius,
            `${id}: a ${r.w}×${r.h} ring is round`,
          ).toBeGreaterThanOrEqual(
            Math.floor((RING_MIN_ROUNDNESS * Math.min(r.w, r.h, r.corner ?? r.w)) / 2),
          );
        const crossed = ringCrossings(ops);
        expect(crossed, `${id}: a ring crosses no number: ${crossed[0]}`).toHaveLength(
          0,
        );
        for (const slot of outlineSlots(game)) {
          const washes = solidFills(ops, slot, cell);
          expect(
            washes,
            `${id} washes a cell with the outline's ink: ${JSON.stringify(washes[0])}`,
          ).toHaveLength(0);
        }
      }
    });
  }
});

describe("HintMarks undoes a mark the way a fresh canvas never had it", () => {
  // One cell on a gutter-colored backing, with a band that reaches inside the
  // cell (Clusters, Group and Undead draw theirs that way).
  const GUTTER = 1;
  const FILL = 0;
  const EVIDENCE = 3;
  const backing = (dr: RecordingDrawing) => {
    dr.drawRect({ x: 0, y: 0, w: 30, h: 30 }, GUTTER);
  };
  const palette: Color[] = [
    [0.8, 0.8, 0.8],
    [0, 0, 0],
    [0, 0, 1],
    [0, 1, 1],
  ];
  /** The engine's ring ink, after the palette's four. */
  const RING = 4;
  const marked: MarkCell[] = [{ x: 0, y: 0 }];
  // Every op here is a rect or a ring, and a ring is painted as the band of its
  // box its stroke may reach, so a canvas of palette indices is exact enough:
  // it can only over-cover.
  const paintOn = (px: Int8Array, rec: RecordingDrawing): Int8Array => {
    const rect = (x: number, y: number, w: number, h: number, c: number) => {
      for (let j = y; j < y + h; j++) px.fill(c, j * 30 + x, j * 30 + x + w);
    };
    for (const o of rec.ops) {
      if (o.op === "rect") rect(o.x, o.y, o.w, o.h, o.color);
      else if (o.op === "ring") {
        const t = Math.ceil(o.thickness / 2);
        const [x, y] = [o.x - t, o.y - t];
        const [w, h] = [o.w + 2 * t, o.h + 2 * t];
        rect(x, y, w, 2 * t, o.color);
        rect(x, y + h - 2 * t, w, 2 * t, o.color);
        rect(x, y, 2 * t, h, o.color);
        rect(x + w - 2 * t, y, 2 * t, h, o.color);
      } else throw new Error(`unexpected ${o.op}`);
    }
    return px;
  };
  const differing = (a: Int8Array, b: Int8Array) =>
    [...a.keys()]
      .filter((i) => a[i] !== b[i])
      .map((i) => `${i % 30},${Math.floor(i / 30)}`);

  /**
   * Mark cell (0,0), then drop the mark on the same HintMarks and canvas the
   * way a game does — erase, repaint the tiles it names, restamp — and return
   * that canvas beside a fresh paint of the second frame, plus what the erase
   * named.
   */
  function dropMark(
    band: { box: Rect; outer: number; inner: number },
    tiles: Record<string, (dr: RecordingDrawing) => void>,
    probe: number,
    role: "ring" | "outline",
  ) {
    const style: HintMarkStyle = {
      band: () => band,
      text: () => NOTHING_TO_CLEAR,
      words: StepMarks.NONE,
      evidenceColor: EVIDENCE,
    };
    const [targets, evidence] = role === "ring" ? [marked, []] : [[], marked];
    const board = (dr: RecordingDrawing) => {
      backing(dr);
      for (const t of Object.values(tiles)) t(dr);
    };
    const marks = new HintMarks();
    const first = new RecordingDrawing(palette);
    board(first);
    marks.paint(first, targets, evidence, style);
    const warm = paintOn(new Int8Array(900), first);
    // Known positive: the mark really covered the pixel under test.
    expect(warm[probe]).toBe(role === "ring" ? RING : EVIDENCE);

    const second = new RecordingDrawing(palette);
    const named = new Set<string>();
    marks.eraseBeforeTiles(second, [], [], style, GUTTER, (x, y) =>
      named.add(`${x},${y}`),
    );
    for (const k of named) tiles[k]?.(second);
    marks.paint(second, [], [], style);
    paintOn(warm, second);

    const cold = new RecordingDrawing(palette);
    board(cold);
    new HintMarks().paint(cold, [], [], style);
    return { warm, fresh: paintOn(new Int8Array(900), cold), named };
  }

  it("repaints the cell over a band that reaches inside it", () => {
    // Clusters, Group and Undead: one pixel of gutter, three of the cell's edge.
    const box = { x: 5, y: 5, w: 20, h: 20 };
    const { warm, fresh } = dropMark(
      { box, outer: 1, inner: 3 },
      { "0,0": (dr) => dr.drawRect(box, FILL) },
      (box.y + 1) * 30 + box.x + 10,
      "outline",
    );
    expect(differing(warm, fresh), "pixels a warm canvas shows differently").toEqual(
      [],
    );
  });

  it("repaints the cell under its ring", () => {
    const box = { x: 5, y: 5, w: 20, h: 20 };
    const { warm, fresh } = dropMark(
      { box, outer: 1, inner: 3 },
      { "0,0": (dr) => dr.drawRect(box, FILL) },
      (box.y + 1) * 30 + box.x + 10,
      "ring",
    );
    expect(differing(warm, fresh), "pixels a warm canvas shows differently").toEqual(
      [],
    );
  });

  it("repaints a neighbor whose tile paints under the band", () => {
    // Keen's cage and Solo's sub-block: the band lies wholly outside cell A's
    // box, but cell B widens its background two pixels into it.
    const a = { x: 4, y: 10, w: 8, h: 8 };
    const { warm, fresh, named } = dropMark(
      { box: a, outer: 2, inner: 0 },
      {
        "0,0": (dr) => dr.drawRect(a, FILL),
        "1,0": (dr) => dr.drawRect({ x: 12, y: 10, w: 10, h: 8 }, FILL),
      },
      12 * 30 + 12,
      "outline",
    );
    expect(named.has("1,0"), "the neighbor under the band is named").toBe(true);
    expect(differing(warm, fresh)).toEqual([]);
  });

  it("does nothing before the tiles while the marks stand", () => {
    const style: HintMarkStyle = {
      band: () => ({ box: { x: 5, y: 5, w: 20, h: 20 }, outer: 1, inner: 3 }),
      text: () => NOTHING_TO_CLEAR,
      words: StepMarks.NONE,
      evidenceColor: EVIDENCE,
    };
    const marks = new HintMarks();
    marks.paint(new RecordingDrawing(palette), marked, [], style);
    const again = new RecordingDrawing(palette);
    let named = 0;
    marks.eraseBeforeTiles(again, marked, [], style, GUTTER, () => named++);
    expect(again.ops).toEqual([]);
    expect(named).toBe(0);
  });
});

describe("an outline joins cells only within one reference", () => {
  // The app colors each reference apart, so a side two references shared
  // would be drawn by neither: each has to come out a closed shape.
  const a = { x: 0, y: 0 };
  const b = { x: 1, y: 0 };

  it("keeps two touching references two closed shapes", () => {
    const words = stepMarks({
      words: phrase`${mark.as("outline", CELL, [a], "a")} ${mark.as("outline", CELL, [b], "b")}`,
    });
    const sides = evidenceSides(words);
    expect([sides(0, 0), sides(1, 0)]).toEqual([MARK_ALL, MARK_ALL]);
    const outlines = new MarkOutlines([], [a, b], { words });
    expect([outlines.evidenceSides(0, 0), outlines.evidenceSides(1, 0)]).toEqual([
      MARK_ALL,
      MARK_ALL,
    ]);
  });

  it("closes a reference round a cell another reference also names", () => {
    // Singles' corner step: "the corner's 5s" and "the side 5" share a cell,
    // which the second reference's color covers.
    const words = stepMarks({
      words: phrase`${mark.as("outline", CELL, [a, b], "ab")} ${mark.as("outline", CELL, [b], "b")}`,
    });
    const sides = evidenceSides(words);
    expect([sides(0, 0), sides(1, 0)]).toEqual([MARK_ALL, MARK_ALL]);
  });

  it("draws one reference's cells as one contour", () => {
    const words = stepMarks({
      words: phrase`${mark.as("outline", CELL, [a, b], "ab")}`,
    });
    const sides = evidenceSides(words);
    expect(sides(0, 0) & sides(1, 0)).not.toBe(MARK_ALL);
    expect(popcount(sides(0, 0)) + popcount(sides(1, 0))).toBe(6);
    const outlines = new MarkOutlines([], [a, b], { words });
    expect(outlines.evidenceSides(0, 0)).toBe(sides(0, 0));
    expect(outlines.evidenceSides(1, 0)).toBe(sides(1, 0));
  });
});

describe("a ring goes round each joined piece that fills its box", () => {
  const TS = 20;
  const rings = (
    targets: MarkCell[],
    text: (x: number, y: number) => RingClear = () => NOTHING_TO_CLEAR,
  ) => {
    const dr = new RecordingDrawing([[0, 0, 0]]);
    drawRings(dr, targets, {
      band: (x, y) => ({
        box: { x: x * TS, y: y * TS, w: TS, h: TS },
        outer: 2,
        inner: 2,
      }),
      text,
      words: StepMarks.NONE,
      evidenceColor: 0,
      joinTargets: () => true,
    });
    return dr.ops.flatMap((o) => (o.op === "ring" ? [o] : []));
  };
  const cells = (...xy: [number, number][]) => xy.map(([x, y]) => ({ x, y }));

  it("rings a block of two by two as one", () => {
    const [ring, ...more] = rings(cells([0, 0], [1, 0], [0, 1], [1, 1]));
    expect(more).toEqual([]);
    expect(ring.w).toBeGreaterThan(TS * 1.5);
    expect(ring.h).toBeGreaterThan(TS * 1.5);
    // With no text to clear it is as round as its own side asks.
    expect(ring.corner).toBeUndefined();
    expect(ring.radius).toBeGreaterThanOrEqual(
      Math.floor((RING_MIN_ROUNDNESS * Math.min(ring.w, ring.h)) / 2),
    );
  });

  it("rings each cell of a bent piece alone", () => {
    expect(rings(cells([0, 0], [1, 0], [0, 1]))).toHaveLength(3);
  });

  it("rounds a block's corners as a cell's, round a number in its corner square", () => {
    const block = cells(
      ...[0, 1, 2].flatMap((y) => [0, 1, 2].map((x): [number, number] => [x, y])),
    );
    // A number as a cell centers it, a third of the cell from each side.
    const number = { x: TS / 3, y: TS / 3, w: TS / 3, h: TS / 3 };
    const [ring] = rings(block, (x, y) =>
      x === 0 && y === 0 ? { enclose: [number], avoid: [] } : NOTHING_TO_CLEAR,
    );
    expect(ring.corner).toBe(TS);
    expect(ring.radius).toBeLessThanOrEqual(TS / 2);
  });
});

const popcount = (n: number): number => (n === 0 ? 0 : (n & 1) + popcount(n >> 1));
