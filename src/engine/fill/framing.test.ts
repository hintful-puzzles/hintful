/**
 * An answer divided into rectangles (`walls: rectangles`), stretched by a
 * decimal setting (`stretch`), and a number dealt at a random square of each
 * (`deal.oneIn`), moved inside it at the search tier while the search
 * finds another answer, on the `framing` fixture: Rectangles' rules and the
 * plainest of its techniques.
 */

import { describe, expect, it } from "vitest";
import * as framing from "../../generated/engine/testing/fixtures/framing/framing.compiled.ts";
import { descValue } from "../contract/desc-error.ts";
import { UI_UPDATE } from "../contract/game.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  ESCAPE,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { type ClueList, clueList } from "../solve/describe-runtime.ts";
import { wallGroups } from "../solve/described-rules.ts";
import { hintFinishes } from "../solve/hint-finishes.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND, renderScenario } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import { encodeAnswer } from "./answer.ts";
import {
  type FillBoard,
  heldValues,
  newBoard,
  paramSpaceOf,
  ruledValues,
  spaceOf,
} from "./board.ts";
import { claimsOf } from "./claims/claims.ts";
import { claimUi } from "./claims/drag.ts";
import { type DealContext, dealContext } from "./deal/context.ts";
import { partsOf } from "./deal/once-each.ts";
import { oneInMended } from "./deal/one-in.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc, encodeDesc } from "./desc.ts";
import { dividePartition } from "./divide.ts";
import type { Edit } from "./edit.ts";
import { fillGame } from "./game.ts";
import type { FillParams } from "./game-id.ts";
import { squareName } from "./hint.ts";
import { type FillPlay, type FillUi, newFillUi } from "./play.ts";
import { fillRender } from "./render.ts";
import type { WallsSample } from "./sample.ts";
import { searchBoard } from "./search.ts";
import { solveBoard } from "./solving.ts";

const game = fillGame("framing", framing);

const params = (w: number, h: number, e = 0, diff = framing.TIER.easy): FillParams => ({
  w,
  h,
  diff,
  ...(e === 0 ? {} : { settings: { e } }),
});

/** A board of `framing` dealt on `p`, and its answer. */
function dealt(p: FillParams, seed: string) {
  const { desc, aux } = dealFill(framing, framing.deal, p, randomNew(seed));
  const sp = paramSpaceOf(framing, p);
  const clues = decoded(p, desc);
  return { board: newBoard(framing, p.w, p.h, clues), aux, sp, desc };
}

/** The clues of desc `desc` on a board of `p`, its ruleset's size beside them. */
function decoded(p: FillParams, desc: string): framing.Dealt {
  const sizes = { ruleset: p.sizes?.["ruleset"] ?? 0 };
  const sp = paramSpaceOf(framing, p);
  const clues = descValue(
    decodeDesc(framing.deal, sp, framing.clueMax, desc, { sizes }),
  ).clues;
  return { ...(clues as framing.Dealt), ...sizes };
}

/** Whether the cells `cells` of a board `w` wide fill the rectangle they
 * span. */
function isRectangle(cells: readonly number[], w: number): boolean {
  const xs = cells.map((c) => c % w);
  const ys = cells.map((c) => Math.floor(c / w));
  const across = Math.max(...xs) - Math.min(...xs) + 1;
  const down = Math.max(...ys) - Math.min(...ys) + 1;
  return across * down === cells.length;
}

describe("an answer divided into rectangles, a number in each", () => {
  it("deals a board the ladder finishes, each region a rectangle holding its size once", () => {
    for (const [w, h, e] of [
      [7, 7, 0],
      [8, 10, 0],
      [8, 10, 1],
    ])
      for (const seed of ["a", "b", "c"]) {
        const p = params(w, h, e);
        const { board, aux, sp } = dealt(p, `${w}x${h}e${e}${seed}`);
        const got = solveBoard(framing, board, framing.TIER.easy);
        expect(got.verdict, `${w}x${h}e${e} ${seed}`).toBe("solved");
        expect(encodeAnswer(got.values)).toBe(aux);
        const regions = partsOf(framing.deal.sample as WallsSample, sp, got.values);
        const { at, v } = (board.dealt as framing.Dealt).number;
        for (const cells of regions) {
          expect(isRectangle(cells, w)).toBe(true);
          const held = [...at.keys()].filter((q) => cells.includes(at[q]));
          expect(held).toHaveLength(1);
          expect(v[held[0]]).toBe(cells.length);
        }
      }
  });

  it("divides into rectangles of two squares or more, fewer of them as the board is stretched", () => {
    const sp = paramSpaceOf(framing, { w: 12, h: 12 });
    const count = (e: number): number => {
      let parts = 0;
      for (let s = 0; s < 40; s++) {
        const part = dividePartition(
          { rectangles: true, stretch: "e" },
          sp,
          {},
          randomNew(`stretch-${s}`),
          { setting: () => e, under: () => false },
        ) as Int32Array;
        const sizes = new Map<number, number>();
        for (const c of sp.cells) sizes.set(part[c], (sizes.get(part[c]) ?? 0) + 1);
        for (const n of sizes.values()) expect(n).toBeGreaterThan(1);
        for (const k of sizes.keys())
          expect(
            isRectangle(
              sp.cells.filter((c) => part[c] === k),
              12,
            ),
          ).toBe(true);
        parts += sizes.size;
      }
      return parts;
    };
    // Measured 2026-12-11 on these seeds: 1,076 rectangles unstretched, 440
    // stretched to twice the base grid's sides.
    expect(count(1)).toBeLessThan(count(0) / 2);
  });

  it("writes the stretch in the full ID alone, where it is not 0, and reads it back", () => {
    expect(game.encodeParams(params(8, 10, 0.5), true)).toBe("8x10e0.5de");
    expect(game.encodeParams(params(8, 10, 0.5), false)).toBe("8x10");
    expect(game.encodeParams(params(8, 10), true)).toBe("8x10de");
    expect(game.decodeParams("8x10e0.5de").settings?.["e"]).toBe(0.5);
  });

  it("reads past upstream's `a` after the stretch, and never writes it", () => {
    expect(game.encodeParams(game.decodeParams("8x10e0.5a"), true)).toBe("8x10e0.5de");
    expect(game.encodeParams(game.decodeParams("8x10e0.5adu"), true)).toBe(
      "8x10e0.5du",
    );
    expect(game.encodeParams(game.decodeParams("8x10a"), true)).toBe("8x10de");
  });

  it("prints every column as wide as the widest number, so its rows line up", () => {
    const board = game.newState(params(5, 2), "10i");
    const rows = (game.textFormat?.(board) ?? "").trimEnd().split("\n");
    expect(rows[1]).toMatch(/^\| 10 {21}\|$/);
    expect(new Set(rows.map((r) => r.length)).size).toBe(1);
  });
});

