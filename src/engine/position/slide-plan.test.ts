/**
 * The planner `slides`, on the `rolling` fixture, whose second row no move
 * rolls: its hint asked again after each move and played by its own clicks,
 * the facts it gives, a step kept by part of its slide, and its distance.
 */

import { describe, expect, it } from "vitest";
import * as rolling from "../../generated/engine/testing/fixtures/rolling/rolling.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import { SEARCH_OUT_OF_REACH } from "../contract/hint-refusal.ts";
import { SQUARE, stepMarks } from "../contract/hint-words.ts";
import { type SlideMove, slidePieces } from "../hint/slide-planner.ts";
import { LEFT_BUTTON } from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { bindingDefects } from "../testing/hint-binding.ts";
import { positionGame } from "./game.ts";
import { asLineSlide, type LineSlide } from "./line-slide.ts";
import {
  plannedSlides,
  type SlidesMove,
  slideDistance,
  slideLeft,
} from "./slide-plan.ts";
import { pieceKind } from "./tiles.ts";

const game = positionGame("rolling", rolling);
const kind = pieceKind(rolling.play.draw);
type State = ReturnType<typeof game.newState>;

const at = (params: string, desc: string): State =>
  game.newState(game.decodeParams(params), desc);
const dealt = (params: string, seed: string): State =>
  at(params, game.newDesc(game.decodeParams(params), randomNew(seed)).desc);

const planOf = (s: State) => {
  const plan = game.hint.plan(s);
  if (!plan.ok) throw new Error(plan.error.toString());
  return plan.steps;
};

const slideOf = (move: unknown): LineSlide => {
  const slide = asLineSlide(move);
  if (slide === null) throw new Error("no slide");
  return slide;
};

describe("a game whose lines are slid to its finish", () => {
  it.each([
    ["3x3", 6],
    ["3x3m5", 6],
    ["4x3m4", 4],
  ])(
    "%s is finished by its hint, asked again after each move",
    (params, boards) => {
      const rungs = new Set<string>();
      for (let n = 0; n < boards; n++) {
        let s = dealt(params, `slides-${params}-${n}`);
        // A shortest plan is one move shorter each time it is asked for.
        for (let left = planOf(s).length; left > 0; left--) {
          const steps = planOf(s);
          expect(steps).toHaveLength(left);
          const [step] = steps;
          rungs.add(step.rung);
          expect(bindingDefects(game, s, game.newUi(s), step)).toEqual([]);

          const ui = game.newUi(s);
          const ds = game.newDrawState(s, game.preferredTileSize);
          const clicks = game.hint.gesture?.(s, ui, ds, step.move, step) ?? [];
          expect(clicks).toHaveLength(Math.abs(slideOf(step.move).by));
          const verdicts = clicks.map((click) => {
            if (click.kind !== "click") throw new Error("no click");
            const made = game.interpretMove(s, ui, ds, click.at, LEFT_BUTTON);
            if (made === null || made === UI_UPDATE) throw new Error("no move");
            const verdict = game.hint.keepTrack(made, step, s);
            s = game.executeMove(s, made);
            return verdict;
          });
          expect(verdicts).toEqual(
            clicks.map((_, i) => (i < clicks.length - 1 ? "onTrack" : "completed")),
          );
        }
        expect(game.status(s)).toBe("solved");
      }
      // Asked afresh, a plan's first step goes on with nothing.
      expect([...rungs]).toEqual(["roll"]);
    },
    60_000,
  );

  it("is told by one drum a step, and goes on with it where it said it would", () => {
    const { w, h } = { w: 3, h: 3 };
    const homeless = { onward: 0, continued: 0, all: 0 };
    for (let n = 0; n < 8; n++) {
      let s = dealt("3x3", `facts-${n}`);
      let expected: { drum: number; to: number } | null = null;
      for (const step of planOf(s)) {
        const { drum } = s.position;
        const { slide, by } = slideOf(step.move);
        const cells = describedSpace(rolling.units, w, h).lineCells[slide];
        const marks = stepMarks(step);
        const [piece, ...others] = [...marks.of("ring", kind)];
        const [lands, ends = lands] = [...marks.of("ring", SQUARE)];
        expect(others).toEqual([]);

        // The way keeps the drum on the grid, so it is no turn of the line.
        const from = cells.indexOf(drum.indexOf(piece));
        expect(cells[from + by]).toBe(lands);
        expect(step.continuesPrevious === true).toBe(expected !== null);
        expect(step.rung).toBe(expected === null ? "roll" : "onward");
        if (expected !== null) {
          expect({ drum: piece, to: lands }).toEqual(expected);
          homeless.continued++;
        } else {
          const astray = cells.filter((c) => drum[c] !== c + 1);
          const told = astray.length > 0 ? astray : cells;
          expect(piece).toBe(Math.min(...told.map((c) => drum[c])));
        }
        homeless.all++;
        if (ends !== lands) homeless.onward++;
        expected = ends === lands ? null : { drum: piece, to: ends };
        s = game.executeMove(s, step.move);
      }
      expect(expected).toBeNull();
      expect(game.status(s)).toBe("solved");
    }
    // Vacuity: some steps look ahead, and some do not.
    expect(homeless.onward).toBeGreaterThan(0);
    expect(homeless.continued).toBe(homeless.onward);
    expect(homeless.all).toBeGreaterThan(2 * homeless.onward);
  });

  it("is solved by placing the finished board", () => {
    const s = dealt("4x3", "placed");
    const place = Array.from({ length: 12 }, (_, c) => c + 1);
    expect(game.solve(s, s)).toEqual({ ok: true, move: { place } });
  });

  it("deals by its shuffle, and its hint says where the searches stop", () => {
    const s = dealt("3x3m5", "shuffled");
    expect(game.status(s)).toBe("ongoing");
    const short: SlidesMove = {
      ...rolling.planner,
      // Every slide of two swapped drums' lines looks worse.
      distance: "travel",
      budget: { states: 1, exact: { depth: 1, states: 1 } },
    };
    const near = positionGame("rolling", {
      ...rolling,
      planner: short as typeof rolling.planner,
    });
    const stuck = near.newState(
      near.decodeParams("4x4"),
      [2, 1, 4, 3].concat(Array.from({ length: 12 }, (_, i) => i + 5)).join(),
    );
    expect(near.hint.plan(stuck)).toEqual({ ok: false, error: SEARCH_OUT_OF_REACH });
  });
});

