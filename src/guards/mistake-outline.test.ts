/*
 * **Check & Save outlines a wrong entry that breaks no rule yet**, in every
 * game born from its description.
 *
 * A live error mark shows a broken rule as the player plays; an entry the
 * answer disagrees with and no rule refuses yet is shown only by Check &
 * Save, and only if the overlay draws it. So on a board dealt from a fixed
 * seed, the first open cell whose other value draws no error is given that
 * value; Check & Save then counts a mistake for each square that move
 * wrote wrong (one, or a tile's two ends), and the frame draws in the error
 * color.
 *
 * The population is the born games (`testing/born-games.ts`) on the fill
 * board, which is its values and the cells the deal fixed. A planning game
 * has no entry an answer could disagree with, and says why it has no check.
 */
import { describe, expect, it } from "vitest";
import { COL_ERROR } from "../engine/color/roles.ts";
import { JOINED } from "../engine/fill/bands/bands.ts";
import type { FillModule } from "../engine/fill/board.ts";
import { turnedValues } from "../engine/fill/turning/turning.ts";
import {
  BORN_GAMES,
  bornProbedByRows,
  bornWithoutNotes,
  opened,
  openingMoves,
} from "../engine/testing/born-games.ts";
import { dealt } from "../engine/testing/dealt.ts";
import { dealtBoards } from "../engine/testing/presets.ts";
import { renderScenario } from "../engine/testing/render-scenario.ts";

interface FillBoard {
  readonly values: Uint8Array;
  readonly fixed: Uint8Array;
}

/** How many ops a frame draws in the error color, as a line or as a shape's
 * fill or edge (a domino is a polygon). */
const errorOps = (r: ReturnType<typeof renderScenario>): number =>
  r.recording.ops.filter((o) =>
    (["color", "fill", "outline"] as const).some(
      (k) => k in o && (o as Partial<Record<typeof k, number>>)[k] === COL_ERROR,
    ),
  ).length;

const FILL_GAMES = BORN_GAMES.filter((b) => !b.planning);

/** Whether a player of born game `id` makes nothing a check could find wrong. */
const claimsNothing = (id: string, play: object): boolean =>
  (bornProbedByRows(id) && bornWithoutNotes(id)) || "cards" in play;

describe("Check & Save outlines a wrong entry that breaks no rule", () => {
  it("reads a real population", () => {
    expect(FILL_GAMES.length).toBeGreaterThanOrEqual(14);
  });

  for (const { id, game, compiled } of FILL_GAMES)
    it(`${id}: its first board, one wrong entry`, () => {
      // A board of bands is entered by joining two lines, which parts them from
      // each other line at the peg: one mistake, however many pairs it writes.
      const banded = "bands" in (compiled["play"] as object);
      const spanned = "spans" in (compiled["play"] as object);
      // Beside rows with no notes a player marks nothing a check could read.
      // Nor on a board of cards, where nothing the player does is a claim.
      if (claimsNothing(id, compiled["play"] as object)) {
        expect(game.mistakes?.find, `${id} has a mistake check`).toBeUndefined();
        expect(game.notApplicable?.["mistakes.find"], `${id} says why`).toBeDefined();
        return;
      }
      expect(game.mistakes?.find, `${id} has no mistake check`).toBeDefined();
      const { params } = dealtBoards(game, { scalarEnds: false })[0];
      const board = `${game.encodeParams(params, true)}:${dealt(game, params).desc}`;
      const start = game.newState(params, dealt(game, params).desc);
      // A probed board is judged once opened, and a frame replays the opening.
      const opening = openingMoves(id, game, start);
      const fresh = opened(id, game, start) as FillBoard;
      const solved = game.solve(fresh, fresh);
      if (!solved.ok) throw new Error(`${board}: no answer (${solved.error})`);
      const done = game.executeMove(fresh, solved.move) as FillBoard;
      // A board of written rows enters notes alone in its grid, and its
      // answer is the held one.
      if (bornProbedByRows(id)) {
        const held = (fresh as unknown as { held: ArrayLike<number> }).held;
        const moves = [{ notes: [0, 1 << (held[0] === 1 ? 2 : 1)] }];
        const shown = renderScenario({
          game,
          id: board,
          moves: [...opening, ...moves],
          showMistakes: true,
        });
        expect(shown.mistakeCount, `${board}: the answer struck`).toBe(1);
        expect(errorOps(shown), `${board}: the answer struck, drawn`).toBeGreaterThan(
          0,
        );
        return;
      }
      // A board of turned pieces holds the answer in how its squares lie, and
      // its values are the player's notes.
      const answer =
        "turns" in (compiled["play"] as object)
          ? turnedValues(compiled as unknown as FillModule, done as never)
          : done.values;
      // The values the player enters: those the answer holds on open cells.
      const entered = [
        ...new Set(Array.from(answer).filter((v, c) => !fresh.fixed[c] && v !== 0)),
      ].filter((v) => !banded || v === JOINED);
      expect(entered.length, `${board}: values entered`).toBeGreaterThan(0);
      const found = quietWrongEntry(
        { game, board, fresh, opening, spanned },
        answer,
        entered,
      );
      if (found === null)
        throw new Error(`${board}: no wrong entry that breaks no rule`);
      const { c, v, moves } = found;
      // A square played whole with its part writes the part's others too,
      // and a line its every edge, which is one mistake.
      const after = (game.executeMove(fresh, moves[0]) as FillBoard).values;
      const written = after.filter(
        (x, d) => x !== fresh.values[d] && x !== answer[d],
      ).length;
      const wrong = spanned || banded ? Math.min(written, 1) : written;
      expect(wrong, `${board}: ${v} at ${c}, written wrong`).toBeGreaterThan(0);
      const shown = renderScenario({
        game,
        id: board,
        moves: [...opening, ...moves],
        showMistakes: true,
      });
      expect(shown.mistakeCount, `${board}: ${v} at ${c}`).toBe(wrong);
      expect(errorOps(shown), `${board}: ${v} at ${c}, drawn`).toBeGreaterThan(0);
    });
});

/** A board under test: its game, id, opened state, the moves that open it,
 * and whether its values are lines across spans. */
interface Tried {
  readonly game: (typeof FILL_GAMES)[number]["game"];
  readonly board: string;
  readonly fresh: FillBoard;
  readonly opening: readonly unknown[];
  readonly spanned: boolean;
}

/** The first value `v` entered at an open square `c` other than the answer's
 * that the board takes and that breaks no rule it draws: the wrong entry
 * only Check & Save can find; `null` where there is none. */
function quietWrongEntry(
  { game, board, fresh, opening, spanned }: Tried,
  answer: ArrayLike<number>,
  entered: readonly number[],
): { c: number; v: number; moves: { set: number[] }[] } | null {
  for (let c = 0; c < answer.length; c++) {
    if (fresh.fixed[c]) continue;
    for (const v of entered) {
      if (v === answer[c]) continue;
      // A line with fewer than the answer's is short, not wrong.
      if (spanned && v < answer[c]) continue;
      const moves = [{ set: [c, v] }];
      // An edge no line runs along takes no value on a board of spans.
      try {
        game.executeMove(fresh, moves[0]);
      } catch {
        continue;
      }
      if (
        errorOps(renderScenario({ game, id: board, moves: [...opening, ...moves] })) > 0
      )
        continue;
      return { c, v, moves };
    }
  }
  return null;
}
