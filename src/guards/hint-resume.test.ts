/**
 * Cross-game guarantee: a hint can always make progress from *any* mid-game
 * position, and following hints solves the board.
 *
 * This is the uniform "solve from the middle" check, applied to every
 * hint-bearing game through the shared `Game` interface. It exists because two
 * games shipped a real bug of the same shape — a hint that gives up (or loops)
 * when asked from a position the player reached by their own play, even though
 * the board is still solvable:
 *
 *  - **Singles** — its deductive `solveSpecific` only ran from an empty board
 *    (upstream's sole use); resumed from the player's marks, the cascade never
 *    propagated from those marks and the solver stalled ("No further move").
 *  - **Untangle** — its aux-walk re-suggested a no-op move forever once a
 *    vertex sat on its (jittering) target pixel.
 *
 * The probe drives the importable scenario both bugs traveled: ask for a fresh
 * hint from a position the plan reached, as the app does after a self-played
 * move drops any stored plan, and follow it. It asks afresh at up to
 * `RESUME_RECOMPUTES` (`testing/hint-games.ts`) evenly spaced moves of each board and follows the plan in
 * between, which exercises resumption from many arbitrary partial positions; a
 * correct hint must never give up before solved.
 */
import { describe, expect, it } from "vitest";
import { permitsSearch } from "../engine/contract/difficulty.ts";
import type { HintStep } from "../engine/contract/game.ts";
import {
  DEDUCTION_EXHAUSTED,
  SEARCH_OUT_OF_REACH,
} from "../engine/contract/hint-refusal.ts";
import { NO_FLASH } from "../engine/render/win-wave.ts";
import { dealt } from "../engine/testing/dealt.ts";
import {
  type AnyGame,
  gatePresets,
  HINT_GAMES,
  resumeStride,
  SEARCH_REACH_GAMES,
} from "../engine/testing/hint-games.ts";
import { expectLedger } from "../engine/testing/ledger.ts";
import { ringCrossings } from "../engine/testing/mark-shape.ts";
import { preferredDrawState } from "../engine/testing/preferred-draw-state.ts";
import { type DrawOp, RecordingDrawing } from "../engine/testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../engine/testing/render-scenario.ts";
import { sameState } from "../engine/testing/same-state.ts";
import { inSweep, itOverWholeSweep } from "../engine/testing/slow.ts";
import { FIRST_SHARE, ofThisShare, shareFloor } from "../engine/testing/sweep-share.ts";

/** Walk a fresh board to solved, recomputing the hint after every move.
 * Returns the move count, or throws with a diagnostic if a hint gives up or
 * the walk fails to converge.
 *
 * `permitsSearch` says whether this board's tier is one whose boards may need
 * trial and error — derived from the tier's *name*, since `Unreasonable` is the
 * collection's promise about search (docs/solver-and-generator.md § "Check, Tactic, Search").
 * On such a board a refusal is the honest end of the road rather than a defect,
 * so the walk accepts it — but only with the collection's single wording for it,
 * because a refusal that does not tell the player trial and error is expected
 * reads exactly like a broken hint. */
function solveByHints(
  game: AnyGame,
  params: unknown,
  at: string,
  permitsSearch: boolean,
  boundedSearch: boolean,
): number {
  const { desc, aux } = dealt(game, params);
  let state = game.newState(params, desc);
  // A loop shows as a round of hints that leaves the board as it was; the
  // cap only stops a walk that wanders. It is not the first plan's length: a
  // game may cut a plan short (Mosaic's 24 steps), and a 50×50 Mosaic takes
  // more than a thousand moves.
  const first = game.hint.plan(state, aux);
  const planned = first?.ok ? first.steps.length : 0;
  const cap = Math.max(MOVE_CAP, 2 * planned);
  const stride = resumeStride(planned);
  for (let moves = 0; moves < cap; ) {
    if (game.status(state) === "solved") return moves;
    // The midend's own question before every hint. A board the hints led to
    // has nothing wrong on it, so a mistake here is a hint leading the player
    // astray or a `findMistakes` flagging a sound board, and the midend would
    // refuse the next hint either way.
    const wrong = game.mistakes?.find?.(state).length ?? 0;
    if (wrong > 0) {
      throw new Error(
        `${at}:findMistakes reports ${wrong} after ${moves} hinted moves`,
      );
    }
    const res = game.hint.plan(state, aux);
    if (!res) throw new Error(`${at}:game has no hint() method`);
    if (!res.ok) {
      acceptRefusal(res.error, at, moves, permitsSearch, boundedSearch);
      return moves;
    }
    // The plan's next `stride` steps, as a player pressing Hint again plays
    // them: each refreshed against the board it meets, and one already
    // resolved passed over. The first is always played, so a walk that
    // recomputes every move is the stride of one.
    let played = 0;
    const before = state;
    for (const step of res.steps) {
      if (played > 0 && game.status(state) === "solved") break;
      const live =
        played > 0 && game.hint.refreshStep ? game.hint.refreshStep(step, state) : step;
      if (live === null) continue;
      state = game.executeMove(state, live.move);
      if (++played === stride) break;
    }
    if (sameState(before, state))
      throw new Error(
        `${at}:${played} hinted moves after ${moves} changed nothing (loop)`,
      );
    moves += played;
  }
  throw new Error(`${at}:did not converge within ${cap} moves (wandering?)`);
}

