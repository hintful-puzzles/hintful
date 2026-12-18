/**
 * The planner `stages`, on the `whirling` fixture: its hint asked again after
 * each move finishes its boards, each step's marks name the cells its facts
 * do, a run goes on as one, and a move back that does not undo its move is
 * refused.
 */

import { describe, expect, it } from "vitest";
import * as whirling from "../../../generated/engine/testing/fixtures/whirling/whirling.compiled.ts";
import { SEARCH_OUT_OF_REACH } from "../../contract/hint-refusal.ts";
import { stepMarks } from "../../contract/hint-words.ts";
import { NARRATION_LIMIT } from "../../contract/wording-rules.ts";
import { randomNew } from "../../random/index.ts";
import { describedSpace } from "../../solve/describe-runtime.ts";
import { moveEffect } from "../../solve/position-runtime.ts";
import { bindingDefects } from "../../testing/hint-binding.ts";
import { walkHint } from "../../testing/plan-walk.ts";
import { blockKind } from "../block-draw.ts";
import { positionGame } from "../game.ts";

const game = positionGame("whirling", whirling);
const kind = blockKind(whirling.play.draw);
type State = ReturnType<typeof game.newState>;

const dealt = (params: string, seed: string): State => {
  const p = game.decodeParams(params);
  return game.newState(p, game.newDesc(p, randomNew(seed)).desc);
};

/** Whether the piece on `c` is in place: of its number and, where the board
 * turns its pieces, upright. */
const right = (s: State, c: number): boolean => {
  const { w, h } = s.board;
  const { alike } = s.board.dealt;
  const goal = alike === 1 ? Math.floor(c / w) + 1 : c + 1;
  return (
    s.position.plate[c] === goal &&
    (!s.board.variations.includes("upright") || s.position.lean[c] === 0) &&
    c < w * h
  );
};

/** Where move `m` takes the piece on each cell of `s`. */
const destOf = (s: State, m: whirling.Move): Int32Array => {
  const { w, h } = s.board;
  const sp = describedSpace(whirling.units, w, h);
  const rules = whirling.rules(sp, s.board.dealt, s.board.variations);
  const { src } = moveEffect(rules, ["plate", "lean"], w * h, m, "plate");
  const dest = new Int32Array(w * h);
  src.forEach((from, c) => {
    dest[from] = c;
  });
  return dest;
};

type Steps = Extract<ReturnType<typeof game.hint.plan>, { ok: true }>["steps"];

/** The checks of each step of a plan from `s`: its marks name the cells its
 * facts do. Returns the rungs said. */
function checkPlan(steps: Readonly<Steps>, s: State): string[] {
  let before = s;
  steps.forEach((step, i) => {
    expect(bindingDefects(game, before, game.newUi(before), step)).toEqual([]);
    // A run's later moves go on with it, so a free move never does.
    if (step.continuesPrevious) expect(steps[i - 1].rung).not.toMatch(/^(home|carry)$/);
    const marks = stepMarks(step);
    const { move } = step;
    if (!("move" in move)) throw new Error("not a block's move");
    // The ring is the block, by its first cell.
    expect(marks.of("ring", kind)).toEqual([move.b]);
    // The outline is the piece served, named by its number.
    const [at, more] = marks.of("outline", kind);
    expect(more).toBeUndefined();
    if (before.board.dealt.alike === 0)
      expect(step.explanation).toMatch(
        new RegExp(`^Working on tile ${before.position.plate[at]}:`),
      );
    // The way it turns is the move's: the move back is clockwise.
    expect(/(?<!anti)clockwise/.test(step.explanation), step.explanation).toBe(
      move.move === "right",
    );
    // A part that answers an earlier move goes on with the run.
    if (
      /^(tuckMiddle|tuckBack|cycleSecond|firstBack|secondBack|lineBack)$/.test(
        step.rung,
      )
    )
      expect(step.continuesPrevious, step.rung).toBe(true);
    // A striped piece is finished and this move takes it out, or this move
    // puts it in place; one lifted is taken out by this move.
    const after = game.executeMove(before, move);
    const dest = destOf(before, move);
    const striped = marks.of("stripes", kind);
    const lifted = striped.filter((c) => right(before, c) && !right(after, c));
    for (const c of striped)
      expect(
        lifted.includes(c) || right(after, dest[c]),
        `${step.explanation} stripes ${c}`,
      ).toBe(true);
    // A free move leaves every finished piece alone.
    if (/^(home|carry)$/.test(step.rung)) {
      const size = before.position.plate.length;
      const done = Array.from({ length: size }, (_, c) => c).findIndex(
        (c) => !right(before, c),
      );
      for (let c = 0; c < done; c++)
        expect(right(after, c), `${step.explanation} ${c}`).toBe(true);
    }
    if (/lifting the striped/.test(step.explanation))
      expect(lifted.length, step.explanation).toBeGreaterThan(0);
    before = after;
  });
  return steps.map((step) => step.rung);
}

