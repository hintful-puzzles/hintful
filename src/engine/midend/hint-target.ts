/**
 * What a player may aim at on a board: the game's own line, where its planner
 * has one from the board as dealt, and else as many moves as the hint takes to
 * the end. A board the hint cannot finish has no target, as one no deduction
 * settles.
 *
 * Following a hint to the end may take seconds, so it is done a plan at a
 * time, for a caller that has a board on screen to stop between them.
 */

import { type Game, hasHint } from "../contract/game.ts";
import type { MoveTarget } from "../contract/types.ts";

/** What of a game its target is worked out with. */
export type AimedGame<State, Move, Ui> = Pick<
  Game<unknown, State, Move, Ui, unknown>,
  "moveTarget" | "hint" | "status" | "newUi" | "executeMove"
>;

/** A board, how many moves the player made to it that are theirs whatever they
 * aim at, and what its deal gave the hint. */
export interface AimedBoard<State> {
  readonly state: State;
  readonly made: number;
  readonly aux?: string;
}

/** The most plans asked for. The longest walk of a menu's board is Mosaic's
 * 50x50, of about 1,500. */
const MOST_PLANS = 3000;

/** Whether a game's boards have a target. */
export const hasTarget = (game: {
  readonly moveTarget?: object;
  readonly hint: object;
}): boolean => game.moveTarget !== undefined || hasHint(game);

/** Works the target out, stopping after each plan of the hint. */
export function* findingTarget<State, Move, Ui>(
  game: AimedGame<State, Move, Ui>,
  { state, made, aux }: AimedBoard<State>,
): Generator<undefined, MoveTarget | null> {
  // A board typed in may start finished, or lost.
  if (game.status(state) !== "ongoing") return null;
  const within = game.moveTarget?.within(state) ?? Number.POSITIVE_INFINITY;
  const capped = (target: MoveTarget): MoveTarget =>
    target.moves <= within ? target : { moves: within, proved: false };
  const own = game.moveTarget?.of(state, aux) ?? null;
  if (own !== null) return capped(own);
  const hinted = hasHint(game) ? yield* hintLength(game, { state, made, aux }) : null;
  if (hinted === null && !Number.isFinite(within)) return null;
  return capped({ moves: hinted ?? within, proved: false });
}

/** The moves counted once the hint, asked again after each plan, has finished
 * the board, or `null` where it stops short. */
function* hintLength<State, Move, Ui>(
  game: AimedGame<State, Move, Ui>,
  { state, made, aux }: AimedBoard<State>,
): Generator<undefined, number | null> {
  let at = state;
  let moves = made;
  for (let plans = 0; plans < MOST_PLANS; plans++) {
    yield;
    const plan = game.hint.plan(at, aux, game.newUi(at));
    if (!plan.ok || plan.steps.length === 0) return null;
    for (const { move } of plan.steps) {
      at = game.executeMove(at, move);
      moves++;
      if (game.status(at) === "solved") return game.moveTarget?.count(at) ?? moves;
    }
  }
  return null;
}

/** The target, worked out at once. */
export function targetOf<State, Move, Ui>(
  game: AimedGame<State, Move, Ui>,
  board: AimedBoard<State>,
): MoveTarget | null {
  const finding = findingTarget(game, board);
  for (;;) {
    const { done, value } = finding.next();
    if (done) return value;
  }
}

/** How a status bar says moves against a target. */
export const movesSaid = (made: number, { moves, proved }: MoveTarget): string =>
  `Moves: ${made} (${proved ? "min" : "par"} ${moves})`;
