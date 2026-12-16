/**
 * What a fill board's look is, read once from its compiled module and its
 * `play:`: which clues it draws where, its palette and its geometry. Every
 * layer and site of the renderer reads it; none reads the module itself.
 */

import type { Painter } from "../../render/pieces/index.ts";
import type { Partition } from "../../solve/describe-runtime.ts";
import { aimRules } from "../aim-drag.ts";
import { rulesOf } from "../answer.ts";
import { type BandGrid, bandText, bandValues } from "../band.ts";
import { type Clues, type FillBoard, listOf, spaceOf, writesRows } from "../board.ts";
import { countedOf } from "../counts.ts";
import { discKindsOf, discPlaceOf } from "../discs.ts";
import { endsOf } from "../exits.ts";
import {
  aimedKind,
  type ClueMax,
  type FillDeal,
  kindsAt,
  partKindsOf,
} from "../game-id.ts";
import { gapKindsOf } from "../gaps.ts";
import { boardGlyphs, clueDrawn } from "../glyphs.ts";
import { tallyIn } from "../params/tally.ts";
import type { FillPlay, FillUi } from "../play.ts";
import { opensCells } from "../probe.ts";
import { LIST_HEIGHT, listedOf, listPixels, listRows } from "../record-list.ts";
import type { FillLook } from "../render.ts";
import type { SearchedFillModule } from "../search.ts";
import { type MarginSides, marginSidesOf } from "../value-margin.ts";
import { walledPlayedWhole } from "../walled.ts";
import {
  type Beneath,
  boxesBeneath,
  countsBeneath,
  type FillMetrics,
  fillMetrics,
  listBeneath,
  tallyBeneath,
} from "./geometry.ts";
import type { FrameName } from "./layers/numbers.ts";
import { type FillPalette, fillPalette } from "./palette.ts";

/** What a fill board is drawn from, beside its look. */
export type FillRenderModule<C> = SearchedFillModule<C> & {
  /** The rules over a dealt partition's parts, which break at the cells
   * they count however those lie. */
  readonly partRules?: readonly string[];
  /** Each clue kind's most value at an element, which a corner's clue of
   * one value is drawn as its sign alone by. */
  readonly clueMax?: ClueMax<C>;
};

export type FillSetup<C extends Clues<C>> = ReturnType<typeof fillSetup<C>>;

/** Where a broken clue is drawn: by the record beneath the board (its row of
 * counts, its list or its boxes), at its line, its margin, its slot, its
 * disc, its center or its gap, at its part's first cell, as its number's
 * badge, as its cell's piece, as its edge, or along the squares of its
 * record; or nowhere, for a clue the player's marks cannot break. */
type BreachPlace =
  | "never"
  | "beneath"
  | "line"
  | "margin"
  | "slot"
  | "disc"
  | "center"
  | "gap"
  | "part"
  | "badge"
  | "cell"
  | "edge"
  | "record";

/** What `probed` opens a square to, `null` where it opens none. */
function openingOf(probed: FillRenderModule<Clues<object>>["probed"]) {
  if (probed === undefined || !opensCells(probed)) return null;
  return {
    opens: probed.opens as number,
    floods: probed.floods ?? null,
    trap: probed.trap as string,
  };
}

/** The value painted a wall, 0 where none is. */
function wallValue(play: FillPlay): number {
  return Number(
    Object.entries(play.values ?? {}).find(([, v]) => v.paint === "wall")?.[0] ?? 0,
  );
}

/** At most one thing is drawn beneath the board: a row of counts, a tally, a
 * list or a band. */
function checkBeneath(
  counted: boolean,
  tallied: boolean,
  listed: boolean,
  banded: boolean,
): void {
  if (counted && tallied)
    throw new Error("play: a tally and a row of counts both beneath the board");
  if (listed && (counted || tallied))
    throw new Error("play: a list and a tally or a row of counts beneath the board");
  if (banded && (listed || counted || tallied))
    throw new Error(
      "play: a band and a list, a tally or a row of counts beneath the board",
    );
}

