/** What a game's status bar says of a board, as a test reads it. */

import type { Game } from "../contract/game.ts";
import type { MoveTarget } from "../contract/types.ts";
import { statusWords } from "../midend/status-line.ts";

export const statusAt = <State, Ui>(
  game: Pick<Game<unknown, State, unknown, Ui, unknown>, "moveTarget" | "statusParts">,
  state: State,
  ui: Ui,
  target: MoveTarget | null = null,
): string => statusWords(game, { state, ui, made: 0, target });