/** Throws unless a refusal `error`, met after `moves` hinted moves, is an
 * honest end of the walk: a searching hint's out of its reach, or a board
 * whose tier permits search running out of deduction, each in the
 * collection's one wording for it. */
function acceptRefusal(
  error: string,
  at: string,
  moves: number,
  permitsSearch: boolean,
  boundedSearch: boolean,
): void {
  if (boundedSearch) {
    if (error !== SEARCH_OUT_OF_REACH) {
      throw new Error(
        `${at}:a hint that plans by searching ran out after ${moves} moves and said "${error}" — the only honest thing past its reach is the collection's one wording for that`,
      );
    }
    return;
  }
  if (!permitsSearch) {
    throw new Error(`${at}:hint gave up after ${moves} moves: "${error}"`);
  }
  if (error !== DEDUCTION_EXHAUSTED) {
    throw new Error(
      `${at}:ran out of deduction after ${moves} moves and said "${error}" — a board whose tier permits search must use the collection's one wording for it`,
    );
  }
}

/** The moves a walk may take before it is called wandering, where its first
 * plan is shorter: each hint round must change the board, so a walk this
 * long without solving keeps changing it to no end. */
const MOVE_CAP = 20_000;

/**
 * The games whose hint **plans by searching ahead a bounded number of moves**,
 * rather than by deducing.
 *
 * They are the one population this walk's central promise cannot hold. A
 * deductive hint is either complete for its tier or its tier says out loud that
 * search may be needed, so on a sound board it always has something true to
 * say. A searching hint has a *reach* instead: past it there is no honest
 * answer but "I did not find one", and no budget makes that go away — Sixteen's
 * tangled 5×5 endgames are a dozen moves from home with a branching factor of
 * 40, and each further ply costs about 40×. Such a game passes this walk on the
 * seeds it is given and could go red truthfully on a new one, which would be
 * the guard reporting the truth rather than a regression.
 *
 * **Derived from what the game is, never declared**: `SEARCH_REACH_GAMES` in
 * `testing/hint-games.ts`, the games whose own code names the refusal.
 */
const BOUNDED_SEARCH_HINTS = SEARCH_REACH_GAMES;

/**
 * Why each derived member is excused the walk's promise, **and what covers the
 * largest board the gate no longer walks for it** — one line per member,
 * asserted below to be exactly the derivation.
 *
 * The ledger is attached to the *members*, not to the enrollment: the guard
 * still works out who by reading the games, and this only records what a source
 * scan cannot see, which is whether the reach is a real limit or a bug. An
 * empty derivation would silently restore the old behavior with every
 * assertion here still passing, so the equality is this sweep's vacuity guard
 * as well as its ledger.
 *
 * **The second sentence is load-bearing.** A member whose walk the gate
 * slices to its modes' smallest boards (the slide planner's, see `gatePresets`)
 * has to name the test that still walks a full-size board on every commit; one
 * the gate walks whole says so. A new member joins the derivation by *having*
 * the refusal and fails the equality below until someone writes that sentence,
 * which is the point of deriving the population and attaching the reason to
 * the member (`docs/doctrine.md` § "Convention over configuration").
 */
