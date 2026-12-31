/**
 * A planning game's drawing where its description draws a `tiling`: a tiled
 * board's tiles (`space.tiles`), each its polygon, painted or plain, laid
 * out as `tilingLayout` lays them; and, where a `solid` is drawn, the solid
 * whose faces tile it, sheared, its hidden faces culled and its painted
 * faces painted, seated on its tile. A move that takes the solid across a
 * side of its tile rolls it about that side's edge, read off the two
 * positions; a line of them rolls tile after tile, quickened past
 * {@link LINE_TIME}. Port of `game_redraw` in upstream cube.c, by way of
 * the hand-written Cube's renderer.
 *
 * The board is a handful of polygons, so it is repainted whole each frame,
 * the background first, and keeps no tile cache.
 */

import {
  cellSurface,
  GIVEN_SURFACE,
  INK,
  MOVED,
  surfaceGrid,
} from "../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point } from "../contract/types.ts";
import { strokeScaledPolygon } from "../render/draw.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { sweepStep, winSlot } from "../render/win-wave.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import type { Layers } from "./position-runtime.ts";
import type { PositionDrawState } from "./render.ts";
import { rollGeometry, type SolidTiled } from "./rolls.ts";
import { alignPolyKeys, transformPoly } from "./solids.ts";
import { pixelOf, SIDE_WAYS, tilingLayout } from "./tiling.ts";

/** What a tiled board draws. */
export interface TilingDraw {
  readonly tiling: {
    /** The layer of painted tiles, 1 painted. */
    readonly layer: string;
    /** The solid on them, where one is drawn: the layer of its tile, and its
     * layer over the faces, 1 a painted face. */
    readonly solid: { readonly at: string; readonly faces: string } | null;
  };
}

/** Seconds a roll takes. */
export const ROLL_TIME = 0.13;

/** The longest a line of rolls takes to play, in seconds. Solve's line on the
 * icosahedron runs past a hundred rolls, which at a roll's own time would
 * hold the player watching for a quarter of a minute. */
export const LINE_TIME = 5;

/** How long each roll of a line of `rolls` takes: a roll's own time,
 * quickened on a line long enough to run past {@link LINE_TIME}. */
const rollTime = (rolls: number): number => Math.min(ROLL_TIME, LINE_TIME / rolls);

/** The solid's edges. */
export const COL_BORDER = FIRST_GAME_SLOT;
/** A painted tile, and a face that has picked its paint up. */
export const COL_PAINT = FIRST_GAME_SLOT + 1;
/** The line between two tiles. */
export const COL_GRID = FIRST_GAME_SLOT + 2;
/** A plain tile. */
export const COL_CELL = FIRST_GAME_SLOT + 3;
/** A plain face of the solid, lifted: the one thing on the board that stands
 * above it. */
export const COL_SOLID = FIRST_GAME_SLOT + 4;

export function tilingColors(background: Color): Color[] {
  const ret = rolePalette(background);
  ret[COL_BORDER] = INK;
  ret[COL_PAINT] = MOVED;
  ret[COL_GRID] = surfaceGrid(background);
  ret[COL_CELL] = cellSurface(background);
  // Not CURSOR, though the solid is the figure the player steers: a face
  // shows whether it carries paint, so a plain face is a surface and the
  // paint is the only hue on the solid.
  ret[COL_SOLID] = GIVEN_SURFACE;
  return ret;
}

/** The tile layer `at` marks in `p`. */
const tileOf = (p: Layers, at: string): number => p[at].indexOf(1);

/** How long the move from `was` to `now` takes, through the positions `via`
 * between them: a roll's time for each roll of the solid, and none where no
 * solid is drawn. */
export function tilingMoveTime(
  draw: TilingDraw,
  was: Layers,
  now: Layers,
  via: readonly Layers[],
): number {
  const { solid } = draw.tiling;
  if (solid === null) return 0;
  if (via.length === 0 && tileOf(was, solid.at) === tileOf(now, solid.at)) return 0;
  const rolls = via.length + 1;
  return rolls * rollTime(rolls);
}

/** The pose the solid is drawn in: the tile it is seated on, the two of its
 * vertices laid on two of that tile's corners, and how far it has turned
 * about the edge between them. */
interface Pose {
  readonly tile: number;
  readonly vertices: readonly [number, number];
  readonly corners: readonly [number, number];
  readonly angle: number;
}

/** The solid at rest on `tile`, its first two vertices over the tile's
 * first two corners. */
