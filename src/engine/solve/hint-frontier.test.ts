/**
 * `HintFrontier`: the rule on its own, then the rule as the player meets it in
 * every game that has one.
 */
import { describe, expect, it } from "vitest";
import type { Point } from "../contract/types.ts";
import type { CandidateReading } from "../fill/candidates/candidate-hint.ts";
import {
  BORN_GAMES,
  bornProbedByRows,
  bornWithoutNotes,
} from "../testing/born-games.ts";
import { dealt } from "../testing/dealt.ts";
import { enrolledIn, gamesImporting, gamesUsing } from "../testing/enrollment.ts";
import { HINT_GAMES } from "../testing/hint-games.ts";
import { expectLedger } from "../testing/ledger.ts";
import { planContinuity } from "../testing/plan-continuity.ts";
import { boardWidth, leafPresets } from "../testing/presets.ts";
import { FIRST_SHARE, ofThisShare } from "../testing/sweep-share.ts";
import { type FrontierCandidate, gridKey, HintFrontier } from "./hint-frontier.ts";

type Step = { highlights: { targets: Point[] } };

/** A candidate reading `reads` that, taken, pushes one step writing `writes`
 * and logs its name. */
function cand(
  name: string,
  reads: Point[],
  writes: Point[],
  steps: Step[],
  log: string[],
): FrontierCandidate {
  return {
    reads: () => reads,
    take: () => {
      steps.push({ highlights: { targets: writes } });
      log.push(name);
    },
  };
}

if (FIRST_SHARE)
  describe("HintFrontier", () => {
    const at = (x: number, y: number): Point => ({ x, y });

    it("takes the rung order's first choice when nothing has been written yet", () => {
      const steps: Step[] = [];
      const log: string[] = [];
      const f = new HintFrontier(gridKey(4));
      expect(
        f.take(
          [
            [],
            [cand("a", [at(0, 0)], [at(0, 0)], steps, log)],
            [cand("b", [], [], steps, log)],
          ],
          steps,
        ),
      ).toBe(true);
      expect(log).toEqual(["a"]);
      expect(f.take([[], []], steps)).toBe(false);
    });

    it("prefers a later rung's candidate that continues the last step", () => {
      const steps: Step[] = [];
      const log: string[] = [];
      const f = new HintFrontier(gridKey(4));
      f.take([[cand("first", [], [at(1, 1)], steps, log)]], steps);
      f.take(
        [
          [cand("far single", [at(3, 3)], [at(3, 3)], steps, log)],
          [cand("near strike", [at(1, 1), at(1, 2)], [at(1, 2)], steps, log)],
        ],
        steps,
      );
      expect(log).toEqual(["first", "near strike"]);
    });

    it("prefers the most recent step, and reaches back three", () => {
      const steps: Step[] = [];
      const log: string[] = [];
      const f = new HintFrontier(gridKey(4));
      for (const x of [0, 1, 2, 3])
        f.take([[cand(`w${x}`, [], [at(x, 0)], steps, log)]], steps);
      // w3 is the latest; w1 two back; w0 four back, past the frontier.
      const pick = (cands: FrontierCandidate[][]) => {
        f.take(cands, steps);
        return log[log.length - 1];
      };
      expect(
        pick([
          [cand("reads w1", [at(1, 0)], [at(1, 3)], steps, log)],
          [cand("reads w3", [at(3, 0)], [at(3, 3)], steps, log)],
        ]),
      ).toBe("reads w3");
      // Now the frontier is w1, w2, w3's successor: w0 is out of reach, so a
      // candidate reading only it is no better than the rung order.
      expect(
        pick([
          [cand("rung first", [at(2, 2)], [at(2, 2)], steps, log)],
          [cand("reads w0", [at(0, 0)], [at(0, 3)], steps, log)],
        ]),
      ).toBe("rung first");
    });

    it("ignores reads and writes off the board", () => {
      const steps: Step[] = [];
      const log: string[] = [];
      const f = new HintFrontier(gridKey(3));
      // A clue at x = 3 would alias the next row's first cell if indexed blindly.
      f.take([[cand("clue", [], [at(3, 0)], steps, log)]], steps);
      expect(
        (() => {
          f.take(
            [
              [cand("rung first", [], [at(2, 2)], steps, log)],
              [cand("aliased", [at(0, 1)], [at(0, 1)], steps, log)],
            ],
            steps,
          );
          return log[log.length - 1];
        })(),
      ).toBe("rung first");
    });
  });

