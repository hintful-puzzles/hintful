/**
 * A group the walls close off read as one region (`play.closed`), on the
 * `fencing` fixture, whose regions hold three squares: the live errors read
 * its open edges as none, it is shaded finished where its own rules hold,
 * the status line states what `play.status` says, a ladder that has placed
 * every wall has finished, and a number stands on the given surface.
 */

import { describe, expect, it } from "vitest";
import * as fencing from "../../generated/engine/testing/fixtures/fencing/fencing.compiled.ts";
import * as palisade from "../../generated/games/palisade/palisade.compiled.ts";
import { game as palisadeGame } from "../../generated/games/palisade/palisade.game.ts";
import { REGION_DONE } from "../color/palette.ts";
import { descValue } from "../contract/desc-error.ts";
import { randomNew } from "../random/index.ts";
import { liveErrors } from "../render/live-errors.ts";
import { regionsHeld, wallGroups } from "../solve/described-rules.ts";
import { ladderTechniques, runLadder } from "../solve/ladder-runtime.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import { rulesOf } from "./answer.ts";
import {
  decidedValues,
  type FillBoard,
  newBoard,
  paramSpaceOf,
  ruledValues,
} from "./board.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";
import { finishedOf } from "./render/layers/finished.ts";
import { COL_CELL, fillSlots } from "./render/palette.ts";
import { searchBoard } from "./search.ts";
import { capsOf, marksOf, solveBoard } from "./solving.ts";

const WALL = 1;
const NONE = 2;
const sp = paramSpaceOf(fencing, { w: 3, h: 4 });

/**
 * A 3 by 4 board, squares 0 to 2 its first row, whose clues `desc` deals,
 * with a wall between each pair of squares `walls` lists and none between
 * each pair `nones` lists.
 */
function board(
  desc: string,
  walls: readonly (readonly [number, number])[],
  nones: readonly (readonly [number, number])[] = [],
): FillBoard {
  const dealt = descValue(
    decodeDesc<fencing.Dealt>(fencing.deal, sp, fencing.clueMax, desc),
  ).clues;
  const b = newBoard(fencing, 3, 4, dealt);
  const values = b.values.slice();
  for (const [a, c] of walls) values[sp.edgeOf(a, c)] = WALL;
  for (const [a, c] of nones) values[sp.edgeOf(a, c)] = NONE;
  return { ...b, values };
}

/** The walls closing off the second row, squares 3 to 5. */
const ROW_ONE = [
  [0, 3],
  [1, 4],
  [2, 5],
  [3, 6],
  [4, 7],
  [5, 8],
] as const;

/** The middle square's 2 or 3; the board's other squares show nothing. */
const middle = (n: number): string => `d${n}g`;

const brokenNumbers = (b: FillBoard): number[] => [
  ...(liveErrors(rulesOf(fencing), b).clues.get("number") ?? []),
];

const finishedCells = (b: FillBoard): number[] =>
  [...(finishedOf(fencing, b) ?? [])].flatMap((x, c) => (x === 1 ? [c] : []));

