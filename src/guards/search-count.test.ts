/**
 * A search tier's verdict against a count that shares none of its work. The
 * count assigns each open element every value its domain allows, prunes on
 * the rules alone and reads no ladder and no branch, so a branch of the
 * search's that meets the dealt answer before another, or drops an answer,
 * disagrees with it. Over every game that searches, on small boards: those
 * its deal draws before asking whether their answer is the only one, each
 * again with clues of the kinds the deal hides taken off.
 */

import { describe, expect, it } from "vitest";
import type { PresetMenu } from "../engine/contract/game.ts";
import { RetryLimitExceeded } from "../engine/contract/retry-limit.ts";
import type { Clues } from "../engine/fill/board.ts";
import {
  type FillBoard,
  heldValues,
  paramSpaceOf,
  spaceOf,
} from "../engine/fill/board.ts";
import type { DealtFillModule } from "../engine/fill/deal/context.ts";
import { keepingOf, shownOf } from "../engine/fill/deal/keeping.ts";
import { dealFill, fillDraws } from "../engine/fill/deal.ts";
import { elementsOf } from "../engine/fill/domain.ts";
import { aimedKind, elementCount, type FillParams } from "../engine/fill/game-id.ts";
import { searchAgainst, searches } from "../engine/fill/search.ts";
import { isAnswerOf } from "../engine/fill/solving.ts";
import { stateOf } from "../engine/fill/states.ts";
import { presetMenu } from "../engine/game-id/param-label.ts";
import { paramsError } from "../engine/game-id/params.ts";
import { randomNew, randomUpto } from "../engine/random/index.ts";
import type { ClueList } from "../engine/solve/describe-runtime.ts";
import { BORN_GAMES } from "../engine/testing/born-games.ts";
import type { AnyGame } from "../engine/testing/enrollment.ts";
import { FIXTURE_GAMES, fixtureModule } from "../engine/testing/fixture-games.ts";
import { itOverWholeSweep } from "../engine/testing/slow.ts";

type Module = DealtFillModule;

interface Subject {
  readonly id: string;
  readonly game: AnyGame;
  readonly module: Module;
}

const SUBJECTS: readonly Subject[] = [
  ...BORN_GAMES.filter((b) => !b.planning).map((b) => ({
    id: b.id,
    game: b.game,
    module: b.compiled as unknown as Module,
  })),
  ...FIXTURE_GAMES.map(([id, game]) => ({
    id,
    game,
    module: fixtureModule(id) as unknown as Module,
  })),
  // A module with no tiers has no search, and a mode that counts its answers
  // itself is asked before any (`answerHooks`), and tests its own count.
].filter(
  ({ module }) =>
    module.tiers !== undefined &&
    searches(module) &&
    stateOf(module)?.answers === undefined,
);

/** The elements the count may assign before it is given up as too large a
 * board to count. */
const COUNT_BUDGET = 400_000;

/** Draws of each size, and how many more are made of one that has not yet
 * met {@link SEVERAL} boards with another answer. */
const DRAWS = 6;
const MOST_DRAWS = 24;
const SEVERAL = 3;

/** Whether `board` has an answer other than `answer`, or `null` where the
 * count ran past {@link COUNT_BUDGET}. */
function otherAnswer(
  module: Module,
  board: FillBoard,
  answer: ArrayLike<number>,
): boolean | null {
  const sp = spaceOf(module, board);
  const open = elementsOf(module, sp).filter((c) => !board.fixed[c]);
  const g = Int16Array.from(board.values);
  let left = COUNT_BUDGET;
  const from = (i: number): boolean | null => {
    if (left-- === 0) return null;
    const held = heldValues(module, board, g);
    if (i === open.length)
      return isAnswerOf(module, board, held) && held.some((v, c) => v !== answer[c]);
    const c = open[i];
    let found: boolean | null = false;
    for (
      let d = module.domainOf(sp, board.dealt, c);
      d !== 0 && found === false;
      d &= d - 1
    ) {
      g[c] = 31 - Math.clz32(d & -d);
      const now = heldValues(module, board, g);
      if (module.violations(now, sp, board.dealt, board.variations).length === 0)
        found = from(i + 1);
    }
    g[c] = 0;
    return found;
  };
  return from(0);
}

/** The sizes to count: each menu entry's settings on the smallest board
 * they allow, and on the next smallest. A module whose deal climbs has no
 * draws, and deals no board at some small sizes, so every size it allows is
 * listed, smallest first, and the caller takes the first that deals. */
