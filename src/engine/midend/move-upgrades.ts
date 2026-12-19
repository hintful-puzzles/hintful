/**
 * How a move an earlier build saved is read as this build's.
 *
 * A save holds the move log, and a move carries no version. So a change to a
 * move's shape registers an upgrade here, under the move's `type` (the empty
 * string for a move with none), and `decodeSave` runs it on every move before
 * the log is replayed. **An upgrade recognizes the old shape itself** and hands
 * back any other move untouched: a current save passes through it, and games
 * of different families spell different moves with the same `type`.
 *
 * An entry is never removed: the saves it reads are still held.
 */

export type MoveUpgrade = (
  move: Readonly<Record<string, unknown>>,
) => Readonly<Record<string, unknown>>;

export type MoveUpgrades = Readonly<Record<string, MoveUpgrade>>;

export const MOVE_UPGRADES: MoveUpgrades = {};

export function upgradeMove(move: unknown, upgrades: MoveUpgrades): unknown {
  if (typeof move !== "object" || move === null) return move;
  const record = move as Readonly<Record<string, unknown>>;
  const type = typeof record["type"] === "string" ? record["type"] : "";
  return upgrades[type]?.(record) ?? move;
}
