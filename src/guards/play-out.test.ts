/*
 * Cross-game guarantee: **a dealt board plays out to its solved end**, which
 * is the example a game's first open offers (`example-view.ts`), **and every
 * callout its description states is found and drawn on it**.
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
import { type AnyGame, HINT_GAMES } from "../engine/testing/hint-games.ts";
import { type WalkBoard, walkBoards } from "../engine/testing/hint-walk.ts";
import { RecordingDrawing } from "../engine/testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../engine/testing/render-scenario.ts";

const texts = import.meta.glob<string>("../games/*/*.description.yaml", {
  eager: true,
  query: "?raw",
  import: "default",
});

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

/** Checks each callout on one board, and adds those found there to `found`. */
function checkCallouts(
  game: AnyGame,
  { title, midend }: WalkBoard,
  found: Set<string>,
): void {
  const frame = (): string => {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    midend.forceRedraw(dr);
    return JSON.stringify(dr.ops);
  };
  const callouts = midend.callouts();
  // One it has no instance of is `null`, and equals no page's words. A
  // variation's is `null` on a board without it.
  expect(callouts, title).toEqual(
    (stated.get(game.id) ?? []).map(({ says, varies }, i) =>
      varies && callouts[i] === null ? null : says,
    ),
  );
  const plain = frame();
  for (const [i, words] of callouts.entries()) {
    if (words === null) continue;
    found.add(words);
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

it("the descriptions state callouts", () => {
  expect([...stated.values()].flat().length).toBeGreaterThan(0);
});

for (const [id, game] of HINT_GAMES) {
  it(`${id}: a dealt board plays out to its solved end, its callouts drawn`, () => {
    const found = new Set<string>();
    for (const board of walkBoards(game)) {
      const { title, params, midend, observed } = board;
      expect(midend.playOut(), title).toBeNull();
      const status = observed.last("game-state-change")?.status;
      if (permitsSearch(game, params))
        expect(["solved", "solved-with-help"], title).toContain(status);
      else expect(status, title).toBe("solved");
      expect(midend.currentAnimationMs(), title).toBe(0);
      checkCallouts(game, board, found);
    }
    for (const { says } of stated.get(id) ?? [])
      expect(found.has(says), `no board shows "${says}"`).toBe(true);
  });
}
