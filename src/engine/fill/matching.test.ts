/**
 * What Dominosa's flip needs of the fill engine, on the `matching` fixture,
 * which holds its rules and plainest techniques: a set of values dealt to
 * each part (`deal.everySet`), since the ladder finishes few tilings numbered
 * at random, and a value an edge holds alone (`play.alone`), a domino.
 */

import { describe, expect, it } from "vitest";
import * as matching from "../../generated/engine/testing/fixtures/matching/matching.compiled.ts";
import { COL_FLASH, COL_FLASH_LEAD } from "../color/roles.ts";
import { descValue } from "../contract/desc-error.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Color } from "../contract/types.ts";
import {
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
} from "../input/pointer.ts";
import { sweepPending } from "../input/target-verb.ts";
import { Midend } from "../midend/midend.ts";
import { randomNew } from "../random/index.ts";
import { liveErrors } from "../render/live-errors.ts";
import { newDealCensus, takingCensus } from "../testing/deal-census.ts";
import { expectPieceRing } from "../testing/mark-shape.ts";
import { preferredDrawState } from "../testing/preferred-draw-state.ts";
import { type DrawOp, RecordingDrawing } from "../testing/recording-drawing.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import { winFlashRun } from "../testing/win-flash.ts";
import { encodeAnswer } from "./answer.ts";
import { newBoard, paramSpaceOf, ruledValues } from "./board.ts";
import { fillInput } from "./buttons/buttons.ts";
import { setExchanges, setsOf } from "./deal/every-set.ts";
import { partsOf } from "./deal/once-each.ts";
import { dealSwapped } from "./deal/swapped.ts";
import { dealFill, fillDraws } from "./deal.ts";
import { decodeDesc } from "./desc.ts";
import { pointOfElement } from "./edge-target.ts";
import { applyEdit, type Edit } from "./edit.ts";
import { fillGame } from "./game.ts";
import { picksUi } from "./number-picks.ts";
import { newFillUi } from "./play.ts";
import { COL_ERRTEXT, fillPalette, fillSlots } from "./render/palette.ts";
import type { WallsSample } from "./sample.ts";
import { searchBoard } from "./search.ts";
import { squaresOfSet } from "./set-panel.ts";
import { solveBoard } from "./solving.ts";

const BACKGROUND: Color = [0.9, 0.9, 0.9];

/** A board of `matching` dealt at `diff` for sets to `n`, its numbers and
 * its answer. */
function dealt(n: number, diff: number, seed: string) {
  const p = { w: n + 2, h: n + 1, sizes: { n }, diff };
  const { desc, aux } = dealFill(matching, matching.deal, p, randomNew(seed));
  const sp = paramSpaceOf(matching, p);
  const clues = descValue(decodeDesc(matching.deal, sp, matching.clueMax, desc)).clues;
  const board = newBoard(matching, p.w, p.h, { ...clues, n } as matching.Dealt);
  return { board, aux, sp };
}

/** The set of numbers on each part of the answer `g`, written. */
function setsHeld(
  g: Int16Array,
  sp: ReturnType<typeof paramSpaceOf>,
  numbers: ArrayLike<number>,
): string[] {
  return partsOf(matching.deal.sample as WallsSample, sp, g)
    .map((cells) =>
      cells
        .map((c) => numbers[c])
        .sort((a, b) => a - b)
        .join(""),
    )
    .sort();
}

const everyDomino = (n: number) => setsOf(0, n, 2).map((set) => set.join(""));

