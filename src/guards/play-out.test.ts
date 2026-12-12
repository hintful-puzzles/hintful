/*
 * Cross-game guarantee: **a dealt board plays out to its solved end**, unsolved
 * as dealt, which
 * is the example a game's first open offers (`example-view.ts`), **and it
 * shows a callout its description states, as every game's does, each one
 * shown being drawn**.
 *
 * The hint plays it, so that a game of questions ends with its questions on
 * the board; Solve finishes only a tier that allows search, the one place a
 * hint may run out. A game whose hint stopped short elsewhere would show an
 * example filled in by Solve, with nothing of what a player does on it, and
 * nothing in the app would say so.
 *
 * How many callouts a game owes is read from its description, so one the game
 * does not hand the engine fails here. Each is shown through the midend: a
 * reference whose marks the renderer does not paint leaves the frame as it
 * was without them, which the compiler cannot see.
 */
import { expect, it } from "vitest";
import { isLibrary } from "../describe/description.ts";
import { calloutText } from "../describe/help-page.ts";
import { loadDescriptionFile } from "../describe/load.ts";
import { permitsSearch } from "../engine/contract/difficulty.ts";
import { FIXTURE_GAMES } from "../engine/testing/fixture-games.ts";
import { type AnyGame, HINT_GAMES } from "../engine/testing/hint-games.ts";
import { type WalkBoard, walkBoards } from "../engine/testing/hint-walk.ts";
import { RecordingDrawing } from "../engine/testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../engine/testing/render-scenario.ts";

const texts = import.meta.glob<string>(
  ["../games/*/*.description.yaml", "../engine/testing/fixtures/*/*.description.yaml"],
  { eager: true, query: "?raw", import: "default" },
);

/** Each callout a game's description states, as its help page says it, and
 * whether it is a variation's alone, by the game's id. */
const stated = new Map(
  Object.entries(texts).flatMap(
    ([path, text]): [string, { says: string; varies: boolean }[]][] => {
      const file = loadDescriptionFile(text, path);
      if (isLibrary(file)) return [];
      const callouts = file.help?.callouts ?? [];
      return [
        [
          file.game,
          callouts.map((c) => ({
            says: calloutText(c.says),
            varies: c.on !== undefined,
          })),
        ],
      ];
    },
  ),
);

/** Checks each callout on one board, and counts those found there in
 * `found`. */
function checkCallouts(
  game: AnyGame,
  { title, midend }: WalkBoard,
  found: Map<string, number>,
): void {
  const frame = (): string => {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    midend.forceRedraw(dr);
    return JSON.stringify(dr.ops);
  };
  const callouts = midend.callouts();
  const owed = stated.get(game.id) ?? [];
  // One it has no instance of is `null`, which the view leaves out.
  expect(callouts, title).toEqual(
    owed.map(({ says }, i) => (callouts[i] === null ? null : says)),
  );
  // A fixture may state none; every game states one, as the test below holds.
  if (owed.length > 0)
    expect(
      callouts.some((words) => words !== null),
      `${title} shows no callout`,
    ).toBe(true);
  const plain = frame();
  for (const [i, words] of callouts.entries()) {
    if (words === null) continue;
    found.set(words, (found.get(words) ?? 0) + 1);
    midend.showCallout(i);
    const shown = frame();
    const refs = midend.hintReferenceRoles().length;
    expect(refs, `${title}: "${words}" names no mark`).toBeGreaterThan(0);
    for (let r = 0; r < refs; r++) {
      midend.hideHintReference(r);
      expect(frame() === shown, `${title}: "${words}" reference ${r} unpainted`).toBe(
        false,
      );
      midend.hideHintReference(null);
    }
    midend.showCallout(null);
    expect(frame() === plain, `${title}: "${words}" leaves its marks`).toBe(true);
  }
}

/** What `scripts/new-game.sh` copies, so that a new game is born with one. */
const skeletons = import.meta.glob<string>("../skeleton/*/*.description.yaml", {
  eager: true,
  query: "?raw",
  import: "default",
});

it("every game's description states a callout, a skeleton's too", () => {
  expect(HINT_GAMES.length).toBeGreaterThan(0);
  const none = HINT_GAMES.filter(([id]) => (stated.get(id) ?? []).length === 0);
  expect(none.map(([id]) => id)).toEqual([]);

  expect(Object.keys(skeletons).length).toBeGreaterThan(0);
  const bare = Object.entries(skeletons).filter(([path, text]) => {
    const file = loadDescriptionFile(text, path);
    return !isLibrary(file) && (file.help?.callouts ?? []).length === 0;
  });
  expect(bare.map(([path]) => path)).toEqual([]);
});

for (const [id, game] of [...HINT_GAMES, ...FIXTURE_GAMES]) {
  it(`${id}: a dealt board plays out to its solved end, its callouts drawn`, () => {
    const found = new Map<string, number>();
    let boards = 0;
    for (const board of walkBoards(game)) {
      boards++;
      const { title, params, midend, observed } = board;
      // A board dealt solved would play out having played nothing.
      expect(observed.last("game-state-change")?.status, `${title} as dealt`).toBe(
        "ongoing",
      );
      expect(midend.playOut(), title).toBeNull();
      const status = observed.last("game-state-change")?.status;
      if (permitsSearch(game, params))
        expect(["solved", "solved-with-help"], title).toContain(status);
      else expect(status, title).toBe("solved");
      expect(midend.currentAnimationMs(), title).toBe(0);
      checkCallouts(game, board, found);
    }
    // A deal may leave a part out (Unequal's signs), but not as a rule. A
    // variation's part is on its own boards alone.
    for (const { says, varies } of stated.get(id) ?? [])
      expect(
        found.get(says) ?? 0,
        `boards of ${boards} that show "${says}"`,
      ).toBeGreaterThan(varies ? 0 : boards / 2);
  });
}