describe("an Unreasonable board, its numbers moved while there is another answer", () => {
  it("deals a board the ladder stops short of and the search proves has one answer", () => {
    for (const [w, h] of [
      [7, 7],
      [8, 10],
    ])
      for (const seed of ["a", "b", "c"]) {
        const p = params(w, h, 0, framing.TIER.unreasonable);
        const { board, aux } = dealt(p, `u${w}x${h}${seed}`);
        expect(solveBoard(framing, board, framing.TIER.easy).verdict).toBe("unsolved");
        const found = searchBoard(framing, board);
        expect(found.kind, `${w}x${h} ${seed}`).toBe("one");
        if (found.kind === "one") expect(encodeAnswer(found.solution)).toBe(aux);
      }
  });

  it("mends a board of several answers to one, each number still in its rectangle", () => {
    const p = params(7, 7, 0, framing.TIER.unreasonable);
    let several = 0;
    let mended = 0;
    for (let s = 0; s < 60; s++) {
      // An answer, and its numbers each at a random square of its rectangle.
      const { board, sp } = dealt(params(7, 7), `mend-${s}`);
      const g = solveBoard(framing, board, framing.TIER.easy).values;
      const rs = randomNew(`mend-pick-${s}`);
      const cx = dealContext(framing, framing.deal, p, rs);
      const drawn = framing.deriveClues(g, sp, {}, { ruleset: 0 }, (n) =>
        randomUpto(rs, n),
      );
      if (searchBoard(framing, cx.board(drawn)).kind !== "several") continue;
      several++;
      const got = oneInMended(
        cx,
        framing.oneIn,
        framing.besideKinds,
        g,
        drawn,
      ) as framing.Dealt | null;
      if (got === null) continue;
      mended++;
      const found = searchBoard(framing, cx.board(got));
      expect(found.kind).toBe("one");
      if (found.kind === "one")
        expect(encodeAnswer(found.solution)).toBe(encodeAnswer(g));
      for (const cells of partsOf(framing.deal.sample as WallsSample, sp, g)) {
        const held = [...got.number.at.keys()].filter((q) =>
          cells.includes(got.number.at[q]),
        );
        expect(held).toHaveLength(1);
        expect(got.number.v[held[0]]).toBe(cells.length);
      }
    }
    // Measured 2026-12-11 on these seeds: 19 of 60 draws had several answers,
    // and the mend gave every one of them one.
    expect(several).toBeGreaterThan(10);
    expect(mended).toBeGreaterThan((several * 3) / 4);
  });

  it("moves a clue dealt beside a number with it", () => {
    // A Framed draw shows every shape, which left one answer on each of 60
    // at 12x12 (2026-12-11), so the mend never moves one there. `mark` is a
    // kind beside the numbers that the board does not read, valued by the
    // square it is on, so the move shows apart from the search.
    const p = params(7, 7, 0, framing.TIER.unreasonable);
    const mark = {
      of: "number",
      value: (_g: ArrayLike<number>, _sp: unknown, _cl: unknown, at: number) =>
        at + 100,
    };
    let mended = 0;
    for (let s = 0; s < 30 && mended < 5; s++) {
      const { board, sp } = dealt(params(7, 7), `mend-${s}`);
      const g = solveBoard(framing, board, framing.TIER.easy).values;
      const rs = randomNew(`mend-pick-${s}`);
      const cx = dealContext(framing, framing.deal, p, rs);
      const drawn = framing.deriveClues(g, sp, {}, { ruleset: 0 }, (n) =>
        randomUpto(rs, n),
      );
      if (searchBoard(framing, cx.board(drawn)).kind !== "several") continue;
      const at = Array.from(drawn.number.at);
      type Marked = framing.Dealt & { mark: ClueList };
      const marked: Marked = {
        ...drawn,
        mark: clueList(
          at,
          at.map((c) => c + 100),
          sp.cells.length,
        ),
      };
      const got = oneInMended(
        cx as unknown as DealContext,
        framing.oneIn,
        { mark },
        g,
        marked,
      ) as Marked | null;
      if (got === null) continue;
      mended++;
      expect(Array.from(got.number.at)).not.toEqual(at);
      expect(Array.from(got.mark.at)).toEqual(Array.from(got.number.at));
      expect(Array.from(got.mark.v)).toEqual(Array.from(got.number.at, (c) => c + 100));
    }
    expect(mended).toBe(5);
  });
});

/** A Framed board's params. */
const framed = (w: number, h: number, diff = framing.TIER.easy): FillParams => ({
  w,
  h,
  diff,
  sizes: { ruleset: 1 },
});

/** The shape a clue names for the rectangle `cells` of a board `w` wide: 1
 * square, 2 tall, 3 wide. */
