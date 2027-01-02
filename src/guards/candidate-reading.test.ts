/**
 * Cross-game guarantee for the "Hints pencil in" preference
 * (`candidate-hint.ts`'s `CandidateReading`): a game that offers it keeps every
 * hint promise under whichever reading the player picks.
 *
 * Every other hint guard walks a game on its **default** reading, because it
 * asks for a hint with no `Ui` and the game fills in its own. That leaves the
 * other reading unwalked, and the two are genuinely different plans: one
 * pencils every candidate in first, the other writes a cell's notes only when a
 * deduction strikes them or rests on them.
 *
 * **The population is derived**: every game whose `newUi` carries a
 * `candidateReading`. Carrying the field is what makes a game offer the choice,
 * so it is also what enrolls it here.
 *
 * **A step is read by what it does to the board**, the notes before and after
 * it (`effectOf`), never by the move's `type`: a move that is a list of ops
 * has no discriminant, and the board asks every game the same question. A
 * step's premise is addressed the same way, by cell on a grid and by region
 * on a graph (`premiseOf`).
 */
import { describe, expect, it } from "vitest";
import { permitsSearch } from "../engine/contract/difficulty.ts";
import { DRAFT_HINT, type HintStep } from "../engine/contract/game.ts";
import {
  type CandidateReading,
  candidateHint,
} from "../engine/fill/candidates/candidate-hint.ts";
import { dealt } from "../engine/testing/dealt.ts";
import { enrolledIn } from "../engine/testing/enrollment.ts";
import {
  type AnyGame,
  HINT_GAMES,
  resumeStride,
} from "../engine/testing/hint-games.ts";
import { boardWidth, dealtBoards } from "../engine/testing/presets.ts";
import { itOverWholeSweep } from "../engine/testing/slow.ts";

const READINGS: readonly CandidateReading[] = ["implicit", "populate"];

const OFFERING = enrolledIn((g) => typeof g.ui["candidateReading"] === "string");

const gameOf = (id: string): AnyGame => {
  const entry = HINT_GAMES.find(([g]) => g === id);
  if (!entry) throw new Error(`${id} offers the reading but has no hint`);
  return entry[1];
};

/** Every mode and tier, each on the smallest board offering it. */
const presetsOf = (game: AnyGame) => dealtBoards(game, { scalarEnds: false });

const uiFor = (game: AnyGame, state: unknown, reading: CandidateReading) => ({
  ...(game.newUi(state) as object),
  candidateReading: reading,
});

interface Cell {
  x: number;
  y: number;
}

/**
 * A board as this file reads it: one slot per element with its notes, and
 * whether the element is blank. Every note-taking game keeps its notes in
 * `pencil` (`mark-all.test.ts` reads the same field). An element is a cell
 * and its entries are `grid` (a fill board's `values`), 0 for blank. Its
 * width is a fill board's own, which on a board of parts is the row its parts
 * are stored in and not the squares the params count, and otherwise read off
 * the params it was dealt from (`boardWidth`).
 */
interface Board {
  notes: ArrayLike<number>;
  blank(i: number): boolean;
  width: number;
}

function boardOf(state: unknown, width: number | null): Board {
  const s = state as {
    grid?: ArrayLike<number>;
    values?: ArrayLike<number>;
    w?: number;
    pencil: ArrayLike<number>;
  };
  const grid = s.grid ?? s.values;
  if (!grid) throw new Error("a board with no grid");
  const w =
    (s.values === undefined ? null : s.w) ?? width ?? Math.sqrt(s.pencil.length);
  if (!Number.isInteger(w)) throw new Error("a board of unknown width");
  return { notes: s.pencil, blank: (i) => grid[i] === 0, width: w };
}

/**
 * What a step does to the notes, read off the board before and after it
 * rather than off the move: `fill` adds notes to several elements and nothing
 * else (the populate), `note` adds them to one (the implicit reading's note
 * leg), `strike` only removes. Map's moves are op lists with no `type` or
 * `kind` to read, and the board asks every game the same question.
 */
type Effect = "fill" | "note" | "strike" | "other";

function effectOf(before: unknown, after: unknown, width: number | null): Effect {
  const a = boardOf(before, width);
  const b = boardOf(after, width);
  let added = 0;
  let removed = false;
  for (let i = 0; i < a.notes.length; i++) {
    if (a.blank(i) !== b.blank(i)) return "other";
    if (b.notes[i] & ~a.notes[i]) added++;
    if (a.notes[i] & ~b.notes[i]) removed = true;
  }
  if (removed) return added === 0 ? "strike" : "other";
  return added > 1 ? "fill" : added === 1 ? "note" : "other";
}

/**
 * The elements a step reasons from whose notes must be on the board when it
 * is spoken: what it outlines, what it reads, and what it strikes from. Setup
 * rests on nothing, and a placement's or a note step's own element is what it
 * fills; a note leg outlines nothing, but a strike folded into the notes it
 * leaves (`candidate-walk.ts`'s `fold`) outlines its evidence like any strike.
 */
