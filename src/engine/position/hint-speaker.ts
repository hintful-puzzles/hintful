/** How a planning game's hint says a step: its cells as the marks of what the
 * board draws them as, and its sentence from the module's voice. */

import { FREE_NAMES } from "../color/colors.ts";
import {
  CELL,
  JOURNEY,
  type MarkKind,
  type Noun,
  type Relation,
  type Sentence,
  SQUARE,
  whole,
} from "../contract/hint-words.ts";
import { squareAt } from "../hint/callouts.ts";
import type { Voice } from "../hint/step-voice.ts";
import { CROSSING, POINT, SPOT } from "../points/points.ts";
import type { Layers } from "../solve/position-runtime.ts";
import { blockKind } from "./block-draw.ts";
import type { PositionState } from "./board.ts";
import { colorWordOf } from "./colors-draw.ts";
import type { PositionGesture } from "./input.ts";
import type { PositionDraw } from "./look.ts";
import { wiredKind } from "./network-draw.ts";
import { BUTTON } from "./pick-input.ts";
import type { Planner } from "./planners/planner.ts";
import { dotChain, sticksOf } from "./sticks.ts";
import { DOT, type DotMark, pileDrawn } from "./sticks-draw.ts";
import { pieceKind } from "./tiles.ts";

/** What a step is told by, its elements the cells' indices, and its ring by
 * sort where it decides several. */
export interface Said {
  readonly ring?: readonly number[] | Readonly<Record<string, readonly number[]>>;
  readonly marks?: Readonly<
    Record<string, Readonly<Record<string, readonly number[]>>>
  >;
  readonly terms?: object;
  readonly relation?: Relation;
}

/** What a speaker reads of a compiled module. */
export interface SpokenModule<R extends string> {
  /** Each step's ring, the sort it decides, by the step's name. */
  readonly STEPS?: Readonly<
    Record<string, { readonly ring: string | readonly string[] }>
  >;
  /** The sorts of a step's ring that are squares, on a board whose other
   * marks are on its tiles. */
  readonly squareSorts?: readonly string[];
  voice<E>(v: Voice<E>): { sentence(step: never, said: never): Sentence };
  /** Every step it may be asked to say. */
  readonly rungs: readonly R[];
}

/** The sorts of a step's marks that are not drawn as the game's cell, each
 * with its kind; the sort whose marks are two cells each, where there is one;
 * and the sorts that are places of their own, and no cell's. */
function sortKinds<E>(
  squareSorts: readonly string[],
  draw: PositionDraw,
  gesture: PositionGesture,
) {
  const as = (kind: unknown) => kind as MarkKind<E>;
  // A jump is two cells, the piece's and the hole's, and a set of them is
  // those in pairs. A push is two cells too, the piece's and the square it
  // goes onto.
  const jumpSort =
    "discs" in draw
      ? draw.discs.jumps
      : "cells" in draw
        ? draw.cells.pushes
        : undefined;
  const placeKinds =
    "points" in draw
      ? [["spot", as(SPOT)] as const, ["cleared", as(CROSSING)] as const]
      : [];
  // A dot is named by its piece's cell, and drawn where it lies on the piece
  // the step rings.
  const dotSort = "sticks" in draw && draw.sticks.dots === true ? DOT.name : undefined;
  const kinds: (readonly [string, MarkKind<E>])[] = [
    ...squareSorts.map((sort) => [sort, as(SQUARE)] as const),
    ...(jumpSort === undefined ? [] : [[jumpSort, as(JOURNEY)] as const]),
    // A pick's button is marked by its move.
    ...("picks" in gesture ? [[BUTTON.name, as(BUTTON)] as const] : []),
    ...placeKinds,
    ...(dotSort === undefined ? [] : [[dotSort, as(DOT)] as const]),
  ];
  return {
    jumpSort,
    dotSort,
    kinds,
    placed: new Set<string>(placeKinds.map(([s]) => s)),
  };
}

/** Whether a step's ring is one set of cells, and not one for each sort. */
const isCells = (ring: NonNullable<Said["ring"]>): ring is readonly number[] =>
  Array.isArray(ring);

type Speak<S, R> = (s: S, step: R, said: Said) => Sentence;

interface Spoken<S, R extends string> {
  readonly module: SpokenModule<R>;
  readonly draw: PositionDraw;
  readonly gesture: PositionGesture;
  readonly marked: Planner<S, never>["marked"];
  /** The dots of a chain that shows one piece above another, on a board
   * whose order is read at its dots. */
  readonly dotted?: (s: S, from: number, to: number) => readonly DotMark[];
}

