/**
 * How the hooks of a board of ropes depend on each other.
 * A hook is blocked where no one move of an end undoes it without making
 * another: a rope across the board has to go first, and may itself be blocked.
 * Without such hooks a board is as many small puzzles as it has hooks, done in
 * any order.
 */

import { freeRopes, type HookedBoard } from "./board.ts";
import { endMoves, laidEnd, outlookAfter, tightened } from "./moves.ts";
import { hookedOn } from "./pull.ts";
import { mayMove, type RopeTask, TAKE_OUT } from "./task.ts";

/** Two ropes hooked on each other, the lower first. */
export type Hook = readonly [number, number];

/** The pairs of ropes hooked on each other. */
export const hooksIn = (board: HookedBoard): Hook[] =>
  hookedOn(board).flatMap((on, a) =>
    [...on].filter((b) => b > a).map((b): Hook => [a, b]),
  );

const has = (hooks: readonly Hook[], [a, b]: Hook): boolean =>
  hooks.some(([p, q]) => p === a && q === b);

/** The hooks of `was`, `board`'s, that a move of an end of either rope of
 * `hook` undoes, `hook` among them, and makes none: of the first such move;
 * none where there is no such move. */
function undone(
  board: HookedBoard,
  was: readonly Hook[],
  hook: Hook,
  task: RopeTask,
): Hook[] {
  for (const move of endMoves(board)) {
    if (!hook.includes(move.rope) || !mayMove(task, move)) continue;
    // Counted as laid first, which costs far less than bringing it to rest.
    const laid = outlookAfter(board, move);
    if (typeof laid === "string" || laid.hooks >= was.length) continue;
    const now = hooksIn(tightened(laidEnd(board, move) as HookedBoard, [move.rope]));
    if (!has(now, hook) && now.every((h) => has(was, h)))
      return was.filter((h) => !has(now, h));
  }
  return [];
}

/** How many of `hooks`, `board`'s, are blocked; or 0 as soon as it is plain that
 * fewer than `least` are, since a hook is found open far sooner than blocked. */
export function blockedHooks(
  board: HookedBoard,
  hooks: readonly Hook[],
  least = 0,
  task: RopeTask = TAKE_OUT,
): number {
  let left = [...hooks];
  let blocked = 0;
  for (let hook = left.shift(); hook !== undefined; hook = left.shift()) {
    const open = undone(board, hooks, hook, task);
    if (open.length === 0) blocked++;
    left = left.filter((h) => !has(open, h));
    if (blocked + left.length < least) return 0;
  }
  return blocked;
}

/** Where rope `a` meets others: at which of its segments, which rope, and
 * whether it lies under it. */
const metBy = ({ crossings }: HookedBoard, a: number) =>
  crossings.flatMap((c) => [
    ...(c.a === a && c.b !== a ? [{ at: c.i, other: c.b, under: !c.over }] : []),
    ...(c.b === a && c.a !== a ? [{ at: c.j, other: c.a, under: c.over }] : []),
  ]);

/** How many of the four legs of `hooks`' ropes, from the hook to each peg, are
 * pinned: under a third rope that is not free. An end is carried out from
 * under none, so a hook is blocked by its legs' being pinned, and this costs no
 * move to count. */
export function pinnedLegs(board: HookedBoard, hooks: readonly Hook[]): number {
  const free = new Set(freeRopes(board));
  let legs = 0;
  for (const [p, q] of hooks)
    for (const [a, b] of [
      [p, q],
      [q, p],
    ]) {
      const met = metBy(board, a);
      const hooked = met.filter((m) => m.other === b).map((m) => m.at);
      const pins = met.filter((m) => m.other !== b && m.under && !free.has(m.other));
      if (pins.some((m) => m.at <= Math.min(...hooked))) legs++;
      if (pins.some((m) => m.at >= Math.max(...hooked))) legs++;
    }
  return legs;
}