/** The hint games whose code may walk the candidate plan: all but a born
 * board without notes, whose code is the fill board's (`bornWithoutNotes`). */
const SPEAKS_THE_WALK: readonly string[] = HINT_GAMES.map(([id]) => id).filter(
  (id) => !bornWithoutNotes(id),
);

/**
 * The games whose hint plans choose through a `HintFrontier` — derived from
 * each game's own code (it calls `runCandidatePlan`, which owns the
 * frontier), never declared.
 */
const FRONTIER_GAMES: readonly string[] = gamesUsing(
  SPEAKS_THE_WALK,
  [
    {
      module: "src/engine/fill/candidates/candidate-plan.ts",
      name: "runCandidatePlan",
    },
  ],
  "call",
);

/** The same population read a second, independent way: a game that imports the
 * walk's module. Not the same question — importing is not calling — but nothing
 * in the collection imports `candidate-plan.ts` for anything but walking a plan
 * (its other exports are the pieces of one), so the two lists must agree, and a
 * key that stops matching a call site leaves the import behind. If a future game
 * genuinely imports without walking, this fails and says so, which is the
 * honest outcome; it is not a remembered count. */
const PLAN_IMPORTERS: readonly string[] = gamesImporting(
  SPEAKS_THE_WALK,
  (m) => m === "src/engine/fill/candidates/candidate-plan.ts",
);

/**
 * The share of a plan's jumps (a step reading nothing its predecessor wrote)
 * that passed over an available firing which did read it, read off the plans by
 * `planContinuity` and not by the games' own candidate lists.
 *
 * On this corpus (every leaf preset, two seeds, more where the plans jump
 * too seldom to judge) the frontier's share sits
 * below the bound and plain solver scan order's sits well above it. The
 * residual is steps the plan's order puts off: one that reads what the last
 * wrote may follow from another still to come, and the order is chosen for the
 * fewest jumps over the whole plan (`hint/arranging.ts`), which a jump past a
 * continuing step now may save two of later.
 * So the bound separates the two with room on both sides, and a game that
 * stops building its candidate lists, or a comparator that stops preferring
 * continuity, fails it. Never assert on the jumps alone: some are forced, and a
 * guard that fails on a forced jump gets switched off rather than fixed.
 */
const MAX_AVOIDABLE = 0.1;

/** The jumps below which a share is too few to judge, and the boards a
 * preset dealt at most to reach them. */
const MIN_JUMPS = 50;
const MAX_DEALS = 16;

/**
 * The readings each game's plan is walked under: both, for a game whose `Ui`
 * carries a `candidateReading` (the player may pick either, so either plan
 * ships), and otherwise `null`, the game's own. Derived from the `Ui` as
 * `candidate-reading.test.ts` derives it. Walking the default alone would leave
 * a plan players can choose unmeasured.
 */
const OFFERING = enrolledIn((g) => typeof g.ui["candidateReading"] === "string").ids;
const readingsOf = (id: string): readonly (CandidateReading | null)[] =>
  OFFERING.includes(id) ? ["implicit", "populate"] : [null];

/**
 * The readings known to pass over more continuing firings than the bound
 * allows, each with why and the change that owns it. The walk asserts each is
 * still over, so fixing one fails here until its entry goes.
 */
const OVER_BOUND: Record<string, string> = {};

/**
 * The games that choose through a `HintFrontier` of their own rather than
 * through the candidate walk, and so are outside the measurement below: derived
 * from their source, and each held by a guard of its own that the entry names.
 *
 * `planContinuity` reads a plan through a grid (`values`, its width the params',
 * cells as `{x, y}`), which is what every candidate game is and what a graph
 * game is not. Asserted as an exact set, so the next game to take the frontier directly
 * is not left out of every continuity check in silence.
 */
