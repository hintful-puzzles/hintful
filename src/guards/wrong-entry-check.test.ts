/*
 * Check & save names a wrong entry in every game, whether or not the entry
 * breaks a rule.
 *
 * A game's `findMistakes` can be its rule checker alone. An entry that is
 * wrong and breaks nothing yet then passes it, the hint finds the board
 * doomed, and the player is told "these entries contradict each other" with no
 * cell marked.
 *
 * So for every game with `findMistakes`, `solve` and a hint, this deals one
 * board and plays single gestures on it, each from the opening position and
 * each chosen blind (`randomGesture`). A gesture made a **wrong entry** when
 * its moves, played on the solved board, leave that board unsolved. From such
 * a position one of three things holds: `findMistakes` reports something, or
 * the hint still finishes the board (the move was no entry: a turned Net tile,
 * a Dominosa line the hint takes back), or the check refuses in words of the
 * game's own that name the cause (Mines' opened mine).
 *
 * WHAT IT DOES NOT SEE.
 *  - **A mark that leaves a solved board solved**: a Guess rule-out, a Bridges
 *    island marked complete, a pencil note. Replaying one on the answer proves
 *    nothing, so each such mark is held by its own game's tests.
 *  - **A second wrong entry.** Every position here is one gesture deep.
 *  - **Another board.** One preset, the first the hook deals, and one desc.
 *  - **A game the gestures enter nothing wrong in**, which is {@link UNREACHED},
 *    asserted to be exactly the games that came back with none.
 *
 * ON {@link GESTURES}. Each defect above, planted, fails on its first or
 * second gesture, so the count is set by the games that are hard to enter
 * anything in, and those are the ones that drag. A board numbered along one
 * path takes about one gesture in a hundred as a wrong entry, so which gesture
 * is its first is luck: a game with none yet goes on to {@link MOST_GESTURES},
 * which costs the others nothing. The last test holds that floor, so a change
 * to the gestures that loses a game says so. A wrong entry that takes a
 * particular drag to make is seen thinly or not at all.
 *
 * THE SECOND QUESTION: A RIGHT ENTRY. A hint carries on from wherever the
 * player is, so from a position with nothing wrong on it the hint finishes the
 * board, on a tier that allows no trial and error. A rule that concludes less
 * from a board that says more breaks that: one white mark the answer agrees
 * with leaves a Range board its rules run out on. `hint-resume.test.ts`
 * cannot see that, since its walk passes only through positions the hint's
 * own order makes. Two kinds of position are asked here:
 *  - **a gesture whose moves leave the solved board solved**, with no mistake
 *    reported;
 *  - **steps of the opening plan played out of their order**: every step
 *    alone, and {@link PAIRS} pairs, wherever `findMistakes` reports nothing.
 *    They are not replayed on the answer, which refuses a Signpost link it
 *    already has and is unsolved by a toggled mark.
 *
 * Why both, and no more: with such a rule planted in Range, the gestures find
 * it rarely and the steps and pairs several times each. A second blind
 * gesture costs a third of a second over the file and finds nothing the first
 * does not, and larger subsets of the plan never catch the rule: the steps
 * around the one played early make up for it.
 */
import { describe, expect, it } from "vitest";
import { permitsSearch } from "../engine/contract/difficulty.ts";
import { hasHint } from "../engine/contract/game.ts";
import { CONTRADICTION_UNLOCALIZED } from "../engine/contract/hint-refusal.ts";
import { NOT_STARTED } from "../engine/contract/solve-failure.ts";
import { hintGesture } from "../engine/input/target-verb.ts";
import { Midend } from "../engine/midend/midend.ts";
import { randomNew, randomUpto } from "../engine/random/index.ts";
import { hintFinishes } from "../engine/solve/hint-finishes.ts";
import { dealt } from "../engine/testing/dealt.ts";
import {
  type AnyGame,
  REGISTERED_GAME_COUNT,
  REGISTERED_GAMES,
  workingRowExemption,
} from "../engine/testing/enrollment.ts";
import { gatePresets } from "../engine/testing/hint-games.ts";
import { GESTURE_KINDS, randomGesture } from "../engine/testing/input-probe.ts";
import { expectLedger } from "../engine/testing/ledger.ts";
import { inSweep, itOverWholeSweep } from "../engine/testing/slow.ts";

const GESTURES = 180;
const MOST_GESTURES = 720;
const PAIRS = 60;

const CHECKED = REGISTERED_GAMES.filter(
  ([, game]) => game.mistakes?.find && hasHint(game),
);

