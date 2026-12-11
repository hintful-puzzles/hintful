/**
 * The marks the player draws naming a clue (`play.links`): a link to the
 * clue's square beside it, or an arrow aimed at a clue at a center, drawn
 * with its mirror where `play.mirrored`; and the hint's reading of them,
 * the links it reads at a glance (`glance`) and those it asks for first
 * (`askBefore`). Each refused where the board cannot draw or read it.
 */

import { CompileError, type Env } from "../compile-sorts.ts";
import type { Description, DescriptionJson } from "../description.ts";
import { aimsAtCenters } from "./cell-only.ts";

/** What the fill engine reads of a board's links (`FillPlay.links`). */
export interface LinksPlay {
  readonly clue: string;
  readonly mirrored?: true;
  readonly rings?: { readonly kw: string; readonly name: string };
  readonly glance?: readonly string[];
  readonly askBefore?: readonly string[];
}

/** The links `json` plays, `null` where it plays none. */
export function linksOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
): LinksPlay | null {
  const p = json.play ?? {};
  const { links, mirrored, rings, glance, askBefore } = p;
  if (links !== undefined && links !== env.cellMark?.name)
    throw new CompileError(
      `play: links names ${links}, not the cell mark naming a clue`,
    );
  // A link on a board of squares is dragged to the clue's square beside it.
  if (links !== undefined && d.answerSort === "cell" && aimsAtCenters(json))
    throw new CompileError(
      "play links: an arrow aimed at a center is drawn on an answer on the edges",
    );
  if (mirrored === true && (links === undefined || !aimsAtCenters(json)))
    throw new CompileError(
      "play mirrored: only an arrow aimed at a center has a mirror",
    );
  if (rings !== undefined && (links === undefined || !aimsAtCenters(json)))
    throw new CompileError(
      "play rings: only an arrow aimed at a center is dragged to a ring",
    );
  const rungs = d.techniques.filter((t) => t.on === null).map((t) => t.id);
  for (const [key, ids] of [
    ["glance", glance],
    ["askBefore", askBefore],
  ] as const)
    for (const id of ids ?? [])
      if (!rungs.includes(id))
        throw new CompileError(`play ${key}: ${id} is no technique of the ladder`);
  if (glance !== undefined && links === undefined)
    throw new CompileError(
      "play glance: a glance reads links, and there is no `links`",
    );
  if (askBefore !== undefined && glance === undefined)
    throw new CompileError("play askBefore: a link is asked for only beside `glance`");
  for (const id of askBefore ?? [])
    if (glance?.includes(id))
      throw new CompileError(`play askBefore: ${id} is read at a glance`);
  // `links` names the cell mark, so a board with links has one.
  const mark = env.cellMark;
  if (links === undefined || mark === null) return null;
  return {
    clue: mark.kind,
    ...(mirrored === true ? { mirrored } : {}),
    ...(rings === undefined ? {} : { rings }),
    ...(glance === undefined ? {} : { glance, askBefore: askBefore ?? [] }),
  };
}
