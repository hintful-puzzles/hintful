/**
 * What the engine's position board (`engine/position/game.ts`) reads of a
 * planning game's description beside its rules: the `play` it is built from,
 * put together of what each module of `position/` compiles; what a move counts;
 * and what the status bar and the mistake check read.
 */

import { compileExpr } from "./compile-expr.ts";
import { body, bound, param } from "./compile-position-code.ts";
import { CompileError, type Env, expect, moduleJson } from "./compile-sorts.ts";
import {
  type PlanningJson,
  POSITION_PLAY_KEYS,
  type PositionPlayJson,
} from "./description.ts";
import { tierBounds } from "./fill/menu.ts";
import type { SettingOut } from "./fill/settings.ts";
import { isCount, type MoveBinders, type Turning } from "./position/board.ts";
import { drawOf } from "./position/draw.ts";
import { checkGestures, type Draws, shownGesture } from "./position/gestures.ts";
import { rollsOf, segmentsOf } from "./position/ids.ts";
import {
  boardFields,
  checkMenu,
  offeredBoards,
  playSize,
  tiersOf,
} from "./position/sizes.ts";

/** `weighs`, what each move adds to the count, or nothing where the
 * description weighs none. */
export function positionWeighsBlock(
  { play }: PlanningJson,
  moves: readonly MoveBinders[],
  env: Env,
): string[] {
  const weighs = play?.weighs;
  if (weighs === undefined) return [];
  const lines = Object.entries(weighs).flatMap(([name, src]) => {
    const where = `play weighs ${name}`;
    const move = moves.find((m) => m.name === name);
    if (move === undefined) throw new CompileError(`play weighs: no move ${name}`);
    const gesture = play?.gestures[name];
    if (gesture !== undefined && "hold" in gesture)
      throw new CompileError(`${where}: a held piece's journey counts 1`);
    const scope = new Map(
      [...move.sorts].map(([b, sort]) => [b, { code: `v_${b}`, sort }]),
    );
    const weighed = body(env, 2, (out) => {
      const v = compileExpr(src, scope, env, out);
      expect(v, "num", where);
      out.emit(`return ${v.code};`);
    });
    return [
      `  if (m.move === ${JSON.stringify(name)}) {`,
      ...bound([...move.sorts.keys()], weighed, "    "),
      "  }",
    ];
  });
  const text = lines.join("\n");
  return [
    "/** What the move `m`, played from `p`, adds to the count. */",
    `export function weighs(${param("p", text)}: Position, m: Move, ${param("sp", text)}: GridSpace, ${param("cl", text)}: Dealt): number {`,
    ...lines,
    "  return 1;",
    "}",
    "",
  ];
}

type PlayJson = NonNullable<PlanningJson["play"]>;

/** What the engine reads of `waits`: what blocks a piece it reads from the
 * module's `blockers`. */
const waitsPlayed = (waits: PlayJson["waits"]) =>
  waits === undefined
    ? undefined
    : {
        noun: waits.noun,
        ...(waits.present === undefined ? {} : { present: waits.present }),
      };

/** The marks a mistake is found among (`waits`), which need pieces, a press
 * that snags and no dead-end claim, or why there are none (`noMistakes`):
 * one of them. The pieces are the id's paths, or else the places on which
 * the layer `present` is not 0. */
function checkMistakes(
  json: PlanningJson,
  applied: PlanningJson,
  waits: boolean,
  noMistakes: boolean,
): void {
  if (waits === noMistakes)
    throw new CompileError(
      "play: the marks a mistake is found among (waits), or why there are none (noMistakes), and not both",
    );
  const present = json.play?.waits?.present;
  const paths = (json.id ?? []).some((s) => "paths" in s);
  if (waits && paths && present !== undefined)
    throw new CompileError(
      `play waits: present ${present}, and paths, which are the pieces`,
    );
  if (waits && !paths && present === undefined)
    throw new CompileError(
      "play waits: no paths, and no layer present of the places that are the pieces",
    );
  if (present !== undefined && !Object.hasOwn(json.position ?? {}, present))
    throw new CompileError(`play waits: present ${present}, no layer of the position`);
  const pressed = Object.values(json.play?.gestures ?? {});
  if (waits && !pressed.some((g) => "tap" in g && g.otherwise !== undefined))
    throw new CompileError(
      "play waits: and a press with no move otherwise, which a circle of marks snags",
    );
  if (waits && Object.keys(applied.deadEnds ?? {}).length > 0)
    throw new CompileError(
      "play waits: and a dead-end claim, where a game with a mistake check proves no solution by Solve",
    );
}

/** What the status bar counts: paths or gems left where the id writes paths
 * or the board draws cells, places left where they are the pieces marked as
 * waiting, only some of the moves where some weigh nothing, and
 * a score that is a count over the board. */
