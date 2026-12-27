/**
 * Every hinting game's hint walk speaks the same words and paints the same
 * marks as at the snapshot, so a change to shared hint code says which games'
 * steps it moved. The snapshot is one line a board
 * (`testing/hint-walk-fingerprint.ts`). To read a difference, run this with
 * `VITE_HINT_WALK` set to a word of the board's name, at the commit before and
 * the commit after: each walk it matches is thrown as the error's text, which
 * is what a run prints in full. It walks one board a preset; for a rung no
 * such board meets, `research/hint-walk-dump/` writes many boards' walks at each
 * commit and keeps none, since a snapshot no run checks goes stale unseen. A new game writes its lines with `-u`
 * (docs/testing.md § "A game's verdict in one command").
 */
import { describe, expect, it } from "vitest";
import { HINT_GAMES } from "../engine/testing/hint-games.ts";
import { fingerprint, walkLines } from "../engine/testing/hint-walk-fingerprint.ts";
import { dealtBoards } from "../engine/testing/presets.ts";

const show = (import.meta.env as unknown as Record<string, string | undefined>)[
  "VITE_HINT_WALK"
];

describe("hint walks", () => {
  for (const [id, game] of HINT_GAMES) {
    it(`${id}: every step's words and marks`, async () => {
      // The gate's slice in either tier, since `gatePresets` deals every preset
      // in the slow one and the snapshots hold the slice's. Asked for in the
      // case: it deals, and a run scoped to one game lists every game's cases.
      const presets = dealtBoards(game, { scalarEnds: false });
      if (show !== undefined) {
        const shown = presets
          .filter((b) => `${id} ${b.title}`.includes(show))
          .map(
            (b) => `${id} ${b.title}\n${walkLines(game, b.params, 0).lines.join("\n")}`,
          );
        throw new Error(shown.join("\n\n"));
      }
      const lines = presets.map(({ title, params }) =>
        fingerprint(game, title, params, 0),
      );
      await expect(`${lines.join("\n")}\n`).toMatchFileSnapshot(
        `./__snapshots__/hint-walk-${id}.txt`,
      );
    });
  }
});
