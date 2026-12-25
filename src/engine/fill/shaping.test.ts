/**
 * A board divided into pentominoes, on the `shaping` fixture: the deal's
 * division (`walls.pentominoes`), a clue whose letters are an alphabet of their
 * own (`letters`) written in a run-letter stream, and a finished region in its
 * shape's color beside the panel of the twelve (`play.shapes`).
 */

import { describe, expect, it } from "vitest";
import * as shaping from "../../generated/engine/testing/fixtures/shaping/shaping.compiled.ts";
import { PENTOMINO_LETTERS, pentominoOf } from "../board/pentominoes.ts";
import { SHAPE_FILLS } from "../color/colors.ts";
import { GOAL_WASH } from "../color/palette.ts";
import { DESC_OUT_OF_RANGE, descValue, validateDesc } from "../contract/desc-error.ts";
import type { Color } from "../contract/types.ts";
import { randomNew } from "../random/index.ts";
import { wallGroups } from "../solve/described-rules.ts";
import { DEFAULT_BACKGROUND, renderScenario } from "../testing/render-scenario.ts";
import { newBoard, paramSpaceOf } from "./board.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc, encodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";
import { solveBoard } from "./solving.ts";

const game = fillGame("shaping", shaping);
const p = { ...game.defaultParams(), w: 5, h: 5 };
const sp = paramSpaceOf(shaping, p);
// A board dealt from a fixed seed.
const { desc, aux } = dealFill(shaping, shaping.deal, p, randomNew("shaping"));
const clues = descValue(
  decodeDesc<shaping.Dealt>(shaping.deal, sp, shaping.clueMax, desc),
).clues;
const start = game.newState(p, desc);

describe("a clue whose letters are an alphabet of their own", () => {
  it("is written as its letter, a lowercase letter a run without one", () => {
    expect(encodeDesc(shaping, shaping.deal, sp, clues)).toBe(desc);
    const read = descValue(
      decodeDesc<shaping.Dealt>(shaping.deal, sp, shaping.clueMax, "FaIv"),
    );
    expect([...read.clues.letter.at]).toEqual([0, 2]);
    expect([...read.clues.letter.v]).toEqual([0, 1]);
    // A is a letter, and no pentomino's.
    expect(validateDesc(game, p, "Ab")).not.toBeNull();
    expect(validateDesc(game, p, "Ab")).not.toBe(DESC_OUT_OF_RANGE);
  });

  it("is drawn as its letter", () => {
    const texts = renderScenario({ game, id: `5x5:${desc}` }).recording.ops.flatMap(
      (o) => (o.op === "text" ? [o.text] : []),
    );
    expect(texts.sort()).toEqual(
      [...clues.letter.v].map((v) => PENTOMINO_LETTERS[v]).sort(),
    );
  });
});

describe("a deal of pentominoes", () => {
  it.each([
    [5, 5],
    [6, 10],
  ])("is finished by the ladder, every letter its region's shape: %ix%i", (w, h) => {
    const q = { ...p, w, h };
    const on = paramSpaceOf(shaping, q);
    for (const seed of ["a", "b", "c"]) {
      const dealt = dealFill(shaping, shaping.deal, q, randomNew(seed));
      const held = descValue(
        decodeDesc<shaping.Dealt>(shaping.deal, on, shaping.clueMax, dealt.desc),
      ).clues;
      const got = solveBoard(shaping, newBoard(shaping, w, h, held), shaping.TIER.easy);
      expect(got.verdict).toBe("solved");
      const regions = [
        ...wallGroups(got.values, on, shaping.play.primary).cells.values(),
      ];
      expect(regions.map((r) => r.length)).toEqual(regions.map(() => 5));
      held.letter.at.forEach((c, k) => {
        const region = regions.find((r) => r.includes(c)) ?? [];
        expect(pentominoOf(w, region)).toBe(held.letter.v[k]);
      });
    }
  });

  it("is refused on a board five does not divide", () => {
    expect(game.validateParams({ ...p, w: 6, h: 6 }, true)).toMatch(/multiple of 5/);
    expect(game.validateParams(p, true)).toBeNull();
  });
});

describe("a finished region of a shape", () => {
  const solved = game.solve(start, start, aux);
  if (!solved.ok) throw new Error("the board does not solve");
  const palette = game.colors(DEFAULT_BACKGROUND);
  /** The color of each rectangle painted on the board as `how` leaves it. */
  const painted = (how: {
    moves?: (typeof solved.move)[];
    selectReference?: string | null;
  }): Color[] =>
    renderScenario({ game, id: `5x5:${desc}`, ...how }).recording.ops.flatMap((o) =>
      o.op === "rect" ? [palette[o.color]] : [],
    );

  it("wears its shape's color, the same wherever that shape lies", () => {
    const colors = (moves: (typeof solved.move)[]): number[] =>
      painted({ moves })
        .map((c) => SHAPE_FILLS.indexOf(c))
        .filter((k) => k >= 0);
    const shapes = new Set(clues.letter.v);
    expect(new Set(colors([solved.move]))).toEqual(shapes);
    expect(colors([])).toEqual([]);
  });

  it("is beside a panel of the twelve, a pick there lighting its letters", () => {
    const aid = game.reference;
    if (aid === undefined) throw new Error("no panel");
    const ui = game.newUi(start);
    const items = aid.model(start, ui).sections.flatMap((s) => s.items);
    expect(items.map((i) => i.key).join("")).toBe(PENTOMINO_LETTERS);
    for (const [k, i] of items.entries())
      expect(
        pentominoOf(
          9,
          (i.cells ?? []).map(([x, y]) => 9 * y + x),
        ),
      ).toBe(k);
    const held = PENTOMINO_LETTERS[clues.letter.v[0]];
    const lit = (selectReference: string | null): number =>
      painted({ selectReference }).filter((c) => c === GOAL_WASH).length;
    expect(lit(null)).toBe(0);
    expect(lit(held)).toBe(
      [...clues.letter.v].filter((v) => v === clues.letter.v[0]).length,
    );
    expect(aid.select(start, ui, held)).not.toBeNull();
    expect(aid.model(start, ui).selected).toBe(held);
  });
});

describe("a term saying whether a step decides several edges", () => {
  it("is true where the step rings more than one, and false where it rings one", () => {
    const looks = new Map<boolean, Set<string>>();
    for (let s = 0; s < 12; s++) {
      const dealt = dealFill(shaping, shaping.deal, p, randomNew(`${s}`));
      let at = game.newState(p, dealt.desc);
      while (game.status(at) !== "solved") {
        const got = game.hint.plan(at, undefined, game.newUi(at));
        if (!got.ok) throw new Error(`seed ${s}: no plan`);
        const [step] = got.steps;
        const look = /only one region left|just one way left/.exec(step.explanation);
        const { targets } = step.highlights as { targets: readonly unknown[] };
        const several = targets.length > 1;
        if (look !== null)
          looks.set(several, (looks.get(several) ?? new Set()).add(look[0]));
        at = game.executeMove(at, step.move);
      }
    }
    expect(looks.get(true)).toEqual(new Set(["only one region left"]));
    expect(looks.get(false)).toEqual(new Set(["just one way left"]));
  });
});
