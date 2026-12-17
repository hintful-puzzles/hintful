/** The `paths` segment: the paths of a board (`../paths.ts`). */

import { type PathLayers, readPaths, writePaths } from "../paths.ts";
import { after, type SegmentKind } from "./segment.ts";

/** The paths of layers `paths`, `way` and `head`: in reading order, `u`, `d`,
 * `l` or `r` for a cell whose path goes on that way, its capital for a head
 * that points that way, and a number for a run of that many empty cells. */
export interface PathsSegment extends PathLayers {
  readonly before?: string;
}

export const paths: SegmentKind<PathsSegment> = after({
  encode: (seg, { position }) => writePaths(seg, position),
  decode(seg, { r, board, size, position }) {
    Object.assign(position, readPaths(r, seg, board.w, size));
  },
});
