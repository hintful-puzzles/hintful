/*
 * A game with no difficulty tiers says whether deduction finishes a board, and
 * says it truly.
 *
 * A tiered game's pasted board is held to its solver through the tiers. An
 * untiered one is held through `finishesByDeduction`, and without an answer
 * every board that parses loads: Palisade would open `5x5n5:a`, a board with
 * no clues, and its hint throws on the first press. `Game.deal`'s type refuses a
 * game that does not answer, so what is left to hold is an answer that says
 * yes too readily: `nothingToDeduce`, which turns the check off, and a test
 * of a game's own.
 */
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  DESC_NOT_DEDUCIBLE,
  loadVerdict,
  validateDesc,
} from "../engine/contract/desc-error.ts";
import { DRAFT_HINT } from "../engine/contract/game.ts";
import { PUZZLE_NOT_REASONABLE } from "../engine/contract/hint-refusal.ts";
import { hintFinishes, nothingToDeduce } from "../engine/solve/hint-finishes.ts";
import { dealt } from "../engine/testing/dealt.ts";
import {
  gamesUsing,
  REGISTERED_GAME_COUNT,
  REGISTERED_GAMES,
} from "../engine/testing/enrollment.ts";
import { fakeGame } from "../engine/testing/fake-game.ts";
import { gatePresets } from "../engine/testing/hint-games.ts";
import { expectLedger } from "../engine/testing/ledger.ts";
import { parsed, resolveSpecifier, usesOf } from "../engine/testing/syntax.ts";

const UNTIERED = REGISTERED_GAMES.filter(([, game]) => game.deal.tiers === undefined);

/**
 * What a game's code writes to end a hint with "nothing further follows by
 * deduction": the refusal itself, or a call that returns it for the game.
 * {@link RELAYS} is held to the engine's own source below, so a second helper
 * that returns the refusal cannot go unlisted.
 */
const RELAYS: Record<string, string> = {
  "src/engine/fill/sequence/hint.ts": "sequenceHint",
  "src/engine/fill/turning/hint.ts": "turningHint",
  "src/engine/hint/candidate-hint.ts": "candidateHint",
  "src/engine/hint/described-edge-hint.ts": "describedEdgeHint",
  "src/engine/hint/described-firing-hint.ts": "describedFiringHint",
};
const REFUSAL = {
  module: "src/engine/contract/hint-refusal.ts",
  name: "DEDUCTION_EXHAUSTED",
};
/** A glob key from this file, as a path from the root. */
const fromHere = (key: string): string => resolveSpecifier("src/guards/x.ts", key);

/** The born games whose hint probes on, or suggests a row, where their ladder
 * stops, as their compiled module says. Such a hint has a step while the board
 * is unsolved, and a born game's own code is the whole fill family's, which names the
 * refusal for the games that can meet it. */
const PROBING = new Set(
  Object.entries(
    import.meta.glob<{ probed?: { says?: unknown; suggests?: unknown } }>(
      "../generated/games/*/*.compiled.ts",
      { eager: true },
    ),
  ).flatMap(([path, module]) =>
    (module.probed?.says ?? module.probed?.suggests) === undefined
      ? []
      : [path.split("/").at(-2) as string],
  ),
);

/** The untiered games whose own code can end a hint that way. */
function canRunOutOfDeduction(): string[] {
  const ids = UNTIERED.map(([id]) => id);
  const naming = gamesUsing(ids, REFUSAL);
  const relaying = gamesUsing(
    ids,
    Object.entries(RELAYS).map(([module, name]) => ({ module, name })),
    "call",
  );
  return ids.filter(
    (id) => !PROBING.has(id) && (naming.includes(id) || relaying.includes(id)),
  );
}

