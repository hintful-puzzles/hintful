/**
 * The space a fill board is read on, and the stored grid its params ask for.
 * Apart from `board.ts` so that a mode's board side (`state.ts`), which that
 * reads, can be read on a space without importing it back.
 */

import type { Grid } from "../board/grid/index.ts";
import { outlineOn, outlineStore } from "../solve/describe-runtime/outline.ts";
import type { ClueList } from "../solve/describe-runtime.ts";
import {
  blocks,
  describedSpace,
  type GridSpace,
  type Partition,
  tilingSpace,
} from "../solve/describe-runtime.ts";
import type { ClueKind, Clues, FillModule } from "./board.ts";
import { modeSpace } from "./mode-spaces.ts";
import { partsStore } from "./parts/parts.ts";

/** The clues of kind `kind`, which the caller knows is a clue kind and not a
 * partition. */
export const listOf = (dealt: Clues, kind: ClueKind): ClueList =>
  dealt[kind] as ClueList;

/** What a board's space is built from: its stored size, its clues, among
 * them the sizes its params give beyond the grid's, and its variations. */
export interface SpaceOf {
  readonly w: number;
  readonly h: number;
  readonly dealt: unknown;
  readonly variations: readonly string[];
  readonly tiling?: Grid;
}

/** Each module's units by the variations on, kept, since a space is found
 * again by its units' identity first. */
const unitsKept = new WeakMap<object, Map<string, readonly string[]>>();

/** The space a board of `module`'s is read on: the units its variations
 * have, its boxes cut as its sizes say. */
export function spaceOf(module: FillModule, b: SpaceOf): GridSpace {
  // A tiling's space is its grid's alone: it has no lines or partitions.
  if (b.tiling !== undefined) return tilingSpace(b.tiling);
  const own = modeSpace(module, b);
  if (own !== null) return own;
  const by = module.unitVariations;
  let units = module.units;
  if (by !== undefined) {
    let kept = unitsKept.get(module);
    if (kept === undefined) {
      kept = new Map();
      unitsKept.set(module, kept);
    }
    const key = b.variations.join();
    const known = kept.get(key);
    if (known === undefined) {
      units = module.units.filter(
        (u) => by[u] === undefined || b.variations.includes(by[u]),
      );
      kept.set(key, units);
    } else units = known;
  }
  const { boxes } = module;
  if (boxes === undefined)
    return describedSpace(units, b.w, b.h, [], module.edgeGeometry);
  const sizes = b.dealt as Readonly<Record<string, unknown>>;
  const dealt = sizes[boxes.name] as Partition | undefined;
  if (dealt !== undefined) return describedSpace(units, b.w, b.h, dealt.cells);
  // Before the deal divides it, a board has no boxes yet.
  if (
    boxes.blocks === undefined ||
    (boxes.dealtBy !== undefined && b.variations.includes(boxes.dealtBy))
  )
    return describedSpace(units, b.w, b.h);
  const [bw, bh] = boxes.blocks.map((a) => {
    const v = typeof a === "number" ? a : sizes[a];
    if (typeof v !== "number") throw new Error(`boxes: no size ${a} on the board`);
    return v;
  });
  if (bw * bh !== b.w || b.w !== b.h)
    throw new Error(`boxes: blocks ${bw} by ${bh} do not tile a ${b.w}x${b.h} board`);
  return describedSpace(units, b.w, b.h, blocks(bw, bh));
}

/** The space a board of the params `p` is read on, before it is dealt. */
export const paramSpaceOf = (
  module: FillModule,
  p: {
    w: number;
    h: number;
    sizes?: Readonly<Record<string, number>>;
    variations?: readonly string[];
  },
): GridSpace =>
  spaceOf(module, {
    ...boardSizeOf(module, p),
    dealt: p.sizes ?? {},
    variations: p.variations ?? [],
  });

/** The stored grid of a board of `module`'s that the params `p` ask for:
 * the params' own size, its outline's store, or a board of parts' row of
 * parts. */
export function boardSizeOf(
  module: FillModule,
  p: {
    w: number;
    h: number;
    sizes?: Readonly<Record<string, number>>;
    variations?: readonly string[];
  },
): { w: number; h: number } {
  const parts = module.deal?.parts;
  if (parts !== undefined) return partsStore(parts, p.sizes ?? {});
  const outline = module.deal?.outline;
  if (outline === undefined) return { w: p.w, h: p.h };
  return outlineStore(outlineOn(outline, p.sizes ?? {}, p.variations ?? []), p.w, p.h);
}