function sizesFor({ game, module }: Subject, climbs: boolean): FillParams[][] {
  const leaves = (m: PresetMenu<FillParams>): FillParams[] =>
    m.params !== undefined ? [m.params] : (m.submenu ?? []).flatMap(leaves);
  const allows = (p: FillParams): boolean => {
    if (paramsError(game as never, p, true) !== null) return false;
    // A square game's params carry no height, and read back square.
    const back = game.decodeParams(game.encodeParams(p, true)) as FillParams;
    if (back.w !== p.w || back.h !== p.h) return false;
    try {
      paramSpaceOf(module, p);
      return true;
    } catch {
      // A size the board's boxes do not tile (Solo's).
      return false;
    }
  };
  const sides = [2, 3, 4, 5, 6];
  const shapes = sides
    .flatMap((w) => sides.map((h) => [w, h] as const))
    .filter(([w, h]) => h === w || h === w + 1)
    .sort(([a, b], [c, d]) => a * b - c * d);
  const out = new Map<string, FillParams[]>();
  for (const preset of leaves(presetMenu(game as never) as PresetMenu<FillParams>)) {
    const allowed = shapes
      .map(([w, h]) => ({ ...preset, w, h, diff: module.tiers.length - 1 }))
      .filter(allows);
    for (const p of climbs ? allowed.slice(0, 1) : allowed.slice(0, 2))
      out.set(game.encodeParams(p, true), climbs ? allowed : [p]);
  }
  return [...out.values()];
}

interface Tally {
  one: number;
  several: number;
  /** Boards whose verdict the count contradicts. */
  readonly wrong: string[];
  /** Boards the search or the count gave up on. */
  unsettled: number;
}

function countSubject(subject: Subject): Tally {
  const { game, module } = subject;
  const { deal } = module;
  if (deal?.sample == null) throw new Error(`${subject.id} samples no answer`);
  const climbs = "scatter" in deal.sample && deal.sample.climb === true;
  const tally: Tally = { one: 0, several: 0, wrong: [], unsettled: 0 };
  for (const sizes of sizesFor(subject, climbs)) {
    const rs = randomNew(`count ${subject.id}`);
    const before = tally.several;
    const check = (board: FillBoard, g: Int16Array) => {
      // A clue taken off may leave the dealt answer none of the board's
      // (one dot a region).
      if (!isAnswerOf(module, board, g)) return;
      const verdict = searchAgainst(module, board, g);
      const other = otherAnswer(module, board, g);
      if (verdict.kind === "out-of-reach" || other === null) {
        tally.unsettled++;
        return;
      }
      const counted = other ? "several" : "one";
      tally[counted]++;
      if (verdict.kind !== counted)
        tally.wrong.push(
          `${game.encodeParams(sizes[0], true)}: the search says ${verdict.kind}, the count ${counted}, of the answer ${g.join("")}`,
        );
    };
    /** The board of `clues`, then with one clue, a half and three quarters
     * of those of each kind the deal hides taken off. */
    const thinned = (
      { cx }: ReturnType<typeof fillDraws>,
      clues: Clues,
      g: Int16Array,
    ) => {
      check(cx.board(clues), g);
      for (const part of [0, 0.5, 0.75]) {
        let fewer = clues;
        let took = 0;
        for (const key of cx.hide.kinds) {
          const shown = shownOf(fewer[key] as unknown as ClueList);
          if (shown.length === 0) continue;
          const n = Math.max(1, Math.floor(shown.length * part));
          for (let i = 0; i < n; i++) shown.splice(randomUpto(rs, shown.length), 1);
          took += n;
          fewer = keepingOf(
            fewer,
            key as never,
            shown,
            elementCount(deal, cx.sp, fewer, key),
          );
        }
        if (took > 0) check(cx.board(fewer), g);
      }
    };
    if (!climbs) {
      const draws = fillDraws(module, deal, sizes[0], rs);
      for (let i = 0, got = 0; i < 40 * MOST_DRAWS; i++) {
        if (got >= (tally.several - before < SEVERAL ? MOST_DRAWS : DRAWS)) break;
        const d = draws.draw(sizes[0].diff);
        if (d === null) continue;
        got++;
        thinned(draws, d.clues, d.g);
      }
      continue;
    }
    for (const p of sizes) {
      let dealt: { desc: string; aux: string };
      try {
        dealt = dealFill(module, deal, p, rs);
      } catch (e) {
        if (e instanceof RetryLimitExceeded) continue;
        throw e;
      }
      const draws = fillDraws(module, deal, p, rs);
      const board = (
        game as unknown as {
          newState(p: FillParams, desc: string): FillBoard;
        }
      ).newState(p, dealt.desc);
      thinned(
        draws,
        board.dealt,
        Int16Array.from(dealt.aux, (ch) => Number.parseInt(ch, 36)),
      );
      break;
    }
  }
  return tally;
}

describe("a search's verdict against a count of the answers", () => {
  const tallies = new Map<string, Tally>();

  for (const subject of SUBJECTS)
    it(`${subject.id}: its search agrees with the count`, () => {
      const tally = countSubject(subject);
      tallies.set(subject.id, tally);
      expect(tally.wrong).toEqual([]);
      expect(tally.unsettled, "boards too large to settle").toBe(0);
      expect(tally.one + tally.several).toBeGreaterThan(0);
    });

  // A verdict of "one" is what a broken branch order gives too, so each
  // branch must have been asked of boards with several answers.
  itOverWholeSweep("met boards with several answers, by either branch", () => {
    const several = (aimed: boolean) =>
      SUBJECTS.filter((s) => (aimedKind(s.module) !== null) === aimed).reduce(
        (n, s) => n + (tallies.get(s.id)?.several ?? 0),
        0,
      );
    expect(several(true)).toBeGreaterThan(5);
    expect(several(false)).toBeGreaterThan(100);
  });
});