describe("a set of numbers on each domino, every set once", () => {
  it("lists every set of a size, each value as often as a part may hold it", () => {
    expect(setsOf(0, 2, 2).map((s) => s.join(""))).toEqual([
      "00",
      "01",
      "02",
      "11",
      "12",
      "22",
    ]);
    expect(setsOf(1, 3, 3)).toHaveLength(10);
  });

  it("deals each tier below the search's a board its ladder finishes, and not the one below", () => {
    const { easy, normal } = matching.TIER;
    for (const n of [3, 6, 9])
      for (const tier of [easy, normal])
        for (const seed of ["a", "b"]) {
          const { board, aux, sp } = dealt(n, tier, `${n}${tier}${seed}`);
          const got = solveBoard(matching, board, tier);
          expect(got.verdict, `${n} ${tier} ${seed}`).toBe("solved");
          expect(encodeAnswer(got.values)).toBe(aux);
          if (tier > easy)
            expect(solveBoard(matching, board, tier - 1).verdict).not.toBe("solved");
          expect(
            setsHeld(got.values, sp, (board.dealt as matching.Dealt).number.valueAt),
          ).toEqual(everyDomino(n));
        }
  });

  it("deals an Unreasonable board of one answer, its own, that the ladder stops short of", () => {
    for (const n of [3, 6])
      for (const seed of ["a", "b", "c"]) {
        const { board, aux } = dealt(n, matching.TIER.unreasonable, `${n}${seed}`);
        expect(solveBoard(matching, board, matching.TIER.normal).verdict).toBe(
          "unsolved",
        );
        const found = searchBoard(matching, board);
        expect(found.kind).toBe("one");
        if (found.kind === "one") expect(encodeAnswer(found.solution)).toBe(aux);
      }
  });

  it("mends a tiling rather than drawing it again until it suits the ladder", () => {
    // Numbered at random, a tiling is an Easy board of order 9 once in
    // hundreds of draws.
    const census = newDealCensus();
    const p = { w: 11, h: 10, sizes: { n: 9 }, diff: matching.TIER.easy };
    for (let s = 0; s < 6; s++)
      takingCensus(census, () =>
        dealFill(matching, matching.deal, p, randomNew(`mend-${s}`)),
      );
    expect(census.tries.get("fill: deal")).toBeLessThan(18);
  });

  it("exchanges the sets of a board only while the search proves one answer", () => {
    const p = { w: 8, h: 7, sizes: { n: 6 }, diff: matching.TIER.unreasonable };
    // The deal asks for one answer again after the exchanges and draws again
    // without it, so keeping every swap shows as draws: 732 for these four
    // boards against 8, measured 2026-12-14.
    const census = newDealCensus();
    for (const seed of ["a", "b", "c", "d"]) {
      const { cx, draw, sample } = fillDraws(
        matching,
        matching.deal,
        p,
        randomNew(seed),
      );
      const { desc, aux } = takingCensus(census, () =>
        dealSwapped(cx, draw, p.diff - 1, "number", (g) =>
          setExchanges(cx, sample as WallsSample, g),
        ),
      );
      const clues = descValue(
        decodeDesc(matching.deal, cx.sp, matching.clueMax, desc),
      ).clues;
      const found = searchBoard(
        matching,
        newBoard(matching, p.w, p.h, { ...clues, n: 6 } as matching.Dealt),
      );
      expect(found.kind, seed).toBe("one");
      if (found.kind === "one") expect(encodeAnswer(found.solution)).toBe(aux);
    }
    expect(census.tries.get("fill: Unreasonable deal (8x7)")).toBeLessThan(24);
  });
});

const DOMINO = 1;
const NONE = 2;

