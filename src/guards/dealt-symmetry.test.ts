/*
 * A deal is as symmetric as its description says: the clues a symmetric hide
 * leaves (`deal.symmetric`, Range's numbers under a half turn), and the cells
 * a sample lays first at a setting's symmetry (`deal.sample.first.symmetry`,
 * Light Up's and Sticks' walls). For every born game whose compiled deal
 * declares either, each board dealt at its presets, and at each symmetry its
 * option offers on the first preset, has every such cell's partners too. A
 * sample that opens its first cells (`first.opened`, Crossing's walls) keeps
 * one symmetry where its flag is on, so the first preset is dealt with the
 * flag off and on.
 */
import { describe, expect, it } from "vitest";
import { paramsError } from "../engine/game-id/params.ts";
import { SET_BLACKS_SYMM, type Symmetry } from "../engine/generate/symmetry.ts";
import { BORN_GAMES } from "../engine/testing/born-games.ts";
import { dealt } from "../engine/testing/dealt.ts";
import { leafPresets } from "../engine/testing/presets.ts";
import { partners } from "../engine/testing/symmetry-partners.ts";

interface DealShape {
  /** A symmetric hide's one kind. */
  readonly hide?: readonly [{ readonly kind: string }];
  readonly symmetric?: "halfTurn" | { readonly option: string };
  readonly sample?: {
    readonly first?: {
      readonly value: number;
      /** The setting whose value is upstream's symmetry number. */
      readonly symmetry?: string;
      readonly opened?: { readonly symmetry?: Symmetry; readonly when?: string };
    };
  };
  readonly settings?: readonly {
    readonly id: string;
    readonly kind?: string;
    readonly default?: number;
  }[];
}

type Params = { w: number; h: number; settings?: Readonly<Record<string, number>> };

const symmetric = BORN_GAMES.flatMap((born) => {
  const deal = born.compiled["deal"] as DealShape | undefined;
  if (deal === undefined) return [];
  const first = deal.sample?.first;
  if (deal.symmetric === undefined && first === undefined) return [];
  return [{ born, deal, first: first ?? null }];
});

describe("a deal is as symmetric as its description says", () => {
  it("reads a real population", () => {
    // Range's half-turned numbers, Light Up's and Sticks' walls, and
    // Crossing's opened ones.
    expect(symmetric.map((s) => s.born.id).sort()).toEqual(
      expect.arrayContaining(["crossing", "lightup", "range", "sticks"]),
    );
  });

  for (const { born, deal, first } of symmetric) {
    const { game } = born;
    // A symmetry a flag turns on is held to boards with it on.
    const flag = deal.settings?.find(
      (s) =>
        s.kind === "flag" &&
        typeof deal.symmetric === "object" &&
        s.id === deal.symmetric.option,
    );
    const offered = leafPresets(game).map((e) => e.params as Params);
    const presets =
      flag === undefined
        ? offered
        : offered
            .map((p) => ({ ...p, settings: { ...p.settings, [flag.id]: 1 } }))
            .filter((p) => paramsError(game, p, true) === null);
    const boards: Params[] = [...presets];
    // The setting a deal's symmetry is chosen by, and its values to deal at.
    const by =
      first?.symmetry !== undefined
        ? { id: first.symmetry, values: [0, 1, 2, 3, 4] }
        : first?.opened?.when !== undefined
          ? { id: first.opened.when, values: [0, 1] }
          : null;
    if (by !== null) {
      const top = presets[0];
      for (const v of by.values) {
        const p = { ...top, settings: { ...top.settings, [by.id]: v } };
        if (paramsError(game, p, true) === null) boards.push(p);
      }
    }
    const setting = (p: Params, id: string): number =>
      p.settings?.[id] ?? deal.settings?.find((s) => s.id === id)?.default ?? 0;
    // Upstream's symmetry number a board is dealt at, which `partners` reads.
    const symmOf = (p: Params): number => {
      if (first === null) return 0;
      if (first.symmetry !== undefined) return setting(p, first.symmetry);
      const opened = first.opened;
      if (opened?.symmetry === undefined) return 0;
      if (opened.when !== undefined && setting(p, opened.when) === 0) return 0;
      const symm = SET_BLACKS_SYMM[opened.symmetry];
      if (symm === undefined) throw new Error(`no partners for ${opened.symmetry}`);
      return symm;
    };
    it(`${born.id}: has each cell's partners, on ${boards.length} boards`, () => {
      for (const p of boards) {
        const { desc } = dealt(game, p);
        const state = game.newState(p, desc) as {
          // The stored grid, wider than the params' where an outline pads it.
          w: number;
          h: number;
          values: ArrayLike<number>;
          dealt: Record<string, { at: ArrayLike<number> }>;
        };
        const id = `${game.encodeParams(p, true)}:${desc}`;
        if (deal.symmetric !== undefined && deal.hide !== undefined) {
          const { kind } = deal.hide[0];
          const at = new Set(Array.from(state.dealt[kind].at));
          for (const c of at)
            expect(at.has(state.w * state.h - 1 - c), `${id}: ${kind} at ${c}`).toBe(
              true,
            );
        }
        if (first !== null) {
          const symm = symmOf(p);
          const values = state.values;
          for (let c = 0; c < values.length; c++) {
            if (values[c] !== first.value) continue;
            for (const q of partners(symm, p.w, p.h, c % p.w, Math.floor(c / p.w)))
              expect(values[q], `${id}: symmetry ${symm}, ${c} and ${q}`).toBe(
                first.value,
              );
          }
        }
      }
    });
  }
});
