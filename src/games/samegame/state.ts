import { gridText } from "../../engine/board/grid-text.ts";
import { type DescParse, descValue } from "../../engine/contract/desc-error.ts";
import type { ParamConfigItem, PresetBoards } from "../../engine/contract/game.ts";
import type { GameStatus } from "../../engine/contract/types.ts";
import { readDesc } from "../../engine/game-id/desc-reader.ts";
import { dimensionParamConfig, numberItem } from "../../engine/game-id/params.ts";
import {
  dims,
  num,
  paramsCodec,
  unusedLetter,
} from "../../engine/game-id/params-codec.ts";
import type { GridCursor } from "../../engine/input/pointer.ts";
import { backwardGrid } from "../../engine/position/backward-deal.ts";
import type { RandomState } from "../../engine/random/index.ts";
import { describedSpace } from "../../engine/solve/describe-runtime.ts";
import { boardRules } from "../../engine/solve/position-runtime.ts";
import * as samegame from "../../generated/games/samegame/samegame.compiled.ts";

// --- types ------------------------------------------------------------

export interface SamegameParams {
  w: number;
  h: number;
  ncols: number;
  /** 1 or 2: score a removal of `n` tiles as `(n-1)²` or `(n-2)²`. */
  scoresub: number;
}

export interface SamegameState {
  readonly w: number;
  readonly h: number;
  readonly ncols: number;
  readonly scoresub: number;
  /** Color per cell in row-major order, the description's `tile` layer; `0`
   * is empty, `1..ncols` a color. */
  readonly tiles: Int32Array;
  readonly score: number;
}

/** Remove the listed grid indices (upstream's `M12,13,...` string). The
 * indices are a connected same-color region of size ≥ 2, enforced at
 * `interpretMove` time; `executeMove` only range-checks. Or Solve's, which
 * empties the board and scores nothing. Plain JSON data, so the default move
 * codec suffices. */
export type SamegameMove = { type: "remove"; tiles: number[] } | { type: "solve" };

/** The picked-but-not-yet-removed selection lives here, not in the game
 * state (upstream `game_ui`): selecting a region then changing your mind
 * is not an undoable move, and the selection resets across every real
 * transition via `changedState`. */
export interface SamegameUi {
  /** Per-cell selected flag, length `w*h`. */
  selected: boolean[];
  nselected: number;
  cursor: GridCursor;
}

// --- scoring ----------------------------------------------------------

/** Upstream `npoints`: a removal of `nsel` tiles scores `(nsel-scoresub)²`,
 * clamped at 0. */
export function npoints(scoresub: number, nsel: number): number {
  const sdiff = nsel - scoresub;
  return sdiff > 0 ? sdiff * sdiff : 0;
}

// --- params -----------------------------------------------------------

export function defaultParams(): SamegameParams {
  return { w: 5, h: 5, ncols: 3, scoresub: 2 };
}

/** The "Custom type…" form, and the field list the codec below encodes. */
export const paramConfig: ParamConfigItem<SamegameParams>[] = [
  ...dimensionParamConfig<SamegameParams>({
    doc: "Size of the grid in squares.",
    bounds: { min: 1 },
  }),
  numberItem<SamegameParams>("no-of-colors", "No. of colors", "ncols", {
    doc: "How many different colors the squares come in; at least 3. Fewer colors make bigger groups.",
    bounds: { min: 3, max: 9, maxShown: true },
    label: { slot: "tail", words: (p) => `${p.ncols} colors` },
  }),
  {
    // Upstream's C_CHOICES: the choice index is `scoresub - 1`.
    kw: "scoring-system",
    name: "Scoring system",
    type: "choices",
    choices: ["(n-1)²", "(n-2)²"],
    doc: "How many points removing a group of <em>n</em> squares scores: (n-1)² or (n-2)². Under (n-2)², the default, a group of two scores nothing, so it pays even more to save up large groups.",
    label: { slot: "tail", words: (p) => (p.scoresub === 2 ? null : "alt. scoring") },
    get: (p) => p.scoresub - 1,
    set: (p, v) => {
      p.scoresub = v + 1;
    },
  },
];

