/**
 * A roll of the solid: the move, which the description's rules play on the
 * arena's roll table, read off the solid's geometry by the engine
 * (`engine/position/rolls.ts`). The solver reads the same table
 * ({@link dealtOf}).
 */

import { rejectMove } from "../../engine/contract/assert-never.ts";
import { rollGeometry, rollTables } from "../../engine/position/rolls.ts";
import { alignPolyKeys, SOLIDS } from "../../engine/position/solids.ts";
import type { Direction, Tile } from "../../engine/position/tiling.ts";
import { describedSpace, perBoard } from "../../engine/solve/describe-runtime.ts";
import * as cube from "../../generated/games/cube/cube.compiled.ts";
import type { CubeMove, CubeState, RollLetter } from "./state.ts";

/** Move letters, indexed by the orthogonal `Direction`s. */
export const DIR_CHARS: readonly RollLetter[] = ["L", "R", "U", "D"];

/** The arena's roll table, as the description reads it: each square's
 * destination toward each of the four directions, and each face's source,
 * read off the geometry once an arena. */
const dealtOfArena = perBoard(
  (grid: readonly Tile[], solidIndex: number): cube.Dealt => {
    const solid = SOLIDS[solidIndex];
    return { nfaces: solid.nfaces, ...rollTables(grid, solid) };
  },
);

export const dealtOf = (state: CubeState): cube.Dealt =>
  dealtOfArena(state.grid, state.solidIndex);

/** The square rolling toward `r` (an orthogonal `Direction`) from where the
 * solid stands lands on, by the roll table; -1 off the arena. */
export function rollDest(state: CubeState, r: number): number {
  return dealtOf(state).dest[state.current][r] ?? -1;
}

/** The description's rules on the arena `state` stands on. */
export function rulesOf(state: CubeState) {
  return cube.rules(
    describedSpace(cube.units, state.grid.length, 1),
    dealtOf(state),
    [],
  );
}

/** The state as the description's layers. */
export function positionOf(state: CubeState): cube.Position {
  const at = new Int32Array(state.grid.length);
  at[state.current] = 1;
  return { blue: state.blue, at, paint: state.faceColors };
}

/** A roll, or a line of them, by the description's rules. */
export function executeMove(from: CubeState, move: CubeMove): CubeState {
  if ("solution" in move) {
    if (!Array.isArray(move.solution)) rejectMove(move, "cube: executeMove");
    const boards = [from];
    for (const dir of move.solution) boards.push(roll(boards[boards.length - 1], dir));
    return { ...boards[boards.length - 1], via: boards.slice(1, -1) };
  }
  return roll(from, move.dir);
}

/** One roll, and the key points its animation turns the solid about. */
function roll(from: CubeState, dir: RollLetter): CubeState {
  // Cube's moves have no discriminant to narrow to `never`, so check the one
  // field the dispatch reads: an unknown letter from another build must be
  // rejected as unrecognized, not reported as a roll into a wall.
  const direction: Direction = DIR_CHARS.indexOf(dir);
  if (direction < 0) rejectMove({ dir }, "cube: executeMove");

  const rules = rulesOf(from);
  const p = positionOf(from);
  const m = { move: "roll", s: from.current, r: direction } as const;
  if (!rules.legal(p, m)) throw new Error("cube: illegal move");
  const q = rules.play(p, m);

  const geo = rollGeometry(SOLIDS[from.solidIndex], from.grid, from.current, direction);
  if (!geo) throw new Error("cube: illegal move");
  // Resting key points for the static (non-animated) display.
  const restKeys = alignPolyKeys(SOLIDS[from.solidIndex], from.grid[geo.dest]);
  if (!restKeys) throw new Error("cube: rest alignment failed");

  return {
    ...from,
    current: q.at.indexOf(1),
    faceColors: q.paint,
    blue: q.blue,
    movecount: from.movecount + 1,
    dpkey: [restKeys[0], restKeys[1]],
    dgkey: [0, 1],
    spkey: geo.pkey,
    sgkey: geo.skey,
    previous: from.current,
    angle: geo.angle,
    via: [],
  };
}