describe("a value an edge holds alone, a domino", () => {
  const sp = paramSpaceOf(matching, { w: 4, h: 3 });
  const numbers = [0, 0, 0, 1, 1, 1, 0, 2, 1, 2, 2, 2];
  const clues = descValue(
    decodeDesc(matching.deal, sp, matching.clueMax, numbers.join("")),
  ).clues;
  const fresh = newBoard(matching, 4, 3, { ...clues, n: 2 } as matching.Dealt);
  const e = (a: number, b: number) => sp.edgeOf(a, b);
  const at = (edit: Edit, b = fresh) => applyEdit(matching, b, edit);
  const placed = (b: typeof fresh) =>
    sp.edges.filter((x) => b.values[x] !== 0).map((x) => [x, b.values[x]]);

  const TS = 20;
  const ds = { tileSize: TS };
  const input = fillInput<typeof ds>(matching, matching.play, () => 0);
  /** Buttons at edges in turn on `board`, every edit made applied. */
  function drive(board: typeof fresh, steps: readonly (readonly [number, number])[]) {
    const ui = newFillUi();
    let b = board;
    for (const [button, edge] of steps) {
      const p = input.targetVerbs.geometry.pointAt(b, ds, pointOfElement(sp, edge), ui);
      do {
        const got = input.interpretMove(b, ui, ds, p, button);
        if (got !== null && got !== UI_UPDATE) b = applyEdit(matching, b, got);
      } while (sweepPending(ui));
    }
    return b;
  }

  it("empties every other edge at its two squares, dominoes and crosses", () => {
    // Square 1 has a cross above the domino's place, square 2 a domino.
    const before = at({ set: [e(1, 5), NONE, e(2, 3), DOMINO] });
    const after = at({ set: [e(1, 2), DOMINO] }, before);
    expect(placed(after)).toEqual([[e(1, 2), DOMINO]]);
  });

  it("leaves a whole answer's edges its dominoes alone", () => {
    const set = sp.edges.flatMap((x) => [
      x,
      [e(0, 1), e(2, 3)].includes(x) ? DOMINO : NONE,
    ]);
    const after = at({ set });
    expect(after.values[e(0, 1)]).toBe(DOMINO);
    expect(after.values[e(0, 4)]).toBe(0);
    expect(after.values[e(1, 2)]).toBe(0);
    expect(after.values[e(8, 9)]).toBe(NONE);
  });

  it("is read as ruling out the open edges beside it, which are not marked", () => {
    const b = at({ set: [e(1, 2), DOMINO] });
    const read = ruledValues(matching, b);
    expect(read[e(0, 1)]).toBe(NONE);
    expect(read[e(2, 6)]).toBe(NONE);
    expect(read[e(8, 9)]).toBe(0);
    expect(b.values[e(0, 1)]).toBe(0);
    // Square 0 keeps one neighbor, and breaks no rule for the other's loss.
    expect(
      liveErrors(fillGame("matching", matching).rules as never, b).byRule.size,
    ).toBe(0);
  });

  it("takes no cross beside it, by either button", () => {
    const b = at({ set: [e(1, 2), DOMINO] });
    for (const edge of [e(0, 1), e(2, 6)])
      expect(placed(drive(b, [[RIGHT_BUTTON, edge]]))).toEqual(placed(b));
    expect(drive(b, [[RIGHT_BUTTON, e(8, 9)]]).values[e(8, 9)]).toBe(NONE);
    // On the domino itself the right button takes it up, as it empties any
    // placed value.
    expect(placed(drive(b, [[RIGHT_BUTTON, e(1, 2)]]))).toEqual([]);
    // The left button moves the domino, and takes it up again.
    const moved = drive(b, [[LEFT_BUTTON, e(0, 1)]]);
    expect(placed(moved)).toEqual([[e(0, 1), DOMINO]]);
    expect(placed(drive(moved, [[LEFT_BUTTON, e(0, 1)]]))).toEqual([]);
  });

  it("is swept over open edges without moving one already laid", () => {
    // From a free edge along the top row: the edge beside the first domino
    // laid is passed over.
    const swept = drive(fresh, [
      [LEFT_BUTTON, e(0, 1)],
      [LEFT_DRAG, e(1, 2)],
      [LEFT_DRAG, e(2, 3)],
      [LEFT_RELEASE, e(2, 3)],
    ]);
    expect(placed(swept)).toEqual([
      [e(0, 1), DOMINO],
      [e(2, 3), DOMINO],
    ]);
  });

  it("is drawn over both squares, its numbers in the light ink", () => {
    const game = fillGame("matching", matching);
    const { desc } = dealFill(
      matching,
      matching.deal,
      { w: 4, h: 3, sizes: { n: 2 }, diff: matching.TIER.easy },
      randomNew("drawn"),
    );
    const { COL_NUMBER_LIGHT, edgeByValue } = fillSlots(matching.play, true);
    const ink = edgeByValue.get(DOMINO)?.slot[0];
    const drawn = (moves: Edit[]) =>
      renderScenario({ game, id: `2:${desc}`, moves }).recording.ops;
    const pieces = (ops: readonly DrawOp[]) =>
      ops.filter((o) => o.op === "polygon" && o.fill === ink);
    /** The squares whose number is drawn in an ink for a dark ground, by the
     * red badge's where it is broken too. */
    const light = (ops: readonly DrawOp[]) =>
      ops
        .flatMap((o) => (o.op === "text" ? [o] : []))
        .flatMap((o, square) =>
          o.color === COL_NUMBER_LIGHT || o.color === COL_ERRTEXT ? [square] : [],
        );
    const after = drawn([{ set: [e(1, 2), DOMINO] }]);
    // No number stands on a disc: no line runs in to one.
    expect(drawn([]).filter((o) => o.op === "circle")).toEqual([]);
    expect(pieces(drawn([]))).toHaveLength(0);
    expect(pieces(after)).toHaveLength(2);
    expect(light(drawn([]))).toEqual([]);
    expect(light(after)).toEqual([1, 2]);
  });

  it("is ringed by a hint round both its squares", () => {
    const game = fillGame("matching", matching);
    const { desc } = dealFill(
      matching,
      matching.deal,
      { w: 4, h: 3, sizes: { n: 2 }, diff: matching.TIER.easy },
      randomNew("ringed"),
    );
    const { recording } = renderScenario({ game, id: `2:${desc}`, showHint: true });
    expectPieceRing(recording.ops);
  });

  it("lights each domino whole on the win flash", () => {
    const game = fillGame("matching", matching);
    const p = { w: 4, h: 3, sizes: { n: 2 }, diff: matching.TIER.easy };
    const { desc } = dealFill(matching, matching.deal, p, randomNew("flashed"));
    const start = game.newState(p, desc);
    const solved = game.solve?.(start, start);
    if (!solved?.ok) throw new Error("the deal has no answer");
    const state = game.executeMove(start, solved.move);
    const run = winFlashRun(
      (flash) => {
        const dr = new RecordingDrawing(game.colors(BACKGROUND));
        game.redraw(dr, preferredDrawState(game, state), {
          prev: null,
          state,
          dir: 1,
          ui: game.newUi(state),
          animTime: 0,
          flash,
        });
        return dr.ops;
      },
      // Each half of a domino is a polygon, told apart by where it lies.
      (ops) =>
        ops.flatMap((o) =>
          o.op === "polygon" && (o.fill === COL_FLASH || o.fill === COL_FLASH_LEAD)
            ? [JSON.stringify(o.points)]
            : [],
        ),
    );
    expect(new Set(run.frames.flat()).size, "every half lights").toBe(p.w * p.h);
    expect(run.frames.filter((f) => f.length % 2 !== 0)).toEqual([]);
  });

  it("is hinted, each step's presses making the step", () => {
    const game = fillGame("matching", matching);
    const p = { w: 11, h: 10, sizes: { n: 9 }, diff: matching.TIER.normal };
    for (const seed of ["a", "b"]) {
      const { desc } = dealFill(matching, matching.deal, p, randomNew(seed));
      const midend = new Midend(game);
      expect(midend.newGameFromId(`${game.encodeParams(p, true)}:${desc}`)).toBeFalsy();
      midend.size({ w: 400, h: 400 });
      for (let step = 0; step < 80 && !midend.hint(); step++)
        expect(midend.executeHint(), `${seed} step ${step}`).toBeFalsy();
    }
  });

  it("is hinted without asking for a cross the board reads already", () => {
    const { board } = dealt(3, matching.TIER.easy, "hint");
    const game = fillGame("matching", matching);
    const space = paramSpaceOf(matching, { w: 5, h: 4 });
    let b = board;
    let asked = 0;
    for (let i = 0; i < 60; i++) {
      const got = game.hint?.plan(b, undefined, newFillUi());
      if (got?.ok !== true) break;
      for (const step of got.steps) {
        const set = step.move !== undefined && "set" in step.move ? step.move.set : [];
        const read = ruledValues(matching, b);
        for (let k = 0; k < (set?.length ?? 0); k += 2) {
          expect(read[(set as number[])[k]], `step ${asked}`).toBe(0);
          asked++;
        }
        b = game.executeMove(b, step.move as never);
        // What it asked for is there once it is made: no cross that its own
        // domino cleared.
        for (let k = 0; k < (set?.length ?? 0); k += 2)
          expect(b.values[(set as number[])[k]], `step ${asked}`).not.toBe(0);
      }
    }
    expect(asked).toBeGreaterThan(0);
    expect(space.edges.filter((x) => b.values[x] === DOMINO)).toHaveLength(
      space.cells.length / 2,
    );
  });
});

