import { showAlert } from "../../dialogs/alert-dialog.ts";
import type { Puzzle } from "./puzzle.ts";

/** Choose the puzzle's first preset for its next board. */
export async function chooseFirstPreset(puzzle: Puzzle): Promise<void> {
  const first = (await puzzle.getPresets(true)).find((entry) => !entry.submenu);
  if (!first) return;
  const error = await puzzle.setParams(first.params);
  if (error) {
    throw new Error(
      `${puzzle.puzzleId} rejects its own first preset "${first.params}": ${error}`,
    );
  }
}

/** Deal the first preset, which always deals: what is left where another type
 * did not, and there is no board to go back to, so the deal has no way out. */
export async function dealFirstPreset(puzzle: Puzzle): Promise<void> {
  await chooseFirstPreset(puzzle);
  const outcome = await puzzle.newGame({ canStop: false });
  if (outcome !== "dealt") {
    throw new Error(
      `${puzzle.puzzleId} could not deal its first preset: ${JSON.stringify(outcome)}`,
    );
  }
}

/**
 * Deal a new board, and say so where the generator found none. Every control
 * that deals goes through here, so a type whose boards are rare or absent
 * answers in one voice wherever it was asked for. Resolves to whether a board
 * was dealt. A deal the player stopped says nothing: they know.
 */
export async function dealNewGame(puzzle: Puzzle): Promise<boolean> {
  const outcome = await puzzle.newGame();
  if (outcome === "dealt") return true;
  if (outcome === "stopped") return false;
  await showAlert({
    label: "No puzzle dealt",
    message: outcome.refusal,
    type: "warning",
    lightDismiss: true,
  });
  return false;
}
