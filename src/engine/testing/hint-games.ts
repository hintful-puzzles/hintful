/**
 * The enrolled set for every cross-game hint guard — **derived from the
 * registry, never authored**: a game is enrolled iff its hint is written (it is
 * not `DRAFT_HINT`), and every file importing `HINT_GAMES` iterates it.
 *
 * A hand-maintained list is a thing a session has to remember, and a game left
 * off it gets none of the guards, silently: *a guard blind to a game cannot fire
 * on it.*
 *
 * **A game whose hint is `DRAFT_HINT` is a draft** (docs/hints.md § "The quality
 * bar"), and joins every guard here the moment its hint is written.
 *
 * Dev/test-only; never imported by production code.
 */
import { hasHint } from "../contract/game.ts";
import type { Narration } from "../contract/hint-words.ts";
import { bornUnprobed, bornWithoutPlanner } from "./born-games.ts";
import { type AnyGame, gamesUsing, REGISTERED_GAMES } from "./enrollment.ts";
import { dealtBoards } from "./presets.ts";
import { SLOW_TESTS_ENABLED } from "./slow.ts";

export type { AnyGame };

/** Every registered game whose hint is written, in `REGISTERED_GAMES`' stable
 * order. */
export const HINT_GAMES: [string, AnyGame][] = REGISTERED_GAMES.filter(([, game]) =>
  hasHint(game),
);

/**
 * The games whose hint **plans by searching** rather than by deducing — derived
 * from each game's own code (it calls the shared slide planner), never
 * declared. Importing the planner without calling it does not count.
 *
 * Which games may *refuse* as a search past its reach is a different question,
 * answered by {@link SEARCH_REACH_GAMES}: Guess and Pegs search without this
 * planner.
 */
export const SEARCH_PLANNING_GAMES: readonly string[] = gamesUsing(
  HINT_GAMES.map(([id]) => id).filter((id) => !bornWithoutPlanner(id, ["slides"])),
  { module: "src/engine/position/search/slide-planner.ts", name: "planSlides" },
  "call",
);

/**
 * The games whose hint can say `SEARCH_OUT_OF_REACH`, the one refusal that
 * admits a search ran out rather than claiming anything about the board —
 * derived from each game's own code naming it, or handing a search's outcome
 * to `searchRefusal`, which names it for them; never declared.
 *
 * `hint-resume.test.ts` excuses exactly these its walk's completion promise,
 * with a ledger saying why each has a reach. It is keyed on the refusal's name
 * rather than on calling the slide planner, because a hint can search without
 * the planner (Guess's enumeration, Pegs' beam-and-proof search) and still
 * give this refusal. A born game whose planner, one of the position board's,
 * does not search is left out ({@link bornWithoutPlanner}), and one of the
 * fill board's that probes nothing ({@link bornUnprobed}). So is one that
 * plans by `unhooks`, which can refuse but from no board a walk of its hints
 * comes to: it is held to the promise whole.
 */
export const SEARCH_REACH_GAMES: readonly string[] = (() => {
  const ids = HINT_GAMES.map(([id]) => id).filter(
    (id) =>
      !bornUnprobed(id) &&
      !bornWithoutPlanner(id, [
        "clears",
        "finishes",
        "gathers",
        "journeys",
        "pushes",
        "slides",
        "stages",
        "tours",
      ]),
  );
  const named = gamesUsing(ids, {
    module: "src/engine/contract/hint-refusal.ts",
    name: "SEARCH_OUT_OF_REACH",
  });
  const handed = gamesUsing(
    ids,
    { module: "src/engine/position/search/search-outcome.ts", name: "searchRefusal" },
    "call",
  );
  return ids.filter((id) => named.includes(id) || handed.includes(id));
})();

/**
 * How many times a walk that resumes from the positions it reaches asks one
 * board for a fresh plan before it asks a quarter as often: after every move
 * this many times, then after every fourth move as many, every sixteenth, and so
 * on, following the plan between. A board whose first plan is longer than this
 * starts at evenly spaced moves of it. The slow tier asks after every move.
 * `hint-resume.test.ts` walks the default reading so, and
 * `candidate-reading.test.ts` the other.
 *
 * Asked after every move, a walk costs a plan a move, which on a board of a
 * thousand moves, such as a tiling of Loopy's, is most of a sweep's cost. **The
 * spacing counts the asks, and not a plan's length alone**: a plan need not
 * reach the end of its board, so a short first one says nothing of how many
 * moves are to come.
 *
 * **What the walk still catches, and what waits for the slow tier.** A hint
 * that cannot resume from a position the player reached fails at the first
 * such position it is asked from, and the walk asks from this many at least on
 * every board of as many moves, the opening included. A refusal is met
 * wherever a plan runs out. What the spacing can step over is an instability
 * between two consecutive plans late on a long board: a planner that undoes its
 * own last move only there. One that undoes its last move at all shows in the
 * part walked move by move.
 */
const RESUME_RECOMPUTES = SLOW_TESTS_ENABLED ? Number.POSITIVE_INFINITY : 64;

/** How many of a plan's steps a resuming walk plays before asking again, on a
 * board whose first plan is `planned` steps long, asked `asked` times
 * before. */