function shapeOf(cells: readonly number[], w: number): number {
  const across = new Set(cells.map((c) => c % w)).size;
  const down = new Set(cells.map((c) => Math.floor(c / w))).size;
  return across === down ? 1 : down > across ? 2 : 3;
}

describe("a Framed board: a shape beside each number, sizes hidden to ?", () => {
  it("deals each number its rectangle's shape, turns sizes to ? and takes shapes off while the tier still finishes", () => {
    let hidden = 0;
    let bare = 0;
    for (const [w, h, diff] of [
      [7, 7, framing.TIER.easy],
      [8, 10, framing.TIER.easy],
      [7, 7, framing.TIER.unreasonable],
    ])
      for (const seed of ["a", "b", "c"]) {
        const p = framed(w, h, diff);
        const { board, aux, sp } = dealt(p, `f${w}x${h}d${diff}${seed}`);
        const { number, shape } = board.dealt as framing.Dealt;
        if (diff === framing.TIER.easy) {
          const got = solveBoard(framing, board, diff);
          expect(got.verdict, `${w}x${h} ${seed}`).toBe("solved");
          expect(encodeAnswer(got.values)).toBe(aux);
        } else {
          expect(solveBoard(framing, board, framing.TIER.easy).verdict).toBe(
            "unsolved",
          );
          const found = searchBoard(framing, board);
          expect(found.kind, `${w}x${h} ${seed}`).toBe("one");
        }
        const g = Int16Array.from(aux, (c) => Number(c));
        for (const cells of partsOf(framing.deal.sample as WallsSample, sp, g)) {
          // Every rectangle keeps its clue: a size, or a `?`.
          const held = cells.filter((c) => number.valueAt[c] >= 0);
          expect(held).toHaveLength(1);
          const [at] = held;
          const v = number.valueAt[at];
          expect([0, cells.length]).toContain(v);
          if (v === 0) hidden++;
          // A shape is only ever beside a number, and names the rectangle's.
          if (shape.valueAt[at] >= 0) expect(shape.valueAt[at]).toBe(shapeOf(cells, w));
          else bare++;
          for (const c of cells) if (c !== at) expect(shape.valueAt[c]).toBe(-1);
        }
      }
    expect(hidden).toBeGreaterThan(0);
    expect(bare).toBeGreaterThan(0);
  });

  it("deals a Plain board no shape and no ?", () => {
    const { board } = dealt(params(7, 7), "plain");
    expect((board.dealt as framing.Dealt).shape.at).toHaveLength(0);
    expect(Array.from((board.dealt as framing.Dealt).number.v)).not.toContain(0);
  });

  it("writes a shape as its letter, its size after it unless it is ?, and a bare ? as A", () => {
    const p = framed(3, 2);
    const sp = paramSpaceOf(framing, p);
    // S: a square ?; _3, a 3 straight after a clue; W2: a wide 2; A: a ?
    // naming no shape; T4: a tall 4.
    const desc = "S_3W2AT4a";
    const clues = decoded(p, desc);
    const { number, shape } = clues;
    expect(Array.from(number.valueAt)).toEqual([0, 3, 2, 0, 4, -1]);
    expect(Array.from(shape.valueAt)).toEqual([1, -1, 3, -1, 2, -1]);
    expect(encodeDesc(framing, framing.deal, sp, clues)).toBe(desc);
    // `S3_2`: a square 3, then a 2.
    expect(Array.from(decoded(p, "S3_2d").number.valueAt)).toEqual([
      3, 2, -1, -1, -1, -1,
    ]);
    expect(game.encodeParams(p, false)).toBe("3x2p");
  });

  it("names a square by its shape before its size, and one with no size as a clue", () => {
    expect(squareName([4])).toBe("4");
    expect(squareName([4, "tall"])).toBe("tall 4");
    expect(squareName(["?", "tall"])).toBe("tall clue");
    expect(squareName(["?"])).toBe("? clue");
  });

  it("is said by the hint as the board draws each clue", () => {
    const said: string[] = [];
    for (const seed of ["a", "b", "c", "d"]) {
      const p = framed(7, 7);
      const { desc } = dealt(p, `said-${seed}`);
      let at = game.newState(p, desc);
      for (let k = 0; game.status(at) !== "solved" && k < 60; k++) {
        const got = game.hint.plan(at, undefined, game.newUi(at));
        if (!got.ok) throw new Error("no plan");
        said.push(got.steps[0].explanation);
        at = game.executeMove(at, got.steps[0].move);
      }
      expect(game.status(at)).toBe("solved");
    }
    const named = said.flatMap((s) => /fits the ([^.,]+)/.exec(s)?.[1] ?? []);
    expect(named.length).toBeGreaterThan(4);
    for (const n of named)
      expect(n).toMatch(/^((square|tall|wide) )?[0-9]+$|^(square|tall|wide|\?) clue$/);
    // A shape is named, and so is a `?`.
    expect(named.some((n) => /^(square|tall|wide)/.test(n))).toBe(true);
    expect(named.some((n) => / clue$/.test(n))).toBe(true);
  });
});

/** The frame drawn round square `(x, y)`'s number on a 3x2 board drawn at
 * tile size `TS`, by its four lines, as its width and height; `null`
 * where none is. */