function premiseOf(
  board: Board,
  step: { highlights?: unknown },
  effect: Effect,
): readonly number[] {
  if (effect === "fill") return [];
  const strikes = effect === "strike";
  const w = board.width;
  const h = step.highlights as
    | { area?: Cell[]; reads?: Cell[]; targets?: Cell[] }
    | undefined;
  if (!h) return [];
  const rows = board.notes.length / w;
  const at = (c: Cell): number => c.y * w + c.x;
  // A step that writes or places its targets is not reasoning from them, even
  // where its evidence covers them (a cage it reads whole).
  const own = strikes ? [] : (h.targets ?? []).map(at);
  return [...(h.area ?? []), ...(h.reads ?? []), ...(strikes ? (h.targets ?? []) : [])]
    .filter((c) => c.x >= 0 && c.y >= 0 && c.x < w && c.y < rows)
    .map(at)
    .filter((i) => !own.includes(i));
}

/** The blank elements of `premise` on `state`, each with whether it carries
 * notes. */
function blanks(
  state: unknown,
  width: number | null,
  step: { highlights?: unknown },
  effect: Effect,
) {
  const board = boardOf(state, width);
  return premiseOf(board, step, effect)
    .filter((i) => board.blank(i))
    .map((i) => ({ element: i, noted: board.notes[i] !== 0 }));
}

/** Premise cells checked while blank, per reading: the vacuity count for the
 * premise check, which passes over nothing on a plan that never reasons from a
 * blank cell. */
const blankPremises: Record<CandidateReading, number> = { implicit: 0, populate: 0 };

/** Plans that took their own reading's setup, per reading: the vacuity count
 * for the setup check, which reads effects off the board and would agree about
 * a board reader that saw none. */
const seenSetUp: Record<CandidateReading, number> = { implicit: 0, populate: 0 };

/**
 * A hint asked for with no `Ui`, beside the one asked for with the game's own
 * fresh `Ui`. `candidateHint` given no `Ui` reads
 * `DEFAULT_CANDIDATE_READING`, so the two agree only where the game's `hint`
 * supplies its own `newUi` or starts on the convention.
 */
function withAndWithoutUi(
  game: Pick<AnyGame, "hint" | "newUi">,
  state: unknown,
  aux?: string,
) {
  // What the player is shown and what is played, step by step. A plan's steps
  // also carry closures, which no two builds of the same plan share.
  const shown = (res: ReturnType<AnyGame["hint"]["plan"]>) =>
    res.ok
      ? res.steps.map((s) => JSON.stringify([s.rung, s.explanation, s.move]))
      : null;
  return {
    bare: shown(game.hint.plan(state, aux)),
    own: shown(game.hint.plan(state, aux, game.newUi(state))),
  };
}

type Preset = ReturnType<typeof presetsOf>[number];

/** The most plans a board is followed through. */
const MOST_PLANS = 6;

/** Walk the hint of `game`'s board at `params` under `reading`: every step
 * is live, its blank premise is noted, its effects are the reading's own,
 * and following it finishes the board. */
function walkReading(
  game: ReturnType<typeof gameOf>,
  title: string,
  params: Preset["params"],
  reading: CandidateReading,
): void {
  const { desc, aux } = dealt(game, params);
  const width = boardWidth(game, params);
  let state = game.newState(params, desc);
  const asked = () => game.hint.plan(state, aux, uiFor(game, state, reading));
  let res = asked();
  if (!res.ok) {
    // A tier that allows trial and error may need it from the first
    // move: Group's Unreasonable 6x6 does on most boards.
    expect(permitsSearch(game, params), `${title}: refused on a fresh board`).toBe(
      true,
    );
    return;
  }
  const effects = new Set<Effect>();
  const follow = (step: HintStep<unknown>): void => {
    // Refreshing a step against the board it is about to be shown on
    // changes nothing: no strike of a note the board lacks, no note
    // step for a note already written, no placement in a filled cell.
    expect(game.hint.refreshStep?.(step, state), step.explanation).toBe(step);
    const next = game.executeMove(state, step.move);
    const effect = effectOf(state, next, width);
    effects.add(effect);
    // Every blank element the step reasons from shows its notes: the
    // premise is on the board, not left to be worked out
    // (docs/hints-candidates.md § "Two readings of an unmarked cell").
    const blank = blanks(state, width, step, effect);
    blankPremises[reading] += blank.length;
    expect(
      blank.filter((c) => !c.noted),
      step.explanation,
    ).toEqual([]);
    state = next;
  };
  // A plan may stop at the last step proved to serve, and the next goes on
  // from the board it leaves (`hint/serving.ts`).
  for (let plans = 0; res.ok && plans < MOST_PLANS; plans++) {
    for (const step of res.steps) follow(step);
    if (game.status(state) === "solved") break;
    res = asked();
  }
  // Each reading's own setup, and never the other's.
  expect(effects.has(reading === "implicit" ? "fill" : "note")).toBe(false);
  seenSetUp[reading] += effects.has(reading === "implicit" ? "note" : "fill") ? 1 : 0;
  if (!permitsSearch(game, params)) expect(game.status(state)).toBe("solved");
}