const SEARCH_REACH: Record<string, string> = {
  blackbox:
    "Once no laser settles a square on its own and none left to fire would " +
    "tell more, searches for balls that send every laser where it went, within " +
    "a budget. Measured " +
    "over every preset, the search is needed on some boards and does not come " +
    "near the budget, and no walk has refused. " +
    "Largest board on every commit: this walk.",
  cube:
    "Plans by breadth-first searches toward a few squares fewer painted, " +
    "within an allowance of positions, and a custom arena far larger than " +
    "the presets can outrun it. Every preset measured stays under a quarter " +
    "of it, and every hinted roll lowers a potential, so no walk has cycled " +
    "or refused. Largest board on every commit: this walk.",
  wordguess:
    "Suggests a word by scoring the list against the words that still fit, " +
    "and refuses only where none fits, which no board that opens can reach: " +
    "its ID is refused unless its word is one a guess may be. The born " +
    "game's cases follow the hint to the answer on every preset. Largest " +
    "board on every commit: this walk.",
  guess:
    "Lists the rows that fit every score to suggest one, and a huge custom " +
    "board can exhaust the listing's budget before finding one. No preset " +
    "reaches it. Largest " +
    "board on every commit: this walk, which the gate does not slice for Guess.",
  pegs:
    "Finds a line of jumps by beam search and proves a position lost by an " +
    "exhaustive one with a budget, and positions random play leaves on the " +
    "33-hole and larger boards outrun the proof. A " +
    "walk that follows the hint never leaves a soluble position, so it has not " +
    "been seen refusing here. Largest board on every commit: this walk, which " +
    "the gate does not slice for Pegs.",
  samegame:
    "Finds an order of removals by a depth-first search that restarts with " +
    "its ties broken another way, within a budget, and proves a position " +
    "lost when one restart searches everything. Every opening measured on " +
    "every preset clears far inside the budget, and of 4,000 positions random " +
    "play left, one outran it. Largest board on every commit: " +
    "samegame-hint.test.ts, which walks a 15x20 board on recomputed hints " +
    "in the game's deep tier.",
  inertia:
    "Tours the gems by legs over the squares the ball can rest on, and gives " +
    "up only where the slides that map those squares pass its budget, which " +
    "no preset comes near; no walk has refused. Largest board on every " +
    "commit: this walk.",
  sokoban:
    "Finds a line of pushes by a best-first search from both ends, and every " +
    "dealt board is one it finishes from the opening; a position the player " +
    "reaches can still be past it, since a found line costs every push of " +
    "every position on the way. A hinted push shortens the plan wherever some " +
    "push does, which is nearly every push, so a cycle here would be " +
    "a defect in that rule and not the search's reach. Largest board on every " +
    "commit: this walk, which the gate does not slice for Sokoban.",
  slide:
    "Plans by an exhaustive breadth-first search for the exit, capped in " +
    "positions, and the generator deals no board past the cap. The worst " +
    "dealt board measured kept under a third of it and wandering barely moves " +
    "that, so it has not been seen refusing. Largest board on every commit: " +
    "this walk, which the gate does not slice for Slide, and 6x8 is the " +
    "largest board Slide allows.",
  netslide:
    "Plans by searching for an arrangement that powers the grid, and refuses " +
    "where neither of its searches reaches one nor finds a nearer board. It did " +
    "so where its whole plans led on dealt 4x6 boards, until its budget was " +
    "raised. Largest board on every commit: netslide.cases.yaml asks the hint " +
    "afresh after each move from one of those positions, with no aux. Its slow " +
    "cases walk dealt 4x6 boards of every mode and a 5x5.",
  twiddle:
    "Puts the tiles in place in reading order from a library of turn " +
    "sequences built for the board's shape, and refuses only where that " +
    "library holds no way on, which no menu board has met (4x3n3ro, two " +
    "blocks each over every row, does). Largest board on every commit: " +
    "twiddle.cases.yaml asks the hint afresh after each turn to solved on " +
    "dealt 3x3 boards of each mode, 4x4 boards and a 3x5n3; its slow cases " +
    "walk every larger menu board and a 4x4n3o.",
  sixteen:
    "Plans by searching for the finished board. Its tangled endgames are a " +
    "dozen moves out with a branching factor of 40, which no arrangement of " +
    "this machinery reaches. Largest board " +
    "on every commit: sixteen.cases.yaml walks a 5x5 endgame only the exact " +
    "bidirectional search can cross, with a fresh search per move, in the " +
    "fewest moves there are. Its walks over the boards that need the deep " +
    "search or the tangles are DEFERRED by owner decision, as the hint is " +
    "settled and not expected to change: they are that file's `slow` cases, " +
    "run by `npm run test:slow -- src/guards/born-game-cases.test.ts`. On " +
    "every commit, planners/slides.test.ts holds how tangles are counted.",
};