export function resumeStride(planned: number, asked: number): number {
  return Math.max(
    1,
    Math.ceil(planned / RESUME_RECOMPUTES),
    4 ** Math.floor(asked / RESUME_RECOMPUTES),
  );
}

/** True when a step declares no board marks at all — `highlights` absent, or an
 * object whose every field is empty. The candidate-elimination games' populate
 * opener (`{ area: [], targets: [], marks: [] }`) is the canonical case: its
 * banner narration is the whole display, so a frame it paints nothing on is
 * *correct*. Both cross-game guards need the same judgment — `hint-overlay`
 * to know which step must repaint a warm frame, `hint-quality` to know which
 * step must then carry words instead. */
export function declaresNoMarks(highlights: unknown): boolean {
  if (highlights == null) return true;
  if (typeof highlights !== "object") return false;
  return Object.values(highlights).every(
    (v) => v == null || (Array.isArray(v) && v.length === 0),
  );
}

/**
 * How many **distinct mark roles** a step declares — the count that decides
 * whether "this cell" points at anything: with one mark it is unambiguous, with
 * two it names neither unless the narration ties them.
 *
 * A role counts when its field carries board geometry: a non-empty array, a
 * cell index, or a coordinate object. A field holding a *mode* rather than a
 * place does not — Bricks' `forced: "shade"` and Lightup's `kind: "light"` say
 * what the step does, not where. Strings and booleans are therefore skipped,
 * which is the whole of the rule. A step whose words name marks is counted by
 * them instead, one role per role and kind named: a bound game paints its hint
 * marks from the words alone (`stepMarks`), and its highlights repeat the
 * acted-on target at most.
 *
 * Declared roles, not rendered ones: cheap enough to sweep every tier of every
 * game, and it cannot see a role the renderer ignores. `scripts/checks/
 * hint-deixis.test.ts` is where that limitation is written down.
 */
export function markRoles(step: {
  readonly highlights?: unknown;
  readonly words?: Narration;
}): number {
  const named = new Set(step.words?.refs.map((r) => `${r.role}|${r.kind.name}`));
  return named.size > 0 ? named.size : highlightRoles(step.highlights);
}

function highlightRoles(highlights: unknown): number {
  if (highlights == null || typeof highlights !== "object") return 0;
  let roles = 0;
  for (const v of Object.values(highlights)) {
    if (Array.isArray(v)) {
      if (v.length > 0) roles++;
    } else if (typeof v === "number") {
      if (Number.isFinite(v) && v >= 0) roles++;
    } else if (v !== null && typeof v === "object") {
      roles++;
    }
  }
  return roles;
}

/**
 * **The boards a per-commit cross-game sweep walks** — every preset in the slow
 * tier, the `axisSlice` in the gate, and in both every value the Custom dialog
 * offers that no preset holds (`dealtBoards`).
 *
 * This is the one place the gate's preset population is decided, because a
 * sweep that decides it for itself decides it wrong. Walking `firstLeaf` — by
 * convention the smallest and easiest board a game offers — or synthesizing
 * params from it with a `withTier` that writes only the tier field never runs
 * a board carrying a cage, a jigsaw block, an X diagonal, an Adjacent clue, a
 * Tectonic region, a multiplication-only Keen or any Loopy tiling but Squares,
 * and a sweep whose subject is *narration* misses every sentence those add.
 * `docs/testing.md` § "How a cross-game guard finds its population" rule 6
 * names the tell: a guard that builds its inputs with a `with*` rather than
 * reading them off something the game offers.
 *
 * **Which sweeps still build their own is asserted rather than counted** —
 * `hint-enrollment.test.ts` scans the suite for the two calls and holds the
 * result to a ledger with a reason per entry, because a sweep fixed once does
 * not stay fixed, even beside one that was.
 *
 * **Difficulty needs no special case**: it is a `"choices"` item like any
 * other, so a slice *replaces* a `tiers.map(withTier(base))` loop rather than
 * multiplying with it — one preset per tier falls out of the same rule that
 * reaches the modes, and it is a board the player can actually pick rather than
 * a tier label written onto the smallest grid in the menu.
 *
 * **The slice takes a game's modes and not its sizes** (`scalarEnds: false`):
 * every value of every mode, tier and choice keeps a board, on the smallest
 * preset offering it, and a game's largest board is the slow tier's. A walk's
 * cost is superlinear in board size, and a searching hint's twice over (one
 * full search per move, and more moves to make), so the largest board cost
 * more than every mode together. That is derived from the axes rather than
 * being a count of presets to keep, because a count chosen to reach a game's
 * modes stops reaching them the day the game gains one.
 *
 * **What the slice does not walk, and what does.** Every other preset — a
 * game's largest board, a mode at a size other than its smallest, a tier at a
 * size other than the menu's first — is the slow tier's, through this same
 * function: `npm run test:slow -- src/guards/hint-resume.test.ts`.
 */
export function gatePresets(game: AnyGame): { title: string; params: unknown }[] {
  return dealtBoards(game, { every: SLOW_TESTS_ENABLED, scalarEnds: false });
}
