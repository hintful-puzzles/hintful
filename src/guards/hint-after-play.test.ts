/**
 * A hint is played, and drawn, from wherever a player's own input leaves the
 * board: a cell selected for a note, a line drawn, a clue marked done, a
 * preference away from its default.
 *
 * The midend throws on a step whose gesture does not make its move, and a
 * drawing on a hint's ring with no room round its text. The walks of the other
 * hint guards follow the plan from the deal, so what the player's marks and
 * `Ui` do to a step is met only here.
 *
 * Such a state is rare, one play in ten at most and often one in some
 * hundreds, so CI's few plays catch little: a game's deep tier plays more when
 * its code changes, and the slow tier is the search, `npm run test:slow -- src/guards/hint-after-play.test.ts`.
 */
import { describe, expect, it } from "vitest";
import type { ConfigValues } from "../engine/contract/types.ts";
import { Midend } from "../engine/midend/midend.ts";
import { randomNew, randomUpto } from "../engine/random/index.ts";
import { dealt } from "../engine/testing/dealt.ts";
import { type AnyGame, HINT_GAMES } from "../engine/testing/hint-games.ts";
import {
  type AnyMidend,
  GESTURE_KINDS,
  randomGesture,
} from "../engine/testing/input-probe.ts";
import { leafPresets } from "../engine/testing/presets.ts";
import { RecordingDrawing } from "../engine/testing/recording-drawing.ts";
import { deepBudget, seedBudget } from "../engine/testing/slow.ts";

/** Boards a game is played on, and what is done in one play. */
const BOARDS = seedBudget(1, 4);
const TURNS = 24;
/** How often game `id` plays each board: a deal can cost more than its play. */
const playsOf = (id: string): number => deepBudget(4, 24, id);
/** Seconds past the end of any move's animation. */
const LANDED = 3;

/** Every preference `m` offers, moved off the value it has. */
function setAway(m: AnyMidend): void {
  const { items } = m.getPreferencesConfig();
  const away: ConfigValues = {};
  for (const [id, was] of Object.entries(m.getPreferences())) {
    const item = items[id];
    if (typeof was === "boolean") away[id] = !was;
    else if (typeof was === "number" && item?.type === "choices")
      away[id] = (was + 1) % item.choicenames.length;
  }
  m.setPreferences(away);
}

/** Play board `k` of `game` blind for the `play`th time, a hint after some of the
 * turns, drawing as the app does: how many hints were played. */
function playedHints(game: AnyGame, k: number, play: number): number {
  const presets = leafPresets(game);
  const { params } = presets[k % presets.length];
  const { desc } = dealt(game, params, k);
  const m: AnyMidend = new Midend(game);
  expect(m.newGameFromId(`${game.encodeParams(params, true)}:${desc}`)).toBeNull();
  if (play % 2 === 0) setAway(m);
  const size = m.size({ w: 600, h: 600 });
  const dr = new RecordingDrawing(m.getColorPalette());
  const rs = randomNew(`hint-after-play-${game.id}-${k}-${play}`);
  let hints = 0;
  for (let turn = 0; turn < TURNS; turn++) {
    if (randomUpto(rs, 3) > 0)
      randomGesture(m, size, rs, GESTURE_KINDS[randomUpto(rs, GESTURE_KINDS.length)]);
    else if (m.hint() === null) {
      m.redraw(dr);
      if (m.executeHint() === null) hints++;
      // Most often it is refused for a mistake the blind play left.
    } else for (let back = randomUpto(rs, 6); back >= 0; back--) m.undo();
    m.redraw(dr);
    m.timer(LANDED);
    m.redraw(dr);
  }
  return hints;
}

describe("a hint after the player's own input", () => {
  let walked = 0;
  let played = 0;

  for (const [name, game] of HINT_GAMES) {
    it(`${name}: is played and drawn`, () => {
      walked++;
      for (let k = 0; k < BOARDS; k++)
        for (let play = 0; play < playsOf(game.id); play++)
          played += playedHints(game, k, play);
    });
  }

  // A step may ask for a letter on two squares that nothing joins yet, the
  // corners of a U or an N, which no one stroke reaches.
  it.each(["6x10jodn:BaEbCzlAbDb,iFeVcWlPdPdUgUbI", "6x10odn:cFaWePsNaXhNhLZZL"])(
    "pentominoes: %s is played to the end by its hints",
    (id) => {
      const game = HINT_GAMES.find(([name]) => name === "pentominoes")?.[1];
      if (game === undefined) throw new Error("no Pentominoes");
      const m: AnyMidend = new Midend(game);
      expect(m.newGameFromId(id)).toBeNull();
      m.size({ w: 600, h: 600 });
      const dr = new RecordingDrawing(m.getColorPalette());
      m.redraw(dr);
      let steps = 0;
      while (m.hint() === null) {
        expect(m.executeHint()).toBeNull();
        m.timer(LANDED);
        m.redraw(dr);
        expect(++steps).toBeLessThan(200);
      }
      // Solve refuses a board that is solved.
      expect(m.solve()).toMatch(/already/i);
    },
  );

  // Blind input may leave a mistake that every hint is refused for.
  it("met boards that gave hints", (ctx) => {
    ctx.skip(walked < HINT_GAMES.length, "the run was filtered to some games");
    expect(played).toBeGreaterThan(HINT_GAMES.length);
  });
});