/**
 * **What this file's walk costs: covering the modes is nearly free and
 * covering the sizes is not**, because the slice takes each value on the
 * *smallest* preset offering it, and leaves each game's largest board to the
 * slow tier. The large line items are Loopy's tilings.
 *
 * The population is `gatePresets`, shared with every other cross-game sweep, so
 * the walk sees every tier and mode variant: a hint's refusals live on the Hard
 * and `Unreasonable` boards and the variants, which the easiest board alone
 * never reaches.
 *
 * **Proved rather than assumed**: capping Solo's hint recorder at
 * `DIFF_KSINGLE` instead of the board's own `kdiff` — the hint grown weaker than
 * the solver that graded the board, a Killer-only defect — leaves a slice keyed
 * on tier alone green and turns this one red on `solo-3x3 Killer Easy`, with
 * 64 recomputes a board (planted again 2026-10-27). (Solo's own
 * `solo-hint.test.ts` catches that plant too; what no per-game file asserts for
 * most of the collection is this walk's property, which is convergence from
 * arbitrary reached positions.)
 *
 * **A game that plans by *searching* walks no large board in any run but the
 * slow tier's**, and what still covers it on every commit is recorded per
 * member in `SEARCH_REACH` above: Sixteen's hand-picked 5×5 endgames in
 * `sixteen.cases.yaml`, and Netslide's wrapping 4×6 in
 * `netslide.cases.yaml`. The hand-picked boards are sharper than a
 * random one: they are the positions the hint actually gave up on.
 */
/** The hinting games whose Latin sweep this share walks. The other sweeps are
 * shared out by board ({@link CASES}). */
const SHARE_GAMES = ofThisShare(HINT_GAMES);

/**
 * The boards this share walks, of every hinting game's in turn, shared out one
 * board at a time: one game's boards can be most of a sweep (Loopy's were two
 * thirds of the frame sweep's time, 2026-12-24), and a share of games would
 * leave them all in one file. A game with no board is a case of its own, so the
 * share it falls to fails it.
 */
const CASES = ofThisShare(
  // Listing a game's boards deals some, so a scoped run lists its own games'.
  HINT_GAMES.filter(([name]) => inSweep(name)).flatMap(([name, game]) => {
    const presets: ({ title: string; params: unknown } | null)[] = gatePresets(game);
    return (presets.length > 0 ? presets : [null]).map((preset) => ({
      name,
      game,
      preset,
    }));
  }),
);

/** The boards of `name` this share walks. */
const boardsOf = (name: string): { title: string; params: unknown }[] =>
  CASES.flatMap((c) => (c.name === name && c.preset !== null ? [c.preset] : []));

/** A structural key for a game state — typed arrays rendered as plain arrays so
 * two states compare equal iff every field matches. Used to detect a `hint()`
 * that changed the state it was asked about.
 *
 * An object met a second time is written as a reference to its first position
 * rather than again. A state may share a cyclic structure — Loopy's grid, whose
 * dots list their edges and edges their dots — which plain `JSON.stringify`
 * cannot write at all; every field is still read at its first occurrence, so a
 * change to shared structure still changes the key. */
function stateKey(s: unknown): string {
  const seen = new Map<object, number>();
  return JSON.stringify(s, (_k, v) => {
    if (ArrayBuffer.isView(v) && !(v instanceof DataView))
      return Array.from(v as unknown as ArrayLike<number>);
    if (v instanceof Set) return [...v];
    if (v !== null && typeof v === "object") {
      const first = seen.get(v);
      if (first !== undefined) return `#ref${first}`;
      seen.set(v, seen.size);
    }
    return v;
  });
}

/** What the board draws for `state`: with `step` on display, or with no hint. */
function frameOf(game: AnyGame, state: unknown, step?: HintStep<unknown>): string {
  return JSON.stringify(opsOf(game, state, step));
}

