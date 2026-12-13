/**
 * A board of lines with sides dealt as givens and two ways off it
 * (`play.lifted`, `play.lines.exits`, a line number's `ends`), on the `laying`
 * fixture: how its ID is read, what the givens fix, how an exit counts, and
 * how a given square is drawn.
 */

import { describe, expect, it } from "vitest";
import * as laying from "../../generated/engine/testing/fixtures/laying/laying.compiled.ts";
import { loadVerdict } from "../contract/desc-error.ts";
import { LEFT_BUTTON } from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { paramSpaceOf, ruledValues } from "./board.ts";
import { encodeDesc } from "./desc.ts";
import { applyEdit } from "./edit.ts";
import { fillGame } from "./game.ts";
import { fillSlots } from "./render/palette.ts";

const TS = 32;
const LINE = 1;
const CROSS = 2;

const game = fillGame("laying", laying);
const params = { w: 3, h: 3, diff: 0 };
const sp = paramSpaceOf(laying, params);
/** A track in from the left of the middle row, along it, and down out of the
 * bottom right square, whose middle square is dealt running left and right
 * (`5`). The columns' counts come first, then the rows', an `S` on each line
 * the track leaves by. */
const DESC = "d5d,1,1,S2,0,S3,1";
const fresh = () => game.newState(params, DESC);
const edge = (a: number, b: number) => sp.edgeOf(a, b);
const ds = game.newDrawState(fresh(), TS);

/** The pixel midway between squares `a` and `b`. */
const between = (a: number, b: number) => {
  const x = (a % 3) + (b % 3) + 1;
  const y = Math.floor(a / 3) + Math.floor(b / 3) + 1;
  const p = game.targetVerbs?.geometry.pointAt(
    fresh(),
    ds,
    { x, y },
    game.newUi(fresh()),
  );
  if (p === undefined) throw new Error("laying: no geometry");
  return p;
};
const press = (a: number, b: number, board = fresh()) => {
  const ui = game.newUi(board);
  return game.interpretMove(board, ui, ds, between(a, b), LEFT_BUTTON);
};

describe("a fill board of lines with sides dealt and ways off it", () => {
  it("reads its ID's sides and exits, and writes them back", () => {
    const board = fresh();
    expect(laying.play.lifted).toBe("sides");
    expect([board.dealt.sides.at[0], board.dealt.sides.v[0]]).toEqual([4, 5]);
    expect([...board.dealt.end.at]).toEqual([3, 8]);
    expect([...board.dealt.end.v]).toEqual([3, 2]);
    expect(game.textFormat?.(board)).toContain("|");
    expect(loadVerdict(game, params, DESC)).toBeNull();
    expect(encodeDesc(laying, laying.deal, sp, board.dealt)).toBe(DESC);
  });

  // Left and down are 12, `C`: the sides past 9 are letters.
  it("writes sides past nine as a letter", () => {
    const desc = "dCd,1,1,S2,0,S3,1";
    const { dealt } = game.newState(params, desc);
    expect([...dealt.sides.v]).toEqual([12]);
    expect(encodeDesc(laying, laying.deal, sp, dealt)).toBe(desc);
  });

  it("refuses an ID whose sides or exits no track fits", () => {
    const refused = (desc: string) => loadVerdict(game, params, desc);
    // Sides not two, and one past the alphabet's sides.
    expect(refused("d7d,1,1,S2,0,S3,1")).not.toBeNull();
    expect(refused("dDd,1,1,S2,0,S3,1")).not.toBeNull();
    // One way off the board, and a count no track meets.
    expect(refused("d5d,1,1,2,0,S3,1")).not.toBeNull();
    expect(refused("d5d,1,1,S2,1,S3,1")).not.toBeNull();
  });

  it("fixes a given square's sides, the line and the blank alike", () => {
    const board = fresh();
    const sides = [edge(3, 4), edge(4, 5), edge(1, 4), edge(4, 7)];
    expect(sides.map((e) => board.values[e])).toEqual([LINE, LINE, CROSS, CROSS]);
    expect(sides.map((e) => board.fixed[e])).toEqual([1, 1, 1, 1]);
    expect(press(4, 5)).toBeNull();
    // A side of no given square is the player's.
    expect(press(5, 8)).toEqual({ set: [edge(5, 8), LINE] });
  });

  it("counts an exit as one of a square's two lines", () => {
    // Square 3 holds its given line and its way off the board.
    expect(ruledValues(laying, fresh())[edge(0, 3)]).toBe(CROSS);
    expect(press(0, 3)).toBeNull();
    expect(press(3, 6)).toBeNull();
  });

  it("is solved by the track from one way off to the other", () => {
    const drawn = applyEdit(laying, fresh(), { set: [edge(5, 8), LINE] });
    expect(game.status(fresh())).toBe("ongoing");
    expect(game.status(drawn)).toBe("solved");
    const got = game.solve?.(fresh(), fresh());
    if (got === undefined || !got.ok) throw new Error("laying: no solve");
    expect(game.status(game.executeMove(fresh(), got.move))).toBe("solved");
  });

  it("is solved by the hint's steps", () => {
    let board = fresh();
    while (game.status(board) !== "solved") {
      const got = game.hint.plan(board);
      if (!got.ok) throw new Error(got.error);
      board = game.executeMove(board, got.steps[0].move);
    }
    expect(board.values[edge(5, 8)]).toBe(LINE);
  });

  // The deal samples a loop, so it reads each square's exits with none dealt.
  it("deals a board whose numbers count the squares of a loop", () => {
    const size = { w: 4, h: 4, diff: 0 };
    const { desc } = game.newDesc(size, randomNew("laying"));
    expect(loadVerdict(game, size, desc)).toBeNull();
    expect([...game.newState(size, desc).dealt.end.at]).toEqual([]);
  });

  it("draws a given square lifted", () => {
    const given = fillSlots(laying.play, true).COL_GIVEN;
    const { recording } = renderScenario({ game, id: `3x3:${DESC}` });
    const lifted = recording.ops.filter((o) => o.op === "rect" && o.color === given);
    expect(lifted.length).toBeGreaterThan(0);
  });
});
