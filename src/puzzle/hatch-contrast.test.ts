/**
 * The hint's line hatch (`engine/render/hatch.ts`) has to be visible on the board it
 * is drawn over, in both schemes. A flat fill could not be made to work in both
 * (docs/hints-marks.md § "Why a fill cannot work, whatever color it is"), so the
 * bands have a bar of their own, and it is measured on the colors the app
 * actually paints: each game's hatch color is read off a recorded hint frame,
 * not off a constant, and blended over its board the way the canvas blends it.
 */
import { describe, expect, it } from "vitest";
import { darkValue } from "../engine/color/color-token.ts";
import { HINT_REFERENCE_COLORS } from "../engine/color/colors.ts";
import { COL_BACKGROUND } from "../engine/color/roles.ts";
import type { Narration } from "../engine/contract/hint-words.ts";
import type { Color, Point, Rect } from "../engine/contract/types.ts";
import { COL_CELL, fillPalette } from "../engine/fill/render/palette.ts";
import { Midend } from "../engine/midend/midend.ts";
import { HATCH_OPACITY } from "../engine/render/hatch.ts";
import { beginDealt } from "../engine/testing/dealt.ts";
import { gamesCallingMethod, REGISTERED_IDS } from "../engine/testing/enrollment.ts";
import { gatePresets, HINT_GAMES } from "../engine/testing/hint-games.ts";
import { opsOfKind, RecordingDrawing } from "../engine/testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../engine/testing/render-scenario.ts";
import { itOverWholeSweep } from "../engine/testing/slow.ts";
import * as magnets from "../generated/games/magnets/magnets.compiled.ts";
import { schemeOf, schemePalettes } from "./testing/scheme-palettes.ts";

const relLum = (c: Color): number => {
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
};
const contrast = (a: Color, b: Color): number => {
  const [hi, lo] = [relLum(a), relLum(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
};
/** What the canvas does with `globalAlpha`: a mix in the encoded values. */
const over = (under: Color, color: Color): Color =>
  [0, 1, 2].map((i) => under[i] * (1 - HATCH_OPACITY) + color[i] * HATCH_OPACITY) as [
    number,
    number,
    number,
  ];

/** The stripe has to show as a stripe against the board. The whole-cell wash
 * reads at 1.28 (`palette.test.ts`); a band is half the area but has an edge
 * every few pixels, and Magnets' board measured 1.40 light, 1.36 dark at 0.3. */
const VISIBLE = 1.25;

/**
 * A board whose hints hatch, for a game whose dealt boards cannot be relied on
 * to: Rect stripes on few positions (`rect-hint.test.ts` holds this board to
 * its `overlap` rung, and counted how few). A board is the input, where more
 * seeds would be a bigger sample of the same kind.
 */
const HATCHES_ON: Record<string, string> = {
  rect: "10x10e0.5:h6b12e3f6f18h8m18b15za7h7e",
};

/** Up to `most` of a game's hint frames that draw a hatch, each as its ops;
 * each with the move before it landed where `atRest`. */
function hatchFrames(
  id: string,
  most: number,
  atRest = false,
): RecordingDrawing["ops"][] {
  const game = HINT_GAMES.find(([g]) => g === id)?.[1];
  if (!game) return [];
  const palette = game.colors(DEFAULT_BACKGROUND);
  const frames: RecordingDrawing["ops"][] = [];
  const begins: ((
    midend: Midend<unknown, unknown, unknown, unknown, unknown>,
  ) => string | null)[] = [];
  const pinned = HATCHES_ON[id];
  if (pinned !== undefined) begins.push((m) => m.newGameFromId(pinned));
  for (const { params } of gatePresets(game))
    for (let s = 0; s < 4; s++) begins.push((m) => beginDealt(m, game, params, s));
  for (const begin of begins) {
    const midend = new Midend(game);
    if (begin(midend)) continue;
    midend.size({ w: 700, h: 700 });
    // Asked again when a plan runs out: Guess's first plan is one opening
    // guess, and only the next reads a scored row.
    for (let ask = 0; ask < 6 && !midend.hint(); ask++) {
      for (let step = 0; step < 24 && midend.activeHintStep(); step++) {
        // A move landing settles the hint, which can step past a hatch
        // (Ball Sort's, Sokoban's) that a frame mid-move shows.
        if (atRest) midend.timer(10);
        const frame = new RecordingDrawing(palette);
        midend.redraw(frame);
        if (opsOfKind(frame.ops, "hatch").length > 0) {
          frames.push(frame.ops);
          if (frames.length >= most) return frames;
        }
        midend.executeHint();
      }
    }
  }
  return frames;
}

/** The first palette index a game hatches with, from its own hint frames. */
function hatchColor(id: string): number | null {
  const [frame] = hatchFrames(id, 1);
  return frame ? (opsOfKind(frame, "hatch")[0]?.color ?? null) : null;
}

describe("the hint's line hatch", () => {
  // A game whose legend of marks names no stripes never hatches, though the
  // renderer it shares draws the hatch for others (Mosaic's fill renderer,
  // Tents' and Unruly's lines).
  const striping = (id: string): boolean => {
    const roles = HINT_GAMES.find(([g]) => g === id)?.[1].hint.marks?.roles ?? {};
    return Object.keys(roles).length === 0 || "stripes" in roles;
  };
  const hatching = gamesCallingMethod(REGISTERED_IDS, "drawHatch").filter(striping);

  it("finds the games that draw it", () => {
    // A scan keyed on the call; Magnets is the known positive.
    expect(hatching).toContain("magnets");
  });

  it.each(hatching)("%s: shows against its board in both schemes", (id) => {
    const color = hatchColor(id);
    expect(color, `${id} calls drawHatch but no hint frame drew one`).not.toBeNull();
    if (color === null) return;
    const bgIndex = schemeOf(id).board;
    const { light, dark } = schemePalettes(id);
    for (const [scheme, palette] of [
      ["light", light],
      ["dark", dark],
    ] as const) {
      const board = palette[bgIndex];
      expect(
        contrast(over(board, palette[color]), board),
        `${id} in ${scheme}`,
      ).toBeGreaterThan(VISIBLE);
    }
  });
});

const holds = (r: Rect, { x, y }: Point): boolean =>
  x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
/** Where two rects overlap; empty where they do not. */
const meet = (a: Rect, b: Rect): Rect => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x),
    h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y),
  };
};

