/**
 * A planning game built from its compiled description: `fillGame`'s
 * counterpart, on the position board (`board.ts`). The compiler writes the
 * module that calls this and registers the game (`describe/sources.ts`,
 * `bornFiles`), which typechecks only where the description states all a game
 * needs.
 */

import { descValue } from "../contract/desc-error.ts";
import type { Game, HintMarkLegend } from "../contract/game.ts";
import { transposeDimensions } from "../game-id/params.ts";
import type { BoardParams } from "../game-id/settings/setting.ts";
import { drawnAs, positionCallouts } from "../hint/callouts.ts";
import { playedByTargetVerbs } from "../input/target-verb.ts";
import { describedSpace, type GridSpace } from "../solve/describe-runtime.ts";
import { nothingToDeduce } from "../solve/hint-finishes.ts";
import type { Layers, RelationDeal } from "../solve/position-runtime.ts";
import {
  type PositionModule,
  type PositionMove,
  type PositionState,
  positionPlay,
} from "./board.ts";
import { dealRelations, type Scramble, scrambled } from "./deal.ts";
import { decodePosition, encodePosition, type PositionSegment } from "./desc.ts";
import { type PlannedModule, positionHint } from "./hint.ts";
import { type PositionGesture, type PositionUi, positionInput } from "./input.ts";
import { lookOf, type PositionDraw } from "./look.ts";
import { type PositionParams, type PositionPreset, positionParams } from "./params.ts";
import { type PositionDrawState, PREFERRED_TILE_SIZE, positionSize } from "./render.ts";
import { positionText } from "./text.ts";
import { pieceKind, type TilesDraw } from "./tiles.ts";

/** What a planning game's compiled module holds of how it is played. */
export interface PlayedPosition<P extends Layers, M, B, D extends string>
  extends PositionModule<P, M, B, D> {
  readonly play: PositionParams & {
    readonly boards: readonly PositionPreset[];
    readonly gesture: PositionGesture;
    readonly draw: PositionDraw;
    /** Why no move can be a mistake. */
    readonly noMistakes: string;
    readonly id: readonly PositionSegment[];
  };
}

/** What a planning game born from its description's compiled module holds. */
export interface BornPosition<
  P extends Layers,
  M,
  B,
  D extends string,
  R extends string,
> extends PlayedPosition<P, M, B, D>,
    PlannedModule<P, M, B, R> {
  readonly play: PlayedPosition<P, M, B, D>["play"] & {
    /** What each mark of the hint means. */
    readonly hintMarks: HintMarkLegend["roles"];
  };
  /** How the deal makes each relation the board deals. */
  relations(sp: GridSpace): Readonly<Record<string, RelationDeal>>;
  readonly scramble: Scramble;
}

/** A callout's cell on a board of tiles: the tile that stands there. */
const onTiles = (draw: TilesDraw) =>
  drawnAs(
    pieceKind(draw),
    (c, s: PositionState<Layers, unknown>) => s.position[draw.tiles.layer][c],
  );

/** The parts of a planning game that need no deal and no planner. */
export function positionParts<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  id: string,
  module: PlayedPosition<P, M, B, D>,
  { rulesOf, executeMove, status } = positionPlay(id, module),
) {
  const { play } = module;
  type State = PositionState<P, B>;
  const { paramsOf, ...params } = positionParams(play);
  const { verbs, ...keys } = positionInput<P, M, B, D, PositionDrawState>(
    play.gesture,
    rulesOf,
  );
  const look = lookOf(play.draw);
  return {
    id,
    ...params,
    menu: { boards: play.boards.map(paramsOf) },
    transposeParams: transposeDimensions<BoardParams>(),
    newState({ w, h, sizes }, desc): State {
      // The compiler holds `id` to write each of the position's layers, and
      // all the board deals; a setting gives each size beyond the grid's.
      const start = descValue(decodePosition(play.id, w * h, desc));
      return {
        board: { w, h, dealt: { ...sizes, ...start.dealt } as B, variations: [] },
        position: start.position as P,
        count: 0,
      };
    },
    ...keys,
    // A tap is the one gesture, so a held press must not become the other
    // button's.
    ignoresSecondaryButton: true,
    ...playedByTargetVerbs(verbs),
    executeMove,
    status,
    callouts: positionCallouts(
      rulesOf,
      (s: State) => s.position,
      "tiles" in play.draw ? { cell: onTiles(play.draw) } : {},
    ),
    notApplicable: { findMistakes: play.noMistakes },
    statusbarText: (s) => `Moves: ${s.count}`,
    textFormat: (s) => positionText(play.draw, s),
    preferredTileSize: PREFERRED_TILE_SIZE,
    colors: look.colors,
    paletteScheme: look.paletteScheme,
    computeSize: positionSize,
    newDrawState: (s, tileSize) => look.newDrawState(s.board, tileSize),
    redraw: look.redraw,
    animLength: () => look.moveTime,
  } satisfies Partial<
    Game<BoardParams, State, PositionMove<M>, PositionUi, PositionDrawState>
  >;
}

/** The whole game `module` compiles. */
export function positionGame<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  R extends string,
>(
  id: string,
  module: BornPosition<P, M, B, D, R>,
): Game<
  BoardParams,
  PositionState<P, B>,
  PositionMove<M>,
  PositionUi,
  PositionDrawState,
  unknown,
  unknown,
  R
> {
  const { play, scramble } = module;
  const on = positionPlay(id, module);
  return {
    ...positionParts(id, module, on),
    newDesc(p, rng) {
      const { w, h } = p;
      const sp = describedSpace(module.units, w, h);
      const relations = dealRelations(module.relations(sp), play, p, w * h, rng);
      const dealt = { ...p.sizes, ...relations } as B;
      // The compiler holds a scrambled game's moves to assign every layer, so
      // the finished layers are a whole position.
      const finished = module.finishedLayers(sp, dealt) as P;
      const rules = module.rules(sp, dealt, []);
      const position = scrambled(scramble, finished, rules, rng);
      return { desc: encodePosition(play.id, { position, dealt: relations }) };
    },
    finishesByDeduction: nothingToDeduce,
    ...positionHint<P, M, B, D, R>(
      module,
      on.rulesOf,
      on.spaceOf,
      play.gesture,
      play.hintMarks,
    ),
  };
}
