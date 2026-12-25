/**
 * A board of rubber bands (`play.bands`) on the `banding` fixture: the space of
 * lines laid across pegs, the ID of lines and crossings, the pairs read off the
 * paint, what breaks a rule as it is painted, the board judged and solved, the
 * clicks, keys and drags that paint, and the deal of each tier held to one answer.
 */

import { describe, expect, it } from "vitest";
import * as banding from "../../generated/engine/testing/fixtures/banding/banding.compiled.ts";
import { darkValue } from "../color/color-token.ts";
import { descValue } from "../contract/desc-error.ts";
import type { Color, Point } from "../contract/types.ts";
import { readDesc } from "../game-id/desc-reader.ts";
import {
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { type GridSpace, laidSpace, upward } from "../solve/describe-runtime.ts";
import { gameOf } from "../testing/fixture-games.ts";
import { findMistakes, rulesOf, solve } from "./answer.ts";
import {
  closedBands,
  colorsOf,
  JOINED,
  linesOf,
  pairsPainted,
  spaceOfBands,
} from "./bands/bands.ts";
import { bandsLayout, shownPoint } from "./bands/geometry.ts";
import {
  bandsPalette,
  COL_BAND,
  COL_BOARD,
  COL_OPEN,
  COLORS,
} from "./bands/palette.ts";
import type { FillBoard } from "./board.ts";
import type { FillGame } from "./game.ts";
import type { FillParams } from "./game-id.ts";
import { applyMove } from "./notes.ts";
import type { FillUi } from "./play.ts";
import type { FillDrawState } from "./render.ts";
import { readLines } from "./segments/bands.ts";

const game = gameOf("banding") as unknown as FillGame;
const params = (w: number, h: number, bands: number, diff = 1): FillParams => ({
  w,
  h,
  diff,
  sizes: { bands },
});

/** Three bands: lines 0, 1 and 9; 2, 5, 7 and 3 or 4; and the rest. */
const DESC = "0-11,0-14,3-7,3-8,7-8,7-12,7-14,8-12,8-14,11-14_uouououo";
const lines = (desc: string, w: number, h: number) =>
  descValue(readDesc(desc, (r) => readLines(r, w, h)));
const board = () => game.newState(params(4, 4, 3), DESC);
const paint = (b: FillBoard, colors: Readonly<Record<number, number>>) =>
  applyMove(banding, b, {
    paint: Object.entries(colors).flatMap(([c, k]) => [Number(c), k]),
  });

describe("the space of lines laid across pegs", () => {
  const sp = laidSpace(lines(DESC, 4, 4), 4, 4);

  it("joins each two lines that share a peg, and has the pegs as faces", () => {
    expect(sp.faceCells[7]).toEqual([2, 4, 5, 6]);
    expect(sp.faceEdges[7].length).toBe(6);
    expect(sp.edgeOf(0, 1)).toBeGreaterThanOrEqual(0);
    expect(sp.edgeOf(0, 4)).toBe(-1);
    expect(sp.edgeFaces[sp.edgeOf(0, 9)]).toEqual([11]);
  });

  it("says of each line which are wholly on one side of it", () => {
    // From 3 to 7 is straight down the right edge, so every other line that
    // does not run on along it is to its right.
    expect(sp.leftOf[2]).toEqual([]);
    expect(sp.rightOf[2]).toEqual([0, 1, 3, 4, 5, 6, 7, 8, 9]);
    // Line 1, from 0 to 14, has the crossing line 5 on neither side.
    expect([...sp.leftOf[1], ...sp.rightOf[1]]).not.toContain(5);
    // Two lines that go on into each other are on no side of each other.
    const straight = laidSpace(lines("0-1,0-5,1-2,2-5_", 4, 4), 4, 4);
    expect([...straight.leftOf[0], ...straight.rightOf[0]]).not.toContain(2);
  });

  it("goes up through the lines joined, and round where they lie in a circle", () => {
    const over = (c: number, pairs: readonly number[]) => upward(sp, c, pairs);
    for (const c of sp.cells) expect(over(c, [])).not.toContain(c);
    const [low] = sp.cells.filter((c) => sp.above[c].length > 0);
    const [high] = sp.above[low];
    expect(over(low, [])).toContain(high);
    // A line joined to the one on top comes with it.
    const e = sp.cellEdges[high].find(
      (x) => !sp.above[low].includes(other(sp, x, high)),
    );
    expect(over(low, [e as number])).toContain(other(sp, e as number, high));
  });
});

const other = (sp: GridSpace, e: number, c: number): number =>
  sp.edgeEnds[2 * e] === c ? sp.edgeEnds[2 * e + 1] : sp.edgeEnds[2 * e];

describe("the paint of a board of bands", () => {
  it("joins two lines alike at a peg and parts each from the others there", () => {
    const b = paint(board(), { 0: 3, 1: 3, 2: 5, 4: 6 });
    const sp = spaceOfBands(b);
    expect(b.values[sp.edgeOf(0, 1)]).toBe(JOINED);
    // Two colors say nothing.
    expect(b.values[sp.edgeOf(2, 4)]).toBe(0);
    const joined = pairsPainted(sp, colorsOf(paint(b, { 4: 5 })));
    expect(joined[sp.edgeOf(2, 4)]).toBe(JOINED);
    expect(joined[sp.edgeOf(2, 5)]).toBe(2);
    expect(joined[sp.edgeOf(5, 6)]).toBe(0);
  });

  it("breaks a rule as soon as what is painted does", () => {
    const rules = rulesOf(banding);
    const broken = (b: FillBoard) => [
      ...new Set(rules.violations(b, rules.grid(b)).map((v) => v.rule)),
    ];
    expect(broken(board())).toEqual([]);
    expect(broken(paint(board(), { 0: 1, 1: 1 }))).toEqual([]);
    expect(broken(paint(board(), { 2: 1, 4: 1, 5: 1 }))).toContain("pairs");
    const sp = spaceOfBands(board());
    // Two lines joined to one from both sides of it.
    const bent = sp.cells
      .flatMap((c) =>
        sp.edgeAdj[c].flatMap((d) =>
          sp.edgeAdj[c].map((f) => [c, d, f] as const).filter(([, , f]) => f !== d),
        ),
      )
      .find(
        ([c, d, f]) =>
          sp.edgeOf(d, f) < 0 && sp.leftOf[c].includes(d) && sp.rightOf[c].includes(f),
      );
    if (bent === undefined) throw new Error("no line with two on its two sides");
    const [c, d, f] = bent;
    expect(broken(paint(board(), { [c]: 1, [d]: 1, [f]: 1 }))).toContain("tight");
  });

  it("is solved by any colors, one a band, and by no two bands of one color", () => {
    const b = board();
    const solved = solve(banding, b, b);
    if (!solved.ok) throw new Error(solved.error);
    const done = applyMove(banding, b, solved.move);
    expect(game.status(done)).toBe("solved");
    const colors = [...colorsOf(done)];
    expect(new Set(colors).size).toBe(3);
    const as = (k: (color: number) => number) =>
      paint(b, Object.fromEntries(colors.map((color, c) => [c, k(color)])));
    expect(game.status(as((k) => 4 - k))).toBe("solved");
    expect(game.status(as((k) => Math.min(k, 2)))).toBe("ongoing");
  });

  it("finds a mistake in two bands alike and none in a band of two colors", () => {
    const b = board();
    const solved = solve(banding, b, b);
    if (!solved.ok) throw new Error(solved.error);
    const answer = colorsOf(applyMove(banding, b, solved.move));
    const band = [...answer.keys()].filter((c) => answer[c] === 1);
    const alien = answer.indexOf(2);
    const pieces = paint(b, Object.fromEntries(band.map((c, i) => [c, i + 1])));
    expect(findMistakes(banding, pieces)).toEqual([]);
    const mixed = paint(b, Object.fromEntries([...band, alien].map((c) => [c, 7])));
    expect(findMistakes(banding, mixed)).toEqual([{ cell: alien, kind: "paint" }]);
  });
});

describe("the colors of a board of bands", () => {
  it("sink a piece not closed toward the board, in both schemes", () => {
    const pal = bandsPalette([0.83, 0.83, 0.83]);
    const far = (x: Color, y: Color) => Math.hypot(...x.map((v, i) => v - y[i]));
    for (const of of [(c: Color) => c, (c: Color) => darkValue(c) ?? []] as const)
      for (let k = 0; k < COLORS; k++) {
        const [board, whole, open] = [COL_BOARD, COL_BAND + k, COL_OPEN + k].map(
          (at) => of(pal[at]) as Color,
        );
        expect(far(open, board)).toBeLessThan(far(whole, board) / 2);
        expect(far(open, board)).toBeGreaterThan(0.05);
      }
  });
});

describe("the closed bands", () => {
  it("are those whose every line is joined at both its pegs", () => {
    const b = board();
    const solved = solve(banding, b, b);
    if (!solved.ok) throw new Error(solved.error);
    const answer = colorsOf(applyMove(banding, b, solved.move));
    const sp = spaceOfBands(b);
    const band = [...answer.keys()].filter((c) => answer[c] === 1);
    const only = (cs: number[]) => Uint8Array.from(answer, (_, c) => +cs.includes(c));
    expect(closedBands(sp, only(band))).toEqual([band]);
    expect(closedBands(sp, only(band.slice(1)))).toEqual([]);
    expect(closedBands(sp, answer).length).toBe(3);
  });
});

describe("the input of a board of bands", () => {
  const TS = 100;
  const ds = { tileSize: TS } as FillDrawState;
  const at = (b: FillBoard, c: number): Point =>
    shownPoint(bandsLayout(b, TS), linesOf(b.dealt), b.w, c);
  const send = (b: FillBoard, ui: FillUi, events: readonly [number, Point][]) => {
    for (const [button, p] of events) {
      const got = game.interpretMove(b, ui, ds, p, button);
      if (got !== null && typeof got === "object")
        b = game.executeMove(b, got as never);
    }
    return b;
  };
  const click = (p: Point, right = false): [number, Point][] => [
    [right ? RIGHT_BUTTON : LEFT_BUTTON, p],
    [right ? RIGHT_RELEASE : LEFT_RELEASE, p],
  ];
  const drag = (from: Point, ...to: Point[]): [number, Point][] => [
    [LEFT_BUTTON, from],
    ...to.map((p): [number, Point] => [LEFT_DRAG, p]),
    [LEFT_RELEASE, to[to.length - 1]],
  ];

  const type = (...keys: string[]): [number, Point][] =>
    keys.map((k) => [k.charCodeAt(0), { x: 0, y: 0 }]);

  it("selects a line by a click, and paints that line alone by a color's key", () => {
    let b = paint(board(), { 0: 1, 1: 1 });
    const ui = game.newUi(b);
    expect(colorsOf(send(b, ui, type("4")))).toEqual(colorsOf(b));
    b = send(b, ui, click(at(b, 0)));
    expect(ui.cursor).toMatchObject({ x: 0, visible: true });
    b = send(b, ui, type("4"));
    expect([0, 1].map((c) => colorsOf(b)[c])).toEqual([4, 1]);
    expect(ui.cursor.visible).toBe(false);
    b = send(b, ui, [...click(at(b, 0)), ...type("\b")]);
    expect(colorsOf(b)[0]).toBe(0);
    // A click on the selected line lets it go.
    send(b, ui, [...click(at(b, 0)), ...click(at(b, 0))]);
    expect(ui.cursor.visible).toBe(false);
  });

  it("starts a band with the right button, and leaves nothing selected", () => {
    let b = paint(board(), { 0: 1 });
    const ui = game.newUi(b);
    b = send(b, ui, [...click(at(b, 0)), ...click(at(b, 5), true)]);
    expect(colorsOf(b)[5]).toBe(2);
    expect(ui.cursor.visible).toBe(false);
    expect(colorsOf(send(b, ui, click(at(b, 5), true)))[5]).toBe(0);
  });

  it("offers a key for each color, painted and marked as its lines are", () => {
    const keys = game.input?.requestKeys?.(params(4, 4, 3)) ?? [];
    expect(keys.map((k) => k.label).join(" ")).toBe("1 2 3 4 5 6 7 8 9 a b c Clear");
    expect(keys.slice(0, COLORS).map((k) => k.symbol)).toEqual([
      ...Array(COLORS).keys(),
    ]);
    expect(new Set(keys.slice(0, COLORS).map((k) => k.swatch)).size).toBe(COLORS);
  });

  it("joins a line to the one a drag ends on, its whole piece with it", () => {
    let b = board();
    const ui = game.newUi(b);
    const peg = (p: number) => bandsLayout(b, TS).peg(p);
    b = send(b, ui, drag(at(b, 0), peg(0), at(b, 1)));
    expect([...colorsOf(b)].flatMap((k, c) => (k > 0 ? [[c, k]] : []))).toEqual([
      [0, 1],
      [1, 1],
    ]);
    // A second pair takes a color of its own, and joined, the first one's.
    const two = paint(b, { 9: 5 });
    const joined = send(two, ui, drag(at(b, 9), peg(11), at(b, 0)));
    expect([0, 1, 9].map((c) => colorsOf(joined)[c])).toEqual([5, 5, 5]);
  });

  it("paints every line a drag is traced along", () => {
    let b = board();
    const ui = game.newUi(b);
    const peg = (p: number) => bandsLayout(b, TS).peg(p);
    b = send(b, ui, drag(at(b, 0), peg(0), peg(14), peg(11)));
    expect([0, 1, 9].map((c) => colorsOf(b)[c])).toEqual([1, 1, 1]);
    expect([...colorsOf(b)].filter((k) => k > 0).length).toBe(3);
  });
});

/** Whether every line of `band` has the others wholly on one side of it. */
const isTight = (sp: GridSpace, band: readonly number[]): boolean =>
  band.every((c) => {
    const rest = band.filter((d) => d !== c);
    return [sp.leftOf[c], sp.rightOf[c]].some((side) =>
      rest.every((d) => side.includes(d)),
    );
  });

/** Every way to part the lines of `sp` into bands by the rules, found with none
 * of the ladder: every closed way round that stays tight, then every cover of
 * the lines by those that lie in no circle. */
function answers(sp: GridSpace): number {
  const bands: number[][] = [];
  const grow = (band: number[]): void => {
    const last = band[band.length - 1];
    for (const [k, d] of sp.edgeAdj[last].entries()) {
      // Leave by the peg the band did not come in by.
      const peg = sp.edgeFaces[sp.cellEdges[last][k]][0];
      const came = band.length < 2 ? -1 : pegOf(sp, band[band.length - 2], last);
      if (peg === came || d < band[0]) continue;
      if (d === band[0]) {
        const closes = band.length > 2 && peg !== pegOf(sp, band[0], band[1]);
        if (closes && band[1] < last) bands.push([...band]);
      } else if (!band.includes(d) && isTight(sp, [...band, d])) grow([...band, d]);
    }
  };
  for (const c of sp.cells) grow([c]);
  let found = 0;
  const of = new Int32Array(sp.cells.length).fill(-1);
  const cover = (n: number): void => {
    const open = of.indexOf(-1);
    if (open < 0) {
      const joined = sp.edges.filter(
        (e) => of[sp.edgeEnds[2 * e]] === of[sp.edgeEnds[2 * e + 1]],
      );
      if (sp.cells.every((c) => !upward(sp, c, joined).includes(c))) found++;
      return;
    }
    for (const band of bands) {
      if (!band.includes(open) || band.some((c) => of[c] >= 0)) continue;
      for (const c of band) of[c] = n;
      cover(n + 1);
      for (const c of band) of[c] = -1;
    }
  };
  cover(0);
  return found;
}

const pegOf = (sp: GridSpace, c: number, d: number): number =>
  sp.edgeFaces[sp.edgeOf(c, d)][0];

describe("the deal of a board of bands", () => {
  it("counts more than one answer where there is", () => {
    const several = "0-7,0-9,2-7,2-9,4-8,4-9,7-9,7-14,8-9,9-14_o";
    expect(answers(laidSpace(lines(several, 4, 4), 4, 4))).toBeGreaterThan(1);
  });

  it("deals boards of one answer at each tier, as many bands as asked", () => {
    for (const [w, h, bands] of [
      [4, 4, 4],
      [5, 5, 6],
    ])
      for (const diff of [0, 1])
        for (let seed = 0; seed < 6; seed++) {
          const p = params(w, h, bands, diff);
          const { desc } = game.newDesc(p, randomNew(`banding ${seed}`));
          const b = game.newState(p, desc);
          expect(answers(spaceOfBands(b)), desc).toBe(1);
          const solved = solve(banding, b, b);
          if (!solved.ok) throw new Error(solved.error);
          const done = applyMove(banding, b, solved.move);
          expect(new Set(colorsOf(done)).size).toBe(bands);
        }
  });
});
