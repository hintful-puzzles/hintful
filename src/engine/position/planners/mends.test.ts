/**
 * The planner `mends`, on the `hanging` fixture: its line is as short as a
 * breadth-first search's, and it calls a board lost exactly where that search
 * finds no finish.
 */

import { describe, expect, it } from "vitest";
import * as hanging from "../../../generated/engine/testing/fixtures/hanging/hanging.compiled.ts";
import { randomNew, randomUpto } from "../../random/index.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import { positionGame } from "../game.ts";
import { tubesStart } from "../tubes-deal.ts";
import { type MendsMove, mender } from "./mends.ts";

type P = hanging.Position;

function board(colors: number, capacity: number, spare: number) {
  const sp = describedSpace(hanging.units, colors + spare, capacity);
  const dealt = { colors, capacity, spare };
  const rules = hanging.rules(sp, dealt, []);
  const views = hanging.views(sp, dealt, []);
  const on = (how: Partial<MendsMove> = {}, seen: typeof views = views) =>
    mender({ ...hanging.planner, ...how }, sp, { ...seen }, rules);
  const start = (seed: string): P => ({
    bead: tubesStart(sp.w, sp.h, colors, randomNew(seed)),
  });
  /** The fewest moves that finish `p`, by listing every position, or null. */
  const fewest = (p: P): number | null => {
    const seen = new Set([String(p.bead)]);
    let level = [p];
    for (let d = 0; level.length > 0; d++) {
      if (level.some((q) => rules.finished(q))) return d;
      level = level.flatMap((q) =>
        rules.moves(q).flatMap((m) => {
          const r = rules.play(q, m);
          const key = String(r.bead);
          if (seen.has(key)) return [];
          seen.add(key);
          return [r];
        }),
      );
    }
    return null;
  };
  return { rules, views, on, start, fewest };
}

describe("a line by what is astray", () => {
  /** Whether the search says of `p` what `fewest` does, its line played. */
  const agrees = ({ rules, on, fewest }: ReturnType<typeof board>, p: P): boolean => {
    const { outcome } = on().search(p);
    const least = fewest(p);
    expect(outcome.kind).toBe(least === null ? "lost" : "found");
    if (outcome.kind !== "found") return false;
    expect(outcome.line).toHaveLength(least ?? -1);
    const end = outcome.line.reduce((q, m) => {
      expect(rules.legal(q, m)).toBe(true);
      return rules.play(q, m);
    }, p);
    expect(rules.finished(end)).toBe(true);
    return true;
  };

  it.each([
    [3, 2],
    [3, 3],
    [3, 4],
  ])(
    "is as short as any, and a loss is proved exactly where nothing finishes, of %i colors of %i",
    (colors, capacity) => {
      const on = board(colors, capacity, 1);
      const said = { true: 0, false: 0 };
      for (let n = 0; n < 16; n++) {
        const rng = randomNew(`mends-walk-${n}`);
        let p = on.start(`mends-${colors}${capacity}-${n}`);
        for (let step = 0; step < 12; step++) {
          said[`${agrees(on, p)}`]++;
          const moves = on.rules.moves(p);
          if (moves.length === 0) break;
          p = on.rules.play(p, moves[randomUpto(rng, moves.length)]);
        }
      }
      expect(said.true).toBeGreaterThan(10);
      expect(said.false).toBeGreaterThan(5);
    },
  );

  it("says every other move is lost only where each one is", () => {
    // The search proves the losses here, which the test above holds to a list
    // of every position.
    const { rules, on, start } = board(5, 4, 1);
    const isLost = (p: P) => on().search(p).outcome.kind === "lost";
    let only = 0;
    for (let n = 0; n < 12; n++) {
      let p = start(`mends-only-${n}`);
      for (;;) {
        const { outcome } = on().search(p);
        if (outcome.kind !== "found" || outcome.line.length === 0) break;
        const [first] = outcome.line;
        const others = rules.moves(p).filter((m) => m.f !== first.f || m.t !== first.t);
        const allLost = others.every((m) => isLost(rules.play(p, m)));
        const { verdict, left } = on().factsOf(p, outcome.line);
        expect(left).toBe(outcome.line.length);
        const none = verdict === "only" || verdict === "oneOther";
        expect(none).toBe(others.length > 0 && allLost);
        if (none) only++;
        p = rules.play(p, first);
      }
    }
    expect(only).toBeGreaterThan(0);
  });

  it("is out of reach past its budget", () => {
    const { on, start } = board(5, 4, 1);
    expect(on({ budget: 5 }).search(start("mends-budget")).outcome).toEqual({
      kind: "out-of-reach",
    });
  });

  it("throws where a move lowers the count by more than one", () => {
    const { views, on, start } = board(3, 3, 1);
    const twice: typeof views = {
      ...views,
      astray: (p) => [...views.astray(p), ...views.astray(p)],
    };
    expect(() => on({}, twice).search(start("mends-twice"))).toThrow(
      /^mends: a hang lowers astray from \d+ to \d+$/,
    );
  });

  it("deals only boards it finishes, whose hint is Solve's first move", () => {
    const game = positionGame("hanging", hanging);
    for (const id of ["4h4e1", "5h4e2"]) {
      const p = game.decodeParams(id);
      const s = game.newState(p, game.newDesc(p, randomNew(`deal-${id}`)).desc);
      const solved = game.solve?.(s, s);
      if (!solved?.ok) throw new Error("no line");
      const hint = game.hint.plan(s);
      if (!hint.ok) throw new Error("no hint");
      const { line } = solved.move as unknown as { line: hanging.Move[] };
      expect(hint.steps[0].move).toEqual(line[0]);
      expect(game.status(game.executeMove(s, solved.move))).toBe("solved");
    }
  });
});