export function fillSetup<C extends Clues<C>>(
  module: FillRenderModule<C>,
  look: FillLook<C>,
  previewed: (board: FillBoard<C>, ui: FillUi) => FillBoard<C>,
) {
  const play: FillPlay = look.play;
  const kinds = clueKindsOf(module, look);
  const glyphs = glyphsOf(module, look, play);
  const marks = marksOf(module, play);
  const { walled, numbers, centered, disced, discPlace, spelledLetters, opening } =
    kinds;
  const pal: FillPalette = fillPalette(play, {
    numbered: numbers.length > 0,
    walled: walled !== undefined,
    onEdges: module.answerSort === "edge",
    filled: walled !== undefined && !walledPlayedWhole(module),
    centered,
    cornered: disced && discPlace === "points",
    darkSquares: spelledLetters !== null,
    probed: module.probed !== undefined,
    trap: opening?.trap ?? null,
    placed: module.probed?.places !== undefined,
  });
  const metrics: FillMetrics = fillMetrics({
    penciled: marks.penciled,
    covers: play.covers !== undefined,
    pointed: disced && discPlace === "points",
    lineLabels: glyphs.labelStart !== null,
    listed: kinds.lineLists.length > 0,
    margined: kinds.margined,
    marginEnd: kinds.margined ? (play.ends?.end.length ?? 0) : 0,
    lineClued: kinds.lineClues.length > 0,
    exits: kinds.ends !== null,
    slotted: kinds.slotted,
    gapped: kinds.gapped,
    hexagon: kinds.hexagon,
  });
  const beneath = beneathSetup(module, { play, kinds, glyphs, pal, metrics });
  const readers = boardReaders(module, kinds);
  return {
    opening,
    module,
    play,
    previewed,
    lineClues: kinds.lineClues,
    lineLists: kinds.lineLists,
    valueMargins: kinds.valueMargins,
    margined: kinds.margined,
    slotClues: kinds.slotClues,
    slotted: kinds.slotted,
    labelStart: glyphs.labelStart,
    /** The board is drawn in the order the player gives its lines
     * (`order.ts`). */
    ordered: play.order === true,
    walled,
    inset: kinds.inset,
    labeledBy: kinds.labeledBy,
    partRules: kinds.partRules,
    rules: kinds.rules,
    numbers,
    clueCells: kinds.clueCells,
    partKinds: kinds.partKinds,
    labeledOn: readers.labeledOn,
    discKinds: kinds.discKinds,
    discPlace,
    disced,
    centerKinds: kinds.centerKinds,
    centered,
    gapKinds: kinds.gapKinds,
    gapped: kinds.gapped,
    hexagon: kinds.hexagon,
    typed: marks.typed,
    glyphOf: glyphs.glyphOf,
    glyphClues: glyphs.glyphClues,
    notes: marks.notes,
    /** Whether a hint's step rings notes: one suggesting a row does. */
    ringsNotes: writesRows(module),
    penciled: marks.penciled,
    raises: marks.raises,
    pictured: marks.pictured,
    features: glyphs.features,
    linkClues: marks.linkClues,
    aimClues: marks.aimClues,
    aims: marks.aims,
    onEdges: kinds.onEdges,
    rimWall: kinds.rimWall,
    pal,
    metrics,
    tallied: beneath.tallied,
    tallyCounts: tallyCounts<C>,
    counted: beneath.counted,
    listed: beneath.listed,
    breachPlaces: beneath.breachPlaces,
    banded: beneath.banded,
    bandOf: beneath.bandOf,
    bandGrid: beneath.bandGrid,
    untalliedBeneath: beneath.untalliedBeneath,
    beneathOf: beneath.beneathOf,
    numberAt: readers.numberAt,
    numberText: readers.numberText,
    frameAt: readers.frameAt,
    stones: kinds.stones,
    stoneAt: readers.stoneAt,
    numbered: kinds.numbered,
    boxed: kinds.boxed,
    darkBy: spelledLetters as (keyof C & string) | null,
    lineWave: kinds.lineWave,
    ends: kinds.ends,
    marginValues: readers.marginValues,
    marginSides: readers.marginSides,
    labelParts: readers.labelParts,
    /** Each part clue's size, by tile size, walls and length
     * (`cell-text.ts`'s `labelText`). */
    labelSizes: new Map<string, number>(),
  };
}