/** Play the board of `game` at `params` from the player's positions, the
 * plan asked for again after each stride of its steps, under the reading the
 * game does not start on. */
function resumeUnderOther(
  game: ReturnType<typeof gameOf>,
  title: string,
  params: Preset["params"],
): void {
  // The default reading is `hint-resume.test.ts`'s walk; this is its
  // twin for the reading the player may switch to.
  const { desc, aux } = dealt(game, params);
  let state = game.newState(params, desc);
  const born = game.newUi(state) as { candidateReading?: unknown };
  const other = READINGS.find((r) => r !== born.candidateReading);
  if (!other) throw new Error("two readings");
  const first = game.hint.plan(state, aux, uiFor(game, state, other));
  const planned = first.ok ? first.steps.length : 0;
  let asked = 0;
  for (let moves = 0; moves < 800; ) {
    if (game.status(state) === "solved") return;
    const res = game.hint.plan(state, aux, uiFor(game, state, other));
    if (!res.ok) {
      expect(permitsSearch(game, params), `gave up after ${moves} moves`).toBe(true);
      return;
    }
    // The plan's next `stride` steps, each refreshed against the board
    // it meets, as `hint-resume.test.ts` plays them.
    const stride = resumeStride(planned, asked++);
    let played = 0;
    for (const step of res.steps) {
      if (played > 0 && game.status(state) === "solved") break;
      const live =
        played > 0 && game.hint.refreshStep ? game.hint.refreshStep(step, state) : step;
      if (live === null) continue;
      state = game.executeMove(state, live.move);
      if (++played === stride) break;
    }
    if (played === 0) throw new Error(`${title}: a plan of resolved steps`);
    moves += played;
  }
  throw new Error(`${title}: did not converge`);
}

describe("a hint asked for with no Ui", () => {
  it("differs from the game's own where a hint drops the Ui it was not given", () => {
    // The defect the cases below exist for, on a game made to have it.
    const dropsIt: Pick<AnyGame, "hint" | "newUi"> = {
      newUi: () => ({ notes: null, candidateReading: "implicit" }),
      hint: {
        ...DRAFT_HINT,
        plan: (
          state: unknown,
          _aux?: string,
          ui?: { notes: null; candidateReading: CandidateReading },
        ) =>
          candidateHint(state, ui ?? null, (_state, prefs) => [
            { move: { type: "pencilAll" }, rung: "only", explanation: prefs.reading },
          ]),
      },
    };
    const { bare, own } = withAndWithoutUi(dropsIt, {});
    expect(bare).not.toEqual(own);
  });

  for (const id of OFFERING.ids) {
    it(`${id}: is the hint its own fresh Ui gets`, () => {
      const game = gameOf(id);
      const [{ params }] = presetsOf(game);
      const { desc, aux } = dealt(game, params);
      const { bare, own } = withAndWithoutUi(game, game.newState(params, desc), aux);
      expect(own?.length, `${id} refuses its first board`).toBeGreaterThan(0);
      expect(bare).toEqual(own);
    });
  }
});

describe("the hint-notes preference", () => {
  it("is offered by a derived population, each member with a hint and the pref", () => {
    // The vacuity guard: the registry the filter read, and the filter's catch.
    expect(OFFERING.population).toBeGreaterThanOrEqual(40);
    expect(OFFERING.ids.length).toBeGreaterThan(0);
    for (const id of OFFERING.ids) {
      const game = gameOf(id);
      // A reading the player cannot choose is a default nobody can change.
      expect(
        game.prefs?.some((p: { kw: string }) => p.kw === "hint-notes"),
        `${id} carries candidateReading but offers no hint-notes preference`,
      ).toBe(true);
    }
  });

  for (const id of OFFERING.ids) {
    const game = gameOf(id);
    describe(`${id}: every preset`, () => {
      for (const { title, params } of presetsOf(game)) {
        for (const reading of READINGS) {
          it(`${title}, ${reading}: every step is live and its premise noted when shown, and the plan finishes`, () =>
            walkReading(game, title, params, reading));
        }
        it(`${title}: resumes from the player's positions under the other reading`, () =>
          resumeUnderOther(game, title, params));
      }
    });
  }

  itOverWholeSweep("checked a blank premise cell under each reading", () => {
    // Runs after the walks above, in file order. Under the implicit reading
    // these are the cells a note leg wrote; under the populate reading, cells
    // the populate did.
    expect(blankPremises.implicit).toBeGreaterThan(0);
    expect(blankPremises.populate).toBeGreaterThan(0);
    expect(seenSetUp.implicit).toBeGreaterThan(0);
    expect(seenSetUp.populate).toBeGreaterThan(0);
  });
});