describe("the numbers the player picks, two at once", () => {
  const p = { w: 4, h: 3, sizes: { n: 2 }, diff: matching.TIER.easy };
  const desc = "000111021222";
  const game = fillGame("matching", matching);
  const board = game.newState(p, desc);
  const ds = game.newDrawState(board, 32);
  const border = (game.computeSize(p, 32).w - p.w * 32) / 2;
  const key = (d: number) => `${d}`.charCodeAt(0);
  const press = (
    ui: ReturnType<typeof newFillUi>,
    button: number,
    at = { x: 0, y: 0 },
  ) => game.interpretMove(board, ui, ds, at, button);

  it("picks by a digit some square shows, and drops by it again", () => {
    const ui = game.newUi(board);
    expect(press(ui, key(5))).toBeNull();
    press(ui, key(0));
    press(ui, key(2));
    expect(picksUi.of(ui).held).toEqual([0, 2]);
    // With both picks held, a third number picks nothing.
    press(ui, key(1));
    expect(picksUi.of(ui).held).toEqual([0, 2]);
    press(ui, key(0));
    expect(picksUi.of(ui).held).toEqual([null, 2]);
    press(ui, key(1));
    expect(picksUi.of(ui).held).toEqual([1, 2]);
  });

  it("picks by a right press on a square's middle, and leaves an edge its verb", () => {
    const ui = game.newUi(board);
    // Square 3 holds a 1.
    const x = border + 3.5 * 32;
    const y = border + 16;
    expect(press(ui, RIGHT_BUTTON, { x, y })).toBe(UI_UPDATE);
    expect(picksUi.of(ui).held).toEqual([1, null]);
    expect(press(ui, RIGHT_BUTTON, { x: x - 12, y })).toMatchObject({
      set: [expect.any(Number), NONE],
    });
  });

  it("draws each pick's number in a color of its own", () => {
    const { desc: unique } = dealFill(matching, matching.deal, p, randomNew("inks"));
    const inks = (presses: number[]) =>
      renderScenario({ game, id: `2:${unique}`, presses }).recording.ops.flatMap((o) =>
        o.op === "text" ? [`${o.text}:${o.color}`] : [],
      );
    const plain = new Set(inks([]));
    const picked = new Set(inks([key(0), key(1)]));
    expect(plain.size).toBe(3);
    expect(picked.size).toBe(3);
    // The 2s alone keep the ink they had.
    expect([...picked].filter((t) => plain.has(t)).map((t) => t[0])).toEqual(["2"]);
  });

  it("drops the picks when the board is solved", () => {
    const { board: open } = dealt(3, matching.TIER.easy, "picked");
    const ui = game.newUi(open);
    picksUi.of(ui).held = [1, null];
    const answer = game.solve?.(open, open);
    if (answer?.ok !== true) throw new Error("the board has no answer");
    game.changedState?.(ui, open, game.executeMove(open, answer.move));
    expect(picksUi.of(ui).held).toEqual([null, null]);
  });
});