/** Which clue kinds a board draws, and where. */
function clueKindsOf<C extends Clues<C>>(
  module: FillRenderModule<C>,
  look: FillLook<C>,
) {
  const play: FillPlay = look.play;
  const valueMargins = look.valueMargins ?? [];
  const slotClues = look.slotClues ?? [];
  // The partition drawn as walls and fills: the one among the units where
  // the board has one (a Sudoku's blocks), else the first it deals.
  const boxes = module.boxes;
  const walled = (boxes?.name ?? module.deal?.partitions?.[0]) as
    | (keyof C & string)
    | undefined;
  // A dealt partition beside those blocks is drawn inset inside its walls
  // (Solo's Killer cages), and its parts hold the board's part clues.
  const inset = (
    boxes === undefined
      ? undefined
      : module.deal?.partitions?.find((r) => r !== boxes.name)
  ) as (keyof C & string) | undefined;
  /** The clue kind drawn as a frame round its square's number
   * (`play.frames`), which is drawn as no number. */
  const framed = (play.frames ?? null) as (keyof C & string) | null;
  /** The clue kind the drawn lines run through (`play.trace.numbered`). */
  const numbered = play.trace?.numbered?.clue ?? null;
  const discKinds = discKindsOf(module.deal) as (keyof C & string)[];
  const centerKinds = kindsAt("centers", module.deal) as (keyof C & string)[];
  const gapKinds = gapKindsOf<C>(play);
  /** Whether the answer sits on the edges: each tile then draws its four
   * sides' values (`tile-word.ts`'s edge word), and holds none of its own. */
  const onEdges = module.answerSort === "edge";
  return {
    lineClues: look.lineClues,
    lineLists: look.lineLists ?? [],
    valueMargins,
    margined: valueMargins.length > 0,
    slotClues,
    slotted: slotClues.length > 0,
    walled,
    inset,
    /** The partition whose parts the part clues sit at. */
    labeledBy: inset ?? walled,
    partRules: (module.partRules ?? []) as readonly string[],
    rules: rulesOf(module),
    framed,
    numbers: ((module.numbers ?? []) as readonly (keyof C & string)[]).filter(
      (k) => k !== framed,
    ),
    /** The clue kind drawn as a disc on its square (`play.stones`). */
    stones: (play.stones ?? null) as (keyof C & string) | null,
    numbered,
    /** Whether the win flash runs along the drawn lines, along the one they
     * make or through the numbers, lighting them and no square's ground. */
    lineWave: play.lines?.one === true || numbered !== null,
    boxed: boxedOf(module, play),
    /** Where the lines leave the board, `null` where they never do. */
    ends: endsOf(module.deal),
    clueCells: module.clueCells ?? {},
    /** The kinds at the dealt partition's parts, each drawn at its part's
     * first cell as its number and its sign. */
    partKinds: partKindsOf(module.deal) as (keyof C & string)[],
    /** The kinds drawn on discs, where grid lines cross, and where those
     * sit. */
    discKinds,
    disced: discKinds.length > 0,
    discPlace: discPlaceOf(module.deal),
    /** The kinds at centers, each drawn as a disc at its middle of a square,
     * an edge or a corner. */
    centerKinds,
    centered: centerKinds.length > 0,
    gapKinds,
    gapped: gapKinds.length > 0,
    hexagon: module.deal?.outline?.shape === "sheared",
    /** The letters of a spelled clue, whose squares without one are dark. */
    spelledLetters:
      (Object.values(module.deal?.spelled ?? {})[0] as { letters: string } | undefined)
        ?.letters ?? null,
    /** On a board opened a square at a time, the value an opened square
     * holds, the clue value left unwritten, and the set-off square's painter;
     * `null` on any other. */
    opening: openingOf(module.probed),
    onEdges,
    /** On an answer on the edges, the value painted a wall, which the board's
     * rim is drawn as: a partition's regions end there, as at a wall. 0 where
     * no value is a wall. */
    rimWall: onEdges ? wallValue(play) : 0,
  };
}

type ClueKinds<C extends Clues<C>> = ReturnType<typeof clueKindsOf<C>>;

/** The boxes beneath the board and the spelled clue they are filled from
 * (`play.boxes`), with the kinds that clue is spelled by. */
function boxedOf<C extends Clues<C>>(module: FillRenderModule<C>, play: FillPlay) {
  return play.boxes === undefined
    ? null
    : ({
        records: play.boxes,
        ...(module.deal?.spelled?.[play.boxes] as {
          letters: string;
          lengths: string;
        }),
      } as {
        records: keyof C & string;
        letters: keyof C & string;
        lengths: keyof C & string;
      });
}

