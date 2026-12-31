/** A planning game's drawing of a `network` of wires (`network-draw.ts`), whose
 * lines slide. */

import { byIndex } from "../../hint/callouts.ts";
import { SLIDE_TIME } from "../line-draw.ts";
import type { PoweredNetwork } from "../network.ts";
import {
  type NetworkDraw,
  networkColors,
  redrawNetwork,
  wiredKind,
} from "../network-draw.ts";
import { PREFERRED_TILE_SIZE } from "../render.ts";
import { newTilesDrawState } from "../tiles.ts";
import { byCell, type DrawingKind, onGrid } from "./drawing.ts";

export const networkDrawing: DrawingKind<NetworkDraw> = (draw, game) => {
  const { sliding, network } = game;
  // The compiler holds a drawn network to both.
  if (sliding === null || network === null)
    throw new Error("position: a network drawn, and none that slides");
  // The game is type-erased, as the registry holds it.
  const powered = network as unknown as PoweredNetwork<unknown, unknown>;
  return {
    ...onGrid(game),
    moveTime: () => SLIDE_TIME,
    colors: networkColors,
    newDrawState: newTilesDrawState,
    redraw: (dr, ds, frame) => redrawNetwork(draw, network, sliding, dr, ds, frame),
    text: () => null,
    preferredTile: PREFERRED_TILE_SIZE,
    callouts: { cell: byIndex(wiredKind(draw)) },
    targets: null,
    speech: byCell(wiredKind(draw)),
    said(s) {
      const lit = powered.lit(s.position, game.spaceOf(s), s.board.dealt);
      return `${draw.network.count}: ${lit.length}/${s.board.w * s.board.h}`;
    },
  };
};