function opsOf(game: AnyGame, state: unknown, step?: HintStep<unknown>): DrawOp[] {
  const rec = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
  const ds = preferredDrawState(game, state);
  game.redraw(rec, ds, {
    prev: null,
    state,
    dir: 1,
    ui: game.newUi(state),
    animTime: 0,
    flash: NO_FLASH,
    hint: step,
  });
  return rec.ops;
}

/**
 * Three promises about one plan, asked of the opening plan of every board of
 * the slice, one plan computed for all three, since computing it is most of
 * what each costs.
 *
 * **Breadth of board over depth of seed.** A rung that emits a stale step, or
 * a `hint()` that mutates, does it on every board that reaches the rung, and
 * the rungs are what a mode adds: Solo's four cage rungs fire on no board
 * `firstLeaf` can produce. So the walk takes one board of each value of each
 * axis, and a second board of one configuration would walk a code path the
 * first already did.
 */
// A suite with no case fails, and a scoped run may hold no board.
describe.runIf(CASES.length > 0)(
  "a kept hint plan leaves the board alone, and its every step changes it",
  () => {
    for (const [name, game] of HINT_GAMES) {
      const boards = boardsOf(name);
      if (boards.length === 0) continue;
      it(`${name}: asking changes nothing, and every plan step changes the board and its frame`, () => {
        for (const { title, params } of boards) {
          let judged = 0;
          const at = `${name}/${title}`;
          const { desc, aux } = dealt(game, params);
          let state = game.newState(params, desc);
          // A hint computes and *displays* a plan; it must leave the state
          // untouched, and the player applies a step by following it. (Owner-
          // reported: a Towers hint appeared to delete a pencil note. The note was
          // intact, a render bug drew the struck candidate invisibly, but the
          // guarantee is worth asserting directly: `hint()` is pure on the state.)
          const before = stateKey(state);
          const res = game.hint.plan(state, aux);
          expect(stateKey(state), `${at}: hint() mutated the state`).toBe(before);
          if (!res?.ok) continue; // a refusal has no steps to check
          let plain = frameOf(game, state);
          res.steps.forEach((step, i) => {
            // The frame the player sees with the step on display draws, and its
            // rings cross none of its text. A ring meets the board's content only
            // as the walk fills it in, so a fresh board's first steps alone
            // passed a ring that threw on any square showing a number.
            let shown: DrawOp[] = [];
            expect(() => {
              shown = opsOf(game, state, step);
            }, `${at}: plan step ${i}'s frame does not draw: "${step.explanation}"`).not.toThrow();
            expect(
              ringCrossings(shown),
              `${at}: plan step ${i}'s ring crosses text: "${step.explanation}"`,
            ).toEqual([]);
            const after = game.executeMove(state, step.move);
            // The engine guarantees a displayed step is never stale. The
            // trigger of a board of notes (auto-pencil resolving a later step)
            // has its own end-to-end test, `engine/fill/stale-hint.test.ts`;
            // this is the intrinsic form for every hint
            // game: a plan whose own steps, replayed in order (the exact-follow
            // path), include one that is already a no-op when reached.
            expect(
              sameState(state, after),
              `${at}: plan step ${i} is a no-op when reached (stale step)`,
            ).toBe(false);
            // A state holds more than the player is shown: a step can change a
            // count the game keeps and nothing it draws, and following it then
            // adds an Undo step that appears to do nothing. So the frame is
            // asked too. What a player sees is the board with no hint on it, or
            // with the step on it: a mark shown only for the square in focus (a
            // set Subsets has ruled out of a cell) changes no plain frame, and
            // the step that makes it puts its square in focus, so a step is
            // convicted only when both frames stand still.
            const plainAfter = frameOf(game, after);
            judged++;
            if (plainAfter === plain) {
              expect(
                frameOf(game, after, step) !== JSON.stringify(shown),
                `${at}: plan step ${i} changes nothing the board draws: "${step.explanation}"`,
              ).toBe(true);
            }
            state = after;
            plain = plainAfter;
          });
          framesJudged.set(at, judged);
        }
      });
    }
  },
);

/** How many steps the frame sweep judged, by board whose hint had a plan: its
 * vacuity guard, asserted in "the resume walk" below. */
const framesJudged = new Map<string, number>();

/**
 * The games the sweeps' population is held on: the fewest boards each is walked
 * on, over every share. One board a game, or a slice keyed on tier alone, is
 * under each. Asked of the population and not of the frames judged, since a
 * share holds only some of a game's boards.
 */
