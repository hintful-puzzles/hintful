/**
 * A whole game of held pieces, on the `hauling` fixture: its carved deal, its
 * ID, its hint's plan and what each journey is said to be for, and its Solve.
 */

import { describe, expect, it } from "vitest";
import * as hauling from "../../../generated/engine/testing/fixtures/hauling/hauling.compiled.ts";
import { SEARCH_OUT_OF_REACH } from "../../contract/hint-refusal.ts";
import { NO_SOLUTION, NO_SOLUTION_FROM_HERE } from "../../contract/solve-failure.ts";
import { randomNew } from "../../random/index.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import { seeded } from "../../testing/dealt.ts";
import { bindingDefects } from "../../testing/hint-binding.ts";
import { byRules } from "../../testing/journey-rules.ts";
import type { PositionState } from "../board.ts";
import { positionGame } from "../game.ts";
import type { Journey } from "../journey.ts";
import { journeyChain } from "./journeys.ts";

const game = positionGame("hauling", hauling);
type State = PositionState<hauling.Position, hauling.Dealt>;

const load = (params: string, desc: string): State =>
  game.newState(game.decodeParams(params), desc);

const fewestByRules = (s: State): number | null => {
  const sp = describedSpace(hauling.units, s.board.w, s.board.h);
  const rules = hauling.rules(sp, {}, []);
  return byRules(hauling.play.gesture, 1, rules, sp, s.position).fewest;
};

const planOf = (s: State, on = game) => {
  const plan = on.hint.plan(s);
  if (!plan.ok) throw new Error(String(plan.error));
  return plan.steps;
};

describe("a carved board", () => {
  const deal = (params: string, seed: string) => {
    const p = game.decodeParams(params);
    const { desc } = game.newDesc(p, randomNew(seed));
    return { desc, s: game.newState(p, desc) };
  };

  it("is unfinished, and its target is proved, the fewest journeys by the rules", () => {
    const pars = new Set<number>();
    for (let n = 0; n < 8; n++) {
      const { s } = deal("4x3", `carved ${n}`);
      expect(game.status(s)).toBe("ongoing");
      const target = game.moveTarget?.of(s);
      expect(target).toEqual({ moves: fewestByRules(s), proved: true });
      // The wall the description puts on the second square of the last row.
      expect(s.position.wall.indexOf(1)).toBe(9);
      pars.add(target?.moves ?? 0);
    }
    expect(Math.max(...pars)).toBeGreaterThan(1);
  });

  it("takes no more journeys than its limit", () => {
    const pars = (params: string) =>
      Array.from(
        { length: 8 },
        (_, n) => fewestByRules(deal(params, `limit ${n}`).s) ?? 0,
      );
    const free = Math.max(...pars("4x3"));
    expect(free).toBeGreaterThan(2);
    expect(Math.max(...pars(`4x3m${free - 1}`))).toBeLessThan(free);
  });

  it("opens an ID that holds the number older ones ended with, changing nothing", () => {
    expect(load("3x2", "me5,9").position).toEqual(load("3x2", "me5").position);
    const p = game.decodeParams("3x2");
    for (const desc of ["me5,", "me5,x", "me5,3,3"])
      expect(() => game.newState(p, desc)).toThrow();
  });
});

describe("the plan of a held piece's journeys", () => {
  it("is the fewest, each told by its facts, and finishes by the drags it asks for", () => {
    const rungs = new Set<string>();
    for (let n = 0; n < 8; n++) {
      const p = game.decodeParams("4x3");
      const start = seeded(game, p, `plan ${n}`).state;
      let s = start;
      let made = 0;
      while (game.status(s) === "ongoing") {
        const steps = planOf(s);
        // A plan ends with crate 1's next journey.
        steps.forEach((step, i) => {
          rungs.add(step.rung);
          expect(step.rung === "first").toBe(i === steps.length - 1);
          expect(bindingDefects(game, s, game.newUi(s), step)).toEqual([]);
          // Asked again part way, it goes on as it was going.
          expect(planOf(s).map((t) => t.explanation)).toEqual(
            steps.slice(i).map((t) => t.explanation),
          );
          const ui = game.newUi(s);
          const ds = game.newDrawState(s, 48);
          const [act] = game.hint.play.gesture?.(s, ui, ds, step.move, step) ?? [];
          expect(act).toMatchObject({ kind: "drag" });
          expect(game.hint.keepTrack(step.move, step, s)).toBe("completed");
          s = game.executeMove(s, step.move);
          made++;
        });
      }
      expect(made).toBe(game.moveTarget?.of(start)?.moves);
    }
    expect([...rungs].sort()).toEqual(["first", "room"]);
  });

  it("is kept by that journey alone", () => {
    const s = load("3x2", "me5");
    const [step] = planOf(s);
    expect(step.move).toEqual({ hold: 0, to: 5 });
    expect(game.hint.keepTrack({ hold: 0, to: 4 }, step, s)).toBe("off");
  });

  it("is refused where no journeys finish, and past the budget", () => {
    const stuck = load("2x2", "mwwe");
    expect(game.hint.plan(stuck)).toMatchObject({ error: NO_SOLUTION_FROM_HERE });
    expect(game.solve(stuck, stuck)).toEqual({ ok: false, error: NO_SOLUTION });
    const short = positionGame("hauling", {
      ...hauling,
      planner: { ...hauling.planner, budget: 1 },
    });
    expect(short.hint.plan(load("3x2", "mae4"))).toMatchObject({
      error: SEARCH_OUT_OF_REACH,
    });
  });
});

