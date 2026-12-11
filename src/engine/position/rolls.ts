/**
 * A regular solid rolled over the tiling its faces tile (`deal.rolls`):
 * where a roll across each side of each tile lands, and which face's paint
 * each face carries after it, read off the solid's geometry. Port of
 * `find_move_dest` and the roll in upstream cube.c's `execute_move`.
 */

import type { BoardParams } from "../game-id/settings/setting.ts";
import { perBoard } from "../solve/describe-runtime.ts";
import { type PositionParams, solidOf } from "./params.ts";
import {
  alignPolyKeys,
  flipPoly,
  lowestFace,
  restClass,
  SOLIDS,
  type Solid,
  sqr,
  tilingOf,
  transformPoly,
} from "./solids.ts";
import type { TileClasses } from "./sprinkle.ts";
import { Direction, SIDE_WAYS, type Tile, type Tiled, tilesOf } from "./tiling.ts";

/**
 * The tile that rolling `direction` from tile `current` lands on, and
 * `skey`, the two corners of the current tile the solid rolls over; null
 * if the roll runs off the tiling. Mirrors `find_move_dest`.
 */
function findMoveDest(
  tiles: readonly Tile[],
  current: number,
  direction: Direction,
): { dest: number; skey: [number, number] } | null {
  const sq = tiles[current];
  const mask = sq.directions[direction];
  if (mask === 0) return null;

  const skey: number[] = [];
  for (let i = 0; i < sq.npoints; i++) if (mask & (1 << i)) skey.push(i);
  const near = (s2: Tile, j: number, k: number) =>
    sqr(s2.points[j * 2] - sq.points[k * 2]) +
      sqr(s2.points[j * 2 + 1] - sq.points[k * 2 + 1]) <
    0.1;

  // The destination is the other tile sharing both rolled-over corners.
  for (let i = 0; i < tiles.length; i++) {
    if (i === current) continue;
    const s2 = tiles[i];
    let match = 0;
    for (let j = 0; j < s2.npoints; j++) {
      if (near(s2, j, skey[0])) match++;
      if (near(s2, j, skey[1])) match++;
    }
    if (match === 2) return { dest: i, skey: [skey[0], skey[1]] };
  }
  return null;
}

/** What a roll does, read off the solid's geometry. */
export interface RollGeometry {
  /** The tile it lands on. */
  readonly dest: number;
  /** The corners of the tile it leaves that it rolls over, and the
   * solid's vertices over them. */
  readonly skey: [number, number];
  readonly pkey: [number, number];
  /** The angle it turns through. */
  readonly angle: number;
  /** For each face's place on the solid, the place whose paint it carries
   * after the roll. */
  readonly source: readonly number[];
}

/** The roll of `solid` toward `direction` from tile `current` of `tiles`,
 * or null off the tiling. */
export function rollGeometry(
  solid: Solid,
  tiles: readonly Tile[],
  current: number,
  direction: Direction,
): RollGeometry | null {
  const roll = findMoveDest(tiles, current, direction);
  if (!roll) return null;
  const { dest, skey } = roll;

  // The two source-tile corners we roll over, as solid vertex indices.
  const allPkey = alignPolyKeys(solid, tiles[current]);
  if (!allPkey) throw new Error("rolls: source alignment failed");
  const pkey: [number, number] = [allPkey[skey[0]], allPkey[skey[1]]];

  let angle = dihedralAngle(solid, pkey);

  // HACK (from cube.c): for the cube, both +angle and -angle align, so
  // disambiguate the UP roll by hand.
  if (solid.order === 4 && direction === Direction.Up) angle = -angle;

  // Roll, reflect onto the destination tile, and check the result seats
  // correctly; if not, the rotation went the wrong way: flip the sign and
  // try once more (mirrors cube.c's try-both approach).
  let poly = transformPoly(solid, tiles[current].flip, pkey[0], pkey[1], angle);
  flipPoly(poly, tiles[dest].flip);
  if (!alignPolyKeys(poly, tiles[dest])) {
    angle = -angle;
    poly = transformPoly(solid, tiles[current].flip, pkey[0], pkey[1], angle);
    flipPoly(poly, tiles[dest].flip);
    if (!alignPolyKeys(poly, tiles[dest]))
      throw new Error("rolls: could not seat solid after roll");
  }

  // The rolled solid is congruent to the original with its faces permuted:
  // each face's place takes the paint of the rolled face whose normal
  // matches it.
  const source = new Array<number>(solid.nfaces).fill(-1);
  for (let i = 0; i < solid.nfaces; i++) {
    for (let j = 0; j < poly.nfaces; j++) {
      let dist = 0;
      for (let k = 0; k < 3; k++)
        dist += sqr(poly.normals[j * 3 + k] - solid.normals[i * 3 + k]);
      if (dist < 0.1) source[i] = j;
    }
  }
  return { dest, skey, pkey, angle, source };
}