describe("a glyph over the hatch", () => {
  // The canvas halos a glyph in the ground a hatch covered, which keeps its
  // bare contrast (`haloWidth`), but only a glyph drawn after the hatch, in
  // its rect: one drawn first lies under the bands, as a note did at half its
  // contrast on the dark cell.
  const striping = (id: string): boolean => {
    const roles = HINT_GAMES.find(([g]) => g === id)?.[1].hint.marks?.roles ?? {};
    return Object.keys(roles).length === 0 || "stripes" in roles;
  };
  const hatching = gamesCallingMethod(REGISTERED_IDS, "drawHatch").filter(striping);
  const over = new Map<string, number>();

  it.each(hatching)("%s: is drawn after the hatch under it", (id) => {
    let n = 0;
    // At rest: a block Twiddle turns carries its number across a neighbor's
    // hatch, which stands still, for the length of the turn.
    for (const ops of hatchFrames(id, 4, true)) {
      // Each hatch as it lands: inside its rect and the clip it is drawn in,
      // since a tile repaints the edge of its neighbor's, clipped to its own.
      const hatches: { rect: Rect; i: number }[] = [];
      const clips: Rect[] = [];
      ops.forEach((op, i) => {
        if (op.op === "clip") clips.push(op);
        else if (op.op === "unclip") clips.pop();
        else if (op.op === "hatch") {
          const clip = clips.at(-1);
          hatches.push({ rect: clip ? meet(op, clip) : op, i });
        }
      });
      const shown = new Set<number>();
      const open: Rect[] = [];
      ops.forEach((op, i) => {
        if (op.op === "clip") open.push(op);
        else if (op.op === "unclip") open.pop();
        else if (op.op === "text") {
          const clip = open.at(-1);
          if (!clip || holds(clip, op)) shown.add(i);
        }
      });
      ops.forEach((op, i) => {
        // A glyph outside its clip paints nothing: a Towers tile draws its
        // neighbor's tower top, clipped to its own square.
        if (op.op !== "text" || !shown.has(i)) return;
        for (const { rect, i: at } of hatches) {
          if (!holds(rect, op)) continue;
          expect(
            at,
            `${id}: "${op.text}" at (${op.x}, ${op.y}) is drawn before its hatch`,
          ).toBeLessThan(i);
          n++;
        }
      });
    }
    over.set(id, n);
  });

  // A run filtered to other games never walks Keen's frames; Keen leaving
  // the hatching games still fails.
  it("was looked at over the notes and digits of a game that keeps them", (ctx) => {
    expect(hatching).toContain("keen");
    ctx.skip(!over.has("keen"), "the run was filtered to other games");
    expect(over.get("keen") ?? 0, [...over].join(" ")).toBeGreaterThan(0);
  });
});

