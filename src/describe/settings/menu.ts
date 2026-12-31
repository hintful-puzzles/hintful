/**
 * The preset menu of any game (`engine/game-id/board-menu.ts`): its boards, each
 * with the tiers and the name it is offered by, the default board and the
 * boards after the grid; and the bounds the sizes alone cannot say.
 */

import type { StatedMenu } from "../../engine/game-id/board-menu.ts";
import type { BoardBounds } from "../../engine/game-id/settings/bounds.ts";
import { CompileError } from "../compile-sorts.ts";
import type { MenuJson, PlayJson } from "../description.ts";
import { type NamedBoard, sizeOf } from "./board-names.ts";
import type { SettingsJson } from "./setting.ts";
import { tierIndex } from "./tiers.ts";

/** What a menu reads of its description beside `play:`. */
type MenuSource = SettingsJson & { readonly tiers?: readonly string[] };

type StatedVariant = NonNullable<MenuJson["variants"]>[number];

/** Whether two names are of one board but for what only its deal reads. */
const sameSize = (a: NamedBoard, b: NamedBoard): boolean => {
  const size = ({ w, h, sizes = {} }: NamedBoard) => JSON.stringify([w, h, sizes]);
  return size(a) === size(b);
};

/** A board after the grid: one tier of one board, `with` variations and flags
 * of the deal on, each by its name. */
function variantOf(json: MenuSource, v: StatedVariant, where: string) {
  const flags = (v.with ?? []).filter((id) => {
    const s = json.settings?.[id];
    return s?.kind === "flag" && s.gives === undefined;
  });
  const variations = (v.with ?? []).filter((id) => !flags.includes(id));
  for (const name of variations)
    if (json.variations?.[name] === undefined)
      throw new CompileError(`play ${where}: ${name} is no variation or flag`);
  // A variant may need sizes no board of the grid has (ABCD's rule
  // against diagonal touching, five letters or more).
  const sized = sizeOf(json)(v.board);
  return {
    ...sized,
    ...(flags.length === 0
      ? {}
      : {
          settings: {
            ...sized.settings,
            ...Object.fromEntries(flags.map((id) => [id, 1])),
          },
        }),
    // A code may name one of them already (`5x5E0mE`).
    variations: [...new Set([...(sized.variations ?? []), ...variations])],
    diff: tierIndex(json.tiers ?? [], v.tier, `play ${where}`),
  };
}

/** The first and last tier each board of `boardTiers` is offered at, by the
 * tiers' indices. */
const spansOf = (tiers: readonly string[], { boardTiers }: MenuJson) =>
  new Map(
    Object.entries(boardTiers ?? {}).map(([b, [first, last]]) => [
      b,
      [
        tierIndex(tiers, first, "play boardTiers"),
        tierIndex(tiers, last, "play boardTiers"),
      ] as const,
    ]),
  );

/** The tiers board `b` skips, each strictly between the first and the last it
 * is offered at. */
function skipsOf(
  tiers: readonly string[],
  b: string,
  skipped: readonly string[],
  [first, last]: readonly [number, number],
): number[] {
  return skipped.map((t) => {
    const i = tierIndex(tiers, t, "play boardSkips");
    if (i <= first || i >= last)
      throw new CompileError(
        `play boardSkips: ${b} skips ${t}, not between its first and last tier`,
      );
    return i;
  });
}

/**
 * The menu `play` states, a tier by its index: the board it opens on is the
 * first unless `default` names another, dealt at the first tier the menu offers
 * it at unless `defaultTier` names another. A board named twice, one named
 * beside `boards` that is not in it, a tier not in `tiers`, a default at a tier
 * it is not offered at, a skip outside its board's tiers, or a variation the
 * description lacks is refused.
 */
export function menuOf(
  json: MenuSource,
  play: MenuJson & { readonly boards: readonly string[] },
): StatedMenu<NamedBoard> {
  const { boards, boardSkips = {}, boardNames = {}, defaultTier } = play;
  const tiers = json.tiers ?? [];
  const sized = sizeOf(json);
  for (const [i, b] of boards.entries())
    if (boards.indexOf(b) !== i)
      throw new CompileError(`play boards: ${b} is offered twice`);
  for (const key of ["boardTiers", "boardSkips", "boardNames"] as const)
    for (const b of Object.keys(play[key] ?? {}))
      if (!boards.includes(b))
        throw new CompileError(`play ${key}: ${b} is not in boards`);
  const spans = spansOf(tiers, play);
  const spanOf = (b: string) => spans.get(b) ?? ([0, tiers.length - 1] as const);
  const offered = boards.map((b) => ({
    ...sized(b),
    ...(spans.has(b) ? { tiers: spanOf(b) } : {}),
    ...(boardSkips[b] === undefined
      ? {}
      : { skips: skipsOf(tiers, b, boardSkips[b], spanOf(b)) }),
    ...(boardNames[b] === undefined ? {} : { named: boardNames[b] }),
  }));

  const opens = play.default ?? boards[0] ?? "";
  const opened = sized(opens);
  // The default may be a board of `boards` with a deal flag on.
  const listed = boards.includes(opens)
    ? opens
    : boards.find((b) => sameSize(sized(b), opened));
  if (listed === undefined)
    throw new CompileError(`play default: ${opens} is not in boards`);
  const [first, last] = spanOf(listed);
  const diff =
    defaultTier === undefined
      ? first
      : tierIndex(tiers, defaultTier, "play defaultTier");
  if (defaultTier !== undefined && (diff < first || diff > last))
    throw new CompileError(
      `play defaultTier: the menu does not offer the default board at ${defaultTier}`,
    );

  const after = (key: "variants" | "more") =>
    play[key] === undefined
      ? {}
      : { [key]: play[key].map((v) => variantOf(json, v, key)) };
  return {
    boards: offered,
    default: { ...opened, ...(diff === 0 ? {} : { diff }) },
    ...after("variants"),
    ...after("more"),
  };
}

/** `play.bounds` as the engine holds them, a tier's by its index, or `null`
 * where the description states none. A tier not in `tiers` is refused. */
export function boundsOf(
  tiers: readonly string[],
  bounds: PlayJson["bounds"],
): BoardBounds | null {
  if (bounds === undefined) return null;
  const { tiers: byTier, dealt, ...all } = bounds;
  return {
    all,
    ...(dealt === undefined ? {} : { dealt }),
    tiers: Object.entries(byTier ?? {}).map(([name, b]) => ({
      tier: tierIndex(tiers, name, "play bounds"),
      ...b,
    })),
  };
}
