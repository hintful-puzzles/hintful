/** What the first frame draws under every tile: the grid's frame, the
 * letters of the exits where lines leave the board, and the values heading
 * the margin of clues one a value, where the board has them.
 * The lines' labels are a site (`sites/labels.ts`), since an order moves
 * them. */

import type { GameDrawing } from "../../contract/game.ts";
import { glyphFont } from "../../render/draw.ts";
import type { FillBoard } from "../board.ts";
import { exitsOn } from "../exits.ts";
import type { GridDrawState } from "../render.ts";
import { marginHeadings } from "../value-margin.ts";
import type { CellLayout } from "./cell-text.ts";
import { COL_CELL, COL_GRID, COL_INK, COL_LABEL } from "./palette.ts";
import type { FillSetup } from "./setup.ts";
import { DIRS } from "./tile-word.ts";

export function drawFrame(
  cx: FillSetup,
  lay: CellLayout,
  dr: GameDrawing,
  ds: GridDrawState,
  state: FillBoard,
  { pictured, lattice }: { readonly pictured: boolean; readonly lattice: boolean },
): void {
  const { coord } = lay;
  const ts = ds.tileSize;
  const { w, h } = state;
  drawGrid(cx, lay, dr, ds, state, lattice);
  // Each exit's letter, in the margin the line leaves into.
  if (cx.ends !== null)
    exitsOn(cx.ends, state).forEach(({ cell, side }, k) => {
      const [dx, dy] = DIRS[side];
      const half = Math.floor(ts / 2);
      dr.drawText(
        {
          x: coord((cell % w) + dx, ts) + half,
          y: coord(Math.floor(cell / w) + dy, ts) + half,
        },
        glyphFont(half),
        COL_INK,
        String.fromCharCode(65 + k),
      );
    });
  // Each value heading its clues in the margin, as large as they are: on a
  // board drawn as pictures, as its note, the piece's mark alone (Magnets'
  // + and −, upstream's headings), where its painter draws one.
  if (cx.margined)
    for (const { x, y, v } of marginHeadings(w, h, cx.marginSides(state))) {
      const note = pictured ? cx.pal.byValue.get(v) : undefined;
      if (note?.painter.note !== undefined) {
        const quarter = Math.floor(ts / 4);
        const box = {
          x: coord(x, ts) + quarter,
          y: coord(y, ts) + quarter,
          w: 2 * quarter,
          h: 2 * quarter,
        };
        note.painter.note(dr, box, note.slot);
      } else
        dr.drawText(
          {
            x: coord(x, ts) + Math.floor(ts / 2),
            y: coord(y, ts) + Math.floor(ts / 2),
          },
          glyphFont(Math.floor(ts / 2)),
          COL_LABEL,
          cx.glyphOf(state)(v),
        );
    }
}

/** The ground the tiles leave showing as grid lines, or as the frame. */
function drawGrid(
  cx: FillSetup,
  { coord, cellX, m }: CellLayout,
  dr: GameDrawing,
  { tileSize: ts, parts, off }: GridDrawState,
  state: FillBoard,
  lattice: boolean,
): void {
  const { w, h } = state;
  // A walled board's frame is a wall: each cell paints its own top and
  // left, so this is the bottom and right of the last row and column. A
  // hexagon's edge is each of its cells' own, and so is a gapped board's and
  // that of one whose outline is dealt.
  if (cx.hexagon || cx.gapped || off !== null) {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (m.drawn(state, x, y) && off?.[y * w + x] !== 1)
          dr.drawRect(
            { x: cellX(x, y, h, ts), y: coord(y, ts), w: ts + 1, h: ts + 1 },
            COL_GRID,
          );
    return;
  }
  const plain = parts === null && cx.module.walled === undefined;
  dr.drawRect(
    { x: coord(0, ts), y: coord(0, ts), w: w * ts + 1, h: h * ts + 1 },
    lattice ? COL_CELL : plain ? COL_GRID : cx.pal.COL_WALL,
  );
}
