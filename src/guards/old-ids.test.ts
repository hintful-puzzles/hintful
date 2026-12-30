/*
 * A game ID an earlier build dealt still loads, and is written back as it was.
 *
 * A round trip cannot hold this: a codec changed on both its sides agrees with
 * itself and reads every ID a player holds as another board, or as none. So
 * these descs are recorded, with the params each was dealt under, and each
 * must load (`loadVerdict`): parse, and have the one answer loading asks of a
 * game with a mistake check, under params loading accepts.
 *
 * The corpus, `__fixtures__/old-ids.json`, maps a game to a params string to
 * the descs dealt under it. It was drawn from upstream's C, whose boards the
 * first ports dealt byte for byte. `old-saves.test.ts` holds one board of
 * every game, the games written since included, and a letter an earlier
 * build's params had is in its game's cases (`params:`).
 *
 * **A desc is never removed to make this pass**: one that stops loading is a
 * link a player holds that stops opening, which is the owner's to decide.
 */
import { expect, it } from "vitest";
import { loadVerdict } from "../engine/contract/desc-error.ts";
import { paramsError } from "../engine/game-id/params.ts";
import type { PositionSegment } from "../engine/position/desc.ts";
import { BORN_GAMES } from "../engine/testing/born-games.ts";
import { REGISTERED_GAMES } from "../engine/testing/enrollment.ts";
import { writtenBack } from "../engine/testing/game-cases.ts";
import corpus from "./__fixtures__/old-ids.json" with { type: "json" };

it("every desc an earlier build dealt loads", () => {
  const games = new Map(REGISTERED_GAMES);
  const refused: string[] = [];
  let descs = 0;
  for (const [id, byParams] of Object.entries(
    corpus as Record<string, Record<string, string[]>>,
  )) {
    const game = games.get(id);
    if (!game) throw new Error(`old-ids.json: no registered game ${id}`);
    for (const [params, list] of Object.entries(byParams)) {
      const p = game.decodeParams(params);
      // As loading a game ID asks it, for a board that arrives written.
      const bad = paramsError(game, p, false);
      if (bad !== null) refused.push(`${id} ${params}: ${bad}`);
      for (const desc of list) {
        descs++;
        const err = loadVerdict(game, p, desc);
        if (err !== null) refused.push(`${id} ${params}:${desc}: ${err}`);
      }
    }
  }
  // 48 games and 711 descs when drawn.
  expect(descs).toBeGreaterThanOrEqual(700);
  expect(refused).toEqual([]);
});

/** `desc` without the number its game reads and no longer writes, where the
 * last segment of the game's ID is one. */
function asWritten(compiled: Readonly<Record<string, unknown>>, desc: string): string {
  const play = compiled["play"] as { id?: readonly PositionSegment[] } | undefined;
  const last = play?.id?.at(-1);
  if (last === undefined || !("unusedNumber" in last)) return desc;
  const [number] = desc.match(new RegExp(`${last.unusedNumber}\\d+$`)) ?? [""];
  return desc.slice(0, desc.length - number.length);
}

it("a born game writes each of them back as it was, less a number it dropped", () => {
  const differ: string[] = [];
  let descs = 0;
  for (const { id, game, compiled } of BORN_GAMES) {
    const byParams = (corpus as Record<string, Record<string, string[]>>)[id] ?? {};
    for (const [params, list] of Object.entries(byParams))
      for (const desc of list) {
        descs++;
        const written = writtenBack(game, compiled, params, desc);
        if (written !== asWritten(compiled, desc))
          differ.push(`${id} ${params}:${desc} written ${written}`);
      }
  }
  expect(descs).toBeGreaterThanOrEqual(700);
  expect(differ).toEqual([]);
});
