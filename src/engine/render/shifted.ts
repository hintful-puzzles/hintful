/**
 * A drawing moved down the canvas, for a renderer whose board is drawn below
 * something else's: every point and rectangle it is given lands `dy` pixels
 * lower, and it draws as it would at the canvas's top.
 */

import type { GameDrawing } from "../contract/game.ts";
import type { Point, Rect } from "../contract/types.ts";

export function shiftedDrawing<B>(dr: GameDrawing<B>, dy: number): GameDrawing<B> {
  const at = ({ x, y }: Point): Point => ({ x, y: y + dy });
  const box = (r: Rect): Rect => ({ ...r, y: r.y + dy });
  return {
    startDraw: () => dr.startDraw(),
    endDraw: () => dr.endDraw(),
    drawUpdate: (r) => dr.drawUpdate(box(r)),
    clip: (r) => dr.clip(box(r)),
    unclip: () => dr.unclip(),
    drawRect: (r, color) => dr.drawRect(box(r), color),
    drawLine: (a, b, color, thickness) => dr.drawLine(at(a), at(b), color, thickness),
    drawPolygon: (c, fill, outline) => dr.drawPolygon(c.map(at), fill, outline),
    drawRingInkPolygon: (c, outline) => dr.drawRingInkPolygon(c.map(at), outline),
    drawCircle: (c, r, fill, outline) => dr.drawCircle(at(c), r, fill, outline),
    drawText: (o, options, color, text) => dr.drawText(at(o), options, color, text),
    drawHatch: (r, period) => dr.drawHatch(box(r), period),
    drawRing: (r, clear, thickness, options) =>
      dr.drawRing(box(r), clear, thickness, options),
    blitterNew: (size) => dr.blitterNew(size),
    blitterFree: (b) => dr.blitterFree(b),
    blitterSave: (b, o) => dr.blitterSave(b, at(o)),
    blitterLoad: (b, o) => dr.blitterLoad(b, at(o)),
  };
}