/** How cells are placed in a step's ring and marks, by their sort. */
function sorting<S, E, R extends string>(
  { module, draw, gesture, marked, dotted }: Spoken<S, R>,
  placeOf: (s: S, c: number) => E,
) {
  const { squareSorts = [] } = module;
  const { jumpSort, dotSort, placed } = sortKinds<E>(squareSorts, draw, gesture);
  const at = (s: S, cells: readonly number[]): E[] => cells.map((c) => placeOf(s, c));
  /** Cells in pairs, each a mark of two: a jump's, or a push's. */
  const pairs = (s: S, cells: readonly number[]): E[] =>
    Array.from(
      { length: cells.length / 2 },
      (_, i) =>
        ({
          from: placeOf(s, cells[2 * i]),
          to: placeOf(s, cells[2 * i + 1]),
        }) as unknown as E,
    );
  const ringOfSort = (s: S, sort: string, cells: readonly number[]) => {
    // A square is drawn by its index, a button by its move, which `say` gives
    // as its index in the row, and a spot and a crossing are places.
    if (squareSorts.includes(sort) || placed.has(sort)) return cells;
    if (sort === BUTTON.name && "picks" in gesture)
      return cells.map((k) => gesture.buttons[k].move);
    return at(s, cells);
  };
  const markOfSort = (
    s: S,
    ring: Said["ring"],
    sort: string,
    cells: readonly number[],
  ) => {
    if (marked !== undefined && sort === marked.kind.name)
      return cells.map((c) =>
        marked.of(s, ring !== undefined && isCells(ring) ? ring : [], c),
      );
    if (sort === jumpSort) return pairs(s, cells);
    if (sort === dotSort && dotted !== undefined) {
      // Each cell is a piece the ringed one meets: the dots of the chain that
      // shows the higher of the two above the lower.
      const [ringed] = ring !== undefined && isCells(ring) ? ring : [];
      const links = new Map<string, DotMark>();
      for (const c of cells) {
        const chain = ringed > c ? dotted(s, ringed, c) : dotted(s, c, ringed);
        for (const link of chain) links.set(DOT.key(link), link);
      }
      return [...links.values()];
    }
    return placed.has(sort) ? cells : at(s, cells);
  };
  return { jumpSort, at, pairs, ringOfSort, markOfSort };
}

/** A step's ring and marks, each cell as `placeOf` gives it. */
function placing<S, E, R extends string>(
  on: Spoken<S, R>,
  placeOf: (s: S, c: number) => E,
) {
  const { module } = on;
  const { jumpSort, at, pairs, ringOfSort, markOfSort } = sorting(on, placeOf);
  return (s: S, step: R, said: Said) => {
    const { ring = [] } = said;
    const ringed = !isCells(ring)
      ? Object.fromEntries(
          Object.entries(ring).map(([sort, cells]) => [
            sort,
            ringOfSort(s, sort, cells),
          ]),
        )
      : jumpSort !== undefined && module.STEPS?.[step].ring === jumpSort
        ? pairs(s, ring)
        : at(s, ring);
    const marks = Object.fromEntries(
      Object.entries(said.marks ?? {}).map(([role, sets]) => [
        role,
        Object.fromEntries(
          Object.entries(sets).map(([sort, cells]) => [
            sort,
            markOfSort(s, said.ring, sort, cells),
          ]),
        ),
      ]),
    );
    return { ...said, ring: ringed, marks };
  };
}

/** Says a step with its cells as `placeOf` gives them, marked as `kind` and
 * called `noun`, where they are not the game's cell. */
function speaker<S, E, R extends string>(
  on: Spoken<S, R>,
  kind: MarkKind<E>,
  placeOf: (s: S, c: number) => E,
  noun?: Noun,
): Speak<S, R> {
  const { module, draw, gesture, marked } = on;
  const { kinds } = sortKinds<E>(module.squareSorts ?? [], draw, gesture);
  const voice = module.voice<E>({
    kind,
    value: valueWord(draw),
    ...(noun === undefined ? {} : { noun }),
    // The compiler has a step mark a planner's own sort only where that
    // planner plans.
    ...(marked !== undefined || kinds.length > 0
      ? {
          kinds: {
            ...Object.fromEntries(kinds),
            ...(marked === undefined
              ? {}
              : { [marked.kind.name]: marked.kind as MarkKind<E> }),
          },
        }
      : {}),
  });
  const place = placing(on, placeOf);
  // The module's `say` gives what its own `voice` takes, which it is
  // typechecked to; only the cells' indices are something else here. The
  // compiler holds every mark to the one sort `draw` draws.
  return (s, step, said) =>
    voice.sentence(step as never, place(s, step, said) as never);
}

/** How a board says a value: by the name of its color, on a board of colors or
 * of tubes. */
function valueWord(draw: PositionDraw): Voice<unknown>["value"] {
  if ("colors" in draw) return colorWordOf(draw);
  if ("tubes" in draw) return (v) => FREE_NAMES[v - 1];
  return String;
}

/** The speaker of the board `draw` draws. */
export function speakerOf<P extends Layers, B, R extends string>(
  on: Spoken<PositionState<P, B>, R>,
): Speak<PositionState<P, B>, R> {
  type State = PositionState<P, B>;
  const { draw, gesture } = on;
  if ("sticks" in draw && draw.sticks.dots === true) {
    const dotted = (s: State, from: number, to: number) => {
      const { ends, present } = pileDrawn(draw, s.board.dealt as object);
      return dotChain(sticksOf(s.position, ends), s.position[present], from, to);
    };
    return speaker({ ...on, dotted }, CELL, (s: State, c: number) =>
      squareAt(c, s.board),
    );
  }
  const squareOf = (s: State, c: number) => squareAt(c, s.board);
  const cell = (_s: State, c: number) => c;
  if ("points" in draw) return speaker(on, POINT, cell);
  if ("tiles" in draw && "block" in gesture) return speaker(on, blockKind(draw), cell);
  if ("tiles" in draw)
    return speaker(on, pieceKind(draw), (s, c) => s.position[draw.tiles.layer][c]);
  if ("network" in draw) return speaker(on, wiredKind(draw), cell);
  // A reference names one piece, over all its cells.
  if ("pieces" in draw) return speaker(on, whole(CELL), squareOf, draw.pieces.layer);
  if ("paths" in draw) return speaker(on, whole(CELL), squareOf, draw.paths.paths);
  return speaker(on, CELL, squareOf);
}