describe("the panel of every set the deal deals", () => {
  // Order 2 on a 4 by 3 board, its rows 0001, 1102, 1222: a 0 and a 1 lie
  // side by side at squares 0 and 4, 1 and 5, 2 and 3, and 5 and 6.
  const p = { w: 4, h: 3, sizes: { n: 2 }, diff: matching.TIER.easy };
  const desc = "000111021222";
  const game = fillGame("matching", matching);
  const board = game.newState(p, desc);
  const sp = paramSpaceOf(matching, p);
  const aid = game.reference;
  if (aid === undefined) throw new Error("no panel");
  const e = (a: number, b: number) => sp.edgeOf(a, b);
  const items = (b: typeof board) =>
    aid.model(b, game.newUi(b)).sections.flatMap((s) => s.items);
  const statuses = (b: typeof board) =>
    Object.fromEntries(items(b).map((i) => [i.key, i.status]));

  it("lists each set once, by its higher number and then its lower", () => {
    expect(aid.title).toBe("Dominoes");
    expect(items(board).map((i) => i.key)).toEqual([
      "0-0",
      "0-1",
      "1-1",
      "0-2",
      "1-2",
      "2-2",
    ]);
    expect(items(board)[1]).toMatchObject({ label: "Domino 0–1", pips: [0, 1] });
  });

  it("marks a set placed where one domino holds it, in conflict where two do", () => {
    // Squares 0 and 1 show two 0s, and so do 1 and 2.
    const one = game.executeMove(board, { set: [e(0, 1), DOMINO] });
    expect(statuses(one)).toMatchObject({ "0-0": "placed", "0-1": "outstanding" });
    const two = game.executeMove(one, { set: [e(2, 6), DOMINO] });
    expect(statuses(two)["0-0"]).toBe("conflict");
    const twice = game.executeMove(board, {
      set: [e(0, 4), DOMINO, e(2, 3), DOMINO],
    });
    expect(statuses(twice)["0-1"]).toBe("conflict");
    // A cross is no domino.
    const crossed = game.executeMove(board, { set: [e(0, 1), NONE] });
    expect(statuses(crossed)["0-0"]).toBe("outstanding");
  });

  it("lights every pair of squares holding the set picked, until a press on the board", () => {
    const ui = game.newUi(board);
    const ds = game.newDrawState(board, 32);
    expect(aid.select?.(board, ui, "3-3")).toBeNull();
    expect(aid.select?.(board, ui, "0-1")).toBe(UI_UPDATE);
    expect(aid.model(board, ui).selected).toBe("0-1");
    expect(aid.select?.(board, ui, "0-1")).toBeNull();
    // A press off every square and edge does nothing else, and still puts
    // the light out and repaints.
    expect(game.interpretMove(board, ui, ds, { x: 0, y: 0 }, LEFT_BUTTON)).toBe(
      UI_UPDATE,
    );
    expect(ui.spotItem).toBeNull();
  });

  it("lights the squares of the set's pairs, and no other", () => {
    expect(
      squaresOfSet(matching, board, "number", "0-1").sort((a, b) => a - b),
    ).toEqual([0, 1, 2, 3, 4, 5, 5, 6]);
    const { desc: unique } = dealFill(matching, matching.deal, p, randomNew("lit"));
    const dealtBoard = game.newState(p, unique);
    const { COL_HIGHLIGHT } = fillPalette(matching.play, {
      numbered: true,
      walled: false,
      onEdges: true,
    });
    const washed = (key: string | null) =>
      renderScenario({
        game,
        id: `2:${unique}`,
        ...(key === null ? {} : { selectReference: key }),
      }).recording.ops.filter((o) => o.op === "rect" && o.color === COL_HIGHLIGHT)
        .length;
    expect(washed(null)).toBe(0);
    expect(washed("0-1")).toBe(
      new Set(squaresOfSet(matching, dealtBoard, "number", "0-1")).size,
    );
  });

  it("drops the light when the board is solved", () => {
    const { board: open } = dealt(3, matching.TIER.easy, "lit");
    const ui = game.newUi(open);
    ui.spotItem = "0-1";
    const answer = game.solve?.(open, open);
    if (answer?.ok !== true) throw new Error("the board has no answer");
    game.changedState?.(ui, open, game.executeMove(open, answer.move));
    expect(ui.spotItem).toBeNull();
  });
});