/** Upstream's `W[xH][cN][sS][r]`. The scoring system is written as `scoresub`
 * itself, not as its choice index. Upstream's `r` asks for colors scattered at
 * random, with no promise the grid can be cleared; every board dealt here can
 * be, so the letter is read and sets nothing. */
export const { encodeParams, decodeParams } = paramsCodec(defaultParams, [
  dims(paramConfig),
  num(paramConfig, "c", "no-of-colors"),
  num(paramConfig, "s", {
    get: (p) => p.scoresub,
    set: (p, v) => {
      p.scoresub = v;
    },
  }),
  unusedLetter("r"),
]);

export function validateParams(p: SamegameParams, _full: boolean): string | null {
  if (p.w * p.h <= 1) return "Grid area must be greater than one.";
  return null;
}

// --- presets ----------------------------------------------------------

const board = (w: number, h: number, ncols: number): SamegameParams => ({
  w,
  h,
  ncols,
  scoresub: 2,
});

export const menu: PresetBoards<SamegameParams> = {
  boards: [
    board(5, 5, 3),
    board(5, 10, 3),
    board(10, 15, 3),
    board(10, 15, 4),
    board(15, 20, 4),
  ],
};

// --- desc -------------------------------------------------------------

export function newDesc(p: SamegameParams, rng: RandomState): { desc: string } {
  return { desc: backwardGrid(p.w, p.h, p.ncols, rng).join(",") };
}

/** The colors in reading order, comma-separated. A generated board is full, so
 * a color is `1..ncols` and never the empty `0`. */
function parseDesc(p: SamegameParams, desc: string): DescParse<number[]> {
  const area = p.w * p.h;
  return readDesc(desc, (r) => {
    const tiles: number[] = [];
    for (let i = 0; i < area; i++) {
      if (i > 0) r.expect(",");
      tiles.push(r.int(1, p.ncols));
    }
    r.end();
    return tiles;
  });
}

export function newState(p: SamegameParams, desc: string): SamegameState {
  return {
    w: p.w,
    h: p.h,
    ncols: p.ncols,
    scoresub: p.scoresub,
    tiles: Int32Array.from(descValue(parseDesc(p, desc))),
    score: 0,
  };
}

// --- the description's rules -----------------------------------------

/** The description's rules on a board of this size. */
export const rulesOf = boardRules(samegame);

/** A board's tiles as the description's layer. */
export const positionOf = (tiles: Int32Array): samegame.Position => ({ tile: tiles });

/** The group holding square `c`, ascending: the squares a press there
 * selects, and an empty square's empty region. */
export function groupOf(s: SamegameState, c: number): number[] {
  const sp = describedSpace(samegame.units, s.w, s.h);
  return samegame.views(sp, {}, []).joined(positionOf(s.tiles), c);
}

/** Whether every tile has been cleared: the description's finish. */
export function isCleared(state: SamegameState): boolean {
  return rulesOf(state).finished(positionOf(state.tiles));
}

/** Whether the board has tiles left and no two of one color side by side,
 * the description's `stuck`. NOT a loss: upstream leaves it rescuable by
 * Undo. */
export function isStuck(state: SamegameState): boolean {
  const sp = describedSpace(samegame.units, state.w, state.h);
  return samegame.claims(sp, {}, []).stuck(positionOf(state.tiles));
}

/** Upstream `game_status`: solved when cleared; otherwise ongoing. A stuck
 * board is NOT a loss — it is rescuable by Undo, so this never returns
 * `"lost"`. */
export function status(state: SamegameState): GameStatus {
  return isCleared(state) ? "solved" : "ongoing";
}

/** One digit per tile, a space for an empty cell. Upstream also spells
 * colors from 10 as letters, which `validateParams` puts out of reach. */
export function textFormat({ w, h, tiles }: SamegameState): string {
  return gridText(w, h, (x, y) => String(tiles[y * w + x] || " "));
}
