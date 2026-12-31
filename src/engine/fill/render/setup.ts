/**
 * What a fill board's look is, read once from its compiled module and its
 * `play:`: which clues it draws where, its palette and its geometry. Every
 * layer and site of the renderer reads it; none reads the module itself.
 */

import { need } from "../../contract/need.ts";
import type { Painter } from "../../render/pieces/index.ts";
import { hasTail } from "../../render/ring.ts";
import type { Partition } from "../../solve/describe-runtime.ts";
import { aimRules } from "../aim-drag.ts";
import { rulesOf } from "../answer.ts";
import { type FillBoard, spaceOf, writesRows } from "../board.ts";
import {
  type ClueKind,
  listOf,
  numbersIn,
  partitionOrNull,
  recordsIn,
} from "../clues.ts";
import { discKindsOf, discPlaceOf } from "../discs.ts";
import { topValue } from "../domain.ts";
import { endsOf } from "../exits.ts";
import type { ExtraColors, ExtraOn } from "../extra.ts";
import {
  drawExtras,
  extraColors,
  extraDragging,
  linesDrawn,
  pointerHolds,
} from "../extras.ts";
import {
  aimedKind,
  type ClueMax,
  type FillDeal,
  kindsAt,
  partKindsOf,
} from "../game-id.ts";
import { gapKindsOf } from "../gaps.ts";
import { boardGlyphs, clueDrawn, emptyOf } from "../glyphs.ts";
import { type ThroughNumbers, throughNumbers } from "../numbered.ts";
import { tallyIn } from "../params/tally.ts";
import { type FillPlay, type FillUi, twoValued } from "../play.ts";
import { opensCells } from "../probe/probe.ts";
import { listedOf } from "../record-list.ts";
import type { FillLook } from "../render.ts";
import type { SearchedFillModule } from "../search.ts";
import { type MarginSides, marginSidesOf } from "../value-margin.ts";
import { walledPlayedWhole } from "../walled.ts";
import {
  type Beneath,
  boxesBeneath,
  type FillMetrics,
  fillMetrics,
  listBeneath,
  tallyBeneath,
} from "./geometry.ts";
import type { FrameName } from "./layers/numbers.ts";
import { type FillPalette, fillPalette } from "./palette.ts";

/** What a fill board is drawn from, beside its look. */
export type FillRenderModule = SearchedFillModule & {
  /** The rules over a dealt partition's parts, which break at the cells
   * they count however those lie. */
  readonly partRules?: readonly string[];
  /** Each clue kind's most value at an element, which a corner's clue of
   * one value is drawn as its sign alone by. */
  readonly clueMax?: ClueMax;
};

export type FillSetup = ReturnType<typeof fillSetup>;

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
function openingOf(probed: FillRenderModule["probed"]) {
  if (probed === undefined || !opensCells(probed)) return null;
  return {
    opens: probed.opens,
    floods: probed.floods ?? null,
    trap: need(probed.trap, "the painter of a square that kills"),
  };
}

/** The value painted a wall, 0 where none is. */
function wallValue(play: FillPlay): number {
  return Number(
    Object.entries(play.values ?? {}).find(([, v]) => v.paint === "wall")?.[0] ?? 0,
  );
}

/** At most one of `names` is drawn beneath the board. */
function checkBeneath(names: readonly (string | null)[]): void {
  const drawn = names.filter((name) => name !== null);
  if (drawn.length > 1)
    throw new Error(`play: ${drawn.join(" and ")} both beneath the board`);
}

/** The palette of a board that draws the clue kinds `kinds`. */
function paletteOf(
  module: FillRenderModule,
  play: FillPlay,
  kinds: ClueKinds,
  own?: ExtraColors,
): FillPalette {
  const { walled, numbers, centered, disced, discPlace, spelledLetters, opening } =
    kinds;
  return fillPalette(play, {
    numbered: numbers.length > 0 || play.heads !== undefined,
    walled: walled !== undefined,
    onEdges: kinds.edges !== null,
    filled: walled !== undefined && !walledPlayedWhole(module),
    centered,
    cornered: disced && discPlace === "points",
    darkSquares: spelledLetters !== null,
    probed: module.probed !== undefined,
    trap: opening?.trap ?? null,
    placed: module.probed?.places !== undefined,
    extras: extraColors(play, own),
  });
}