describe("an untiered game's answer to whether deduction finishes a board", () => {
  it("is given by every one of them", () => {
    expect(REGISTERED_GAME_COUNT).toBeGreaterThanOrEqual(57);
    // A floor under what is left once every deductive game has tiers: the
    // games with nothing to deduce, and Mines.
    expect(UNTIERED.length).toBeGreaterThanOrEqual(11);
    const silent = UNTIERED.filter(
      ([, game]) => game.deal.finishesByDeduction === undefined,
    );
    expect(silent.map(([id]) => id)).toEqual([]);
  });

  it("is nothingToDeduce exactly where the hint cannot run out of deduction", () => {
    const declared = UNTIERED.filter(
      ([, game]) => game.deal.finishesByDeduction !== nothingToDeduce,
    ).map(([id]) => id);
    // Both halves have members, or the comparison is between two empty lists.
    expect(declared.length).toBeGreaterThanOrEqual(1);
    expect(UNTIERED.length - declared.length).toBeGreaterThanOrEqual(10);
    expect(declared).toEqual(canRunOutOfDeduction());
  });

  // A game that deduces is held to a pasted board by its tiers, and a board
  // with one answer its deductions do not reach opens as Unreasonable. Mines
  // is the exception because its answer is hidden: several layouts fit what
  // is showing, and no search proves such a board has one. Suppose is the other:
  // its cards are all in view and every answer of them is counted, but a player
  // proves the board by guesses, which no tier of deductions grades. A new game
  // that lands here wants tiers, not another name in this list.
  it("is a test of the game's own in Mines and Suppose alone", () => {
    expect(canRunOutOfDeduction()).toEqual(["mines", "suppose"]);
  });

  /**
   * A game ID each such game reads and deduction does not finish, so that a
   * test of a game's own that always says yes is not taken for an answer. One
   * entry per game that does not answer `nothingToDeduce`, held to that set.
   */
  const NOT_FINISHED: Record<string, string> = {
    mines: "8x8n10:4,4,u02800402a20040a0",
    // One card, which three answers fit.
    suppose: "l3g2:ab",
  };

  it("refuses a board that parses and deduction does not finish", () => {
    const deducing = UNTIERED.filter(
      ([, game]) => game.deal.finishesByDeduction !== nothingToDeduce,
    );
    expectLedger(
      deducing.map(([id]) => id),
      NOT_FINISHED,
      {
        table: "NOT_FINISHED",
        file: "src/guards/untiered-load.test.ts",
        found: "untiered games with a `finishesByDeduction` of their own",
        add: "add a game ID it reads that deduction does not finish",
        value: '"<params>:<desc>"',
      },
    );
    for (const [id, game] of deducing) {
      const gameId = NOT_FINISHED[id] as string;
      const sep = gameId.indexOf(":");
      const params = game.decodeParams(gameId.slice(0, sep));
      const desc = gameId.slice(sep + 1);
      expect(validateDesc(game, params, desc), `${id} reads ${gameId}`).toBeNull();
      expect(loadVerdict(game, params, desc), `${id} refuses ${gameId}`).toBe(
        DESC_NOT_DEDUCIBLE,
      );
    }
  });

  // A hint has no step to give on a won board, and a test of a game's own
  // that reads that as deduction run out refuses a board with nothing left
  // to do: its game ID would not open again, nor its save.
  it("says yes of a board already won", () => {
    const deducing = UNTIERED.filter(
      ([, game]) => game.deal.finishesByDeduction !== nothingToDeduce,
    );
    expect(deducing.length).toBeGreaterThanOrEqual(1);
    for (const [id, game] of deducing) {
      const params = gatePresets(game)[0].params;
      let board = game.newState(params, dealt(game, params).desc);
      while (game.status(board) !== "solved") {
        const plan = game.hint.plan(board);
        if (!plan?.ok) throw new Error(`${id}: its hint did not finish a dealt board`);
        for (const step of plan.steps) board = game.executeMove(board, step.move);
      }
      expect(game.deal.finishesByDeduction?.(board), id).toBe(true);
    }
  });

  it("counts every engine helper that returns the refusal for a game", () => {
    const modules = import.meta.glob<string>("../engine/**/*.ts", {
      query: "?raw",
      import: "default",
      eager: true,
    });
    // A refusal is an object whose `error` is the constant, however the
    // constant is imported or the object written.
    const returning = Object.entries(modules)
      .filter(([path]) => !path.includes(".test."))
      .filter(([path, text]) =>
        usesOf(parsed(fromHere(path), text), REFUSAL).some(
          ({ node }) =>
            ts.isPropertyAssignment(node.parent) &&
            node.parent.initializer === node &&
            ts.isIdentifier(node.parent.name) &&
            node.parent.name.text === "error",
        ),
      )
      .map(([path]) => fromHere(path))
      .sort();
    expect(Object.keys(modules).length).toBeGreaterThanOrEqual(50);
    // The fake game is a game, not a helper one calls.
    expect(returning).toEqual(
      [...Object.keys(RELAYS), "src/engine/testing/fake-game.ts"].sort(),
    );
  });
});

// The contract's either/or rules are types, so what would break them is a
// compile error, and each directive below fails the typecheck the day its
// line compiles.
describe("the contract's either/or shapes", () => {
  type Held = (typeof fakeGame)["deal"];
  type Wrong = NonNullable<(typeof fakeGame)["mistakes"]>;
  const tiers = { solveAtCap: () => "solved" as const };
  const proof = { noSolution: () => false };
  const check = { find: () => [], clear: () => [] };

  it("hold a deal to its tiers or to whether deduction finishes it", () => {
    const held: Held[] = [{ tiers }, { finishesByDeduction: nothingToDeduce }];
    // @ts-expect-error a deal says one of the two
    const neither: Held = {};
    // @ts-expect-error a deal says only one of the two
    const both: Held = { tiers, finishesByDeduction: nothingToDeduce };
    expect([...held, neither, both]).toHaveLength(4);
  });

  it("hold a game to a mistake check or a proof of no solution", () => {
    const wrong: Wrong[] = [check, proof];
    // @ts-expect-error a board has no solution in one way
    const both: Wrong = { ...check, ...proof };
    // @ts-expect-error a mistake check says how a mistake is taken off
    const unclearable: Wrong = { find: () => [] };
    expect([...wrong, both, unclearable]).toHaveLength(4);
  });
});

describe("hintFinishes", () => {
  const start = { count: 0, target: 3 };
  /** The fake game with a hint that plans one step and stops at `reach`. */
  const hinting = (reach: number): typeof fakeGame => ({
    ...fakeGame,
    hint: {
      ...fakeGame.hint,
      plan: (s) =>
        s.count < reach
          ? { ok: true, steps: [{ move: "inc", rung: "inc", explanation: "" }] }
          : { ok: false, error: PUZZLE_NOT_REASONABLE },
    },
  });

  it("follows the hint, a plan at a time, to a solved board", () => {
    expect(hintFinishes(hinting(3), start)).toBe(true);
  });

  it("says no where the hint stops short", () => {
    expect(hintFinishes(hinting(2), start)).toBe(false);
  });

  it("throws for a draft, whose hint is not written", () => {
    expect(() => hintFinishes({ ...fakeGame, hint: DRAFT_HINT }, start)).toThrow(
      /hint is not written/,
    );
  });
});