describe("a group the walls close off, read as one region", () => {
  it("names each group by its least square, its squares in reading order", () => {
    const { of, cells } = wallGroups(board(middle(2), ROW_ONE).values, sp, WALL);
    expect([...of]).toEqual([0, 0, 0, 3, 3, 3, 6, 6, 6, 6, 6, 6]);
    expect(cells.get(3)).toEqual([3, 4, 5]);
    expect(cells.get(6)).toEqual([6, 7, 8, 9, 10, 11]);
  });

  it("holds none on the open edges of a group it says is one region, and of no other", () => {
    const { values } = board(middle(2), ROW_ONE);
    const held = regionsHeld(values.slice(), sp, (G) => G.length <= 3, WALL, NONE);
    for (const [a, c] of [
      [3, 4],
      [4, 5],
      [0, 1],
    ] as const)
      expect(held[sp.edgeOf(a, c)]).toBe(NONE);
    // The six squares below the row are no one region of three.
    expect(held[sp.edgeOf(6, 7)]).toBe(0);
    expect(held[sp.edgeOf(3, 4)]).toBe(NONE);
    expect(ruledValues(fencing, board(middle(2), ROW_ONE))).toEqual(held);
  });

  it("finds a number broken that only the group's open edges inside could meet", () => {
    // The middle square has two walls, top and bottom, and its sides are
    // inside the row: open, they could still be walls.
    expect(brokenNumbers(board(middle(3), ROW_ONE))).toEqual([0]);
    expect(brokenNumbers(board(middle(2), ROW_ONE))).toEqual([]);
    const { oneRegion: _, ...unread } = fencing;
    expect([
      ...(liveErrors(rulesOf(unread), board(middle(3), ROW_ONE)).clues.get("number") ??
        []),
    ]).toEqual([]);
  });

  it("shades a closed region finished, its number met, and no group larger", () => {
    expect(finishedCells(board(middle(2), ROW_ONE))).toEqual([0, 1, 2, 3, 4, 5]);
    expect(finishedCells(board(middle(3), ROW_ONE))).toEqual([0, 1, 2]);
    expect(finishedOf(fencing, board(middle(2), []))?.every((x) => x === 0)).toBe(true);
  });

  it("does not shade a group too small, nor take the shade from its neighbor", () => {
    // Square 6 walled off alone, its walls the row's above it.
    const b = board(middle(2), [...ROW_ONE, [6, 7], [6, 9]]);
    expect(liveErrors(rulesOf(fencing), b).at.some((x) => x !== 0)).toBe(true);
    expect(finishedCells(b)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("does not shade a region with a wall inside it", () => {
    const b = board(middle(2), [...ROW_ONE, [3, 4]], [[4, 5]]);
    expect(finishedCells(b)).toEqual([0, 1, 2]);
  });

  it("draws a finished region's surface in a slot of its own", () => {
    const game = fillGame("fencing", fencing);
    const slot = game.colors([1, 1, 1]).indexOf(REGION_DONE);
    const { desc } = dealFill(
      fencing,
      fencing.deal,
      { w: 3, h: 4, diff: fencing.TIER.easy },
      randomNew("closing-draw"),
    );
    const id = `3x4:${desc}`;
    const start = game.newState({ ...game.defaultParams(), w: 3, h: 4 }, desc);
    const answer = solveBoard(fencing, start, fencing.TIER.easy).values;
    // The walls round the region of the first square, as the answer has them.
    const region = wallGroups(answer, sp, WALL).cells.get(0) ?? [];
    const round = sp.edges.filter(
      (e) =>
        answer[e] === WALL &&
        (region.includes(sp.edgeEnds[2 * e]) ||
          region.includes(sp.edgeEnds[2 * e + 1])),
    );
    const shaded = (set: number[]) => {
      const ops = renderScenario({ game, id, moves: [{ set }] }).recording.ops;
      return ops.filter((o) => o.op === "rect" && o.color === slot).length;
    };
    const walled = round.flatMap((e) => [e, WALL]);
    expect(slot).toBeGreaterThan(0);
    expect(region).toHaveLength(3);
    expect(shaded(walled)).toBeGreaterThanOrEqual(3);
    // A wall inside the region leaves no part of it finished.
    const inside = sp.edges.filter(
      (e) =>
        region.includes(sp.edgeEnds[2 * e]) && region.includes(sp.edgeEnds[2 * e + 1]),
    );
    const split = [...walled, inside[0], WALL];
    expect(shaded(split)).toBe(shaded(walled) - 3);
  });
});

describe("the status line a description states", () => {
  it("says the board's sizes where it names them, before the clues left", () => {
    const line = (play: typeof fencing.play & { status?: string }) => {
      const game = fillGame("fencing", { ...fencing, play });
      const b = game.newState({ ...game.defaultParams(), w: 3, h: 4 }, middle(2));
      return statusAt(game, b, game.newUi(b)) ?? "";
    };
    expect(line({ ...fencing.play, status: "Board {w} by {h}" })).toBe(
      `Board 3 by 4   ${line(fencing.play)}`,
    );
    expect(line(fencing.play)).toMatch(/^Clues left: 1$/);
  });
});

describe("a number on a board of walls", () => {
  const game = fillGame("fencing", fencing);
  const { desc } = dealFill(
    fencing,
    fencing.deal,
    { w: 3, h: 4, diff: fencing.TIER.easy },
    randomNew("closing-given"),
  );
  const shown = (
    game.newState({ ...game.defaultParams(), w: 3, h: 4 }, desc).dealt as fencing.Dealt
  ).number.at.length;
  const ops = renderScenario({ game, id: `3x4:${desc}` }).recording.ops;

  it("sits on the given's surface, its square's own and no other's", () => {
    const given = fillSlots(fencing.play, true).COL_GIVEN;
    expect(shown).toBeGreaterThan(0);
    expect(ops.filter((o) => o.op === "rect" && o.color === given)).toHaveLength(shown);
  });

  it("stands on no disc, which marks an island lines run in to", () => {
    expect(ops.filter((o) => o.op === "circle" && o.fill === COL_CELL)).toEqual([]);
  });
});

describe("a ladder that has placed every wall", () => {
  // Easy boards the hand-written Palisade dealt, on which its ladder places
  // every wall, each edge inside a region given once the walls close it off.
  const finished = ["5x5n5de:d2b3d2c3a1b1", "5x5n5de:b12a12a3i1c333"];

  it("has finished, the edges inside the regions given by the walls", () => {
    for (const id of finished) {
      const [params, desc] = id.split(":") as [string, string];
      const b = palisadeGame.newState(palisadeGame.decodeParams(params), desc);
      const { marks, entries } = marksOf(palisade, b);
      runLadder(marks, ladderTechniques(marks, entries, capsOf(palisade, 0), {}));
      expect(marks.grid.includes(0), id).toBe(false);
      const got = solveBoard(palisade, b, palisade.TIER.easy);
      expect(got.verdict, id).toBe("solved");
      expect(got.values.includes(0), id).toBe(false);
      expect(decidedValues(palisade, b, marks.grid)).toEqual(got.values);
    }
  });

  it("has not, where a group of open edges is more than one region", () => {
    const b = board(middle(2), ROW_ONE);
    expect(decidedValues(fencing, b, b.values)).toBeNull();
    const rows = [...ROW_ONE, [6, 9], [7, 10], [8, 11]] as const;
    const done = board(middle(2), rows);
    expect(decidedValues(fencing, done, done.values)?.includes(0)).toBe(false);
  });
});

describe("the search beneath the ladder", () => {
  it("stops a position whose rules already break, as the old search did", () => {
    // An Unreasonable 8x10 board of the hand-written Palisade's, which the
    // search proved in its 2,000 positions only where it read a group past
    // its size, or a wall inside one, as a dead end at once.
    const id = "8x10n8du:c1a23b2a11d2232b1b1f1b1h2d12d2e0b0h3";
    const [params, desc] = id.split(":") as [string, string];
    const b = palisadeGame.newState(palisadeGame.decodeParams(params), desc);
    expect(searchBoard(palisade, b).kind).toBe("one");
  });
});