export function fillSetup(
  module: FillRenderModule,
  look: FillLook,
  previewed: (board: FillBoard, ui: FillUi) => FillBoard,
) {
  const play: FillPlay = look.play;
  const kinds = clueKindsOf(module, look);
  const glyphs = glyphsOf(module, look, play);
  const marks = marksOf(module, play);
  const pal = paletteOf(module, play, kinds, look.own?.colors);
  const metrics: FillMetrics = fillMetrics({
    penciled: marks.penciled,
    covers: play.covers !== undefined,
    pointed: kinds.disced && kinds.discPlace === "points",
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
  const readers = boardReaders(module, kinds);
  const { glyphOf, features } = glyphs;
  const { marginValues } = readers;
  const extras = drawExtras(
    { module, play, metrics, glyphOf, features, marginValues },
    look.own,
  );
  const beneath = beneathSetup(module, { play, kinds, pal, extras });
  return {
    ...extraFields(play, extras),
    ...kindFields(kinds),
    ...markFields(marks),
    ...beneath,
    ...readers,
    ...glyphs,
    module,
    play,
    previewed,
    /** Whether a hint's step rings notes: one suggesting a row does. */
    ringsNotes: writesRows(module),
    pal,
    metrics,
    tallyCounts: tallyCounts,
    /** Each part clue's size, by tile size, walls and length
     * (`cell-text.ts`'s `labelText`). */
    labelSizes: new Map<string, number>(),
  };
}

/** What a setup says of its board's extras. */
const extraFields = (play: FillPlay, extras: readonly ExtraOn[]) => ({
  extras,
  /** The order the board's lines are drawn in, and what the pointer holds,
   * each `null` where no extra gives one. */
  linesOf: linesDrawn(play),
  heldBy: pointerHolds(play),
  /** Whether an extra has a drag under way. */
  extraDragging: extraDragging(play),
  /** Whether an extra draws walls (`DrawnExtra.walls`). */
  ruled: extras.some(({ drawn }) => drawn.walls !== undefined),
  /** Whether a line is being drawn (`DrawnExtra.stroking`). */
  stroking: (ui: FillUi): boolean =>
    extras.some(({ drawn }) => drawn.stroking?.(ui) === true),
  /** Whether the squares are drawn as a lattice's dots (`layers/lattice.ts`). */
  latticed: (ui: FillUi): boolean =>
    extras.some(({ drawn }) => drawn.latticed?.(ui) === true),
});

/** What a setup passes on of its board's marks. */
function markFields(marks: ReturnType<typeof marksOf>) {
  const { typed, notes, penciled, raises, pictured, linkClues, aimClues, aims } = marks;
  return { typed, notes, penciled, raises, pictured, linkClues, aimClues, aims };
}

/** What a setup passes on of its board's clue kinds. */
function kindFields(kinds: ClueKinds) {
  const { framed: _framed, spelledLetters, ...passed } = kinds;
  return { ...passed, darkBy: spelledLetters };
}

/** Whether kind `k` is drawn some other way than as a number in the middle of
 * its square. */
const drawnApart = ({ frames, heads }: FillPlay, k: string): boolean =>
  k === frames || k === heads?.across || k === heads?.down;

/** Which clue kinds a board draws, and where. */
function clueKindsOf(module: FillRenderModule, look: FillLook) {
  const play: FillPlay = look.play;
  const valueMargins = look.valueMargins ?? [];
  const slotClues = look.slotClues ?? [];
  // The partition drawn as walls and fills: the one among the units where
  // the board has one (a Sudoku's blocks), else the first it deals.
  const boxes = module.boxes;
  const walled = boxes?.name ?? module.deal?.partitions?.[0];
  // A dealt partition beside those blocks is drawn inset inside its walls
  // (Solo's Killer cages), and its parts hold the board's part clues.
  const inset =
    boxes === undefined
      ? undefined
      : module.deal?.partitions?.find((r) => r !== boxes.name);
  /** The clue kind drawn as a frame round its square's number
   * (`play.frames`), which is drawn as no number. */
  const framed = play.frames ?? null;
  const numbered: ThroughNumbers | null = throughNumbers(play);
  const discKinds = discKindsOf(module.deal);
  const centerKinds = kindsAt("centers", module.deal);
  const gapKinds = gapKindsOf(play);
  /** Where the answer sits on the edges, its two values: each tile then draws
   * its four sides' (`tile-word.ts`'s edge word), and holds none of its own.
   * `null` on an answer on the cells. */
  const edges = module.answerSort === "edge" ? twoValued(play) : null;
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
    partRules: module.partRules ?? [],
    rules: rulesOf(module),
    framed,
    numbers: (module.numbers ?? []).filter((k) => !drawnApart(play, k)),
    /** The clue kind drawn as a disc on its square (`play.stones`). */
    stones: play.stones ?? null,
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
    partKinds: partKindsOf(module.deal),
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
    edges,
    /** On an answer on the edges, the value painted a wall, which the board's
     * rim is drawn as: a partition's regions end there, as at a wall. 0 where
     * no value is a wall. */
    rimWall: edges !== null ? wallValue(play) : 0,
  };
}

type ClueKinds = ReturnType<typeof clueKindsOf>;

/** The boxes beneath the board and the spelled clue they are filled from
 * (`play.boxes`), with the kinds that clue is spelled by. */
function boxedOf(module: FillRenderModule, play: FillPlay) {
  return play.boxes === undefined
    ? null
    : {
        records: play.boxes,
        ...need(
          module.deal?.spelled?.[play.boxes],
          "the kinds the boxes are spelled by",
        ),
      };
}

/** What the player marks a board with: values, notes, links and arrows. */
function marksOf(module: FillRenderModule, play: FillPlay) {
  const notes = play.notes === true;
  /** The clue kind a link from a cell names the clue of: drawn to the clue's
   * square beside it, or, where the clue is at a center, as an arrow aimed at
   * it (`aimClues`). */
  const aimClues = aimedKind(module);
  return {
    /** On a board of numbers (`play.numbers`), each value is drawn as its
     * glyph. */
    typed: play.numbers !== undefined,
    notes,
    /** Whether the board has a notes mode: for candidate notes, or for an
     * extra's (`ExtraColors.penciled`). */
    penciled: notes || extraColors(play).penciled === true,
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
        : aimRules(module, aimClues, play.links?.mirrored === true),
    linkClues: play.links === undefined || aimClues !== null ? null : play.links.clue,
  };
}

/** How a board's values and labels are written. */
function glyphsOf(module: FillRenderModule, look: FillLook, play: FillPlay) {
  const { labels } = look;
  const labelValue = labels?.value;
  const labelText = labels?.start;
  // A board's glyphs are its ruleset's, and one board is drawn frame after
  // frame.
  const glyphsBy = new WeakMap<object, { draw(v: number): string; tailed: boolean }>();
  const drawnOn = (b: FillBoard) => {
    const key = b.dealt as object;
    let got = glyphsBy.get(key);
    if (got === undefined) {
      const sp = spaceOf(module, b);
      const { draw } = boardGlyphs(module, sp, b.dealt);
      const top = play.notes === true ? topValue(module, sp, b.dealt) : 0;
      const empty = emptyOf(module, sp, b.dealt);
      const noted = Array.from({ length: top }, (_, i) => i + 1).filter(
        (v) => v !== empty && play.given?.[v] === undefined,
      );
      got = { draw, tailed: noted.some((v) => hasTail(draw(v))) };
      glyphsBy.set(key, got);
    }
    return got;
  };
  /** The glyph each value of board `b` is drawn as (`glyphs.ts`). */
  const glyphOf = (b: FillBoard): ((v: number) => string) => drawnOn(b).draw;
  /** Whether a value noted on board `b` is drawn with a tail below its
   * baseline. */
  const tailedOn = (b: FillBoard): boolean => drawnOn(b).tailed;
  /** Each line's label on board `b`, by the line's index along its axis: its
   * text, or the glyph of its value (`labels.glyph`). */
  const labelStart: ((b: FillBoard, line: number) => string) | null =
    labelValue !== undefined
      ? (b, line) => glyphOf(b)(labelValue(line))
      : labelText === undefined
        ? null
        : (_, line) => labelText(line);
  return {
    glyphOf,
    tailedOn,
    labelStart,
    /** The clue kinds whose number is a value, drawn as its glyph. */
    glyphClues: look.glyphClues ?? [],
    features: featuresOf(module, play),
  };
}

/** Where each value is a set of features (`play.numbers.features`), each
 * one's letter and value `d`'s features, drawn in a square's slots in place of
 * its glyph and its notes; `null` where the values are none. */
function featuresOf(
  module: FillRenderModule,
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
function tallyCounts(b: FillBoard, kind: ClueKind, count: string): readonly number[] {
  return numbersIn(recordsIn(b.dealt, kind), count);
}

/** What is drawn beneath a board: its tally, its list, its boxes or an extra's;
 * and where each broken clue is drawn. */
function beneathSetup(
  module: FillRenderModule,
  {
    play,
    kinds,
    pal,
    extras,
  }: {
    readonly play: FillPlay;
    readonly kinds: ClueKinds;
    readonly pal: FillPalette;
    readonly extras: readonly ExtraOn[];
  },
) {
  const { boxed } = kinds;
  const added = extras.flatMap(({ drawn }) =>
    drawn.beneath === undefined ? [] : [drawn.beneath],
  );
  /** The board's tally of pieces (`deal.tally`), drawn beneath it as the
   * piece whose painter runs; `null` where it deals none. */
  const tallied = talliedOf(module, pal);
  /** The clue at the board drawn as a list beneath it, or `null`. */
  const listed = listedOf(play);
  const breachPlaces = breachPlacesOf(module.deal ?? null, kinds.edges !== null, [
    // A row's score is read off the hidden answer, the only values a board
    // of rows holds (`writesRows`), so no score is ever broken.
    ["never", writesRows(module) ? [module.probed?.kind ?? null] : []],
    // A tally strikes a length found too often in the error color itself.
    [
      "beneath",
      [
        ...added.map(({ breaks }) => breaks),
        listed,
        boxed?.lengths ?? null,
        tallied?.kind ?? null,
      ],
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
  checkBeneath([
    tallied === null ? null : "a tally",
    listed === null ? null : "a list",
    boxed === null ? null : "boxes",
    ...added.map(({ name }) => name),
  ]);
  /** What a board `w` wide draws beneath it but its tally. */
  const untalliedBeneath = (w: number): Beneath | null =>
    listed !== null
      ? listBeneath(w)
      : boxed !== null
        ? boxesBeneath(w)
        : (added[0]?.size(w) ?? null);
  /** What board `b` draws beneath it. */
  const beneathOf = (b: FillBoard): Beneath | null =>
    tallied !== null
      ? tallyBeneath(tallyCounts(b, tallied.kind, tallied.count), b.w)
      : untalliedBeneath(b.w);
  return {
    tallied,
    listed,
    breachPlaces,
    untalliedBeneath,
    beneathOf,
  };
}

/** The board's tally of pieces (`deal.tally`), drawn beneath it as the piece
 * whose painter runs; `null` where it deals none. */
function talliedOf(
  module: FillRenderModule,
  pal: FillPalette,
): {
  kind: ClueKind;
  count: string;
  value: number;
  piece: { painter: Painter; slot: readonly number[] };
} | null {
  const t = module.deal === undefined ? null : tallyIn(module.deal);
  if (t === null) return null;
  const run = [...pal.byValue.entries()].find(([, p]) => p.painter.runs === true);
  if (run === undefined) throw new Error("play: a tally, and no piece that runs");
  return { kind: t.id, count: t.count, value: run[0], piece: run[1] };
}

/** What a frame reads off a board of its clues: the number on a cell and how
 * it is written, a frame or a stone, the margin and the part clues. */
function boardReaders(module: FillRenderModule, kinds: ClueKinds) {
  const { framed, numbers, margined, labeledBy, partKinds } = kinds;
  /** The partition the part clues sit at on board `b`: absent from a board a
   * variation that deals it is off on. */
  const labelParts = (b: FillBoard): Partition | null =>
    labeledBy === undefined ? null : partitionOrNull(b.dealt, labeledBy);
  /** How board `b`'s margin of clues one a value is laid, nothing at either
   * end where it has none. */
  const marginSides = (b: FillBoard): MarginSides =>
    margined ? marginSidesOf(module, b) : { start: [], end: [] };
  return {
    /** A number of kind `kind` as drawn: the sign its kind says it is
     * (`said`), or a capital where its kind's values are letters. */
    numberText: (kind: string, n: number): string =>
      clueDrawn(module.deal ?? {}, kind, n),
    /** The frame round cell `c`'s number on board `b` (`play.frames`), named
     * by what its kind says its value is, or `null`. */
    frameAt: (b: FillBoard, c: number): FrameName | null => {
      if (framed === null) return null;
      const v = listOf(b.dealt, framed).valueAt[c];
      return v < 0 ? null : (module.deal?.said?.[framed]?.[v] as FrameName);
    },
    /** Whether kind `kind`'s clues are each a number and an arrow
     * (`arrowed`). */
    arrowed: (kind: string): boolean => module.deal?.arrowed?.includes(kind) ?? false,
    /** The color of a stone of kind `kind` valued `v` (`play.stones`). */
    stoneAt: (kind: string, v: number): "black" | "white" =>
      module.deal?.said?.[kind]?.[v] === "black" ? "black" : "white",
    /** The number on cell `c`, its kind and its index in the kind's list, or
     * `null`. */
    numberAt: (b: FillBoard, c: number): { kind: ClueKind; k: number } | null => {
      for (const kind of numbers) {
        const k = listOf(b.dealt, kind).byAt[c];
        if (k >= 0) return { kind, k };
      }
      return null;
    },
    marginSides,
    /** The values the margin heads before the lines' start, its depth. */
    marginValues: (b: FillBoard): number => marginSides(b).start.length,
    labelParts,
    /** Whether board `b` holds clues at its parts, which every square then
     * keeps a line for above what it holds: a board without the partition a
     * variation deals (a Solo board with Killer off) keeps none. */
    labeledOn: (b: FillBoard): boolean =>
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
