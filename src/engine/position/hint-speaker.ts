/** How a planning game's hint says a step: its cells as the marks of what the
 * board draws them as, and its sentence from the module's voice. */

import {
  JOURNEY,
  type MarkKind,
  type Relation,
  type Sentence,
  SQUARE,
} from "../contract/hint-words.ts";
import type { Voice } from "../hint/step-voice.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { Speech } from "./drawings/drawing.ts";
import { BUTTON } from "./pick-input.ts";
import type { Planner } from "./planners/planner.ts";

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
 * with its kind. */
function sortKinds(
  squareSorts: readonly string[],
  { pairs, places = {}, links }: Speech,
  buttons: readonly string[] | null,
): Readonly<Record<string, MarkKind<never>>> {
  return {
    ...Object.fromEntries(squareSorts.map((sort) => [sort, SQUARE])),
    ...(pairs === undefined ? {} : { [pairs]: JOURNEY }),
    // A pick's button is marked by its move.
    ...(buttons !== null ? { [BUTTON.name]: BUTTON } : {}),
    ...places,
    ...(links === undefined ? {} : { [links.kind.name]: links.kind }),
  };
}

/** Whether a step's ring is one set of cells, and not one for each sort. */
const isCells = (ring: NonNullable<Said["ring"]>): ring is readonly number[] =>
  Array.isArray(ring);

type Speak<S, R> = (s: S, step: R, said: Said) => Sentence;

interface Spoken<S, R extends string> {
  readonly module: SpokenModule<R>;
  readonly speech: Speech;
  /** The move each button chooses, `null` where the gesture has none. */
  readonly buttons: readonly string[] | null;
  readonly marked: Planner<S, never>["marked"];
}

/** How cells are placed in a step's ring and marks, by their sort. */
function sorting<P extends Layers, B, R extends string>({
  module,
  speech,
  buttons,
  marked,
}: Spoken<PositionState<P, B>, R>) {
  type State = PositionState<P, B>;
  const { squareSorts = [] } = module;
  const { places = {}, links } = speech;
  const at = (s: State, cells: readonly number[]): unknown[] =>
    cells.map((c) => speech.at(s, c));
  /** Cells in pairs, each a mark of two: a jump's, or a push's. */
  const pairs = (s: State, cells: readonly number[]): unknown[] =>
    Array.from({ length: cells.length / 2 }, (_, i) => ({
      from: speech.at(s, cells[2 * i]),
      to: speech.at(s, cells[2 * i + 1]),
    }));
  const ringOfSort = (s: State, sort: string, cells: readonly number[]) => {
    // A square is drawn by its index, a button by its move, which `say` gives
    // as its index in the row, and a spot and a crossing are places.
    if (squareSorts.includes(sort) || sort in places) return cells;
    if (sort === BUTTON.name && buttons !== null) return cells.map((k) => buttons[k]);
    return at(s, cells);
  };
  const markOfSort = (
    s: State,
    ring: Said["ring"],
    sort: string,
    cells: readonly number[],
  ) => {
    const ringed = ring !== undefined && isCells(ring) ? ring : [];
    if (marked !== undefined && sort === marked.kind.name)
      return cells.map((c) => marked.of(s, ringed, c));
    if (sort === speech.pairs) return pairs(s, cells);
    if (sort === links?.kind.name) return linked(links, s, ringed[0], cells);
    return sort in places ? cells : at(s, cells);
  };
  return { at, pairs, ringOfSort, markOfSort };
}

/** The links between piece `ringed` and each of `cells`, a piece it meets,
 * that show the higher of the two above the lower. */
function linked(
  { kind, between }: NonNullable<Speech["links"]>,
  s: PositionState<Layers, unknown>,
  ringed: number,
  cells: readonly number[],
): unknown[] {
  const links = new Map<string, unknown>();
  for (const c of cells) {
    const chain = ringed > c ? between(s, ringed, c) : between(s, c, ringed);
    for (const link of chain) links.set(kind.key(link as never), link);
  }
  return [...links.values()];
}

/** A step's ring and marks, each cell as the board marks it. */
function placing<P extends Layers, B, R extends string>(
  on: Spoken<PositionState<P, B>, R>,
) {
  const { module, speech } = on;
  const { at, pairs, ringOfSort, markOfSort } = sorting(on);
  return (s: PositionState<P, B>, step: R, said: Said) => {
    const { ring = [] } = said;
    const ringed = !isCells(ring)
      ? Object.fromEntries(
          Object.entries(ring).map(([sort, cells]) => [
            sort,
            ringOfSort(s, sort, cells),
          ]),
        )
      : speech.pairs !== undefined && module.STEPS?.[step].ring === speech.pairs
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

/** Says a step of a board that `speech` speaks of. */
export function speakerOf<P extends Layers, B, R extends string>(
  on: Spoken<PositionState<P, B>, R>,
): Speak<PositionState<P, B>, R> {
  const { module, speech, buttons, marked } = on;
  // The compiler has a step mark a planner's own sort only where that planner
  // plans.
  const kinds = {
    ...sortKinds(module.squareSorts ?? [], speech, buttons),
    ...(marked === undefined ? {} : { [marked.kind.name]: marked.kind }),
  };
  const voice = module.voice<unknown>({
    kind: speech.kind,
    value: speech.value,
    ...(speech.noun === null ? {} : { noun: speech.noun }),
    ...(Object.keys(kinds).length > 0
      ? { kinds: kinds as Record<string, MarkKind<unknown>> }
      : {}),
  });
  const place = placing(on);
  // The module's `say` gives what its own `voice` takes, which it is
  // typechecked to; only the cells' indices are something else here. The
  // compiler holds every mark to the one sort the board draws.
  return (s, step, said) =>
    voice.sentence(step as never, place(s, step, said) as never);
}
