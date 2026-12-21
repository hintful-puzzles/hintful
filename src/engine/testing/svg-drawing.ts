/**
 * A thin SVG serializer of a captured {@link DrawOp} record — the
 * convenience view for the rare case an agent or human wants to *see*
 * the composited frame rather than read draw ops.
 *
 * Ops are emitted in draw order, which is also z-order: SVG paints in
 * document order, so last-drawn lands on top, matching the canvas. This
 * is a faithful-enough view, not a pixel-exact renderer: font metrics
 * differ from the browser. It is NOT part of the required
 * assertion/snapshot flow — the harness is complete and useful without
 * it; reach for it only to eyeball a tricky highlight frame.
 *
 * Usage from a test or a scratch script:
 *   const { recording, size } = renderScenario({ ... });
 *   writeFileSync("frame.svg", toSvg(recording.ops, size));
 */

import type { Size } from "../contract/types.ts";
import { HATCH_OPACITY, hatchBands } from "../render/hatch.ts";
import type { DrawOp } from "./recording-drawing.ts";

const escapeText = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const anchor = (align: string): string =>
  align === "center" ? "middle" : align === "right" ? "end" : "start";

function opToSvg(op: DrawOp): string {
  switch (op.op) {
    case "rect":
      return `<rect x="${op.x}" y="${op.y}" width="${op.w}" height="${op.h}" fill="${op.rgb}"/>`;
    // Round caps, as the canvas strokes a line (`puzzle/worker/drawing.ts`).
    case "line":
      return `<line x1="${op.x1}" y1="${op.y1}" x2="${op.x2}" y2="${op.y2}" stroke="${op.rgb}" stroke-width="${Math.max(op.thickness, 1)}" stroke-linecap="round"/>`;
    case "polygon": {
      const pts = op.points.map(([x, y]) => `${x},${y}`).join(" ");
      return `<polygon points="${pts}" fill="${op.fillRgb}" stroke="${op.outlineRgb}"/>`;
    }
    case "circle":
      return `<circle cx="${op.cx}" cy="${op.cy}" r="${op.r}" fill="${op.fillRgb}" stroke="${op.outlineRgb}"/>`;
    case "text":
      return `<text x="${op.x}" y="${op.y}" fill="${op.rgb}" font-size="${op.size}" text-anchor="${anchor(op.align)}"${op.baseline === "mathematical" ? ' dominant-baseline="central"' : ""} font-family="${op.fontType === "fixed" ? "monospace" : "sans-serif"}">${escapeText(op.text)}</text>`;
    case "hatch": {
      // The one op clipped here, since its bands overhang the rect by design.
      const id = `hatch-${op.x}-${op.y}-${op.w}-${op.h}`;
      const bands = hatchBands(op, op.period)
        .map((b) => `<polygon points="${b.map((p) => `${p.x},${p.y}`).join(" ")}"/>`)
        .join("");
      return `<clipPath id="${id}"><rect x="${op.x}" y="${op.y}" width="${op.w}" height="${op.h}"/></clipPath><g clip-path="url(#${id})" fill="${op.rgb}" fill-opacity="${HATCH_OPACITY}">${bands}</g>`;
    }
    case "ring":
      return `<rect x="${op.x}" y="${op.y}" width="${op.w}" height="${op.h}" rx="${op.radius}" fill="none" stroke="${op.rgb}" stroke-width="${op.thickness}"/>`;
    // A clip opens a group `toSvg` numbers, and closes it.
    case "clip":
    case "unclip":
      return "";
  }
}

/** Serialize a draw record to a standalone SVG string. A clip is a group
 * clipped to its rect until its unclip, nested as the canvas's save and
 * restore nest, so a piece drawn in clipped parts (Undead's vampire) shows
 * as it does on the canvas. */
export function toSvg(ops: readonly DrawOp[], size: Size): string {
  let clips = 0;
  let open = 0;
  const parts = ops.map((op) => {
    if (op.op === "clip") {
      const id = `clip-${clips++}`;
      open++;
      return `<clipPath id="${id}"><rect x="${op.x}" y="${op.y}" width="${op.w}" height="${op.h}"/></clipPath><g clip-path="url(#${id})">`;
    }
    if (op.op === "unclip") {
      if (open === 0) return "";
      open--;
      return "</g>";
    }
    return opToSvg(op);
  });
  const body = [...parts, ...Array.from({ length: open }, () => "</g>")]
    .filter((s) => s !== "")
    .join("\n  ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.w}" height="${size.h}" viewBox="0 0 ${size.w} ${size.h}">\n  ${body}\n</svg>\n`;
}