// The search slides in place, some times faster than the compiled move, which
// copies, so it keeps its own, and this holds the two to one rule.
describe("the planner's own slide", () => {
  it.each(["2x3", "4x4", "5x3"])("is the compiled move's, on %s", (params) => {
    const s = dealt(params, `own-slide-${params}`);
    const { w, h } = s.board;
    const rules = rolling.rules(describedSpace(rolling.units, w, h), {}, []);
    const moves = rules.moves(s.position);
    for (const m of moves) {
      const move: SlideMove =
        m.L < h
          ? { axis: "row", index: m.L, delta: m.k }
          : { axis: "col", index: m.L - h, delta: m.k };
      const slid = new Int32Array(w * h);
      slidePieces(Int32Array.from(s.position.drum), slid, w, h, move);
      expect([...slid]).toEqual([...rules.play(s.position, m).drum]);
    }
    // Vacuity: both a row's and a column's slides were played.
    expect(moves.some((m) => m.L < h)).toBe(true);
    expect(moves.some((m) => m.L >= h)).toBe(true);
  });
});

describe("a plan made after the player's own slide", () => {
  const sp = describedSpace(rolling.units, 4, 4);
  const rules = rolling.rules(sp, {}, []);
  const goal = rolling.finishedLayers(sp, {}).drum;
  const finish = { goal, stated: true };
  const steered: SlidesMove = {
    ...rolling.planner,
    distance: "travel",
    budget: { states: 2, exact: { depth: 1, states: 1 } },
  };
  const { gesture } = rolling.play;
  const size = { w: 4, h: 4 };

  it("does not open by taking any of it back", () => {
    const s = game.executeMove(at("4x4", [...goal].join()), { slide: 0, by: 1 });
    const plan = (slid: LineSlide | null) =>
      plannedSlides(steered, gesture, rules, sp, finish, size, s.position, slid);
    // With no slide before it, going straight back is the best there is.
    expect(plan(null)?.[0].move.slide).toBe(0);
    for (const { move } of plan(s.slid)?.slice(0, 1) ?? [])
      expect(move.slide).not.toBe(0);
  });

  it("goes the shorter way where only its arrows slide a line", () => {
    const { squares: _, ...arrows } = gesture;
    const exact = { ...steered, budget: rolling.planner.budget };
    const wayBack = (by: number, how: typeof arrows) => {
      const s = game.executeMove(at("4x4", [...goal].join()), { slide: 0, by });
      const planned = plannedSlides(
        exact,
        how,
        rules,
        sp,
        finish,
        size,
        s.position,
        null,
      );
      return planned?.map(({ move }) => move);
    };
    // Drum 1, the first out of place, goes back to the first square.
    expect(wayBack(3, gesture)).toEqual([{ slide: 0, by: -3 }]);
    expect(wayBack(3, arrows)).toEqual([{ slide: 0, by: 1 }]);
    expect(wayBack(1, arrows)).toEqual([{ slide: 0, by: -1 }]);
    // On, where both are as long.
    expect(wayBack(2, gesture)).toEqual([{ slide: 0, by: -2 }]);
    expect(wayBack(2, arrows)).toEqual([{ slide: 0, by: 2 }]);
  });
});