const OWN_FRONTIER: Record<string, string> = {
  ascent:
    "each technique places on a reading of the player's board, no compiled " +
    "rung on the marks; ascent-hint.test.ts holds that a run is followed " +
    "to its end in one journey",
};

if (FIRST_SHARE)
  describe("the continuity instrument", () => {
    /**
     * A 3×2 board keeping note `n` at bit `n − 1`, as Seismic does. The plan
     * strikes the 2 from the corner (2, 1), then places a 2 as the hidden single
     * of the bottom row, which is read through that very strike: no jump. Read
     * through a square of `√6` the corner is off the board, and read by bit index
     * the strike cleared a "1"; either way it counts a jump.
     */
    it("reads a board that is not square, and a note by the value it stands for", () => {
      type S = { values: Uint8Array; pencil: Int32Array };
      type M = { strike: [number, number] } | { place: [number, number] };
      const bit = (n: number): number => 1 << (n - 1);
      const game = {
        hint: {
          plan: () => ({
            ok: true,
            steps: [
              {
                move: { strike: [5, 2] },
                highlights: {
                  area: [{ x: 0, y: 0 }],
                  targets: [{ x: 2, y: 1 }],
                  marks: [{ x: 2, y: 1, n: 2 }],
                },
              },
              {
                move: { place: [4, 2] },
                highlights: {
                  area: [],
                  hatch: [
                    { x: 0, y: 1 },
                    { x: 2, y: 1 },
                  ],
                  targets: [{ x: 1, y: 1 }],
                  marks: [],
                },
              },
            ],
          }),
        },
        executeMove: (s: S, m: M): S => {
          const next = { ...s, values: s.values.slice(), pencil: s.pencil.slice() };
          if ("strike" in m) next.pencil[m.strike[0]] &= ~bit(m.strike[1]);
          else next.values[m.place[0]] = m.place[1];
          return next;
        },
      };
      const state: S = {
        values: Uint8Array.from([1, 3, 0, 0, 0, 0]),
        pencil: Int32Array.from([
          0,
          0,
          bit(2),
          bit(1),
          bit(1) | bit(2),
          bit(2) | bit(3),
        ]),
      };
      expect(
        planContinuity(
          game as unknown as Parameters<typeof planContinuity>[0],
          state,
          3,
        ),
      ).toEqual({
        positions: 1,
        jumps: 0,
        avoidable: 0,
      });
    });

    /**
     * A 3×1 board whose blank squares stand for all their values. The plan
     * strikes the 2 from a square by writing its other notes, then places the 2
     * it leaves one square for: that follows from the strike, though no 2 was
     * ever on the board to go.
     */
    it("reads a strike written as the notes it leaves", () => {
      type S = { values: Uint8Array; pencil: Int32Array };
      const at = (x: number) => ({ x, y: 0 });
      const game = {
        hint: {
          plan: () => ({
            ok: true,
            steps: [
              { move: [1, 0b1000], highlights: { area: [at(1)], targets: [at(1)] } },
              { move: [2, 0b1100], highlights: { area: [at(2)], targets: [at(2)] } },
              { move: [0, 2], highlights: { area: [at(0), at(1)], targets: [at(0)] } },
            ],
          }),
        },
        executeMove: (s: S, [i, to]: [number, number]): S => {
          const next = { values: s.values.slice(), pencil: s.pencil.slice() };
          if (i === 0) next.values[0] = to;
          else next.pencil[i] = to;
          return next;
        },
      };
      const state: S = { values: new Uint8Array(3), pencil: new Int32Array(3) };
      // The second strike reads nothing of the first; the placement reads the
      // first, and could have come straight after it.
      expect(
        planContinuity(
          game as unknown as Parameters<typeof planContinuity>[0],
          state,
          3,
        ),
      ).toEqual({ positions: 2, jumps: 2, avoidable: 1 });
    });
  });