function restPose({ solid, tiles }: SolidTiled, tile: number): Pose {
  const keys = alignPolyKeys(solid, tiles[tile]);
  if (keys === null) throw new Error("tiling: the solid does not seat on its tile");
  return { tile, vertices: [keys[0], keys[1]], corners: [0, 1], angle: 0 };
}

/** The solid `t` seconds into its roll from tile `from` onto tile `to`, or
 * at rest on `to` where no roll takes it there. */
function rollPose(tiled: SolidTiled, from: number, to: number, t: number): Pose {
  for (const way of SIDE_WAYS) {
    const roll = rollGeometry(tiled.solid, tiled.tiles, from, way);
    if (roll?.dest === to)
      return {
        tile: from,
        vertices: roll.pkey,
        corners: roll.skey,
        angle: (roll.angle * t) / ROLL_TIME,
      };
  }
  return restPose(tiled, to);
}

/** The two positions of the roll being drawn, `was` `null` where none is, and
 * how long it has gone on. */
function rollShown<P extends Layers, B>(
  draw: TilingDraw,
  prev: PositionState<P, B> | null,
  state: PositionState<P, B>,
  dir: number,
  animTime: number,
): { readonly was: Layers | null; readonly now: Layers; readonly at: number } {
  const { solid: drawn } = draw.tiling;
  // An undo runs the move backwards: the earlier position first, and time
  // reversed. The positions a line passed through are the later state's.
  let was: Layers | null = prev === null ? null : prev.position;
  let now: Layers = state.position;
  let via: readonly Layers[] = state.via;
  let at = animTime;
  if (dir < 0 && prev !== null) {
    was = state.position;
    now = prev.position;
    via = prev.via;
    at = drawn === null ? 0 : tilingMoveTime(draw, was, now, via) - at;
  }
  // A line plays its rolls one after another: draw the roll `at` has
  // reached, as if it were the only one.
  if (was !== null && via.length > 0) {
    const positions = [was, ...via, now];
    const each = rollTime(positions.length - 1);
    const k = Math.max(0, Math.min(Math.floor(at / each), positions.length - 2));
    was = positions[k];
    now = positions[k + 1];
    at = ((at - k * each) * ROLL_TIME) / each;
  }
  return { was, now, at };
}

/** Draws a board of `draw`'s tiles, each tile's place on the canvas read off
 * the tiling `tiledOf` gives a state's board. */
export function redrawTiling<P extends Layers, B, M>(
  draw: TilingDraw,
  tiledOf: (s: PositionState<Layers, unknown>) => SolidTiled,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { prev, state, dir, animTime, flash, hint } = frame;
  const { layer, solid: drawn } = draw.tiling;
  const gs = ds.tileSize;
  const tiled = tiledOf(state as PositionState<Layers, unknown>);
  const { tiles } = tiled;
  const layout = tilingLayout(tiled, gs);
  const { size } = layout;

  dr.drawRect({ x: 0, y: 0, w: size.w, h: size.h }, COL_BACKGROUND);

  const { was, now, at } = rollShown(draw, prev, state, dir, animTime);
  // The tiles and faces are drawn as they were until the solid lands.
  const shown = was ?? now;

  for (let i = 0; i < tiles.length; i++) {
    const sq = tiles[i];
    const coords: Point[] = [];
    let cx = 0;
    let cy = 0;
    for (let j = 0; j < sq.npoints; j++) {
      cx += sq.points[2 * j] / sq.npoints;
      cy += sq.points[2 * j + 1] / sq.npoints;
      coords.push({
        x: Math.trunc(sq.points[2 * j] * gs) + layout.ox,
        y: Math.trunc(sq.points[2 * j + 1] * gs) + layout.oy,
      });
    }
    // The win flash sweeps the tiles: a tile's place is its center's,
    // whatever shape the tiling gives it.
    const tone = flash.win(sweepStep(cx, cy));
    dr.drawPolygon(
      coords,
      shown[layer][i] ? COL_PAINT : tone ? winSlot(tone) : COL_CELL,
      COL_GRID,
    );
  }

  if (drawn !== null) {
    const pose =
      was === null
        ? restPose(tiled, tileOf(now, drawn.at))
        : rollPose(tiled, tileOf(was, drawn.at), tileOf(now, drawn.at), at);
    drawSolid(dr, tiled, pose, shown[drawn.faces], gs, layout);
  }

  // Painted after the solid, which overhangs the tiles beside it (the
  // icosahedron's covers most of one), and the tile a hint rolls onto is
  // always one of those.
  drawTileMarks(dr, stepMarks(hint ?? frame.deadEnd), tiled, gs, layout);
  dr.drawUpdate({ x: 0, y: 0, w: size.w, h: size.h });
}