describe("a step that names a line or region draws it, and only then", () => {
  /** How much a step's words stripe, over every kind (a cell, Tracks' line by
   * number, Pattern's clue strip): the stripes role is what a hatch draws, so a
   * game is in by naming one. */
  const named = (step: { words?: Narration } | null): number =>
    (step?.words?.refs ?? [])
      .filter((r) => r.role === "stripes")
      .reduce((n, r) => n + r.elements.length, 0);

  let silent = 0;
  const gamesNaming = new Set<string>();

  for (const [id, game] of HINT_GAMES)
    it(`${id}: draws a hatch exactly where a step names a line or region`, () => {
      const palette = game.colors(DEFAULT_BACKGROUND);
      const [first] = gatePresets(game);
      const midend = new Midend(game);
      expect(beginDealt(midend, game, first.params)).toBeNull();
      midend.size({ w: 700, h: 700 });
      for (let ask = 0; ask < 6 && !midend.hint(); ask++) {
        for (let n = 0; n < 12 && midend.activeHintStep(); n++) {
          // A full repaint: a frame redraws only stale cells, so two steps
          // hatching the same line in a row would draw no hatch in the second.
          const frame = new RecordingDrawing(palette);
          midend.forceRedraw(frame);
          const drawn = opsOfKind(frame.ops, "hatch").length;
          const cells = named(midend.activeHintStep());
          if (cells > 0) {
            expect(
              drawn,
              `${id}: a step names a line or region and draws no hatch`,
            ).toBeGreaterThan(0);
            gamesNaming.add(id);
          } else {
            expect(drawn, `${id}: a step names nothing and draws a hatch`).toBe(0);
            silent++;
          }
          midend.executeHint();
        }
      }
    });

  itOverWholeSweep("saw steps that name a line, a region and neither", () => {
    // Both halves looked at something, and games naming lines and regions are
    // both in. (Seismic and Galaxies name a region only past this walk's reach;
    // their own hint tests pin their hatch.)
    expect(silent).toBeGreaterThan(0);
    for (const id of ["magnets", "keen", "rome", "filling", "palisade", "crossing"])
      expect([...gamesNaming], id).toContain(id);
  });
});

// Here rather than beside Magnets' render tests because the palettes the app
// paints are built in this layer, which no game may import.
describe("Magnets under the hatch", () => {
  it("keeps every symbol legible on a hatched square, in both schemes", () => {
    // Each pole's fill, with its mark drawn on it in the background's color,
    // and the `?` on an empty tile, the cell surface: a partition played
    // whole is drawn as walls alone.
    const pal = fillPalette(magnets.play, {
      numbered: false,
      walled: true,
      onEdges: false,
    });
    const pole = (v: number): number => {
      const slot = pal.byValue.get(v)?.slot[0];
      if (slot === undefined) throw new Error(`Magnets paints no value ${v}`);
      return slot;
    };
    const pairs = [
      [COL_CELL, pal.COL_STRIKE],
      [pole(1), COL_BACKGROUND],
      [pole(3), COL_BACKGROUND],
      [pole(2), COL_BACKGROUND],
    ];
    const { light, dark } = schemePalettes("magnets");
    // Each of the stripes' colors, as the app repaints a reference's stripes
    // in its own at the hatch's coverage.
    for (const [scheme, palette] of [
      ["light", light],
      ["dark", dark],
    ] as const) {
      for (const [n, color] of HINT_REFERENCE_COLORS.stripes.entries()) {
        const stripe = scheme === "light" ? color : (darkValue(color) ?? color);
        for (const [fill, symbol] of pairs) {
          const under = palette[fill];
          const before = contrast(palette[symbol], under);
          // A stripe may cost a symbol 0.28 of its contrast, or anything that
          // still leaves it at 4.5:1. The share is a fact about the fill and
          // the stripe and not about the symbol (both terms carry the symbol's
          // luminance, which cancels), and on the cell surface it measured
          // 0.26 (2026-10-07). The `?` there is the weakest: 3.60 under the
          // stripe.
          expect(
            contrast(palette[symbol], over(under, stripe)),
            `symbol ${symbol} on fill ${fill} under stripes ${n} in ${scheme}`,
          ).toBeGreaterThanOrEqual(Math.min(before * 0.72, 4.5));
        }
      }
    }
  });
});
