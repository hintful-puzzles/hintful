/** The band of every value and its squares' badges, as the board's extra: where
 * each lies, which the drawing, the presses and a hint's gesture share. */

import { GREEN_WASH } from "../../color/colors.ts";
import type { Point, Rect } from "../../contract/types.ts";
import { LEFT_BUTTON, stripModifiers } from "../../input/pointer.ts";
import { TileCache } from "../../render/tile-cache.ts";
import type { FillBoard } from "../board.ts";
import type { DrawnExtra, ExtraLook, FillExtra } from "../extra.ts";
import type { FillUi } from "../play.ts";
import {
  LIST_HEIGHT,
  type ListPixels,
  listPixels,
  listRows,
  recordAtPixel,
} from "../record-list.ts";
import { layoutOf, listBeneath } from "../render/geometry.ts";
import { badgeOf, paintBadges } from "./badges.ts";
import {
  type BandGrid,
  bandKey,
  bandText,
  bandUi,
  bandValues,
  canHold,
  enterBand,
  NO_BAND_UI,
  pressBadge,
  pressBand,
} from "./band.ts";
import { paintBand } from "./draw.ts";

/** A board's band on the canvas: its values, each one's text, the area it is
 * drawn in, and where each value lies in it. */
export interface BandLaid {
  readonly values: readonly number[];
  readonly texts: readonly string[];
  readonly area: Rect;
  readonly pixels: ListPixels;
}

/** The band as a board's own input and hint reach it. */
export interface DrawnBand extends DrawnExtra {
  /** Takes the keyboard into the band from square `c` of the bottom row. */
  enter(b: FillBoard, ui: FillUi, c: number): void;
  /** The square in focus, -1 where none is. */
  focusOf(ui: FillUi): number;
  /** Where a press on value `v` lands, `null` where the band has none. */
  valuePoint(b: FillBoard, ts: number, v: number): Point | null;
  /** Where a press on square `c`'s badge lands, `null` where it has none. */
  badgePoint(b: FillBoard, ts: number, c: number): Point | null;
}

/** Where the values and the badges of a board of `look` lie. */
function placesOf(look: ExtraLook) {
  const { module, metrics, glyphOf, features, marginValues } = look;
  const depthOf = (b: FillBoard) => metrics.depthOf(b, marginValues(b));
  const written = (b: FillBoard) => {
    const values = bandValues(module, b);
    const glyph = glyphOf(b);
    return { values, texts: values.map((v) => bandText(v, glyph, features)) };
  };
  const laid = (b: FillBoard, ts: number): BandLaid => {
    const { values, texts } = written(b);
    const across = metrics.spanTiles(b.w);
    const at = metrics.beneathAt(ts, depthOf(b), b.h);
    // A frame reaches past a value's text, the first column's into the
    // board's left margin, so the area cleared does too.
    const reach = Math.floor(ts / 4);
    return {
      values,
      texts,
      area: {
        x: at.x - reach,
        y: at.y,
        w: Math.ceil(across * ts) + 2 * reach,
        h: Math.ceil(LIST_HEIGHT * ts),
      },
      pixels: listPixels(texts, across, ts, at.x, at.y),
    };
  };
  const grid = (b: FillBoard): BandGrid => {
    const { values, texts } = written(b);
    return { values, rows: listRows(texts, metrics.spanTiles(b.w)) };
  };
  /** Where a press on square `c`'s badge lands, `null` where it has none: a
   * board without gaps has no room above a square for one. */
  const badgeBox = (b: FillBoard, ts: number, c: number): Rect | null => {
    if (!metrics.gapped || b.fixed[c]) return null;
    const frame = { depth: depthOf(b), boardW: b.w, threeD: false, top: 1 };
    return badgeOf(layoutOf(metrics, frame), ts, c % b.w, Math.floor(c / b.w), b.h).hit;
  };
  return { laid, grid, badgeBox };
}

type Places = ReturnType<typeof placesOf>;

/** The square of board `b` whose badge `p` is on, or `null`. */
function badgeAt(
  { badgeBox }: Places,
  b: FillBoard,
  ts: number,
  p: Point,
): number | null {
  for (let c = 0; c < b.w * b.h; c++) {
    const hit = badgeBox(b, ts, c);
    if (
      hit !== null &&
      p.x >= hit.x &&
      p.x < hit.x + hit.w &&
      p.y >= hit.y &&
      p.y < hit.y + hit.h
    )
      return c;
  }
  return null;
}

/** Washes the squares that can still hold the value lit in the band. */
const spotlight: NonNullable<DrawnExtra["lit"]> = (b, ui, lay) => {
  const v = bandUi.peek(ui).spotlit ?? 0;
  if (v === 0) return;
  for (const c of b.values.keys()) if (canHold(b, c, v)) lay(c, 0);
};

export const band: FillExtra<DrawnBand> = {
  has: (play) => play.band === true,
  start: (ui) => {
    bandUi.put(ui, { ...NO_BAND_UI });
  },
  // A spotlight in a hue no highlight or selection's wash takes.
  colors: () => ({ graysPlaced: true, washes: [{ color: () => GREEN_WASH }] }),
  drawn(look) {
    const places = placesOf(look);
    const { laid, grid, badgeBox } = places;
    return {
      beneath: {
        name: "a band",
        breaks: null,
        size: (w) => listBeneath(look.metrics.spanTiles(w)),
        paint: (f) => paintBand(f, laid(f.state, f.ds.tileSize)),
      },
      ...(look.metrics.gapped
        ? {
            overGaps: {
              tiles: (b: FillBoard) => new TileCache(b.w * b.h, { words: 2 }),
              paint: paintBadges,
            },
          }
        : {}),
      press({ b, ui, ts, p, button }) {
        const bare = stripModifiers(button);
        const keyed = bandKey(b, ui, bare, grid(b));
        if (keyed !== "pass") return keyed;
        if (bare !== LEFT_BUTTON) return "pass";
        const { values, pixels } = laid(b, ts);
        const k = recordAtPixel(pixels, p);
        if (k >= 0) return pressBand(b, ui, values[k]);
        const c = badgeAt(places, b, ts, p);
        return c === null ? "pass" : pressBadge(ui, c);
      },
      lit: spotlight,
      enter: (b, ui, c) => enterBand(b, ui, c, grid(b)),
      focusOf: (ui) => bandUi.peek(ui).focus ?? -1,
      valuePoint(b, ts, v) {
        const { values, pixels } = laid(b, ts);
        const o = pixels.origins[values.indexOf(v)];
        if (o === undefined) return null;
        return {
          x: Math.round(o.x + o.w / 2),
          y: Math.round(o.y - pixels.font * 0.35),
        };
      },
      badgePoint(b, ts, c) {
        const hit = badgeBox(b, ts, c);
        if (hit === null) return null;
        return { x: Math.round(hit.x + hit.w / 2), y: Math.round(hit.y + hit.h / 2) };
      },
    };
  },
};
