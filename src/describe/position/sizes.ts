/**
 * A planning game's settings, its board's size, and its menu of boards and
 * tiers.
 */

import { MAX_BOARD_AREA } from "../../engine/game-id/params.ts";
import type { ListSize } from "../../engine/position/params.ts";
import { SOLID_TILINGS } from "../../engine/position/tiling.ts";
import { CompileError, type Env } from "../compile-sorts.ts";
import {
  type PlanningJson,
  type PositionPlayJson,
  piecesStarts,
} from "../description.ts";
import { type Expr, equalTrees, nameOf, parse } from "../expr.ts";
import { Letters } from "../fill/letters.ts";
import { sizeOf, sumTerms } from "../fill/menu.ts";
import { numberOut } from "../fill/number-setting.ts";
import {
  choiceOut,
  flagOut,
  type SettingOut,
  type SettingsJson,
} from "../fill/settings.ts";
import { sizesWritten } from "./id-values.ts";

/** Whether a planning game's deal reads setting `id`: the limit it carves to, how
 * many moves it shuffles by or its movers' goal takes, the share of barriers, a
 * deck's count, or how many ropes have a fixed end. */
function readByDeal(deal: PlanningJson["deal"]): (id: string) => boolean {
  const limits = piecesStarts(deal).map(
    (s) => ("carve" in s ? s.carve : s.scatter).limit,
  );
  const { shuffle, network, cards, ropes, movers } = deal ?? {};
  return (id) =>
    limits.includes(id) ||
    shuffle?.times === id ||
    network?.barriers === id ||
    movers?.slides === id ||
    ropes?.fixes?.by === id ||
    (cards?.decks ?? []).some((d) => d.count === id);
}

/** A planning game's settings, each one that gives a size, a ruleset or a
 * variation, or one its deal reads: the limit it carves to, how many moves
 * it shuffles by, the share of barriers, or how many
 * ropes have a fixed end. Nothing of such a game reads
 * another. A size that neither a setting gives nor the ID writes, one that
 * both do, or a second ruleset field, is refused. */
export function positionSettings(json: PlanningJson, env: Env): SettingOut[] {
  const letters = new Letters();
  const board = boardJson(json);
  const dealReads = readByDeal(json.deal);
  const written = sizesWritten(json.id);
  const out = Object.entries(json.settings ?? {}).map(([id, s]) => {
    if (s.gives === "size" && written.includes(id))
      throw new CompileError(`settings ${id}: gives a size the id writes`);
    if (s.decimal === true && json.deal?.network?.barriers !== id)
      throw new CompileError(`settings ${id}: a decimal, and no share of barriers`);
    if (s.gives === undefined && !dealReads(id))
      throw new CompileError(`settings ${id}: gives no size, ruleset or variation`);
    if (s.after !== undefined)
      throw new CompileError(
        `settings ${id}: after a tier, which a planning game writes last`,
      );
    if (s.kind === "flag") return flagOut(board, id, s, [], letters);
    return s.kind === "number"
      ? numberOut(board, env, id, s, [], letters)
      : choiceOut(board, env, id, s, [], letters);
  });
  if (out.filter((s) => s.kind === "choice" && !("kw" in s)).length > 1)
    throw new CompileError("settings: a game has one field of rulesets");
  if (json.play !== undefined)
    for (const n of env.sizes.names)
      if (
        !written.includes(n) &&
        !(n === json.space.cells && fixedLength(json, n) !== null) &&
        // A tiling's sides are the params' `WxH`, it gives the cells, and
        // its solid the faces.
        !(
          json.space.tiles !== undefined &&
          [
            json.space.cells,
            json.space.tiles.w,
            json.space.tiles.h,
            json.space.faces,
          ].includes(n)
        ) &&
        !out.some((s) => s.id === n && "gives" in s && s.gives === "size")
      )
        throw new CompileError(`play: no setting gives the size ${n}`);
  return out;
}