const TS = 48;
function drawnBoard(board: FillBoard, play: FillPlay = framing.play) {
  const render = fillRender(framing, { play, lineClues: [] }, (b) => b);
  const dr = new RecordingDrawing(render.colors(DEFAULT_BACKGROUND));
  const ds = render.newDrawState(board, TS);
  render.redraw(dr, ds, {
    state: board,
    prev: null,
    dir: 1,
    ui: newFillUi(),
    animTime: 0,
    flash: NO_FLASH,
  });
  const origin = render.origin(TS, board);
  const frameAt = (x: number, y: number): { w: number; h: number } | null => {
    const inTile = (px: number, py: number) =>
      px > origin + x * TS &&
      px < origin + (x + 1) * TS &&
      py > origin + y * TS &&
      py < origin + (y + 1) * TS;
    const lines = dr.ops.flatMap((o) =>
      o.op === "line" && inTile(o.x1, o.y1) && inTile(o.x2, o.y2) ? [o] : [],
    );
    if (lines.length === 0) return null;
    const xs = lines.flatMap((l) => [l.x1, l.x2]);
    const ys = lines.flatMap((l) => [l.y1, l.y2]);
    return {
      w: Math.max(...xs) - Math.min(...xs),
      h: Math.max(...ys) - Math.min(...ys),
    };
  };
  const texts = dr.ops.flatMap((o) => (o.op === "text" ? [o.text] : []));
  /** The color of square `(x, y)`'s surface, the rect a pixel inside its
   * grid line. */
  const surfaceAt = (x: number, y: number): number => {
    const surface = dr.ops.findLast(
      (o) =>
        o.op === "rect" &&
        o.x === origin + x * TS + 1 &&
        o.y === origin + y * TS + 1 &&
        o.w === TS - 1 &&
        o.h === TS - 1,
    );
    return surface?.op === "rect" ? surface.color : -1;
  };
  return { frameAt, texts, board, surfaceAt, dr };
}

/** The 3x2 Framed board of desc `desc`, drawn as `play` says. */
const drawn = (desc: string, play?: FillPlay) =>
  drawnBoard(newBoard(framing, 3, 2, decoded(framed(3, 2), desc)), play);

describe("a Framed clue drawn: its shape a frame round its number, a size of 0 a ?", () => {
  it("frames a square, a tall and a wide clue as named, and draws a size of 0 as ?", () => {
    // S: a square ?; _3; W2: a wide 2; A: a ? naming no shape; T4: a tall 4.
    const { frameAt, texts } = drawn("S_3W2AT4a");
    // Drawn with no colors, which would cover the givens' surface.
    const { surfaceAt } = drawn("S_3W2AT4a", { ...framing.play, colored: undefined });
    const square = frameAt(0, 0);
    const wide = frameAt(2, 0);
    const tall = frameAt(1, 1);
    expect(square?.w).toBe(square?.h);
    expect((wide?.w ?? 0) > (wide?.h ?? 0)).toBe(true);
    expect((tall?.h ?? 0) > (tall?.w ?? 0)).toBe(true);
    // A clue naming no shape has no frame, and a square with no clue none.
    expect(frameAt(1, 0)).toBeNull();
    expect(frameAt(0, 1)).toBeNull();
    expect(frameAt(2, 1)).toBeNull();
    // The shape is drawn as no number of its own, nor counted as one: five
    // numbers on six squares lift the five as givens off the sixth.
    expect([...texts].sort()).toEqual(["2", "3", "4", "?", "?"]);
    expect(surfaceAt(0, 0)).not.toBe(surfaceAt(2, 1));
    expect(surfaceAt(1, 1)).toBe(surfaceAt(0, 0));
  });

  it("prints a shape as its capital before the number, and a size of 0 as ?", () => {
    const { board } = drawn("S_3W2AT4a");
    const rows = (game.textFormat?.(board) ?? "").split("\n");
    expect(rows[1]).toMatch(/ S\? .* 3 .* W2 /);
    expect(rows[3]).toMatch(/ \? .* T4 /);
  });
});

describe("a colored clue: its square and its finished rectangle wear its fill", () => {
  it("colors each number's square, nearest clues apart, and a rectangle once its walls close it", () => {
    const p = params(7, 7);
    const { desc } = dealt(p, "tinted");
    const plain = drawnBoard(game.newState(p, desc));
    const { number } = plain.board.dealt as framing.Dealt;
    const at = (c: number) => [c % 7, Math.floor(c / 7)] as const;
    const empty = [...Array(49).keys()].filter((c) => number.valueAt[c] < 0);
    const ground = plain.surfaceAt(...at(empty[0]));
    // Every number's square wears a fill, none the plain square's, and the
    // board takes more than one.
    const fills = number.at.map((c) => plain.surfaceAt(...at(c)));
    expect(fills).not.toContain(ground);
    expect(new Set(fills).size).toBeGreaterThan(2);
    for (const c of empty) expect(plain.surfaceAt(...at(c))).toBe(ground);
    // Two numbers side by side are nearest each other, and differ.
    for (const [k, c] of number.at.entries())
      for (const [j, d] of number.at.entries())
        if (
          Math.abs((c % 7) - (d % 7)) +
            Math.abs(Math.floor(c / 7) - Math.floor(d / 7)) ===
          1
        )
          expect(fills[k], `${c} ${d}`).not.toBe(fills[j]);
    // The first step decides a rectangle: closed by its walls, it wears its
    // number's fill whole.
    let b = game.newState(p, desc);
    const got = game.hint.plan(b, undefined, game.newUi(b));
    if (!got.ok) throw new Error("no plan");
    b = game.executeMove(b, got.steps[0].move);
    const after = drawnBoard(b);
    const groups = wallGroups(ruledValues(framing, b), spaceOf(framing, b), 1).cells;
    const closed = [...groups.values()].find(
      (G) => G.length > 1 && G.filter((c) => number.valueAt[c] >= 0).length === 1,
    );
    if (closed === undefined) throw new Error("no rectangle closed");
    const clue = closed.find((c) => number.valueAt[c] >= 0) as number;
    for (const c of closed)
      expect(after.surfaceAt(...at(c))).toBe(plain.surfaceAt(...at(clue)));
  });
});