const BOARDS: Record<string, number> = {
  loopy: 15,
  solo: 10,
  mathrax: 7,
};

/** Each compiled game description's ladder, by its module's path. */
const LADDERS = import.meta.glob<readonly { readonly id: string }[]>(
  "../generated/games/*/*.compiled.ts",
  { eager: true, import: "ladder" },
);
/** The games whose ladder places the Latin library's naked single, which
 * says "ruled out in this cell", by their directory's name. Read from the
 * whole registry: a share may hold none of them. */
const PLACES_SINGLE = new Set(
  Object.entries(LADDERS)
    .filter(([, ladder]) => ladder?.some((rung) => rung.id === "latin.single"))
    .map(([path]) => path.split("/")[3]),
);
const LATIN: [string, AnyGame][] = HINT_GAMES.filter(([name]) =>
  PLACES_SINGLE.has(name),
);
const SHARE_LATIN = LATIN.filter(([name]) => SHARE_GAMES.some(([id]) => id === name));

if (FIRST_SHARE) {
  describe("the Latin-family sweep's games", () => {
    it("are every hinting game that places the Latin single", () => {
      // A glob that matched no module, or a renamed rung, would leave the
      // sweep walking nothing.
      expect(Object.keys(LADDERS).length).toBeGreaterThan(40);
      expect(LATIN.map(([name]) => name)).toContain("keen");
      expect([...PLACES_SINGLE].filter((id) => !LATIN.some(([n]) => n === id))).toEqual(
        [],
      );
    });
  });
}

// A suite with no case fails, and a share may walk no Latin game.
if (SHARE_LATIN.length > 0)
  describe("a Latin-family placement never falsely claims a naked single", () => {
    // The shared `latin.ts` solver records naked and hidden singles under one
    // `single` reason; a hint must re-derive which (engine/fill/candidates/latin-hint.ts) so it never
    // says "every other number/height has been ruled out in this cell" about a cell
    // that still visibly shows several candidates (owner-reported on Keen). Walk each
    // Latin game and assert the naked-single phrasing only ever appears on a cell
    // whose notes really are down to one candidate.
    //
    // **One board per sliced preset, not five of the easiest.** This walks a
    // board to solved, so a seed is expensive here; what the five seeds could
    // never reach is the modes, which is exactly where the shared solver's
    // reasons differ — Unequal's Adjacent clues, Keen's multiplication-only
    // cages, Group's hidden identity.
    for (const [name, game] of SHARE_LATIN) {
      it(`${name}: "ruled out in this cell" only on a genuine naked single`, () => {
        let judged = 0;
        for (const { title, params } of gatePresets(game)) {
          const at = `${name}/${title}`;
          const { desc, aux } = dealt(game, params);
          let state = game.newState(params, desc);
          // A Latin square's side, read off its grid (a fill board's
          // `values`): each game names it in its params its own way (`w`,
          // `order`, `o`).
          // biome-ignore lint/suspicious/noExplicitAny: structural state access.
          const w = Math.sqrt(((state as any).grid ?? (state as any).values).length);
          expect(Number.isInteger(w), `${at}: a grid that is not square`).toBe(true);
          // Each plan is followed step by step, as a player following the
          // hint meets it, and asked again only when it runs out: a plan is
          // most of the board, and asking it again after each move cost
          // Solo's Killer board half a minute.
          for (
            let plans = 0;
            plans < 200 && game.status(state) === "ongoing";
            plans++
          ) {
            const res = game.hint.plan(state, aux);
            if (!res?.ok) break;
            for (const step of res.steps) {
              // biome-ignore lint/suspicious/noExplicitAny: structural move/state access.
              const m = step.move as any;
              if (
                m.type === "set" &&
                !m.pencil &&
                // A game names its cell in its own noun (Salad's "square").
                /ruled out in this (cell|square)/.test(step.explanation)
              ) {
                // Group's `set` carries a cell list; the others carry `x`/`y`.
                const { x, y } = (m.cells?.[0] ?? m) as { x: number; y: number };
                // A note-less cell's single is the library's `regionsFull`, which
                // names the placed values; this sentence is for notes down to one.
                // Counted as set bits, which holds whichever bit a game gives a
                // value (Salad's symbol n is bit n-1, its empty mark a note too).
                // biome-ignore lint/suspicious/noExplicitAny: structural state access.
                const pen = (state as any).pencil[y * w + x] as number;
                let ncand = 0;
                for (let rest = pen; rest !== 0; rest &= rest - 1) ncand++;
                expect(
                  ncand,
                  `${at}: naked-single narration on a cell with ${ncand} candidates`,
                ).toBe(1);
                judged++;
              }
              state = game.executeMove(state, step.move);
            }
          }
        }
        // A regex over the game's own words empties without a sound when the
        // sentence is reworded; every game walked here narrates a single.
        expect(judged, `${name}: no naked-single sentence was met`).toBeGreaterThan(0);
      });
    }
  });