/** The games no gesture made a wrong entry in, each with why; a code-breaking
 * game is excused by its working row. Empty, and meant to stay so. */
const UNREACHED: Record<string, string> = {};

interface Swept {
  /** How many gestures made a wrong entry. */
  wrongEntries: number;
  /** Each wrong entry the check did not name, as the moves that made it. */
  unnamed: string[];
  /** Whether the board's tier is one the hint finishes by deduction. */
  deduced: boolean;
  /** How many positions had nothing wrong on them: after a gesture, and after
   * steps of the opening plan played out of their order. */
  rightEntries: number;
  /** How many of those were steps of the plan. */
  outOfOrder: number;
  /** Each right entry the hint did not finish the board from. */
  stalled: string[];
}

const swept = new Map<string, Swept>();

function sweep(id: string, game: AnyGame): Swept {
  const known = swept.get(id);
  if (known) return known;
  const params = gatePresets(game)[0].params;
  const gameId = `${game.encodeParams(params, true)}:${dealt(game, params).desc}`;

  let current: unknown = null;
  let made: unknown[] = [];
  // A hint that names its targets has its clicks planned on the game's own
  // moves, made on a copy of the board; those are not moves the midend made,
  // so the plan reads the game as it is and only the midend's moves are heard.
  const { targets: _planned, ...hint } = game.hint;
  const heard: AnyGame = {
    ...game,
    executeMove: (state: unknown, move: unknown) => {
      made.push(move);
      current = game.executeMove(state, move);
      return current;
    },
    hint: game.hint.targets
      ? {
          ...hint,
          gesture: (state, ui, ds, _move, step) =>
            hintGesture(game, state, ui, ds, step),
        }
      : game.hint,
  };
  const fresh = (): Midend<unknown, unknown, unknown, unknown, unknown> => {
    const m = new Midend(heard);
    expect(m.newGameFromId(gameId), `${id}: its own board did not load`).toBeNull();
    return m;
  };
  // A board laid out by its first move (Mines) has no answer until then, so
  // the hint's first move opens it, here and before every gesture.
  const answered = fresh();
  let opening: unknown[] = [];
  if (answered.solve() === NOT_STARTED) {
    expect(answered.executeHint(), `${id}: no hint to lay the board out`).toBeNull();
    opening = made.slice();
    expect(answered.solve(), `${id}: Solve refused its own board`).toBeNull();
  }
  const answer = current;
  expect(game.status(answer), `${id}: Solve did not solve`).toBe("solved");
  const open = (): Midend<unknown, unknown, unknown, unknown, unknown> => {
    const m = fresh();
    m.playMoves(opening);
    made = [];
    return m;
  };

  const rs = randomNew(`wrong-entry-${id}`);
  // On a tier that allows trial and error the hint may stop on any position.
  const deduced = !permitsSearch(game, params);
  const result: Swept = {
    wrongEntries: 0,
    unnamed: [],
    deduced,
    rightEntries: 0,
    outOfOrder: 0,
    stalled: [],
  };
  /** Ask the hint to finish from a position with nothing wrong on it. */
  const finishFrom = (position: unknown, entry: string): void => {
    // A board the clock is held on is one only Undo leaves (a mine trodden
    // on): there is nothing to finish from it.
    if (game.deal.timerHolds?.(position)) return;
    result.rightEntries++;
    let ran: string | null = null;
    try {
      if (!hintFinishes(game, position)) ran = "the hint refused";
    } catch (thrown) {
      ran = `threw: ${thrown instanceof Error ? thrown.message : String(thrown)}`;
    }
    if (ran !== null) result.stalled.push(`${entry} -> ${ran}`);
  };

  let start = game.newState(params, dealt(game, params).desc);
  for (const move of opening) start = game.executeMove(start, move);
  const plan = deduced ? game.hint.plan(start) : undefined;
  const steps = plan?.ok ? plan.steps : [];
  const alone = steps.map((_, i) => [i]);
  // Drawn from a stream of their own, so the gestures stay the ones measured.
  const pairRs = randomNew(`out-of-order-${id}`);
  const pairs = Array.from({ length: steps.length > 1 ? PAIRS : 0 }, () =>
    [randomUpto(pairRs, steps.length), randomUpto(pairRs, steps.length)].sort(
      (a, b) => a - b,
    ),
  );
  for (const picked of [...alone, ...pairs]) {
    let position = start;
    try {
      for (const i of picked) position = game.executeMove(position, steps[i].move);
    } catch {
      // A step that leans on the ones before it is no entry by itself.
      continue;
    }
    // A step the hint would make is right where it means the same played
    // early, and one that does not (a turn of a tile turned twice) is left to
    // the check to name.
    if (game.mistakes?.find?.(position).length) continue;
    result.outOfOrder++;
    finishFrom(position, `plan steps ${picked.join(" and ")}`);
  }

  const more = (n: number): boolean =>
    n < GESTURES || (result.wrongEntries === 0 && n < MOST_GESTURES);
  for (let n = 0; more(n); n++) {
    const m = open();
    randomGesture(m, m.size({ w: 600, h: 600 }), rs, GESTURE_KINDS[n % 3]);
    if (made.length === 0) continue;
    const position = current;
    let onAnswer = answer;
    try {
      for (const move of made) onAnswer = game.executeMove(onAnswer, move);
    } catch {
      // A move the solved board refuses is one the answer has no room for.
      onAnswer = null;
    }
    if (onAnswer !== null && game.status(onAnswer) === "solved") {
      if (deduced && !game.mistakes?.find?.(position).length)
        finishFrom(position, JSON.stringify(made));
      continue;
    }
    result.wrongEntries++;
    if (game.mistakes?.find?.(position).length) continue;
    const entry = JSON.stringify(made);
    // A hint that deduces from the player's entries may throw on a wrong one
    // it was never meant to be handed, and that is the finding, not a crash.
    let told: string;
    try {
      if (hintFinishes(game, position)) continue;
      const verdict = m.check();
      if (verdict.kind === "dead-end" && verdict.reason !== CONTRADICTION_UNLOCALIZED)
        continue;
      told = JSON.stringify(verdict);
    } catch (thrown) {
      told = `threw: ${thrown instanceof Error ? thrown.message : String(thrown)}`;
    }
    result.unnamed.push(`${entry} -> ${told}`);
  }
  swept.set(id, result);
  return result;
}