/** What the player marks a board with: values, notes, links and arrows. */
function marksOf<C extends Clues<C>>(module: FillRenderModule<C>, play: FillPlay) {
  const notes = play.notes === true;
  /** The clue kind a link from a cell names the clue of: drawn to the clue's
   * square beside it, or, where the clue is at a center, as an arrow aimed at
   * it (`aimClues`). */
  const aimClues = aimedKind(module) as (keyof C & string) | null;
  return {
    /** On a board of numbers (`play.numbers`), each value is drawn as its
     * glyph. */
    typed: play.numbers !== undefined,
    notes,
    /** Whether the board has a notes mode: for candidate notes, or for
     * ties. */
    penciled: notes || play.tie !== undefined,
    /** Where the board draws its values raised (`play.numbers.raised`). */
    raises: play.numbers?.raised === true,
    /** Whether the player's preference draws a board of numbers' values as
     * pictures (`play.numbers.pictures`), which only such a board has. */
    pictured: (ui: FillUi): boolean =>
      play.numbers?.pictures !== undefined && ui.pictures !== false,
    aimClues,
    /** Where an arrow may stand, which the rings a drag draws show. */
    aims:
      aimClues === null
        ? null
        : aimRules<C>(module, aimClues, play.links?.mirrored === true),
    linkClues:
      play.links === undefined || aimClues !== null
        ? null
        : (play.links.clue as keyof C),
  };
}

/** How a board's values and labels are written. */
function glyphsOf<C extends Clues<C>>(
  module: FillRenderModule<C>,
  look: FillLook<C>,
  play: FillPlay,
) {
  const { labels } = look;
  const labelValue = labels?.value;
  const labelText = labels?.start;
  // A board's glyphs are its ruleset's, and one board is drawn frame after
  // frame.
  const glyphsBy = new WeakMap<object, (v: number) => string>();
  /** The glyph each value of board `b` is drawn as (`glyphs.ts`). */
  const glyphOf = (b: FillBoard<C>): ((v: number) => string) => {
    const key = b.dealt as object;
    let got = glyphsBy.get(key);
    if (got === undefined) {
      got = boardGlyphs(module, spaceOf(module, b), b.dealt).draw;
      glyphsBy.set(key, got);
    }
    return got;
  };
  /** Each line's label on board `b`, by the line's index along its axis: its
   * text, or the glyph of its value (`labels.glyph`). */
  const labelStart: ((b: FillBoard<C>, line: number) => string) | null =
    labelValue !== undefined
      ? (b, line) => glyphOf(b)(labelValue(line))
      : labelText === undefined
        ? null
        : (_, line) => labelText(line);
  return {
    glyphOf,
    labelStart,
    /** The clue kinds whose number is a value, drawn as its glyph. */
    glyphClues: (look.glyphClues ?? []) as readonly (keyof C)[],
    features: featuresOf(module, play),
  };
}

/** Where each value is a set of features (`play.numbers.features`), each
 * one's letter and value `d`'s features, drawn in a square's slots in place of
 * its glyph and its notes; `null` where the values are none. */
function featuresOf<C extends Clues<C>>(
  module: FillRenderModule<C>,
  play: FillPlay,
): {
  readonly names: string;
  readonly of: (d: number) => number;
} | null {
  const names = play.numbers?.features?.names;
  if (names === undefined) return null;
  const of = module.featuresOf;
  if (of === undefined) throw new Error("play numbers features: no featuresOf");
  return { names, of };
}

/** The counts of a board's tally, the pieces of each length. */
function tallyCounts<C extends Clues<C>>(
  b: FillBoard<C>,
  kind: keyof C,
  count: string,
): readonly number[] {
  return (b.dealt[kind] as unknown as Readonly<Record<string, readonly number[]>>)[
    count
  ];
}

/** What is drawn beneath a board: its tally, its row of counts, its list, its
 * band or its boxes; and where each broken clue is drawn. */