describe("a step that decides a rectangle whole rings it, not its edges", () => {
  it("draws one ring, round the squares the step's edges bound", () => {
    const p = params(7, 7);
    const { desc } = dealt(p, "tinted");
    const r = renderScenario({
      game,
      id: `${game.encodeParams(p, true)}:${desc}`,
      showHint: true,
    });
    const asked =
      (r.hint?.highlights as { targets: { x: number; y: number }[] } | undefined)
        ?.targets ?? [];
    expect(asked.length).toBeGreaterThan(1);
    const rings = r.recording.ops.flatMap((o) => (o.op === "ring" ? [o] : []));
    expect(rings).toHaveLength(1);
    // The ring spans the squares either side of the edges the step decides
    // inside the rectangle: those are all on its board and inside its box.
    const [ring] = rings;
    const ts = r.size.w / 7.5;
    expect(ring.w * ring.h).toBeGreaterThan(1.5 * ts * ts);
    for (const e of asked)
      if (e.x % 2 === 0 || e.y % 2 === 0) {
        const px = (e.x / 2) * ts;
        const py = (e.y / 2) * ts;
        expect(px > ring.x - ts && px < ring.x + ring.w + ts, `${e.x},${e.y}`).toBe(
          true,
        );
        expect(py > ring.y - ts && py < ring.y + ring.h + ts, `${e.x},${e.y}`).toBe(
          true,
        );
      }
  });

  it("rings a 3x3 with its number in a corner square, its corners as round as a square's", () => {
    // The 9's rectangle is the left 3x3; a ring as round as the block's
    // short side would cut through the corner square the 9 is on.
    const r = renderScenario({ game, id: "4x3:9b3h", showHint: true });
    const rings = r.recording.ops.flatMap((o) => (o.op === "ring" ? [o] : []));
    expect(rings).toHaveLength(1);
    const [ring] = rings;
    expect(ring.radius).toBeLessThan(Math.min(ring.w, ring.h) / 3);
  });
});

/** The edit that walls the box of squares `(x0, y0)` to `(x1, y1)`, both
 * inclusive, round and sets each edge inside it to `inside`. */
function boxEdit(
  b: FillBoard,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  inside: number,
): Edit {
  const sp = spaceOf(framing, b);
  const within = (c: number) => {
    const x = c % b.w;
    const y = Math.floor(c / b.w);
    return x >= x0 && x <= x1 && y >= y0 && y <= y1;
  };
  const set: number[] = [];
  for (const e of sp.edges) {
    const a = within(sp.edgeEnds[2 * e]);
    const z = within(sp.edgeEnds[2 * e + 1]);
    if (a && z) set.push(e, inside);
    else if (a || z) set.push(e, 1);
  }
  return { set };
}

/** A 7x7 board, its answer's values, and a number whose rectangle is at
 * least three squares, with the box of the number's square and the next
 * square of its rectangle, and one square of the box past it. */
function claimedBoard() {
  const p = params(7, 7);
  const { desc, aux } = dealt(p, "claimed");
  const board = game.newState(p, desc);
  const solved = game.solve(board, board, aux);
  if (!solved.ok) throw new Error("no answer");
  const answer = game.executeMove(board, solved.move).values;
  const sp = spaceOf(framing, board);
  const { number } = board.dealt as framing.Dealt;
  const groups = [...wallGroups(answer, sp, 1).cells.values()];
  for (const q of number.at) {
    const R = groups.find((G) => G.includes(q)) as number[];
    const [x, y] = [q % 7, Math.floor(q / 7)];
    const next = [
      [x + 1, y],
      [x, y + 1],
      [x - 1, y],
      [x, y - 1],
    ].find(([u, v]) => u >= 0 && v >= 0 && u < 7 && v < 7 && R.includes(v * 7 + u));
    if (R.length < 3 || next === undefined) continue;
    const box = [
      Math.min(x, next[0]),
      Math.min(y, next[1]),
      Math.max(x, next[0]),
      Math.max(y, next[1]),
    ] as const;
    const xs = R.map((c) => c % 7);
    const ys = R.map((c) => Math.floor(c / 7));
    const whole = [
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
    ] as const;
    return { board, answer, sp, q, box, whole, R };
  }
  throw new Error("no number with room to grow");
}