// A check that walks nothing, so the first share holds it for every share.
if (FIRST_SHARE) {
  describe("the games excused the walk's promise are derived, and each is accounted for", () => {
    it("every game that plans by searching has a ledger entry, and nothing else does", () => {
      expectLedger(BOUNDED_SEARCH_HINTS, SEARCH_REACH, {
        table: "SEARCH_REACH",
        file: "src/guards/hint-resume.test.ts",
        found: "games whose hint refuses a search out of its reach",
        add: "add it with why the reach is the puzzle's limit and which test walks its largest board",
      });
    });
  });
}

describe.runIf(CASES.length > 0)("a hint can solve from any mid-game position", () => {
  for (const [name, game] of HINT_GAMES) {
    const cases = CASES.filter((c) => c.name === name);
    if (cases.length === 0) continue;
    // Heavy, deterministic work: the boards are the shared deals, and only the
    // wall-clock varies, stretching several-fold under full-suite CPU
    // saturation. That is why nothing here is clock-gated — the assertion is on
    // the *result*. See docs/testing.md § "Seed-deterministic, never clock-gated".
    it(`${name}: following hints one move at a time always reaches solved`, () => {
      for (const { preset } of cases) {
        // Per-game vacuity: a presets menu that flattened to nothing would
        // leave this loop asserting nothing while reporting health.
        expect(preset, `${name}: no preset to walk`).not.toBeNull();
        if (preset === null) continue;
        const { title, params } = preset;
        const search = permitsSearch(game, params);
        const bounded = BOUNDED_SEARCH_HINTS.includes(name);
        // **This walk buys breadth over presets; a board count is not the dial
        // to turn.** One board a preset: the slow tier widens the *presets*,
        // and a game's *largest* board costs as much as many small ones,
        // because this walk is quadratic in board size twice over — one full
        // hint recompute per move, and more moves on a bigger board. Another
        // board of the easiest preset finds less than looking at a hard one.
        expect(() =>
          solveByHints(game, params, `${name}-${title}`, search, bounded),
        ).not.toThrow();
        walkedCases++;
      }
    });
  }
});

/** How many (preset, seed) walks actually ran in this share — the sweep-wide
 * vacuity guard. Accumulated above, asserted below, which runs last because it
 * is registered last. */
let walkedCases = 0;

describe("the resume walk", () => {
  // Each share is held to its part of the whole sweep's floor, since a share
  // holds about its part of the boards and the games.
  itOverWholeSweep("covered enough boards to mean something", () => {
    // **The floor has to sit above the ways the slice can silently collapse,**
    // not merely above zero — that is what makes it a vacuity guard rather than
    // a decoration: one board per game, or a slice keyed on tier alone, both
    // walk well under 100, and the axis slice walks well over it. The floor
    // therefore separates "sliced by axis" from both collapses, with slack
    // under the true count, so it is not a ratchet a legitimate change has to
    // bump.
    expect(walkedCases).toBeGreaterThan(shareFloor(100));
  });

  if (FIRST_SHARE)
    it("walks a board of each axis, and not one a tier", () => {
      const games = new Map(HINT_GAMES);
      const short = Object.entries(BOARDS).filter(([id, floor]) => {
        const game = games.get(id);
        if (game === undefined) throw new Error(`${id} is not a hinting game`);
        return inSweep(id) && gatePresets(game).length < floor;
      });
      expect(short, "games walked on fewer boards than their axes ask").toEqual([]);
    });

  itOverWholeSweep("judged frames of nearly every board", () => {
    // A board's hint may refuse from the start; a sweep whose plans stopped
    // coming, or came empty, would judge few.
    const judged = [...framesJudged.values()].filter((n) => n > 0).length;
    expect(judged).toBeGreaterThanOrEqual(Math.floor(0.8 * CASES.length));
  });
});
