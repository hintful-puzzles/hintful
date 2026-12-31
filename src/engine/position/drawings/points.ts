/** A planning game's drawing of `points` joined by lines (`points-draw.ts`). */

import type { MarkKind } from "../../contract/hint-words.ts";
import { byIndex } from "../../hint/callouts.ts";
import {
  CROSSING,
  extentOf,
  POINT,
  POINTS_TILE,
  pointsOf,
  SPOT,
} from "../../points/points.ts";
import {
  newPointsDrawState,
  POINTS_MOVE_TIME,
  POINTS_SOLVE_TIME,
  type PointsDraw,
  pixelOf,
  pointsColors,
  pointsScheme,
  redrawPoints,
} from "../points-draw.ts";
import { byCell, type DrawingKind } from "./drawing.ts";

export const pointsDrawing: DrawingKind<PointsDraw> = (draw, { puts }) => {
  // The compiler holds a board of points to the gesture that puts them,
  // whose move a step's marks are read off.
  if (puts === null) throw new Error("position: points drawn, and none put");
  const { points } = draw;
  return {
    // A point glides; Solve's line of moves is slower.
    moveTime: (_, _was, _now, _dir, via) =>
      via.length > 0 ? POINTS_SOLVE_TIME : POINTS_MOVE_TIME,
    paletteScheme: pointsScheme,
    colors: pointsColors,
    newDrawState: newPointsDrawState,
    redraw: (dr, ds, frame) => redrawPoints(draw, puts, dr, ds, frame),
    text: () => null,
    /** A square, for the board's points. */
    size({ w: n }, tileSize) {
      const side = extentOf(n, points.density) * tileSize;
      return { w: side, h: side };
    },
    preferredTile: POINTS_TILE,
    callouts: { cell: byIndex(POINT) },
    middle: (s, tileSize, i) => pixelOf(pointsOf(s.position, points.at)[i], tileSize),
    targets: null,
    speech: {
      ...byCell(POINT),
      places: { spot: SPOT as MarkKind<never>, cleared: CROSSING as MarkKind<never> },
    },
    points,
  };
};