describe("a claim: a group walled round a number, open inside, its walls none until it holds", () => {
  it("reads the walls of a claim short of its size as none, to the rules, the hint and Check & Save", () => {
    const { board, answer, sp, q, box, whole } = claimedBoard();
    const b = game.executeMove(board, boxEdit(board, box, 2));
    const claims = claimsOf(framing, b, sp);
    expect(claims?.owner[q]).toBe(q);
    expect(claims?.settled[q]).toBe(0);
    // Every wall round it is read as none: no square across is claimed.
    const ruled = ruledValues(framing, b);
    for (const e of sp.edges) if (b.values[e] === 1) expect(ruled[e], `${e}`).toBe(0);
    expect(framing.violations(ruled, sp, b.dealt as framing.Dealt)).toEqual([]);
    // Inside its number's rectangle, it is no mistake, and the hint goes on
    // from it.
    expect(game.mistakes?.find?.(b)).toEqual([]);
    expect(game.hint.plan(b, undefined, game.newUi(b)).ok).toBe(true);
    // Drawn whole, it holds: its walls are walls, and right.
    const full = game.executeMove(board, boxEdit(board, whole, 2));
    expect(claimsOf(framing, full, sp)?.settled[q]).toBe(1);
    const walls = ruledValues(framing, full);
    for (const e of sp.edges) if (full.values[e] === 1) expect(walls[e]).toBe(1);
    expect(game.mistakes?.find?.(full)).toEqual([]);
    // Walled the same with its inside undecided, it is no claim, and its
    // walls stand: one between its two squares of a rectangle is wrong.
    const chance = game.executeMove(board, boxEdit(board, box, 0));
    expect(claimsOf(framing, chance, sp)?.owner[q]).toBe(-1);
    const stood = ruledValues(framing, chance);
    for (const e of sp.edges) if (chance.values[e] === 1) expect(stood[e]).toBe(1);
    expect(answer.length).toBe(b.values.length);
  });

  it("asks for no step that only opens a region walled whole, which the board already fills", () => {
    const { board, sp, whole } = claimedBoard();
    const walled = game.executeMove(board, boxEdit(board, whole, 0));
    const [x0, y0, x1, y1] = whole;
    const inside = (c: number) => {
      const x = c % 7;
      const y = Math.floor(c / 7);
      return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    };
    const opened = sp.edges.filter(
      (e) => inside(sp.edgeEnds[2 * e]) && inside(sp.edgeEnds[2 * e + 1]),
    );
    expect(opened.length).toBeGreaterThan(0);
    const got = game.hint.plan(walled, undefined, game.newUi(walled));
    if (!got.ok) throw new Error(got.error);
    for (const step of got.steps) {
      const set = (step.move as Edit).set ?? [];
      const edges = set.filter((_, i) => i % 2 === 0);
      expect(
        edges.every((e) => opened.includes(e)),
        `a step only opens the walled region: ${step.explanation}`,
      ).toBe(false);
    }
  });

  it("asks, at no step of a plan, to open an edge the board already fills", () => {
    const { board } = claimedBoard();
    const got = game.hint.plan(board, undefined, game.newUi(board));
    if (!got.ok) throw new Error(got.error);
    let b = board;
    let opening = 0;
    for (const step of got.steps) {
      const set = (step.move as Edit).set ?? [];
      const held = heldValues(framing, b, b.values);
      for (let i = 0; i < set.length; i += 2) {
        if (set[i + 1] !== 2) continue;
        opening++;
        expect(held[set[i]], step.explanation).not.toBe(2);
      }
      b = game.executeMove(b, step.move as Edit);
    }
    expect(opening).toBeGreaterThan(0);
  });

  it("finds a claim that takes a square its rectangle does not wrong where it opens an edge the answer walls", () => {
    const { board, answer, sp, q, R } = claimedBoard();
    const [x, y] = [q % 7, Math.floor(q / 7)];
    // A square beside the number's outside its rectangle, holding no number.
    const out = [
      [x + 1, y],
      [x, y + 1],
      [x - 1, y],
      [x, y - 1],
    ].find(
      ([u, v]) =>
        u >= 0 &&
        v >= 0 &&
        u < 7 &&
        v < 7 &&
        !R.includes(v * 7 + u) &&
        (board.dealt as framing.Dealt).number.valueAt[v * 7 + u] < 0,
    );
    if (out === undefined) throw new Error("no square outside beside the number");
    const box = [
      Math.min(x, out[0]),
      Math.min(y, out[1]),
      Math.max(x, out[0]),
      Math.max(y, out[1]),
    ] as const;
    const b = game.executeMove(board, boxEdit(board, box, 2));
    const between = sp.edgeOf(q, out[1] * 7 + out[0]);
    expect(answer[between]).toBe(1);
    const wrong = game.mistakes?.find?.(b) ?? [];
    expect(wrong).toEqual([{ cell: between, kind: "value" }]);
    // Emptied, the edge ends the claim, and its wall between the number and
    // the rest of its rectangle stands, wrong: cleared too, nothing is left.
    let cleared = b;
    for (const m of game.mistakes?.clear?.(b, wrong) ?? [])
      cleared = game.executeMove(cleared, m);
    expect(cleared.values[between]).toBe(0);
    expect(game.mistakes?.find?.(cleared)).toEqual([]);
  });

  it("lets the hint open a claim's wall the answer opens: the board draws it", () => {
    const { board, answer, sp, q, R } = claimedBoard();
    // Every other region as the answer has it, and the number walled round
    // alone: a claim short of its size, whose walls toward the rest of its
    // rectangle are wrong, though read as none. That rest is closed off,
    // so the claim's reading holds the rectangle whole: no step's opening of
    // a wall changes the values the hint reads.
    const set: number[] = [];
    for (const e of sp.edges) {
      const [a, z] = [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]];
      const inside = R.includes(a) && R.includes(z);
      set.push(e, !inside ? answer[e] : a === q || z === q ? 1 : 0);
    }
    const b = game.executeMove(board, { set });
    expect(claimsOf(framing, b, sp)?.owner[q]).toBe(q);
    expect(game.mistakes?.find?.(b)).toEqual([]);
    expect(hintFinishes(game, b)).toBe(true);
  });

  it("keeps a wall it shares with another claim or a region that holds", () => {
    // A 4 and a 3 side by side on the top row of a 3x2 board.
    const board = game.newState(params(3, 2), "a4_3c");
    const sp = spaceOf(framing, board);
    const four = boxEdit(board, [0, 0, 1, 0], 2);
    const between = sp.edgeOf(1, 2);
    const below = sp.edgeOf(1, 4);
    // The 3 claims its column, a square short of 3; or, a 2 in its place,
    // the whole column, which holds; or the 2's column is walled round with
    // its inside undecided, no claim, a region that holds.
    for (const [desc, inside, owner, settled] of [
      ["a4_3c", 2, 2, 0],
      ["a4_2c", 2, 2, 1],
      ["a4_2c", 0, -1, 0],
    ] as const) {
      const b0 = game.newState(params(3, 2), desc);
      const b = game.executeMove(
        game.executeMove(b0, four),
        boxEdit(b0, [2, 0, 2, 1], inside),
      );
      const claims = claimsOf(framing, b, sp);
      expect(claims?.owner[2]).toBe(owner);
      expect(claims?.settled[2]).toBe(settled);
      expect(claims?.standing[2]).toBe(desc === "a4_2c" ? 1 : 0);
      const ruled = ruledValues(framing, b);
      expect(ruled[between], desc).toBe(1);
      // The 4's wall below is none, which its group, closed now by the 3's,
      // reads as open. The column's own wall beside it is a wall where the
      // column holds.
      expect(ruled[below]).not.toBe(1);
      expect(ruled[sp.edgeOf(4, 5)] === 1, desc).toBe(desc === "a4_2c");
    }
  });

  it("draws its squares and sides in its clue's colors, and no open mark inside", () => {
    const { board, sp, q, box } = claimedBoard();
    const b = game.executeMove(board, boxEdit(board, box, 2));
    const plain = drawnBoard(board);
    const drawn = drawnBoard(b);
    const at = (c: number) => [c % 7, Math.floor(c / 7)] as const;
    // Both squares wear the number's fill.
    const [x0, y0, x1, y1] = box;
    expect(drawn.surfaceAt(x0, y0)).toBe(plain.surfaceAt(...at(q)));
    expect(drawn.surfaceAt(x1, y1)).toBe(plain.surfaceAt(...at(q)));
    // Its walls are drawn in a line color, which no board without a claim
    // draws, and no open mark is drawn inside it.
    const opened = drawnBoard(
      game.executeMove(board, { set: [sp.edgeOf(y0 * 7 + x0, y1 * 7 + x1), 2] }),
    );
    const colorsOf = (d: RecordingDrawing) =>
      new Set(d.ops.flatMap((o) => ("color" in o ? [o.color] : [])));
    // An open mark is a cross, of two slanted lines.
    const slanted = (d: RecordingDrawing) =>
      d.ops.filter((o) => o.op === "line" && o.x1 !== o.x2 && o.y1 !== o.y2).length;
    expect(slanted(opened.dr)).toBeGreaterThan(slanted(plain.dr));
    expect(slanted(drawn.dr)).toBe(slanted(plain.dr));
    const before = colorsOf(plain.dr);
    const now = colorsOf(drawn.dr);
    expect([...now].some((c) => !before.has(c))).toBe(true);
  });
});

