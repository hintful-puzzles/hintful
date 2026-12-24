/**
 * The rulesets a puzzle's page offers that are other games: a page plays one
 * game, so another ruleset's presets and Custom fields are asked of a puzzle of
 * its own, and choosing one of its types goes to its page.
 */

import type { PresetMenuEntry, PuzzleId } from "../../engine/contract/types.ts";
import { puzzlePageUrl } from "../../routing.ts";
import { settings } from "../../store/settings.ts";
import { chooseFirstPreset } from "./deal-actions.ts";
import { Puzzle } from "./puzzle.ts";

/** A puzzle of game `puzzleId` with no board, at the type its page would deal
 * next, to ask what the game offers. The caller deletes it. */
export async function askingPuzzle(puzzleId: PuzzleId): Promise<Puzzle> {
  const puzzle = await Puzzle.create(puzzleId, { dealsAhead: false });
  const remembered = await settings.getParams(puzzleId);
  if (remembered === null || (await puzzle.setParams(remembered)) !== null)
    await chooseFirstPreset(puzzle);
  return puzzle;
}

const asked = new Map<PuzzleId, Promise<PresetMenuEntry[]>>();

/** Game `puzzleId`'s presets, with submenus flattened; they never change, so
 * they are asked for once a page. */
export function presetsOf(puzzleId: PuzzleId): Promise<PresetMenuEntry[]> {
  const known = asked.get(puzzleId);
  if (known !== undefined) return known;
  const presets = Puzzle.create(puzzleId, { dealsAhead: false }).then(
    async (puzzle) => {
      try {
        return await puzzle.getPresets(true);
      } finally {
        await puzzle.delete();
      }
    },
  );
  asked.set(puzzleId, presets);
  // One that failed is asked again.
  presets.catch(() => asked.delete(puzzleId));
  return presets;
}

/** Go to game `puzzleId`'s page and choose the type `params` there, as its own
 * Type menu would: the board left on it is kept where it is of that type. */
export function playRuleset(puzzleId: PuzzleId, params: string): void {
  window.location.assign(puzzlePageUrl({ puzzleId, chosenParams: params }));
}