/** What a setting or a menu's board reads of `json`. */
const boardJson = ({
  sizes,
  space,
  settings,
  variations,
}: PlanningJson): SettingsJson => ({
  sizes,
  space,
  ...(variations === undefined ? {} : { variations }),
  ...(settings === undefined ? {} : { settings }),
});

/** The list among a menu's lists by name whose boards its settings alone
 * name. */
const UNNAMED = "(unnamed)";

/** The boards a menu offers, each with the name of its list, or `null` where
 * its list has none. A board in two lists is refused. */
export function offeredBoards(
  boards: NonNullable<PositionPlayJson["boards"]>,
): { readonly board: string; readonly named: string | null }[] {
  if (Array.isArray(boards)) return boards.map((board) => ({ board, named: null }));
  const offered = Object.entries(boards).flatMap(([named, list]) =>
    list.map((board) => ({ board, named: named === UNNAMED ? null : named })),
  );
  for (const [i, { board }] of offered.entries())
    if (offered.findIndex((o) => o.board === board) !== i)
      throw new CompileError(`play boards: ${board} is offered twice`);
  return offered;
}

/**
 * The grid's width and height as sums of sizes, where each is one: the sizes
 * the settings give, the params writing them in place of a width and a
 * height. Nothing where the grid names two sizes of its own. A sum's every
 * term is a size a number setting gives, and the one setting whose letter is
 * `""` is written first (`Letters` holds it to one).
 */
function gridSums(
  grid: { readonly w: Expr; readonly h: Expr },
  json: PlanningJson,
  settings: readonly SettingOut[],
): { readonly sum: { readonly w: string[]; readonly h: string[] } } | null {
  const [w, h] = [sumTerms(grid.w), sumTerms(grid.h)];
  const named = (t: string[] | null) =>
    t !== null && t.length === 1 && Object.hasOwn(json.sizes, t[0]);
  if (named(w) && named(h)) {
    if (settings.some((s) => "letter" in s && s.letter === ""))
      throw new CompileError(
        "settings: a bare letter, where the grid is no sum of sizes",
      );
    return null;
  }
  if (w === null || h === null)
    throw new CompileError("play: a grid whose sides are sizes or sums of sizes");
  const given = (n: string) =>
    settings.some((s) => s.id === n && "gives" in s && s.gives === "size");
  for (const n of [...w, ...h])
    if (!given(n))
      throw new CompileError(`play: the grid's ${n} is no size a setting gives`);
  return { sum: { w, h } };
}

/** What the Custom form says of the tiers of a split deal, by the most merges
 * each has to be looked ahead for. Refused unless there is a most for each
 * tier but the last, each above the one before. */
function splitDoc(
  names: readonly string[],
  {
    ahead,
    deep,
  }: { readonly ahead: readonly number[]; readonly deep: readonly number[] },
): string {
  if (ahead.length !== names.length - 1)
    throw new CompileError("deal split: ahead, a most for each tier but the last");
  if (ahead.some((n, i) => i > 0 && n <= ahead[i - 1]))
    throw new CompileError("deal split: ahead, each tier's most above the last's");
  if (deep.length !== ahead.length || deep.some((n, i) => i > 0 && n < deep[i - 1]))
    throw new CompileError(
      "deal split: deep, a most for each tier but the last, none below the last's",
    );
  const each = ahead.map(
    (n, i) =>
      `at <em>${names[i]}</em>, at most ${n}, by ${deep[i] === 1 ? "one merge" : `up to ${deep[i]}`}`,
  );
  return `<p>The tier is how many times you have to look ahead, and by how many merges: ${each.join("; ")}; at <em>${names[ahead.length]}</em>, more or further.</p>`;
}

/** A planning game's tiers, each written in a full ID as `d` and its first
 * letter, lowercase, or `null` where it has none. Refused where two share a
 * letter, or nothing the deal aims at counts by them. */
