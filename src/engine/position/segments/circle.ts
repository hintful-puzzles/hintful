/** The `circle` segment: points laid round a circle, which the desc does not
 * write. */

import { type Coordinates, circleOf, extentOf } from "../../points/points.ts";
import type { SegmentKind } from "./segment.ts";

/** The layers `circle` of points' coordinates: the points start evenly round a
 * circle (`engine/points/`). `density` is the square's, as the board is
 * drawn. */
export interface CircleSegment {
  readonly circle: Coordinates;
  readonly density: number;
}

export const circle: SegmentKind<CircleSegment> = {
  encode: () => "",
  decode({ circle: [x, y, d], density }, { size, position }) {
    const laid = circleOf(size, extentOf(size, density));
    position[x] = Float64Array.from(laid, (p) => p.x);
    position[y] = Float64Array.from(laid, (p) => p.y);
    position[d] = Float64Array.from(laid, (p) => p.d);
  },
};