describe("a game whose blocks are moved to its finish", () => {
  /** Every rung said, over the boards walked. */
  const rungs = new Set<string>();

  // A plan followed whole finishes a board whose moves the library covers,
  // and elsewhere may stop for the next hint to learn on.
  it.each([
    ["3x3n2", 3, true],
    ["3x3n2r", 3, true],
    ["3x3n2o", 3, true],
  ])(
    "%s is finished by its hint, asked again after each move",
    (params, boards, whole) => {
      for (let n = 0; n < boards; n++) {
        const start = dealt(params, `stages-${params}-${n}`);
        const { solved } = walkHint(game, start, {
          asks: 3000,
          limit: "throw",
          first: true,
          label: `${params} ${n}`,
          planned(steps, s, ask) {
            if (whole && ask === 0)
              expect(
                game.status(
                  steps.reduce((t, step) => game.executeMove(t, step.move), s),
                ),
                "the first plan, followed whole",
              ).toBe("solved");
            // Every step of the first plan, and the one played of the rest.
            for (const r of checkPlan(ask === 0 ? steps : steps.slice(0, 1), s))
              rungs.add(r);
          },
        });
        expect(solved).toBe(true);
      }
    },
  );

  it("plans small cycles and a twist where the blocks are larger and turn", () => {
    const p = game.decodeParams("4x4n3o");
    const s = game.newState(p, "1u2u8u4l7u6d12u9l3l10r14l5l15l11u13r16l");
    const plan = game.hint.plan(s);
    if (!plan.ok) throw new Error(plan.error.toString());
    const said = checkPlan(plan.steps, s);
    expect(said).toContain("small");
    expect(said).toContain("twist");
    const words = plan.steps.map((step) => step.explanation).join("\n");
    for (const which of [
      "part of the first",
      "part of the second",
      "undoing the first",
    ])
      expect(words).toContain(`${which} small cycle`);
    for (const r of said) rungs.add(r);
  });

  // A swap's start is unpaired in its run, which these boards never plan
  // (`permutation-parts.test.ts` has one).
  it("said every step but a swap's start", () => {
    expect([...rungs].sort()).toEqual(
      whirling.rungs.filter((r) => r !== "swapStart").sort(),
    );
  });

  // Two blocks, each over every row: no move leaves the first row alone.
  it("refuses, past its reach, a board where no stage can be kept", () => {
    const { end, refusal } = walkHint(game, dealt("4x3n3ro", "cmp-4x3n3ro-0"), {
      asks: 3000,
      limit: "throw",
      first: true,
      refuse: "stop",
    });
    expect([end, refusal]).toEqual(["refused", SEARCH_OUT_OF_REACH]);
  });
});

describe("a run that leaves its stage's cell wrong", () => {
  it("never says its piece is in place", () => {
    // A remainder that puts back the first five tiles and leaves tile 8 on the
    // sixth cell.
    const s = game.newState(
      game.decodeParams("3x5n3"),
      "7,4,1,6,5,2,3,14,15,8,13,12,11,10,9",
    );
    const plan = game.hint.plan(s);
    if (!plan.ok) throw new Error(plan.error.toString());
    const run = plan.steps.slice(0, 3);
    expect(run.map((step) => step.rung)).toEqual([
      "tuckLift",
      "tuckMiddle",
      "tuckBack",
    ]);
    const end = run.reduce((t, step) => game.executeMove(t, step.move), s);
    expect(end.position.plate[5]).not.toBe(6);
    for (const step of run) expect(step.explanation).not.toContain("in place");
  });
});

describe("a sentence too long for a glance", () => {
  it("is said again without the pieces coming back", () => {
    // A step that puts pieces back is said at its longest, of a number too
    // long to read.
    const said: number[] = [];
    const long = positionGame("whirling", {
      ...whirling,
      say(...on: Parameters<typeof whirling.say>) {
        const { step, said: told } = whirling.say(...on);
        said.push(on[2].returns.length);
        if (on[2].returns.length === 0 || !("returning" in told.terms))
          return { step, said: told };
        const { n, rowsOnly, clockwise, lifting, lifts, returning, returns } =
          told.terms;
        const terms = {
          n: n * 1e19,
          rowsOnly,
          clockwise,
          lifting,
          lifts,
          returning,
          returns,
          lands: true,
        };
        return { step: "secondBack", said: { ...told, terms } };
      },
    } as typeof whirling);
    const s = dealt("3x3n2", "stages-3x3n2-0");
    const plan = long.hint.plan(s);
    if (!plan.ok) throw new Error(plan.error.toString());
    // Said once more for each step that puts pieces back.
    const putBack = said.filter((n) => n > 0).length;
    expect(putBack).toBeGreaterThan(0);
    expect(said.length).toBe(plan.steps.length + putBack);
    for (const step of plan.steps) {
      expect(step.explanation.length).toBeLessThanOrEqual(NARRATION_LIMIT);
      expect(step.explanation).not.toMatch(/ returns?\b/);
    }
  });
});

describe("a move back", () => {
  it("is refused where it does not undo its move", () => {
    const broken = positionGame("whirling", {
      ...whirling,
      rules: (...on: Parameters<typeof whirling.rules>) => {
        const rules = whirling.rules(...on);
        return {
          ...rules,
          // The move back turns the block the same way.
          play: (p: whirling.Position, m: whirling.Move) =>
            rules.play(p, m.move === "right" ? { ...m, move: "left" } : m),
        };
      },
    });
    const s = dealt("3x3n2", "stages-back");
    expect(() => broken.hint.plan({ ...s, board: s.board } as never)).toThrow(
      "position: right does not undo left",
    );
  });
});
