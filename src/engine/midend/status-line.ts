/**
 * What the status bar says, put together here for every game: the moves made
 * and the target, then what the game alone has to say, a gap between two. A
 * game gives its parts (`Game.statusParts`) and never the moves, a target or
 * what stands between, so no two games can differ in them.
 */

import type { Game } from "../contract/game.ts";
import type { MoveTarget } from "../contract/types.ts";

/** What is counted, in a game that does not say. */
export const MOVES = ["move", "moves"] as const;

/** What stands between two parts. */
const GAP = "   ";

const capital = (word: string): string => `${word[0].toUpperCase()}${word.slice(1)}`;

/** The moves `made`, and the target beside them where there is one. */
function movesSaid(many: string, made: number, target: MoveTarget | null): string {
  const aim =
    target === null ? "" : ` (${target.proved ? "min" : "par"} ${target.moves})`;
  return `${capital(many)}: ${made}${aim}`;
}

/** A board as its status bar says it: `made` is the moves the player made to it,
 * which a game that counts its own replaces, and `target` the one shown. */
export interface SaidBoard<State, Ui> {
  readonly state: State;
  readonly ui: Ui;
  readonly made: number;
  readonly target: MoveTarget | null;
}

/** The status bar's words but for those a finished board opens with. A game
 * that does not count its moves has them said only against a target. */
export function statusWords<State, Ui>(
  {
    moveTarget,
    statusParts,
  }: Pick<Game<unknown, State, unknown, Ui, unknown>, "moveTarget" | "statusParts">,
  { state, ui, made, target }: SaidBoard<State, Ui>,
): string {
  const [, many] = moveTarget?.called ?? MOVES;
  const count = moveTarget?.count(state) ?? made;
  const said = moveTarget !== undefined || target !== null;
  return [
    said ? movesSaid(many, count, target) : "",
    ...(statusParts?.(state, ui) ?? []),
  ]
    .filter((part) => part !== "")
    .join(GAP);
}
