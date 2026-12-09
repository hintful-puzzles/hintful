/**
 * The planner `clears`, on the `falling` fixture: its removal against the
 * compiled move, its line, its rival judging and its facts, held to what Same
 * Game's hand-written hint says of the same boards.
 */

import { describe, expect, it } from "vitest";
import { hint as handWritten } from "../../games/samegame/hint.ts";
import { executeMove as handMade } from "../../games/samegame/index.ts";
import { menu, newDesc, newState } from "../../games/samegame/state.ts";
import * as falling from "../../generated/engine/testing/fixtures/falling/falling.compiled.ts";
import { markKeys } from "../contract/hint-words.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { bindingDefects } from "../testing/hint-binding.ts";
import type { PositionState } from "./board.ts";
import { clearer, groupsOf, namesCellFirst, removal } from "./clears.ts";
import { positionGame } from "./game.ts";

const game = positionGame("falling", falling);
type State = PositionState<falling.Position, falling.Dealt>;
const SEEDS = 3;
const boards = game.menu?.boards ?? [];
const paramsOf = (p: { w: number; h: number; ncols: number }) =>
  game.decodeParams(`${p.w}x${p.h}c${p.ncols}`);
const spaceOf = (s: State) => describedSpace(falling.units, s.board.w, s.board.h);
const rulesOf = (s: State) => falling.rules(spaceOf(s), s.board.dealt, []);

describe("the removal the planner plays", () => {
  it("leaves the board the compiled move does, for every group of a dealt board", () => {
    let seen = 0;
    for (const p of boards)
      for (let n = 0; n < SEEDS; n++) {
        const s = game.newState(p, game.newDesc(p, randomNew(`removal-${n}`)).desc);
        const sp = spaceOf(s);
        for (const g of groupsOf(s.position.tile, sp.adj4)) {
          const compiled = rulesOf(s).play(s.position, { move: "remove", s: g[0] });
          expect([...removal(s.position.tile, sp.w, sp.h, g)]).toEqual([
            ...compiled.tile,
          ]);
          seen++;
        }
      }
    expect(seen).toBeGreaterThan(boards.length * SEEDS * 10);
  });

  it("falls and closes up to the left, and says where each square went", () => {
    // 1 2 1      1 1 .
    // 1 2 1  ->  1 1 .   taking the 2s closes the gap between the 1s.
    const moved = new Int32Array(6);
    const after = removal([1, 2, 1, 1, 2, 1], 3, 2, [1, 4], moved);
    expect([...after]).toEqual([1, 1, 0, 1, 1, 0]);
    expect([...moved]).toEqual([0, -1, 1, 3, -1, 4]);
  });
});

describe("the traps a rival may spring", () => {
  it("lead with a claim that names a cell, which the player can be shown", () => {
    const traps = [{ victim: null }, { victim: 4 }, { victim: null }, { victim: 9 }];
    expect(traps.sort(namesCellFirst).map((t) => t.victim)).toEqual([4, 9, null, null]);
  });
});

describe("a planner that clears, on `falling`", () => {
  it("is asked again after each removal and clears every board it is dealt", () => {
    let said = 0;
    for (const p of boards)
      for (let n = 0; n < SEEDS; n++) {
        const start = game.newState(p, game.newDesc(p, randomNew(`clears-${n}`)).desc);
        let s = start;
        while (game.status(s) === "ongoing") {
          const plan = game.hint.plan(s);
          if (!plan.ok) throw new Error(String(plan.error));
          const [step] = plan.steps;
          expect(bindingDefects(game, s, game.newUi(s), step)).toEqual([]);
          said++;
          s = game.executeMove(s, step.move);
        }
        expect(game.status(s)).toBe("solved");
        const solved = game.solve(start, start);
        if (!solved.ok) throw new Error(String(solved.error));
        expect(game.status(game.executeMove(start, solved.move))).toBe("solved");
      }
    expect(said).toBeGreaterThan(boards.length * SEEDS);
  });

  it("says what Same Game's hand-written hint says, step by step", () => {
    // The whole game on the small boards, where the last rungs fire, and the
    // first steps of the large ones, where a search is dear.
    const rungs = new Set<string>();
    let compared = 0;
    for (const p of menu.boards)
      for (let n = 0; n < SEEDS; n++) {
        const old = newDesc(p, randomNew(`same-${p.w}x${p.h}-${n}`));
        let s = newState(p, old.desc);
        let born: State = game.newState(paramsOf(p), old.desc);
        const most = p.w * p.h <= 50 ? Number.POSITIVE_INFINITY : 4;
        for (let made = 0; made < most && game.status(born) === "ongoing"; made++) {
          const a = handWritten(s);
          const b = game.hint.plan(born);
          if (!a.ok || !b.ok) throw new Error("a hint refused a board it was dealt");
          const [x] = a.steps;
          const [y] = b.steps;
          expect(y.move).toEqual({
            move: "remove",
            s: (x.move as { tiles: number[] }).tiles[0],
          });
          expect(y.rung).toBe(x.rung);
          expect(y.explanation).toBe(x.explanation);
          expect(markKeys(y.words?.refs ?? [])).toEqual(markKeys(x.words?.refs ?? []));
          rungs.add(String(x.rung));
          compared++;
          s = handMade(s, x.move);
          born = game.executeMove(born, y.move);
        }
      }
    expect(compared).toBeGreaterThan(menu.boards.length * SEEDS);
    // The rungs these boards reach; the rarer ones are pinned on Same Game's
    // own positions once it is flipped.
    expect([...rungs].sort()).toEqual([
      "anyGroup",
      "joins",
      "last",
      "lastOfColor",
      "none",
      "onlyThese",
    ]);
  });

  it("throws where the compiled move leaves another board than the removal planned", () => {
    const s = game.newState(
      game.decodeParams("5x5c3"),
      game.newDesc(game.decodeParams("5x5c3"), randomNew("agrees")).desc,
    );
    const sp = spaceOf(s);
    const [g] = groupsOf(s.position.tile, sp.adj4);
    const there = clearer(
      falling.planner,
      rulesOf(s),
      sp,
      () => [],
      falling.deadEnds,
      s.position,
    );
    const values = Int32Array.from(s.position.tile);
    expect(() => there.agrees(values, g, (p) => p)).toThrow("takes other squares");
    expect(() =>
      there.agrees(values, g, (p) => rulesOf(s).play(p, { move: "remove", s: g[0] })),
    ).not.toThrow();
  });

  it("refuses a board nothing clears", () => {
    // The last 2 can never go: one of its color is a board lost.
    const s = game.newState(game.decodeParams("2x2c3"), "1,1,2,3");
    expect(game.hint.plan(s).ok).toBe(false);
  });
});