describe("a part claimed by a drag", () => {
  /** The pixel at `(x, y)` tiles from the top left of board `b`, drawn at
   * tile size `TS`. */
  const at = (b: FillBoard, x: number, y: number) => {
    const o = fillRender(
      framing,
      { play: framing.play, lineClues: [] },
      (s) => s,
    ).origin(TS, b);
    return { x: o + x * TS, y: o + y * TS };
  };
  /** What a press at `from` with `button`, dragged to `to` and released
   * there, makes on board `b`, and the size the status line said on the
   * way. */
  function dragged(
    b: FillBoard,
    from: readonly [number, number],
    to: readonly [number, number],
    button: "left" | "right" = "left",
  ) {
    const ui = game.newUi(b);
    const ds = game.newDrawState(b, TS);
    const [down, move, up] =
      button === "left"
        ? [LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE]
        : [RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE];
    game.interpretMove(b, ui, ds, at(b, ...from), down);
    game.interpretMove(b, ui, ds, at(b, ...to), move);
    const size = statusAt(game, b, ui) ?? "";
    const made = game.interpretMove(b, ui, ds, at(b, ...to), up);
    return { made, size, ui };
  }
  /** Board `b` after move `m`, which must be an edit. */
  const played = (b: FillBoard, m: unknown) => {
    if (m === null || typeof m !== "object") throw new Error(`no move: ${String(m)}`);
    return game.executeMove(b, m as Edit);
  };

  it("draws a rectangle dragged across squares round one number: its sides walls, its inside open", () => {
    const { board, q, box } = claimedBoard();
    const [x0, y0, x1, y1] = box;
    const { made, size } = dragged(
      board,
      [x0 + 0.05, y0 + 0.05],
      [x1 + 0.95, y1 + 0.95],
    );
    expect(size).toContain(`${x1 - x0 + 1}x${y1 - y0 + 1}`);
    const b = played(board, made);
    expect(b.values).toEqual(game.executeMove(board, boxEdit(board, box, 2)).values);
    expect(claimsOf(framing, b, spaceOf(framing, b))?.owner[q]).toBe(q);
  });

  it("draws the board as the drag would leave it while the drag is under way", () => {
    const { board, box } = claimedBoard();
    const [x0, y0, x1, y1] = box;
    const frame = (b: FillBoard, ui: FillUi) => {
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      const ds = game.newDrawState(b, TS);
      game.redraw(dr, ds, {
        state: b,
        prev: null,
        dir: 1,
        ui,
        animTime: 0,
        flash: NO_FLASH,
      });
      return dr.ops;
    };
    const ui = game.newUi(board);
    const ds = game.newDrawState(board, TS);
    game.interpretMove(board, ui, ds, at(board, x0 + 0.05, y0 + 0.05), LEFT_BUTTON);
    game.interpretMove(board, ui, ds, at(board, x1 + 0.95, y1 + 0.95), LEFT_DRAG);
    const after = game.executeMove(board, boxEdit(board, box, 2));
    expect(frame(board, ui)).toEqual(frame(after, game.newUi(after)));
  });

  it("draws one round no number, or two, with its inside undecided", () => {
    const board = game.newState(params(3, 2), "a4_3c");
    const b = played(board, dragged(board, [0.1, 0.1], [2.9, 0.9]).made);
    expect(b.values).toEqual(
      game.executeMove(board, boxEdit(board, [0, 0, 2, 0], 0)).values,
    );
  });

  it("takes a press that never leaves its point as a click on the edge it names", () => {
    const board = game.newState(params(3, 2), "a4_3c");
    const sp = spaceOf(framing, board);
    const e = sp.edgeOf(0, 1);
    expect(dragged(board, [1, 0.5], [1, 0.5]).made).toEqual({ set: [e, 1] });
    expect(dragged(board, [1, 0.5], [1, 0.5], "right").made).toEqual({ set: [e, 2] });
    // A press on a square's middle, or a corner, names no edge.
    expect(dragged(board, [0.5, 0.5], [0.5, 0.5]).made).not.toHaveProperty("set");
  });

  it("clears the edges inside a rectangle dragged across with the right button", () => {
    const { board, box } = claimedBoard();
    const drawn = game.executeMove(board, boxEdit(board, box, 2));
    const [x0, y0, x1, y1] = box;
    const b = played(
      drawn,
      dragged(drawn, [x0 + 0.05, y0 + 0.05], [x1 + 0.95, y1 + 0.95], "right").made,
    );
    expect(b.values).toEqual(game.executeMove(board, boxEdit(board, box, 0)).values);
  });

  it("moves the sides of a claim a drag begins inside: grown to the number's rectangle, and back", () => {
    const { board, q, box, whole } = claimedBoard();
    const small = game.executeMove(board, boxEdit(board, box, 2));
    const full = game.executeMove(board, boxEdit(board, whole, 2));
    const [qx, qy] = [q % 7, Math.floor(q / 7)];
    // From the number's square to the far corner of its rectangle.
    const far: [number, number] = [
      qx === whole[0] ? whole[2] : whole[0],
      qy === whole[1] ? whole[3] : whole[1],
    ];
    const grown = played(
      small,
      dragged(small, [qx + 0.5, qy + 0.5], [far[0] + 0.5, far[1] + 0.5]).made,
    );
    expect(grown.values).toEqual(full.values);
    // Dragged back from that corner to the number's square, it shrinks to
    // the number's row or column of it.
    const back = played(
      full,
      dragged(full, [far[0] + 0.5, far[1] + 0.5], [qx + 0.5, qy + 0.5]).made,
    );
    const claims = claimsOf(framing, back, spaceOf(framing, back));
    expect(claims?.owner[q]).toBe(q);
    expect(claims?.owner[far[1] * 7 + far[0]]).toBe(-1);
  });

  it("keeps a wall a resized claim shares with another, and stops its growth short of one", () => {
    // A 4 claims two squares of the top row, and a 3 the column beside them.
    const board = game.newState(params(3, 2), "a4_3c");
    const sp = spaceOf(framing, board);
    const both = game.executeMove(
      game.executeMove(board, boxEdit(board, [0, 0, 1, 0], 2)),
      boxEdit(board, [2, 0, 2, 1], 2),
    );
    // Shrunk to its first square, from its second, the 4's claim keeps the
    // wall it shares with the 3's and gives up the one below.
    const shrunk = played(both, dragged(both, [1.5, 0.5], [0.5, 0.5]).made);
    expect(shrunk.values[sp.edgeOf(1, 2)]).toBe(1);
    expect(shrunk.values[sp.edgeOf(1, 4)]).toBe(0);
    expect(shrunk.values[sp.edgeOf(0, 1)]).toBe(1);
    // Grown into the 3's column, it stops at the 3's claim: nothing changes.
    expect(dragged(both, [1.5, 0.5], [2.5, 0.5]).made).toBe(UI_UPDATE);
  });

  it("draws the same from the keyboard: Enter on a square's middle, the arrows, Enter again; Escape drops it", () => {
    const { board, box } = claimedBoard();
    const [x0, y0, x1, y1] = box;
    const ds = game.newDrawState(board, TS);
    const press = (ui: FillUi, key: number) =>
      game.interpretMove(board, ui, ds, { x: 0, y: 0 }, key);
    const keyed = (end: number) => {
      const ui = game.newUi(board);
      ui.cursor = { ...ui.cursor, x: 2 * x0 + 1, y: 2 * y0 + 1, visible: true };
      press(ui, CURSOR_SELECT);
      for (let i = x0; i < x1; i++) press(ui, CURSOR_RIGHT);
      for (let i = y0; i < y1; i++) press(ui, CURSOR_DOWN);
      return { made: press(ui, end), ui };
    };
    const drawn = played(board, keyed(CURSOR_SELECT).made);
    expect(drawn.values).toEqual(
      game.executeMove(board, boxEdit(board, box, 2)).values,
    );
    const dropped = keyed(ESCAPE);
    expect(dropped.made).toBe(UI_UPDATE);
    expect(claimUi.of(dropped.ui).drag).toBeNull();
  });

  it("plays each hint step, a rectangle decided, as a drag across it", () => {
    const { board, box } = claimedBoard();
    let steps = 0;
    // From the bare board, and from one with a claim the player drew short of
    // its number's size, which the drag across a step's rectangle resizes.
    for (let start of [board, game.executeMove(board, boxEdit(board, box, 2))]) {
      const ds = game.newDrawState(start, TS);
      while (game.status(start) !== "solved") {
        const ui = game.newUi(start);
        const got = game.hint.plan(start, undefined, ui);
        if (!got.ok) throw new Error("no plan");
        const step = got.steps[0];
        const actions = game.hint.play.gesture?.(start, ui, ds, step.move, step) ?? [];
        expect(actions).toHaveLength(1);
        const [a] = actions;
        if (a.kind !== "drag") throw new Error(a.kind);
        const fresh = game.newUi(start);
        game.interpretMove(start, fresh, ds, a.from, LEFT_BUTTON);
        game.interpretMove(start, fresh, ds, a.to, LEFT_DRAG);
        const made = game.interpretMove(start, fresh, ds, a.to, LEFT_RELEASE);
        const next = played(start, made);
        expect(next.values).toEqual(game.executeMove(start, step.move).values);
        start = next;
        steps++;
      }
    }
    expect(steps).toBeGreaterThan(10);
  });
});