describe("what a planned journey is for", () => {
  /** The facts of the journeys of `line` on a board of rows. */
  const factsOf = (rows: readonly string[], line: readonly Journey[]) => {
    const squares = [...rows.join("")];
    const sp = describedSpace(hauling.units, rows[0].length, rows.length);
    const position: hauling.Position = {
      wall: Int32Array.from(squares, (c) => (c === "#" ? 1 : 0)),
      crate: Int32Array.from(squares, (c) => (/\d/.test(c) ? Number(c) : 0)),
    };
    let s: State = {
      board: { w: sp.w, h: sp.h, dealt: {}, variations: [], shuffled: null },
      position,
      count: 0,
      carried: null,
      slid: null,
      block: null,
      waits: [],
      via: [],
      start: position,
    };
    const positions = [s.position];
    for (const m of line) {
      s = game.executeMove(s, m);
      positions.push(s.position);
    }
    const rules = hauling.rules(sp, {}, []);
    return journeyChain(hauling.planner, rules, sp, positions, line).map(
      ({ facts }) => facts,
    );
  };

  it("is the first later journey that needs a cell it leaves", () => {
    // Crate 2 leaves the first row for crate 1.
    const line = [
      { hold: 1, to: 4 },
      { hold: 0, to: 2 },
    ];
    expect(factsOf(["12.", "#.."], line)).toEqual([
      { left: 1, lands: [4], onward: false, waits: 0 },
      { left: 0, lands: [2], onward: false, waits: 0 },
    ]);
  });

  it("is its own next journey, where that comes first", () => {
    const line = [
      { hold: 1, to: 4 },
      { hold: 4, to: 2 },
      { hold: 0, to: 5 },
    ];
    expect(factsOf(["12.", "#.."], line)[0]).toEqual({
      left: 2,
      lands: [4],
      onward: true,
      waits: 1,
    });
  });

  it("marks the piece that waits where it stands before the journey", () => {
    // Crate 3 goes down, then back up and along, into the square that crate 2
    // left: the square it waits for, though it has moved since.
    const line = [
      { hold: 1, to: 2 },
      { hold: 4, to: 3 },
      { hold: 3, to: 1 },
      { hold: 0, to: 3 },
    ];
    const [first] = factsOf(["12.", ".3."], line);
    expect(first).toEqual({ left: 3, lands: [2], onward: false, waits: 4 });
  });

  it("is an error where the line has a journey nothing needs", () => {
    const line = [
      { hold: 2, to: 5 },
      { hold: 0, to: 1 },
    ];
    expect(() => factsOf(["1.2", "..."], line)).toThrow("makes room for nothing");
  });
});

describe("Solve of a board of held pieces", () => {
  it("plays from where the player is", () => {
    const start = load("3x2", "mae4");
    const s = game.executeMove(start, { hold: 1, to: 2 });
    const solved = game.solve(start, s);
    if (!solved.ok) throw new Error("no solution");
    expect(solved.move).not.toHaveProperty("restart");
    const end = game.executeMove(s, solved.move);
    expect(game.status(end)).toBe("solved");
    expect(end.count).toBeGreaterThan(1);
  });

  it("plays from the deal where the search gives up on the player's position", () => {
    // Crate 1 alone needs two positions kept, and with crate 2 in its way
    // three.
    const near = positionGame("hauling", {
      ...hauling,
      planner: { ...hauling.planner, budget: 2 },
    });
    const start = load("3x1", "me2");
    const other = load("3x1", "mae");
    const solved = near.solve(start, { ...other, start: start.position });
    if (!solved.ok) throw new Error("no solution");
    expect(solved.move).toEqual({ line: [{ hold: 0, to: 2 }], restart: true });
    const end = near.executeMove(
      { ...other, start: start.position, count: 5 },
      solved.move,
    );
    expect(near.status(end)).toBe("solved");
    expect(end.count).toBe(1);
  });
});