function beneathSetup<C extends Clues<C>>(
  module: FillRenderModule<C>,
  {
    play,
    kinds,
    glyphs,
    pal,
    metrics,
  }: {
    readonly play: FillPlay;
    readonly kinds: ClueKinds<C>;
    readonly glyphs: ReturnType<typeof glyphsOf<C>>;
    readonly pal: FillPalette;
    readonly metrics: FillMetrics;
  },
) {
  const { boxed } = kinds;
  const { glyphOf, features } = glyphs;
  /** The board's tally of pieces (`deal.tally`), drawn beneath it as the
   * piece whose painter runs; `null` where it deals none. */
  const tallied = talliedOf<C>(module, pal);
  /** The clue at the board drawn as a row of counts beneath it, or `null`. */
  const counted = countedOf(play);
  /** The clue at the board drawn as a list beneath it, or `null`. */
  const listed = listedOf(play);
  const breachPlaces = breachPlacesOf(module.deal ?? null, kinds.onEdges, [
    // A row's score is read off the hidden answer, the only values a board
    // of rows holds (`writesRows`), so no score is ever broken.
    ["never", writesRows(module) ? [module.probed?.kind ?? null] : []],
    // A tally strikes a length found too often in the error color itself.
    [
      "beneath",
      [counted?.kind ?? null, listed, boxed?.lengths ?? null, tallied?.kind ?? null],
    ],
    ["line", [...kinds.lineClues, ...kinds.lineLists]],
    ["margin", kinds.valueMargins],
    ["slot", kinds.slotClues],
    ["disc", kinds.discKinds],
    ["center", kinds.centerKinds],
    ["gap", kinds.gapKinds.map(([kind]) => kind)],
    ["part", kinds.partKinds],
    ["badge", kinds.numbers],
  ]);
  /** Whether the board draws the band of every value beneath it
   * (`band.ts`). */
  const banded = play.band === true;
  checkBeneath(counted !== null, tallied !== null, listed !== null, banded);
  /** Board `b`'s band at tile size `ts`, its margins `depth` deep: its
   * values, each one's text, and where each lies, which the site draws and
   * a press reads. */
  const bandOf = (b: FillBoard<C>, ts: number, depth: number) => {
    const values = bandValues(module, b);
    const glyph = glyphOf(b);
    const texts = values.map((v) => bandText(v, glyph, features));
    const across = metrics.spanTiles(b.w);
    const at = metrics.beneathAt(ts, depth, b.h);
    // A frame reaches past a value's text, the first column's into the
    // board's left margin, so the area cleared does too.
    const reach = Math.floor(ts / 4);
    return {
      values,
      texts,
      area: {
        x: at.x - reach,
        y: at.y,
        w: Math.ceil(across * ts) + 2 * reach,
        h: Math.ceil(LIST_HEIGHT * ts),
      },
      pixels: listPixels(texts, across, ts, at.x, at.y),
    };
  };
  /** Board `b`'s band as the keyboard walks it: its values and its rows,
   * laid as the site lays them. */
  const bandGrid = (b: FillBoard<C>): BandGrid => {
    const values = bandValues(module, b);
    const glyph = glyphOf(b);
    const texts = values.map((v) => bandText(v, glyph, features));
    return { values, rows: listRows(texts, metrics.spanTiles(b.w)) };
  };
  /** What a board `w` wide draws beneath it but its tally: its row of counts,
   * its list, or its band, as wide as the board. */
  const untalliedBeneath = (w: number): Beneath | null =>
    counted !== null
      ? countsBeneath(w)
      : listed !== null
        ? listBeneath(w)
        : banded
          ? listBeneath(metrics.spanTiles(w))
          : boxed !== null
            ? boxesBeneath(w)
            : null;
  /** What board `b` draws beneath it: its tally, its row of counts, or its
   * list. */
  const beneathOf = (b: FillBoard<C>): Beneath | null =>
    tallied !== null
      ? tallyBeneath(tallyCounts(b, tallied.kind, tallied.count), b.w)
      : untalliedBeneath(b.w);
  return {
    tallied,
    counted,
    listed,
    breachPlaces,
    banded,
    bandOf,
    bandGrid,
    untalliedBeneath,
    beneathOf,
  };
}

/** The board's tally of pieces (`deal.tally`), drawn beneath it as the piece
 * whose painter runs; `null` where it deals none. */