/** The tables a solid's rolls over a tiling are: each tile's destination
 * toward each of {@link SIDE_WAYS} (-1 off the tiling), each face's source
 * there (none off it), and the face resting on the tiling. */
interface RollTables {
  readonly dest: readonly (readonly number[])[];
  readonly source: readonly (readonly (readonly number[])[])[];
  readonly down: number;
}

/** The roll tables of `solid` over `tiles`, read off the geometry once a
 * board. */
export const rollTables = perBoard(
  (tiles: readonly Tile[], solid: Solid): RollTables => {
    const rolls = tiles.map((_, t) =>
      SIDE_WAYS.map((way) => rollGeometry(solid, tiles, t, way)),
    );
    return {
      dest: rolls.map((rs) => rs.map((g) => g?.dest ?? -1)),
      source: rolls.map((rs) => rs.map((g) => g?.source ?? [])),
      down: lowestFace(solid),
    };
  },
);

/** The tables a board's rolls fill, by the role each plays. */
export interface Rolls {
  readonly lands: string;
  readonly carries: string;
  readonly down: string;
}

/** The tiles board `p`'s solid rolls over, and the solid, or `null` on a
 * board that is no tiling. */
function rolledOver(
  play: Pick<PositionParams, "size" | "settings">,
  p: BoardParams,
): { readonly solid: Solid; readonly tiles: readonly Tile[] } | null {
  const board = solidOf(play, p);
  return board === null
    ? null
    : { solid: board.solid, tiles: solidTiles(board.solid, board.d1, board.d2) };
}

/** A tiled board: its tiles, the solid that rolls over them, and the
 * solid's margin round them. */
export interface SolidTiled extends Tiled {
  readonly solid: Solid;
}

/** The tiles of board `p`, its solid and the solid's margin round them, or
 * `null` on a board that is no tiling. */
export function boardTiling(
  play: Pick<PositionParams, "size" | "settings">,
  p: BoardParams,
): SolidTiled | null {
  const board = rolledOver(play, p);
  return board === null
    ? null
    : { tiles: board.tiles, border: board.solid.border, solid: board.solid };
}

/** The tables `rolls` names on board `p`, read off its solid's geometry, or
 * none where the game rolls no solid. */
export function rolledTables(
  play: Pick<PositionParams, "size" | "settings"> & { readonly rolls?: Rolls },
  p: BoardParams,
): Readonly<Record<string, unknown>> {
  const { rolls } = play;
  if (rolls === undefined) return {};
  const board = rolledOver(play, p);
  if (board === null) throw new Error("rolls: a board that is no solid's tiling");
  const t = rollTables(board.tiles, board.solid);
  return { [rolls.lands]: t.dest, [rolls.carries]: t.source, [rolls.down]: t.down };
}

/** The class of each tile of board `p` that its solid's faces rest on, or
 * `null` on a board that is no tiling. */
export function tileClasses(
  play: Pick<PositionParams, "size" | "settings">,
  p: BoardParams,
): TileClasses | null {
  const board = rolledOver(play, p);
  return board === null
    ? null
    : {
        of: board.tiles.map((t) => restClass(board.solid, t)),
        count: board.solid.classes,
      };
}

/** The tiles a solid rolls over, kept by the solid and the tiling's sides,
 * so that a board's tables are read off the geometry once however often its
 * params are read; the last few boards only, as a custom board may have
 * thousands of tiles. */
const tilesKept = new Map<string, Tile[]>();
const KEPT = 8;

/** The tiles of the tiling `solid`'s faces tile, of sides `d1` and `d2`. */
export function solidTiles(solid: Solid, d1: number, d2: number): readonly Tile[] {
  const type = SOLIDS.indexOf(solid);
  const key = `${type} ${d1} ${d2}`;
  let tiles = tilesKept.get(key);
  if (tiles === undefined) {
    tiles = tilesOf(tilingOf(type), d1, d2);
    tilesKept.set(key, tiles);
    // A Map iterates in the order its keys were set.
    for (const old of tilesKept.keys())
      if (tilesKept.size > KEPT) tilesKept.delete(old);
  }
  return tiles;
}

/** Dihedral angle across the edge between solid vertices `pkey[0]` and
 * `pkey[1]`: acos of the dot product of the two faces sharing it. */
function dihedralAngle(solid: Solid, pkey: [number, number]): number {
  const f: number[] = [];
  for (let i = 0; i < solid.nfaces; i++) {
    let match = 0;
    for (let j = 0; j < solid.order; j++) {
      const v = solid.faces[i * solid.order + j];
      if (v === pkey[0] || v === pkey[1]) match++;
    }
    if (match === 2) f.push(i);
  }
  let dp = 0;
  for (let i = 0; i < 3; i++)
    dp += solid.normals[f[0] * 3 + i] * solid.normals[f[1] * 3 + i];
  return Math.acos(Math.min(1, Math.max(-1, dp)));
}