describe("Check & save names a wrong entry", () => {
  it("swept a populated registry", () => {
    expect(REGISTERED_GAME_COUNT).toBeGreaterThanOrEqual(50);
    expect(CHECKED.length).toBeGreaterThanOrEqual(40);
  });

  for (const [id, game] of CHECKED) {
    it(`${id}: no wrong entry goes unnamed`, () => {
      expect(
        sweep(id, game).unnamed,
        `${id}: an entry the answer contradicts, from which the hint cannot ` +
          "finish, and `findMistakes` returns nothing. Compare the player's " +
          "entries with the answer there (docs/solver-and-generator.md " +
          '§ "Self-validating games run their rule checker")',
      ).toEqual([]);
    });
  }

  for (const [id, game] of CHECKED) {
    it(`${id}: the hint finishes from every right entry`, () => {
      expect(
        sweep(id, game).stalled,
        `${id}: a position with nothing wrong on it that the hint does not ` +
          "finish the board from. A rule that reads the board must conclude " +
          "no less from one that says more (docs/hints.md " +
          '§ "A hint carries on from an entry the player made first")',
      ).toEqual([]);
    });
  }

  // What reads across the games is asked of the games whose cases ran, so a
  // run scoped to one game sweeps that game alone (`testing/game-scope.ts`).
  const ran = CHECKED.filter(([id]) => inSweep(id));

  it("made a wrong entry in every game but the ones it says it cannot", () => {
    const none = ran.filter(([id, game]) => sweep(id, game).wrongEntries === 0);
    expectLedger(
      none.map(([id]) => id),
      Object.fromEntries(Object.entries(UNREACHED).filter(([id]) => inSweep(id))),
      {
        table: "UNREACHED",
        file: "src/guards/wrong-entry-check.test.ts",
        found: "games in which no gesture made a wrong entry",
        add: "find why the gestures enter nothing the answer contradicts, or add it with why no entry of the game can be wrong",
      },
      [
        workingRowExemption(
          ran.map(([id]) => id),
          "a guess is a probe and never a claim, and what the player claims is a rule-out, which leaves a solved board solved",
        ),
      ],
    );
  });

  it("played a step of the plan out of its order in every game that deduces", () => {
    const none = ran.filter(([id, game]) => {
      const r = sweep(id, game);
      return r.deduced && r.outOfOrder === 0;
    });
    expect(none.map(([id]) => id)).toEqual([]);
  });

  itOverWholeSweep("played twenty steps out of their order in most games", () => {
    const reached = CHECKED.filter(([id, game]) => sweep(id, game).outOfOrder >= 20);
    expect(reached.length).toBeGreaterThanOrEqual(35);
  });
});