describe("a hinted slide the player makes part of", () => {
  it.each<[string, LineSlide, LineSlide, number | null]>([
    ["all of it", { slide: 1, by: 3 }, { slide: 1, by: 3 }, 0],
    ["all of it the other way round", { slide: 1, by: -1 }, { slide: 1, by: 3 }, 0],
    ["some of it", { slide: 1, by: 1 }, { slide: 1, by: 3 }, 2],
    ["some of one back", { slide: 1, by: -1 }, { slide: 1, by: -3 }, -2],
    ["more than it", { slide: 1, by: 3 }, { slide: 1, by: 2 }, null],
    ["the other way", { slide: 1, by: -1 }, { slide: 1, by: 2 }, null],
    ["another line's", { slide: 2, by: 1 }, { slide: 1, by: 1 }, null],
  ])("is left with what is right after %s", (_, made, step, left) => {
    expect(slideLeft(made, step, 4)).toBe(left);
  });

  it("keeps its step, with its distance cut, and drops it for another move", () => {
    const s = at("4x3", "1,2,3,4,5,6,7,8,9,10,11,12");
    const words = planOf(game.executeMove(s, { slide: 0, by: 1 }))[0];
    const step = { ...words, move: { slide: 0, by: 3 } };
    expect(game.hint.keepTrack({ slide: 2, by: 1 }, step, s)).toBe("off");
    expect(game.hint.keepTrack({ slide: 0, by: 1 }, step, s)).toBe("onTrack");
    expect(step.move).toEqual({ slide: 0, by: 2 });
    expect(game.hint.keepTrack({ place: [] }, step, s)).toBe("off");
    expect(game.hint.keepTrack({ slide: 0, by: 2 }, step, s)).toBe("completed");
  });
});

describe("how far a board is from finished", () => {
  const size = { w: 4, h: 2 };
  /** Piece `p` finishes on cell `p - 1`. */
  const homes = Int32Array.of(-1, 0, 1, 2, 3, 4, 5, 6, 7);
  const of = (distance: SlidesMove["distance"], ...board: number[]): number =>
    slideDistance(distance, homes, size)(Int32Array.from(board));

  it("is nothing on the finished board, and goes round the edges", () => {
    expect(of("travel", 1, 2, 3, 4, 5, 6, 7, 8)).toBe(0);
    // The ends of a row are beside each other.
    expect(of("travel", 4, 2, 3, 1, 5, 6, 7, 8)).toBe(2);
  });

  it("adds for each tangle past those it leaves out", () => {
    const three = [2, 1, 4, 3, 6, 5, 7, 8];
    const travel = of("travel", ...three);
    expect(of({ tangles: 4, past: 3 }, ...three)).toBe(travel);
    expect(of({ tangles: 4, past: 2 }, ...three)).toBe(travel + 4);
    expect(of({ tangles: 5, past: 0 }, ...three)).toBe(travel + 15);
    // Three pieces round one cycle are one tangle.
    const round = [2, 3, 1, 4, 5, 6, 7, 8];
    expect(of({ tangles: 4, past: 0 }, ...round)).toBe(of("travel", ...round) + 4);
  });
});