describe("a number written in the ID, bracketed from 10 up", () => {
  const p = { w: 13, h: 12, sizes: { n: 11 }, diff: matching.TIER.easy };
  const game = fillGame("matching", matching);
  const { desc } = dealFill(matching, matching.deal, p, randomNew("wide"));
  const sp = paramSpaceOf(matching, p);
  const read = (d: string) =>
    decodeDesc(matching.deal, sp, matching.clueMax, d, { sizes: { n: 11 } });

  it("writes each number in decimal, one of two digits in brackets", () => {
    expect(desc).toMatch(/^(\d|\[1[01]\])+$/);
    const got = read(desc);
    expect(got.ok).toBe(true);
    // Each of 0 to 11 is on 13 squares.
    expect(desc.match(/\[11\]/g)).toHaveLength(13);
    expect((game.newState(p, desc).dealt as matching.Dealt).number.v).toContain(11);
  });

  it("refuses a bracket round a number under 10, past the most, or unclosed", () => {
    const rest = desc.replace(/^(\d|\[\d+\])/, "");
    for (const first of ["[9]", "[12]", "[10", "a"])
      expect(read(first + rest).ok, first).toBe(false);
    expect(read(`[10]${rest}`).ok).toBe(true);
  });
});

describe("the pieces left", () => {
  const game = fillGame("matching", matching);
  const { board, aux } = dealt(3, matching.TIER.easy, "matching-left");
  const answer = Array.from(aux, Number);
  const said = (values: readonly number[]) => {
    const b = { ...board, values: Int16Array.from(values) };
    return statusAt(game, b, game.newUi(b));
  };
  const alone = (v: number) => answer.map((_, e) => (e === answer.indexOf(v) ? 1 : 0));

  it("goes down for a piece placed, right or wrong", () => {
    expect(said(answer.map(() => 0))).toBe("Dominoes left: 10");
    expect(said(alone(1))).toBe("Dominoes left: 9");
    expect(said(alone(2))).toBe("Dominoes left: 9");
  });

  it("is gone from a solved board, whatever its count says", () => {
    expect(said(answer)).toBe("");
    const never = fillGame("matching", { ...matching, piecesLeft: () => 3 });
    const b = { ...board, values: Int16Array.from(answer) };
    expect(statusAt(never, b, never.newUi(b))).toBe("");
  });
});