export function tiersOf(json: PlanningJson): {
  readonly names: string[];
  readonly letters: string;
  readonly doc: string;
} | null {
  const names = json.tiers ?? [];
  if (names.length === 0) return null;
  const letters = names.map((t) => t[0]?.toLowerCase() ?? "").join("");
  if (!/^[a-z]+$/.test(letters) || new Set(letters).size !== names.length)
    throw new CompileError(`tiers: ${letters} is not one letter a tier`);
  const { aim, split } = json.deal ?? {};
  if (split !== undefined) return { names, letters, doc: splitDoc(names, split) };
  if (aim === undefined)
    throw new CompileError("tiers: and the deal aims at no count by them");
  // The Custom form says what each tier's count is.
  const each = names.map((n, i) => `${aim.fewest[i]} at <em>${n}</em>`);
  const listed =
    each.length === 1 ? each[0] : `${each.slice(0, -1).join(", ")} and ${each.at(-1)}`;
  const doc = `<p>The tier is the fewest moves that make the ${aim.size}: ${listed}.</p>`;
  return { names, letters, doc };
}

/** Board `b` of a menu as its params write it, its tier `d` and a letter
 * taken out, and that tier's index, the first where it names none. */
function boardTier(
  b: string,
  tiers: ReturnType<typeof tiersOf>,
): { readonly board: string; readonly diff: number } {
  const m = tiers === null ? null : /d([a-z])(?![0-9])/.exec(b);
  if (tiers === null || m === null) return { board: b, diff: 0 };
  const diff = tiers.letters.indexOf(m[1]);
  if (diff < 0)
    throw new CompileError(`play boards: ${b}: ${m[1]} is no tier's letter`);
  return { board: b.slice(0, m.index) + b.slice(m.index + 2), diff };
}

/** Size `n`'s one value, where its least and most are one. */
const fixedLength = (json: PlanningJson, n: string): number | null => {
  const { min, max } = json.sizes[n];
  return min === max ? min : null;
};

/**
 * The size a board's list of cells is (`space.cells`), and its length where
 * the size fixes it: what the params write in place of a width and a height.
 * A length that is not fixed is a size a number setting gives, which the
 * params write as that setting (`positionSettings` holds it to one), or the
 * tiling the cells are tiles of gives.
 */
function listSize(cells: string, json: PlanningJson): ListSize {
  const e = parse(cells);
  if (e.k !== "name" || !Object.hasOwn(json.sizes, e.name))
    throw new CompileError(`play: a list board's cells are a size, not ${cells}`);
  const length = fixedLength(json, e.name);
  const { tiles } = json.space;
  if (tiles === undefined)
    return length === null ? { list: e.name } : { list: e.name, length };
  if (length !== null)
    throw new CompileError(`space tiles: the tiling gives ${e.name}, which is fixed`);
  const by = json.settings?.[tiles.by];
  if (by?.kind !== "choice" || by.gives !== "size" || by.letter !== undefined)
    throw new CompileError(
      `space tiles: by ${tiles.by}, no choice of a size written by codes`,
    );
  const solids = (by.choices ?? []).map((c) => {
    const solid = c.name.toLowerCase();
    if (!Object.hasOwn(SOLID_TILINGS, solid))
      throw new CompileError(`space tiles: ${c.name} is no solid whose faces tile`);
    return solid;
  });
  const written = sizesWritten(json.id);
  for (const side of [tiles.w, tiles.h])
    if (
      !Object.hasOwn(json.sizes, side) ||
      [e.name, tiles.by].includes(side) ||
      written.includes(side) ||
      Object.hasOwn(json.settings ?? {}, side)
    )
      throw new CompileError(`space tiles: ${side} is no size of the tiling's own`);
  if (tiles.w === tiles.h)
    throw new CompileError("space tiles: one size for both sides");
  // The solid gives the faces their count, a size no rule's ID or setting
  // writes.
  const { faces } = json.space;
  if (
    faces !== undefined &&
    (!Object.hasOwn(json.sizes, faces) ||
      [e.name, tiles.by, tiles.w, tiles.h].includes(faces) ||
      written.includes(faces) ||
      Object.hasOwn(json.settings ?? {}, faces))
  )
    throw new CompileError(
      `space tiles: the faces ${faces}, no size of the solid's own`,
    );
  const { min, max } = json.sizes[e.name];
  return {
    list: e.name,
    tiles: {
      by: tiles.by,
      solids,
      ...(faces === undefined ? {} : { faces }),
      w: tiles.w,
      h: tiles.h,
      area: { min, max: Math.min(max ?? MAX_BOARD_AREA, MAX_BOARD_AREA) },
    },
  };
}