function talliedOf<C extends Clues<C>>(
  module: FillRenderModule<C>,
  pal: FillPalette,
): {
  kind: keyof C;
  count: string;
  value: number;
  piece: { painter: Painter; slot: readonly number[] };
} | null {
  const t = module.deal === undefined ? null : tallyIn(module.deal);
  if (t === null) return null;
  const run = [...pal.byValue.entries()].find(([, p]) => p.painter.runs === true);
  if (run === undefined) throw new Error("play: a tally, and no piece that runs");
  return { kind: t.id as keyof C, count: t.count, value: run[0], piece: run[1] };
}

/** What a frame reads off a board of its clues: the number on a cell and how
 * it is written, a frame or a stone, the margin and the part clues. */
function boardReaders<C extends Clues<C>>(
  module: FillRenderModule<C>,
  kinds: ClueKinds<C>,
) {
  const { framed, numbers, margined, labeledBy, partKinds } = kinds;
  /** The partition the part clues sit at on board `b`: absent from a board a
   * variation that deals it is off on. */
  const labelParts = (b: FillBoard<C>): Partition | null =>
    labeledBy === undefined
      ? null
      : ((b.dealt[labeledBy] as Partition | undefined) ?? null);
  /** How board `b`'s margin of clues one a value is laid, nothing at either
   * end where it has none. */
  const marginSides = (b: FillBoard<C>): MarginSides =>
    margined ? marginSidesOf(module, b) : { start: [], end: [] };
  return {
    /** A number of kind `kind` as drawn: the sign its kind says it is
     * (`said`), or a capital where its kind's values are letters. */
    numberText: (kind: string, n: number): string =>
      clueDrawn(module.deal ?? {}, kind, n),
    /** The frame round cell `c`'s number on board `b` (`play.frames`), named
     * by what its kind says its value is, or `null`. */
    frameAt: (b: FillBoard<C>, c: number): FrameName | null => {
      if (framed === null) return null;
      const v = listOf(b.dealt, framed).valueAt[c];
      return v < 0 ? null : (module.deal?.said?.[framed]?.[v] as FrameName);
    },
    /** The color of a stone of kind `kind` valued `v` (`play.stones`). */
    stoneAt: (kind: string, v: number): "black" | "white" =>
      module.deal?.said?.[kind]?.[v] === "black" ? "black" : "white",
    /** The number on cell `c`, its kind and its index in the kind's list, or
     * `null`. */
    numberAt: (
      b: FillBoard<C>,
      c: number,
    ): { kind: keyof C & string; k: number } | null => {
      for (const kind of numbers) {
        const k = listOf(b.dealt, kind).byAt[c];
        if (k >= 0) return { kind, k };
      }
      return null;
    },
    marginSides,
    /** The values the margin heads before the lines' start, its depth. */
    marginValues: (b: FillBoard<C>): number => marginSides(b).start.length,
    labelParts,
    /** Whether board `b` holds clues at its parts, which every square then
     * keeps a line for above what it holds: a board without the partition a
     * variation deals (a Solo board with Killer off) keeps none. */
    labeledOn: (b: FillBoard<C>): boolean =>
      partKinds.length > 0 && labelParts(b) !== null,
  };
}

/** Where a broken clue of each kind `deal` deals is drawn (`live-errors.ts`):
 * the first of `drawn` that draws the kind, else by where it sits. Fixed as
 * the game is built, so that a kind with no place fails every test that
 * builds it, never a player's redraw. */
function breachPlacesOf(
  deal: FillDeal | null,
  onEdges: boolean,
  drawn: readonly (readonly [BreachPlace, readonly (PropertyKey | null)[]])[],
): ReadonlyMap<string, BreachPlace> {
  const places = new Map<string, BreachPlace>();
  // A spelled kind's records are dealt beside the kinds the universes place,
  // and a tally's board clue is read off the settings.
  const tally = deal === null ? null : tallyIn(deal);
  const kinds = [
    ...Object.keys(deal?.universes ?? {}),
    ...Object.keys(deal?.spelled ?? {}),
    ...(tally === null ? [] : [tally.id]),
  ];
  for (const kind of kinds) {
    const universe = deal?.universes[kind];
    const place =
      drawn.find(([, of]) => of.includes(kind))?.[0] ??
      (universe === "cells"
        ? "cell"
        : universe === "edges" && onEdges
          ? "edge"
          : deal?.spelled?.[kind] !== undefined
            ? "record"
            : null);
    if (place === null) throw new Error(`play: no place to draw a broken ${kind} clue`);
    places.set(kind, place);
  }
  return places;
}
