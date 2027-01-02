/**
 * **A hint reads every kind of mark the player makes.** A step that says what
 * the player's own marks already show is useless to them, and a hint that never
 * reads a kind of mark gives such steps wherever one is made. No walk of a
 * hint's own moves can meet it where none of them makes that mark.
 *
 * The kinds are the layers a save holds of a board (`contract/played.ts`), so
 * no list of them is kept. Blind gestures are played, each wrong one undone, and
 * each layer they wrote is tried twice: alone on the board as dealt, and taken
 * off the board as played. Where neither ever changes the plan, over
 * {@link PLAYS} plays, the hint is deaf to the layer.
 *
 * The population is the boards marked a square at a time. A planning game's
 * layers are its whole position and no marks.
 *
 * WHAT IT DOES NOT SEE: a hint that reads a kind of mark for some steps and not
 * for others, which `npm run hint-read` is for, and a layer no gesture writes
 * anything right in.
 */
import { describe, expect, it } from "vitest";
import type { Played } from "../engine/contract/played.ts";
import { Midend } from "../engine/midend/midend.ts";
import { randomNew } from "../engine/random/index.ts";
import { BORN_GAMES } from "../engine/testing/born-games.ts";
import { dealt } from "../engine/testing/dealt.ts";
import { type AnyGame, gatePresets, HINT_GAMES } from "../engine/testing/hint-games.ts";
import type { AnyMidend } from "../engine/testing/input-probe.ts";
import { expectLedger } from "../engine/testing/ledger.ts";
import { playRightly } from "../engine/testing/right-play.ts";
import { inSweep, itOverWholeSweep } from "../engine/testing/slow.ts";

const GESTURES = 150;
/** The plays a layer is given to change the plan in, and those every game has,
 * which find its layers. */
const PLAYS = 24;
const LEAST_PLAYS = 2;

const PLANNING = new Set(BORN_GAMES.filter((b) => b.planning).map((b) => b.id));
const MARKED = HINT_GAMES.filter(([, game]) => !PLANNING.has(game.id));

/** The layers that say nothing of the answer, as `<game> <layer>`. */
const SAYS_NOTHING: Record<string, string> = {
  "group dividers": "where the player drew a line between rows, to read by",
  "group order": "the order the player reads the rows in",
  "guess kept": "the squares to be held over into the next row, no claim of any",
  "signpost numbers": "what the links give, and the letters a chain wore before",
};

/** A clue ticked off, which the check lets stand only once the board shows it
 * met: a hint that reads the board has read it. */
const isTick = (layer: string): boolean => layer.startsWith("done ");

/** What a plan says and makes, or why there is none. */
function planned(game: AnyGame, state: unknown): string {
  const plan = game.hint.plan(state, undefined, game.newUi(state));
  return JSON.stringify(
    plan.ok ? plan.steps.map((s) => [s.explanation, s.move]) : plan.error,
  );
}

/** Blind gestures on a board of `params`, each that left a mistake or ended the
 * game undone. */
function playedOn(game: AnyGame, params: unknown, play: number): AnyMidend {
  const m: AnyMidend = new Midend(game);
  const { desc } = dealt(game, params);
  expect(m.newGameFromId(`${game.encodeParams(params, true)}:${desc}`)).toBeNull();
  const size = m.size({ w: 600, h: 600 });
  playRightly(
    m,
    game,
    size,
    randomNew(`hint-reads-marks-${game.id}-${play}`),
    GESTURES,
  );
  return m;
}

/** Whether taking `layer` alone, or all but it, changes `game`'s plan. */
function reads(
  game: AnyGame,
  start: unknown,
  played: Played,
  layer: string,
  plans: { readonly bare: string; readonly whole: string },
): boolean {
  /** `null` where `only` is a position no play reaches, such as a tent's link
   * with no tent, which a hint may throw on. */
  const planOf = (only: Played): string | null => {
    try {
      return planned(game, game.played.read(start, only));
    } catch {
      return null;
    }
  };
  const alone = planOf({ [layer]: played[layer] });
  if (alone !== null && alone !== plans.bare) return true;
  const { [layer]: _, ...others } = played;
  const without = planOf(others);
  return without !== null && without !== plans.whole;
}

/** Each layer gestures wrote on boards of `game`, and whether the hint ever read
 * it. */
function layersRead(game: AnyGame): Map<string, boolean> {
  const out = new Map<string, boolean>();
  const presets = gatePresets(game);
  const open = (): boolean =>
    [...out].some(
      ([layer, read]) =>
        !read && !isTick(layer) && !(`${game.id} ${layer}` in SAYS_NOTHING),
    );
  for (let play = 0; play < PLAYS && (play < LEAST_PLAYS || open()); play++) {
    const { params } = presets[play % presets.length];
    const m = playedOn(game, params, play);
    const now = m["state"];
    // A board laid out by its first move is dealt as that move left it.
    const start = game.newState(
      m["boardParams"],
      game.deal.supersededDesc?.(now) ?? dealt(game, params).desc,
    );
    const played = game.played.write(start, now);
    const plans = { bare: planned(game, start), whole: planned(game, now) };
    for (const layer of Object.keys(played))
      if (out.get(layer) !== true)
        out.set(layer, reads(game, start, played, layer, plans));
  }
  return out;
}

describe("a hint reads the player's marks", () => {
  const found = new Map<string, boolean>();
  const walked = new Set<string>();

  for (const [id, game] of MARKED)
    it(`${id}: of every kind`, () => {
      const layers = [...layersRead(game)].filter(([layer]) => !isTick(layer));
      walked.add(id);
      for (const [layer, read] of layers) found.set(`${game.id} ${layer}`, read);
      const deaf = layers.filter(([, read]) => !read).map(([l]) => `${game.id} ${l}`);
      expect(
        deaf.filter((at) => !(at in SAYS_NOTHING)),
        "marks the hint never reads, so it tells the player what they say " +
          '(docs/hints.md § "Every step brings the player closer")',
      ).toEqual([]);
    });

  it("is deaf only to what says nothing of the answer", (ctx) => {
    ctx.skip(
      MARKED.some(([id]) => inSweep(id) && !walked.has(id)),
      "the run was filtered to some games",
    );
    expectLedger(
      [...found].filter(([, read]) => !read).map(([at]) => at),
      Object.fromEntries(
        Object.entries(SAYS_NOTHING).filter(([at]) => inSweep(at.split(" ")[0])),
      ),
      {
        table: "SAYS_NOTHING",
        file: "src/guards/hint-reads-marks.test.ts",
        found: "layers of marks the hint never reads",
        add: "have the hint read them (`BoardPart.ladder`, `BoardPart.hinted`), or add it with why it says nothing of the answer",
      },
    );
  });

  itOverWholeSweep("met marks besides the answer's values in many games", (ctx) => {
    ctx.skip(walked.size < MARKED.length, "the run was filtered to some games");
    const beside = [...found.keys()].filter((at) => !at.endsWith(" values"));
    expect(beside.length).toBeGreaterThanOrEqual(25);
  });
});