/** A step's marks, inside the tiles they name. */
function drawTileMarks(
  dr: GameDrawing,
  marks: ReturnType<typeof stepMarks>,
  { tiles }: SolidTiled,
  gs: number,
  layout: ReturnType<typeof tilingLayout>,
): void {
  const thickness = Math.max(2, Math.round(gs / 16));
  const tileAt = (i: number): { corners: Point[]; center: Point } => {
    const sq = tiles[i];
    const corners: Point[] = [];
    for (let j = 0; j < sq.npoints; j++)
      corners.push(
        pixelOf(layout, gs, { x: sq.points[2 * j], y: sq.points[2 * j + 1] }),
      );
    return { corners, center: pixelOf(layout, gs, sq) };
  };
  for (const { x: i } of marks.of("outline", CELL)) {
    const { corners, center } = tileAt(i);
    strokeScaledPolygon(dr, corners, center, 0.75, COL_HINT_OUTLINE, thickness);
  }
  for (const { x: i } of marks.of("ring", CELL)) {
    const { corners, center } = tileAt(i);
    drawTileRing(dr, corners, center, thickness);
  }
}

/** The circle inside a tile's sides (a triangle's as much as a square's),
 * drawn in from them as far as the outline is, so a ring and an outline differ
 * in shape and not by color alone. */
function drawTileRing(
  dr: GameDrawing,
  corners: readonly Point[],
  center: Point,
  thickness: number,
): void {
  const inradius = Math.min(
    ...corners.map((a, j) => {
      const b = corners[(j + 1) % corners.length];
      const cross = (b.x - a.x) * (center.y - a.y) - (b.y - a.y) * (center.x - a.x);
      return Math.abs(cross) / Math.hypot(b.x - a.x, b.y - a.y);
    }),
  );
  const r = inradius * 0.75 + thickness / 2;
  dr.drawRing(
    { x: center.x - r, y: center.y - r, w: 2 * r, h: 2 * r },
    NOTHING_TO_CLEAR,
    thickness,
  );
}

/** Draws the solid in `pose`, its faces painted where `paint` is 1. */
function drawSolid(
  dr: GameDrawing,
  { solid, tiles }: SolidTiled,
  pose: Pose,
  paint: ArrayLike<number>,
  gs: number,
  layout: { readonly ox: number; readonly oy: number },
): void {
  const tile = tiles[pose.tile];
  const [v0, v1] = pose.vertices;
  const poly = transformPoly(solid, tile.flip, v0, v1, pose.angle);

  // Translate so the two vertices lie on the two corners of the tile.
  const t = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    let tc = 0;
    for (let j = 0; j < 2; j++) {
      const corner = i < 2 ? tile.points[pose.corners[j] * 2 + i] : 0;
      tc += corner - poly.vertices[pose.vertices[j] * 3 + i];
    }
    t[i] = tc / 2;
  }
  for (let i = 0; i < poly.nvertices; i++)
    for (let k = 0; k < 3; k++) poly.vertices[i * 3 + k] += t[k];

  for (let i = 0; i < poly.nfaces; i++) {
    const pts: number[] = [];
    for (let j = 0; j < poly.order; j++) {
      const f = poly.faces[i * poly.order + j];
      pts.push(poly.vertices[f * 3 + 0] - poly.vertices[f * 3 + 2] * poly.shear);
      pts.push(poly.vertices[f * 3 + 1] - poly.vertices[f * 3 + 2] * poly.shear);
    }
    // Back-face cull: a face whose corners wind anticlockwise faces away.
    const v1x = pts[2] - pts[0];
    const v1y = pts[3] - pts[1];
    const v2x = pts[4] - pts[2];
    const v2y = pts[5] - pts[3];
    if (v1x * v2y - v1y * v2x <= 0) continue;

    const coords: Point[] = [];
    for (let j = 0; j < poly.order; j++)
      coords.push({
        x: Math.floor(pts[j * 2] * gs) + layout.ox,
        y: Math.floor(pts[j * 2 + 1] * gs) + layout.oy,
      });
    dr.drawPolygon(coords, paint[i] ? COL_PAINT : COL_SOLID, COL_BORDER);
  }
}
