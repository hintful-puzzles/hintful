/**
 * What a fill renderer of its own shape (a board of parts, a board of hubs)
 * shares: a draw state holding nothing but its tiles, and the parts of
 * `FillRender` a board with nothing beside or beneath its grid answers with
 * nothing.
 */

import { HintMarks } from "../../render/hint-mark.ts";
import { OverlaySidecar } from "../../render/overlay-sidecar.ts";
import { TileCache } from "../../render/tile-cache.ts";
import type { FillDrawState, FillRender } from "../render.ts";
import { newCarriedSprite } from "./carried.ts";

/** A draw state at `tileSize` whose tiles are `tiles`, every other lane
 * empty. */
export function bareDrawState(tileSize: number, tiles: TileCache): FillDrawState {
  const none = new TileCache(0);
  return {
    tileSize,
    parts: null,
    dark: null,
    off: null,
    labeled: { shown: false },
    tiles,
    breaches: [],
    struck: new OverlaySidecar(0),
    ringedNotes: new OverlaySidecar(0),
    highlit: new OverlaySidecar(0),
    tied: new OverlaySidecar(0),
    shaped: new OverlaySidecar(0),
    joints: new OverlaySidecar(0),
    chained: new OverlaySidecar(0),
    clues: none,
    lists: none,
    labels: none,
    margins: none,
    gaps: none,
    slots: none,
    check: none,
    discs: none,
    centers: none,
    marks: new HintMarks(),
    tally: { shown: null },
    counts: { shown: null },
    recordList: { shown: null },
    boxes: { shown: null },
    band: { shown: null },
    badges: none,
    pencilModeShown: null,
    carried: newCarriedSprite(),
  };
}

/** The hooks of `FillRender` for what such a board has none of: clues at its
 * parts, counts, a list, a band, badges and features. */
export const NO_MARGINS = {
  numbersLeft: () => 0,
  partClueBox: () => null,
  countPressed: () => null,
  recordPressed: () => null,
  recordPoint: (): never => {
    throw new Error("fill: this board has no list");
  },
  bandPressed: () => null,
  bandGrid: () => null,
  bandPoint: () => null,
  badgePoint: () => null,
  badgePressed: () => null,
  featureSlots: (): never => {
    throw new Error("fill: this board has no features");
  },
  featureLetters: (): never => {
    throw new Error("fill: this board has no features");
  },
} satisfies Partial<FillRender>;