function checkStatusBar(
  json: PlanningJson,
  applied: PlanningJson,
  id: ReturnType<typeof segmentsOf>,
  draw: Draws,
  { left, counted, score, weighs = {} }: PlayJson,
): void {
  if (
    left !== undefined &&
    !id.some((s) => "paths" in s) &&
    !draw.some((d) => "cells" in d) &&
    json.play?.waits?.present === undefined
  )
    throw new CompileError(
      "play left: a count of paths, of gems or of places marked as waiting, and the id writes no paths, the board draws no cells and marks no places",
    );
  const some = Object.values(weighs).some((n) => n.k === "num" && n.v === 0);
  if (some !== (counted !== undefined) || (some && left !== undefined))
    throw new CompileError(
      "play counted: names the moves counted where some weigh 0, and only there, and the status bar counts them",
    );
  if (score !== undefined) {
    const layer = Object.hasOwn(applied.position, score)
      ? applied.position[score]
      : undefined;
    if (layer === undefined || !isCount(layer))
      throw new CompileError(`play score: ${score} is no count over the board`);
  }
}

/** The layer Solve places whole, on a game whose planner finds a line that may
 * stop short, or be long and slow to find. */
function placedLayer({ hint }: PlanningJson): string | null {
  const planner = hint?.planner;
  return planner !== undefined && ("slides" in planner || "stages" in planner)
    ? planner.layer
    : null;
}

/** Refuses a key of `play:` a planning game would ignore. */
function checkKeys(play: PositionPlayJson): void {
  const ignored = Object.keys(play).filter(
    (k) => !(POSITION_PLAY_KEYS as readonly string[]).includes(k),
  );
  if (ignored.length > 0)
    throw new CompileError(`play: a planning game takes no ${ignored.join(", ")}`);
}

/** `play`, what the engine builds the game from, or nothing where the
 * description has no `play:`. */
export function positionPlayBlock(
  json: PlanningJson,
  applied: PlanningJson,
  moves: readonly MoveBinders[],
  settings: readonly SettingOut[],
  turning: Turning | null,
): string[] {
  const { play } = json;
  if (play === undefined) return [];
  checkKeys(play);
  checkGestures(json, applied, play.gestures, moves);
  const size = playSize(json, settings);
  const { tiers: byTier, dealt, ...bounds } = play.bounds ?? {};
  const {
    boards,
    default: byDefault,
    draw,
    losses,
    counted,
    score,
    left,
    noMistakes,
    noTranspose,
    waits,
  } = play;
  if ((losses === undefined) !== ((applied.lose ?? []).length === 0))
    throw new CompileError(
      "play losses: what the status bar counts where there is a lose, and only there",
    );
  if (boards === undefined || draw === undefined)
    throw new CompileError("play: a planning game states its boards and draw");
  const offered = offeredBoards(boards);
  checkMistakes(json, applied, waits !== undefined, noMistakes !== undefined);
  const tiers = tiersOf(json);
  const tierless = tierBounds(json.tiers ?? [], byTier);
  checkMenu(offered, byDefault ?? null, tiers);
  const id = segmentsOf(json, applied, turning);
  const shuffles = json.deal?.shuffle?.times;
  checkStatusBar(json, applied, id, draw, play);
  const gesture = shownGesture(play, draw, applied, moves);
  const { wrap } = play;
  const rolls = rollsOf(applied);
  // A field left undefined is left out of the JSON.
  const out = {
    size,
    ...(Object.keys(bounds).length === 0 ? {} : { bounds }),
    ...(dealt === undefined || Object.keys(dealt).length === 0 ? {} : { dealt }),
    settings,
    ...boardFields(json, boards, byDefault ?? null, offered, tiers),
    gesture,
    ...(wrap === true ? { wrap } : {}),
    draw: drawOf(draw, applied),
    noMistakes,
    noTranspose,
    waits: waitsPlayed(waits),
    losses,
    counted,
    score,
    left,
    shuffles,
    places: placedLayer(json) ?? undefined,
    ...retired(json, settings),
    ...(tiers === null ? {} : { tiers }),
    ...(tierless.length === 0 ? {} : { tierBounds: tierless }),
    id,
    ...(rolls === null ? {} : { rolls }),
    hintMarks: play.hintMarks,
  };
  return [
    "/** What the engine builds the game from, beside its rules. */",
    `export const play = ${moduleJson(out)} as const satisfies PositionPlay;`,
    "",
  ];
}

/** What an old ID or save may still hold, by where the engine reads it. */
function retired(json: PlanningJson, settings: readonly SettingOut[]) {
  const unused = retiredLetters(json, settings);
  const unusedLayers = unusedLayersOf(json);
  return { ...(unused.length === 0 ? {} : { unused }), unusedLayers };
}

/** The layers an old save may still hold, none of them one the position has. */
function unusedLayersOf({ unusedLayers, position }: PlanningJson) {
  for (const name of unusedLayers ?? [])
    if (Object.hasOwn(position, name))
      throw new CompileError(`unusedLayers: the position has ${name}`);
  return unusedLayers;
}

/** The letters an old ID may still hold, retired, so no setting takes one. */
function retiredLetters(json: PlanningJson, settings: readonly SettingOut[]): string[] {
  return Object.entries(json.unusedLetters ?? {}).map(([letter, after]) => {
    if (after !== "size")
      throw new CompileError(
        `unusedLetters: ${letter} after a tier, which a planning game writes last`,
      );
    if (settings.some((s) => "letter" in s && s.letter === letter))
      throw new CompileError(`unusedLetters: the letter ${letter} is taken`);
    return letter;
  });
}