/** The menu's boards, each with the tiers it is offered at where `boardTiers`
 * says, and the default board at its tier. */
export function boardFields(
  json: PlanningJson,
  boards: NonNullable<NonNullable<PlanningJson["play"]>["boards"]>,
  byDefault: string | null,
  offered: ReturnType<typeof offeredBoards>,
  tiers: ReturnType<typeof tiersOf>,
) {
  const sized = sizeOf(boardJson(json), true);
  const boardOf = (b: string) => {
    const { board, diff } = boardTier(b, tiers);
    return { ...sized(board), ...(diff === 0 ? {} : { diff }) };
  };
  const spans = json.play?.boardTiers ?? {};
  for (const b of Object.keys(spans))
    if (!offered.some(({ board }) => board === b))
      throw new CompileError(`play boardTiers: ${b} is not in boards`);
  const spanOf = (b: string) => {
    const span = spans[b]?.map((name) => {
      const tier = tiers?.names.indexOf(name) ?? -1;
      if (tier < 0) throw new CompileError(`play boardTiers: ${name} is no tier`);
      return tier;
    });
    return span === undefined ? {} : { tiers: span };
  };
  return {
    boards: offered
      .map(({ board, named }) => ({
        ...sized(board),
        ...spanOf(board),
        ...(named === null ? {} : { named }),
      }))
      // Lists by name are offered smallest first, and those of one size in
      // the order of their lists.
      .sort((a, b) => (Array.isArray(boards) ? 0 : a.w * a.h - b.w * b.h)),
    default: boardOf(byDefault ?? offered[0]?.board ?? ""),
  };
}

/** Refuses a menu whose boards name tiers, or that has not the default. */
export function checkMenu(
  offered: ReturnType<typeof offeredBoards>,
  byDefault: string | null,
  tiers: ReturnType<typeof tiersOf>,
): void {
  for (const { board } of offered)
    if (boardTier(board, tiers).board !== board)
      throw new CompileError(
        `play boards: ${board} names a tier, which boardTiers gives a board`,
      );
  // The default names its tier, a board of the menu does not.
  if (
    byDefault !== null &&
    !offered.some(({ board }) => board === boardTier(byDefault, tiers).board)
  )
    throw new CompileError(`play default: ${byDefault} is not in boards`);
}

/** The size of a planning game's board: its list, its grid's sums, or its
 * width and height. */
export function playSize(json: PlanningJson, settings: readonly SettingOut[]) {
  const { grid, cells } = json.space;
  const list = cells === undefined ? null : listSize(cells, json);
  if (list === null && (grid === undefined || equalTrees(grid.w, grid.h)))
    throw new CompileError("play: a grid with a width and a height of its own");
  const sums = grid === undefined ? null : gridSums(grid, json, settings);
  const w = grid === undefined ? undefined : json.sizes[nameOf(grid.w) ?? ""];
  const h = grid === undefined ? undefined : json.sizes[nameOf(grid.h) ?? ""];
  if (
    list === null &&
    sums === null &&
    (w === undefined || h === undefined || (w.step ?? h.step) !== undefined)
  )
    throw new CompileError("play: a width and height in steps of 1");
  if (list !== null && json.play?.noTranspose !== undefined)
    throw new CompileError("play noTranspose: a list board is never turned");
  return list ?? sums ?? { w, h };
}