/** Each game and reading the walk below measures, as this share of the
 * spread file walks them (`sweep-share.ts`): a game holds most of the cost
 * where its boards are large, so the cases, not the games' boards, are
 * shared. */
const SHARE_CASES = ofThisShare(
  // A board of rows is dealt with no row, and its plan there is one
  // suggestion: there is no firing to order until rows are scored.
  FRONTIER_GAMES.filter((id) => !bornProbedByRows(id)).flatMap((id) =>
    readingsOf(id).map((reading) => ({ id, reading })),
  ),
);

if (FIRST_SHARE)
  describe("the frontier's population", () => {
    it("finds the games that have a frontier", () => {
      expect(FRONTIER_GAMES).toContain("solo");
      expect(FRONTIER_GAMES.length).toBeGreaterThan(1);
      expect(FRONTIER_GAMES).toEqual(PLAN_IMPORTERS);
    });

    it("accounts for every game that takes the frontier directly", () => {
      const ids = HINT_GAMES.map(([id]) => id);
      // A born game's planners are the fill engine's, whose files every born
      // game shares: the one that takes the frontier itself is a numbered
      // path's, which only a description stating `play.sequence` runs.
      const unnumbered = new Set(
        BORN_GAMES.filter(
          (g) => !(g.description["play"] as { sequence?: unknown })?.sequence,
        ).map((g) => g.id),
      );
      const direct = gamesUsing(
        ids,
        { module: "src/engine/solve/hint-frontier.ts", name: "HintFrontier" },
        "new",
      ).filter((id) => !FRONTIER_GAMES.includes(id) && !unnumbered.has(id));
      expectLedger(direct, OWN_FRONTIER, {
        table: "OWN_FRONTIER",
        file: "src/engine/solve/hint-frontier.test.ts",
        found: "hint games that build a `new HintFrontier` outside the candidate plans",
        add: "plan through the candidate plans, or add it naming the test that measures its continuity",
      });
    });

    it("walks both readings of every game that offers the choice", () => {
      expect(FRONTIER_GAMES.filter((id) => readingsOf(id).length > 1)).toContain(
        "rome",
      );
      for (const key of Object.keys(OVER_BOUND)) {
        const [id, reading] = key.split("/");
        expect(readingsOf(id), key).toContain(reading);
      }
    });
  });

if (SHARE_CASES.length > 0)
  describe("hint plans continue from their previous step where they can", () => {
    for (const { id, reading } of SHARE_CASES) {
      const game = HINT_GAMES.find(([g]) => g === id)?.[1];
      const key = reading ? `${id}/${reading}` : id;
      // Titled `<id>: `, which is what lets a local hook run one game's case.
      const title = reading ? `${id}: with ${reading} notes, few` : `${id}: few`;
      it(`${title} jumps pass over a firing that continued`, () => {
        if (!game) throw new Error(`${id} is not a hint game`);
        let jumps = 0;
        let avoidable = 0;
        // Two boards a preset, and more while the plans have jumped too
        // seldom for a share to mean anything: a plan that continues well
        // jumps rarely (Group's, 36 times on two boards a preset).
        for (let s = 0; s < 2 || (jumps <= MIN_JUMPS && s < MAX_DEALS); s++) {
          for (const p of leafPresets(game)) {
            const { desc } = dealt(game, p.params, s);
            const state = game.newState(p.params, desc);
            const ui = reading
              ? { ...(game.newUi(state) as object), candidateReading: reading }
              : undefined;
            const c = planContinuity(game, state, boardWidth(game, p.params), ui);
            jumps += c.jumps;
            avoidable += c.avoidable;
          }
        }
        expect(jumps).toBeGreaterThan(MIN_JUMPS);
        // An excused reading must still be over, so fixing it retires the entry.
        if (key in OVER_BOUND)
          expect(avoidable / jumps, OVER_BOUND[key]).toBeGreaterThanOrEqual(
            MAX_AVOIDABLE,
          );
        else expect(avoidable / jumps).toBeLessThan(MAX_AVOIDABLE);
      });
    }
  });
