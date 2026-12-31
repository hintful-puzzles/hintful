/**
 * How a fill game's board is read for its answer, its status and its text copy
 * (`answer.ts`'s `AnswerReading`), from what its compiled module declares.
 */

import type { AnswerReading } from "./answer.ts";
import type { ClueKind } from "./board.ts";
import { type FillBoard, spaceOf } from "./board.ts";
import { discKindsOf, discPlaceOf, discRange } from "./discs.ts";
import { extrasOf } from "./extras.ts";
import type { BornModule } from "./game.ts";
import { kindsAt, partitionOfKind, partKindsOf } from "./game-id.ts";
import { gapClueAt, gapKindsOf } from "./gaps.ts";
import { boardGlyphs, clueDrawn } from "./glyphs.ts";
import { offSquares } from "./off-squares.ts";
import { offKinds } from "./params/settings.ts";
import { listedOf, listRecords } from "./record-list.ts";
import { edgeTextOf } from "./text-format.ts";
import { marginSidesOf } from "./value-margin.ts";
import { walledParts } from "./walled.ts";

/** The squares of a board whose outline is dealt as one part, and those off it as
 * off the grid; `null` on any other. */
function wholeBoard(module: BornModule, b: FillBoard): Int8Array | null {
  const off = offSquares(module, b);
  return off === null ? null : Int8Array.from(off, (o) => (o === 1 ? -1 : 0));
}

/** How the edges, and the values drawn in the margins, are read. */
function edgeReading(module: BornModule): Partial<AnswerReading> {
  const { play } = module;
  return {
    ...(module.valueMargins === undefined
      ? {}
      : {
          valueMargins: {
            kinds: module.valueMargins,
            sides: (b: FillBoard) => marginSidesOf(module, b),
          },
        }),
    ...(module.answerSort === "cell"
      ? {}
      : {
          edges: {
            text: edgeTextOf(play),
            space: (b) => spaceOf(module, b),
            walled: (b, e) =>
              module.walled?.(b.values, spaceOf(module, b), b.dealt, e) === true,
          },
        }),
    walls: (b) => walledParts(module, b) ?? wholeBoard(module, b),
  };
}

/** How the clues that are no cell's are read. */
function clueReading(module: BornModule): Partial<AnswerReading> {
  const { play, deal } = module;
  const gapKinds = gapKindsOf(play);
  const partKinds = partKindsOf(deal) as ClueKind[];
  const discKinds = discKindsOf(deal) as ClueKind[];
  const centerKinds = kindsAt("centers", deal) as ClueKind[];
  return {
    ...(deal.partitions === undefined
      ? {}
      : {
          partition:
            partKinds.length === 0
              ? deal.partitions[0]
              : partitionOfKind(deal, partKinds[0]),
        }),
    ...(partKinds.length === 0
      ? {}
      : { partClues: { kinds: partKinds, signs: play.signs ?? {} } }),
    ...(discKinds.length === 0
      ? {}
      : {
          discClues: {
            place: discPlaceOf(deal),
            kinds: discKinds,
            signs: play.signs ?? {},
            range: (kind: ClueKind, b: FillBoard) =>
              discRange(deal, module.clueMax, kind, spaceOf(module, b), b.dealt),
          },
        }),
    ...(centerKinds.length === 0
      ? {}
      : { centerClues: { kinds: centerKinds, least: deal.least ?? {} } }),
    ...(gapKinds.length === 0
      ? {}
      : {
          gap: (b: FillBoard, a: number, z: number) => {
            const sp = spaceOf(module, b);
            const clue = gapClueAt(gapKinds, b, sp, sp.edgeOf(a, z));
            return clue?.painter.glyph(clue.clue) ?? " ";
          },
        }),
  };
}

/** The values' glyphs, on a board whose clues and values are printed. */
function glyphsReading(module: BornModule): AnswerReading["glyphs"] {
  const { play } = module;
  const valueGlyphs = Object.fromEntries(
    Object.entries({ ...play.given, ...play.values }).flatMap(([v, { glyph }]) =>
      glyph === undefined ? [] : [[Number(v), glyph]],
    ),
  );
  if (play.numbers === undefined) return () => valueGlyphs;
  // Every value a cell's domain mask can hold that has a glyph, and each the
  // deal alone places as its own.
  return (b) => {
    const { draw, top } = boardGlyphs(module, spaceOf(module, b), b.dealt);
    return {
      ...Object.fromEntries(
        Array.from({ length: top }, (_, i) => [i + 1, ` ${draw(i + 1)} `]),
      ),
      ...valueGlyphs,
    };
  };
}

/** How the clues at cells are printed. */
function printedReading(module: BornModule): Partial<AnswerReading> {
  const { play, deal } = module;
  const worded =
    deal.lettered !== undefined ||
    deal.arrowed !== undefined ||
    deal.spelled !== undefined ||
    deal.said !== undefined;
  return {
    ...(worded
      ? {
          // A stone's color has no numeral to print: its initial, `B` or `W`.
          numberText: (kind: ClueKind, n: number) =>
            kind === play.stones
              ? (deal.said?.[kind as string]?.[n] ?? "")[0].toUpperCase()
              : clueDrawn(deal, kind as string, n),
        }
      : {}),
    ...(play.frames === undefined
      ? {}
      : {
          frames: {
            kind: play.frames,
            said: deal.said?.[play.frames] ?? {},
          },
        }),
    ...(play.numbers?.empty?.ball === undefined
      ? {}
      : { ball: play.numbers.empty.ball }),
  };
}

export function readingOf(module: BornModule): AnswerReading {
  const { play, deal } = module;
  const records = extrasOf(play).flatMap((extra) => extra.records?.(play) ?? []);
  const listed = listedOf(play);
  const marked = extrasOf(play).flatMap((extra) => extra.printed?.(play) ?? [])[0];
  return {
    blank: play.blank ?? null,
    numbers: (module.numbers ?? []) as readonly ClueKind[],
    ...printedReading(module),
    ...(marked === undefined ? {} : { marked }),
    glyphs: glyphsReading(module),
    ...(module.glyphClues === undefined ? {} : { glyphClues: module.glyphClues }),
    lineClues: module.lineClues,
    ...(module.lineLists === undefined ? {} : { lineLists: module.lineLists }),
    ...(module.slotClues === undefined ? {} : { slotClues: module.slotClues }),
    ...(module.probed === undefined ? {} : { probed: module.probed }),
    ...(records.length === 0
      ? {}
      : { records: (b) => records.flatMap((recordsOf) => recordsOf(b)) }),
    ...(listed === null ? {} : { list: (b) => listRecords(b, listed) }),
    off: (b) =>
      offKinds(deal, b.dealt as Readonly<Record<string, number>>, b.variations),
    ...edgeReading(module),
    ...clueReading(module),
  };
}
