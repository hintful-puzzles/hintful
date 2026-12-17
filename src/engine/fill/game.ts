/**
 * A fill game built whole from its compiled description: every hook of the
 * game contract from the engine's fill board, so a game born from its
 * description writes no TypeScript (`openspec/changes/a-game-from-its-description-alone`,
 * design.md § 2). The compiler writes the module that calls this and
 * registers the game (`describe/sources.ts`, `bornFiles`).
 */

import type { Game, GameInput } from "../contract/game.ts";
import { CELL, type MarkRole, SQUARE } from "../contract/hint-words.ts";
import { HEXAGON, NO_MARKS, ONE_ROW, SQUARE_GRID } from "../contract/sections.ts";
import type { Point } from "../contract/types.ts";
import type { BoardBounds } from "../game-id/settings/bounds.ts";
import { givesWidth } from "../game-id/settings/number.ts";
import { byIndex, drawnAs, rulesCallouts } from "../hint/callouts.ts";
import { LEFT_BUTTON, newCursor, stripModifiers } from "../input/pointer.ts";
import { type GridSpace, inHexagon } from "../solve/describe-runtime.ts";
import {
  type AnswerReading,
  clearMistakes,
  type FillMistake,
  findMistakes,
  revealOne,
  revealTurn,
  rulesOf,
  solve,
  status,
} from "./answer.ts";
import { bandKey, pressBadge, pressBand } from "./band.ts";
import {
  type Clues,
  type FillBoard,
  notesDealtFull,
  spaceOf,
  writesRows,
} from "./board.ts";
import { buttonGesture } from "./button-gesture.ts";
import { type FillInput, fillInput } from "./buttons.ts";
import { type CandidateFillModule, candidateFill } from "./candidates.ts";
import { fillChanged } from "./changed.ts";
import { checkStatus } from "./check.ts";
import { claimSize } from "./claim-drag.ts";
import { countedOf, countRecords } from "./counts.ts";
import type { DealtFillModule } from "./deal/context.ts";
import { digHint } from "./dig-hint.ts";
import { discKindsOf, discPlaceOf, discRange } from "./discs.ts";
import { type FollowInput, followInput } from "./follow-input.ts";
import { followRender } from "./follow-render.ts";
import {
  aimedKind,
  type ClueMax,
  type FillDeal,
  type FillParams,
  kindsAt,
  partitionOfKind,
  partKindsOf,
  turnedParams,
} from "./game-id.ts";
import { inputsOf } from "./game-inputs.ts";
import { gapClueAt, gapKindsOf } from "./gaps.ts";
import { boardGlyphs, clueDrawn } from "./glyphs.ts";
import {
  type FillHint,
  type FillHintModule,
  fillHint,
  markedSorts,
  tierOfBoard,
} from "./hint.ts";
import { type HubsInput, hubsInput } from "./hubs-input.ts";
import { hubsRender } from "./hubs-render.ts";
import { loadCheck } from "./load-check.ts";
import { newStateOf } from "./new-state.ts";
import { applyMove, type FillMove, fillMoveOf, markAll } from "./notes.ts";
import { numberInput, typedUi } from "./numbers.ts";
import { orderOf, toView, viewOf } from "./order.ts";
import { offKinds } from "./params/settings.ts";
import { partsAim } from "./parts-aim.ts";
import { geometryOfParts, partsRender } from "./parts-render.ts";
import { placeAnimLength } from "./place-anim.ts";
import { type FillPlay, type FillUi, newFillUi } from "./play.ts";
import { fillPrefs } from "./prefs.ts";
import { type Board, type FillMenu, fillPresets } from "./presets.ts";
import { opensCells } from "./probe.ts";
import { probePlay } from "./probe-game.ts";
import { probedHint } from "./probe-hint.ts";
import { listedOf, listRecords, recordPoint } from "./record-list.ts";
import { recordPanel } from "./record-panel.ts";
import { rowRender } from "./render/rows.ts";
import {
  type FillDrawState,
  type FillLabels,
  type FillLook,
  type FillRender,
  fillRender,
} from "./render.ts";
import { rowHint } from "./row-hint.ts";
import { rowPlay } from "./row-input.ts";
import { rowsOf } from "./row-probe.ts";
import { sequenceHint } from "./sequence-hint.ts";
import { sequenceBoard } from "./sequence-input.ts";
import { setPanel } from "./set-panel.ts";
import { spansOf } from "./spans.ts";
import { revealSpan } from "./spans-answer.ts";
import { spansHint } from "./spans-hint.ts";
import { type SpansInput, spansInput } from "./spans-input.ts";
import { spansRender } from "./spans-render.ts";
import { openingStatus, statusLine } from "./status-line.ts";
import { textOf } from "./text-copy.ts";
import { edgeTextOf } from "./text-format.ts";
import { tilingHint } from "./tiling-hint.ts";
import { type TilingInput, tilingInput } from "./tiling-input.ts";
import { tilingRender } from "./tiling-render.ts";
import { type TraceInput, traceInput } from "./trace-input.ts";
import { startView } from "./turning.ts";
import { turningHint } from "./turning-hint.ts";
import { type TurningInput, turningInput } from "./turning-input.ts";
import { turnAnimLength, turningRender } from "./turning-render.ts";
import { marginSidesOf } from "./value-margin.ts";
import { walledParts } from "./walled.ts";
import { wordPanel } from "./word-panel.ts";

/** What a game born from its description's compiled module holds. */
export interface BornModule<C>
  extends FillHintModule<C>,
    CandidateFillModule<C>,
    DealtFillModule<C> {
  readonly play: FillPlay;
  readonly deriveClues: DealtFillModule<C>["deriveClues"];
  readonly lineClues: readonly (keyof C)[];
  readonly lineLists?: readonly (keyof C)[];
  readonly slotClues?: readonly (keyof C)[];
  readonly valueMargins?: readonly (keyof C)[];
  /** The clue kinds whose number is one of the answer's values, drawn and
   * printed as its glyph (a clue's `glyph`). */
  readonly glyphClues?: readonly (keyof C)[];
  readonly labels?: FillLabels;
  readonly deal: FillDeal;
  readonly clueMax: ClueMax<C>;
  readonly boards: readonly Board[];
  /** The preset menu beside its grid of `boards`. */
  readonly menu?: FillMenu;
  /** What the sizes alone cannot say of a board (`play.bounds`). */
  readonly bounds?: BoardBounds;
  /** Whether a board of these sizes has none with the deal flag `setting`
   * on, or at the size the number `setting` gives (a setting's `noBoard`). */
  noBoard?(
    sp: GridSpace,
    sizes: Readonly<Record<string, number>>,
    setting: string,
  ): boolean;
  /** Whether the deal's `unreached` entry `entry` holds of a board's sizes
   * number settings and deal flags, `values`. */
  unreached?(
    sp: GridSpace,
    values: Readonly<Record<string, number>>,
    entry: number,
  ): boolean;
  readonly hintMarks: Readonly<Partial<Record<MarkRole, string>>>;
}

/** Whether the status line counts the numbers not yet done with: not a
 * numbered path's, which are placed rather than done with. */
function countsNumbers<C>(module: BornModule<C>, numbered: readonly string[]): boolean {
  return (
    // An opened square's number is read all game, and is never done with.
    !opensCells(module.probed) &&
    module.play?.sequence === undefined &&
    // A turned piece's number says its shape, and is never done with.
    module.play?.turns === undefined &&
    (numbered.some((k) => module.clueCells?.[k] !== undefined) ||
      // A tiling's numbers are at its faces, which its own renderer counts.
      (module.deal?.tiling !== undefined && kindsAt("faces", module.deal).length > 0))
  );
}

export type FillGame<C> = Game<
  FillParams,
  FillBoard<C>,
  FillMove,
  FillUi,
  FillDrawState,
  FillMistake,
  FillHint,
  string
>;

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: openspec change fill-modes-as-records replaces this function with a registry of modes, so it is not split here.
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: openspec change fill-modes-as-records replaces this function with a registry of modes, so it is not split here.
export function fillGame<C extends Clues<C> & object>(
  id: string,
  module: BornModule<C>,
): FillGame<C> {
  const { play, deal } = module;
  const { defaultParams, params, menu } = fillPresets(module);
  const notes = play.notes === true;
  const prefs = fillPrefs(module, play);
  const numbered = module.numbers ?? [];
  const numbersCounted = countsNumbers(module, numbered);
  const tiled = deal.tiling !== undefined;
  const gapKinds = gapKindsOf<C>(play);
  const partKinds = partKindsOf(deal) as (keyof C & string)[];
  const discKinds = discKindsOf(deal) as (keyof C & string)[];
  const centerKinds = kindsAt("centers", deal) as (keyof C & string)[];
  const valueGlyphs = Object.fromEntries(
    Object.entries({ ...play.given, ...play.values }).flatMap(([v, { glyph }]) =>
      glyph === undefined ? [] : [[Number(v), glyph]],
    ),
  );
  const counted = countedOf(play);
  const listed = listedOf(play);
  const rules = rulesOf(module);
  const reading: AnswerReading<C> = {
    blank: play.blank ?? null,
    numbers: numbered as readonly (keyof C)[],
    ...(deal.lettered === undefined &&
    deal.spelled === undefined &&
    deal.said === undefined
      ? {}
      : {
          // A stone's color has no numeral to print: its initial, `B` or `W`.
          numberText: (kind: keyof C, n: number) =>
            kind === play.stones
              ? (deal.said?.[kind as string]?.[n] ?? "")[0].toUpperCase()
              : clueDrawn(deal, kind as string, n),
        }),
    ...(play.frames === undefined
      ? {}
      : {
          frames: {
            kind: play.frames as keyof C,
            said: deal.said?.[play.frames] ?? {},
          },
        }),
    ...(play.numbers?.empty?.ball === undefined
      ? {}
      : { ball: play.numbers.empty.ball as keyof C }),
    glyphs:
      play.numbers === undefined
        ? () => valueGlyphs
        : // Every value a cell's domain mask can hold that has a glyph, and
          // each the deal alone places as its own.
          (b) => {
            const { draw, top } = boardGlyphs(module, spaceOf(module, b), b.dealt);
            return {
              ...Object.fromEntries(
                Array.from({ length: top }, (_, i) => [i + 1, ` ${draw(i + 1)} `]),
              ),
              ...valueGlyphs,
            };
          },
    ...(module.glyphClues === undefined ? {} : { glyphClues: module.glyphClues }),
    lineClues: module.lineClues,
    ...(module.lineLists === undefined ? {} : { lineLists: module.lineLists }),
    ...(module.slotClues === undefined ? {} : { slotClues: module.slotClues }),
    ...(module.probed === undefined ? {} : { probed: module.probed }),
    ...(counted === null ? {} : { counts: (b) => countRecords(b, counted) }),
    ...(listed === null ? {} : { list: (b) => listRecords(b, listed) }),
    off: (b) => offKinds(deal, b.dealt as Readonly<Record<string, number>>),
    ...(module.valueMargins === undefined
      ? {}
      : {
          valueMargins: {
            kinds: module.valueMargins,
            sides: (b: FillBoard<C>) => marginSidesOf(module, b),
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
    walls: (b) => walledParts(module, b),
    ...(deal.partitions === undefined
      ? {}
      : {
          partition: (partKinds.length === 0
            ? deal.partitions[0]
            : partitionOfKind(deal, partKinds[0])) as keyof C,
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
            range: (kind: keyof C & string, b: FillBoard<C>) =>
              discRange(deal, module.clueMax, kind, spaceOf(module, b), b.dealt),
          },
        }),
    ...(centerKinds.length === 0
      ? {}
      : { centerClues: { kinds: centerKinds, least: deal.least ?? {} } }),
    ...(gapKinds.length === 0
      ? {}
      : {
          gap: (b: FillBoard<C>, a: number, z: number) => {
            const sp = spaceOf(module, b);
            const clue = gapClueAt(gapKinds, b, sp, sp.edgeOf(a, z));
            return clue?.painter.glyph(clue.clue) ?? " ";
          },
        }),
  };
  const newState = newStateOf(module);
  // The renderer previews the input's drag, and the input reads the board
  // where the renderer puts it: each is read only once both are built.
  const look: FillLook<C> = {
    play,
    lineClues: module.lineClues,
    ...(module.lineLists === undefined ? {} : { lineLists: module.lineLists }),
    ...(module.slotClues === undefined ? {} : { slotClues: module.slotClues }),
    ...(module.valueMargins === undefined ? {} : { valueMargins: module.valueMargins }),
    ...(module.glyphClues === undefined ? {} : { glyphClues: module.glyphClues }),
    ...(module.labels === undefined ? {} : { labels: module.labels }),
  };
  // A board whose cells are parts is drawn and aimed at over its squares.
  const partsOf = deal.parts === undefined ? null : geometryOfParts(module, deal.parts);
  const hubbed = play.hubs !== undefined;
  const spanned = play.spans !== undefined;
  const spans: SpansInput<C, FillDrawState> | null = spanned
    ? spansInput(module, play, (b, edit) => applyMove(module, b, edit))
    : null;
  const turns: TurningInput<C, FillDrawState> | null =
    play.turns === undefined ? null : turningInput(module);
  const following: FollowInput<C, FillDrawState> | null =
    play.follow === undefined ? null : followInput(module);
  const sequence =
    play.sequence === undefined
      ? null
      : sequenceBoard<C, FillDrawState>(
          module,
          (b, edit) => applyMove(module, b, edit),
          (b) => status(module, reading, b) === "solved",
        );
  // A board of a shape of its own is drawn by its own module.
  const shaped = (): FillRender<C> | null => {
    if (hubbed) return hubsRender(module, play);
    if (following !== null) return followRender(module, following);
    if (sequence !== null) return sequence.render;
    if (spans !== null) return spansRender(module, play, spans.previewed);
    if (turns !== null) return turningRender(module);
    if (tiled) return tilingRender(module, play);
    return partsOf === null ? null : partsRender(module, look, partsOf);
  };
  const grid: FillRender<C> =
    shaped() ??
    fillRender(
      module,
      look,
      (b, ui) => (trace ?? buttons ?? typed)?.previewed(b, ui) ?? b,
    );
  // A board probed by rows draws the row being written above its grid.
  const rows = rowsOf(module);
  const rowDrawn = rows === null ? null : rowRender(module, look, rows, grid);
  const render: FillRender<C> = rowDrawn ?? grid;
  // A board of numbers is typed into; one of buttons is clicked and dragged.
  const parts =
    partsOf === null ? null : partsAim<C, FillDrawState>(partsOf, render.origin);
  const typed =
    play.numbers === undefined
      ? null
      : numberInput<C, FillDrawState>(module, render.origin, render.gap, {
          clues: {
            partClue: render.partClueBox,
            slotKinds: module.slotClues ?? [],
            marginKinds: module.valueMargins ?? [],
          },
          recordPoint: render.recordPoint,
          ...(play.numbers.features === undefined
            ? {}
            : {
                features: {
                  slotsOf: render.featureSlots,
                  lettersOf: render.featureLetters,
                  bandGrid: render.bandGrid,
                  bandPoint: render.bandPoint,
                  badgePoint: render.badgePoint,
                },
              }),
          ...(parts === null ? {} : { parts }),
          keySwatch: render.keySwatch,
        });
  // A board whose lines are drawn has no verbs of a target: its input is the
  // line drawing's.
  const trace: TraceInput<C, FillDrawState> | null =
    play.trace === undefined ? null : traceInput(module, play, render.origin);
  const hubs: HubsInput<C, FillDrawState> | null = hubbed
    ? hubsInput(module, play)
    : null;
  const tiling: TilingInput<C, FillDrawState> | null = tiled
    ? tilingInput(module)
    : null;
  const buttons: FillInput<C, FillDrawState> | null =
    typed === null &&
    tiling === null &&
    trace === null &&
    hubs === null &&
    spans === null &&
    following === null &&
    sequence === null &&
    turns === null
      ? fillInput(module, play, render.origin, render.gap)
      : null;
  const inputs = inputsOf(play, {
    turns,
    sequence,
    tiling,
    following,
    hubs,
    spans,
    trace,
    buttons,
    typed,
  });
  /** The key that places value `v` on board `b`: a button board's own key
   * for it, a typed board's glyph's. */
  const keyOf = (b: FillBoard<C>, v: number): number => {
    const key = play.values?.[v]?.key;
    if (key !== undefined)
      return (typeof key === "string" ? key : key[0]).charCodeAt(0);
    return boardGlyphs(module, spaceOf(module, b), b.dealt).keyCode(v);
  };
  const along = typed?.along ?? null;
  const keysActAt =
    sequence?.input.keysActAt ?? parts?.keysActAt ?? typed?.keysActAt ?? null;
  const takeRecord = along === null ? null : along.take;
  /** The input, a left press on a record of the row of counts typing its
   * value's key (`counts.ts`), one on a record of the list taking it where
   * typing goes along the list's sites (`along.ts`), one on a value of the
   * band striking it from the square in focus or spotlighting its squares,
   * and one on a badge putting its square in focus (`band.ts`), whose keys
   * the band takes while the keyboard is in it; a right one is the right
   * button's anywhere, which under the sticky preference switches notes on
   * and off. */
  const reads =
    counted === null && takeRecord === null && play.band !== true
      ? inputs.interpretMove
      : (b: FillBoard<C>, ui: FillUi, ds: FillDrawState, p: Point, button: number) => {
          const grid = render.bandGrid(b);
          const keyed =
            grid === null ? "pass" : bandKey(b, ui, stripModifiers(button), grid);
          if (keyed !== "pass") return keyed;
          const left = stripModifiers(button) === LEFT_BUTTON;
          const spot = left ? render.bandPressed(b, ds, p) : null;
          if (spot !== null) return pressBand(b, ui, spot);
          const badge = left ? render.badgePressed(b, ds, p) : null;
          if (badge !== null) return pressBadge(ui, badge);
          const k = left && takeRecord !== null ? render.recordPressed(b, ds, p) : null;
          if (k !== null && takeRecord !== null) return takeRecord(b, ui, k);
          const v = left ? render.countPressed(b, ds, p) : null;
          return inputs.interpretMove(b, ui, ds, p, v === null ? button : keyOf(b, v));
        };
  const rowed =
    rows === null || rowDrawn === null ? null : rowPlay(module, rows, rowDrawn, reads);
  const probing = probePlay(module, rowed?.interpretMove ?? reads);
  const { counting, opening } = probing;
  const newUi = (b: FillBoard<C>): FillUi => {
    const ui =
      typed === null ? newFillUi() : typedUi(newFillUi(), play, notesDealtFull(module));
    if (play.highlights !== undefined) ui.highlights = play.highlights.map((h) => h.on);
    // On the edges the cursor is on the half grid (`edge-target.ts`), and
    // starts in the first square's middle; a drag is the target verbs'
    // sweep, so no drag of buttons is kept.
    if (module.answerSort === "edge") {
      // Drawn lines start in squares, so their cursor walks them; a board of
      // hubs walks its own grid of thirds, from the first hub, and one of
      // spans its islands.
      if (play.hubs !== undefined) ui.hubDrag = null;
      else if (play.spans !== undefined) {
        ui.spanDrag = null;
        const first = spansOf(module, b).clue.findIndex((k) => k >= 0);
        ui.cursor = newCursor(first % b.w, Math.floor(first / b.w));
      } else if (play.trace === undefined) ui.cursor = newCursor(1, 1);
      else ui.stroke = null;
      delete ui.drag;
      if (play.claims !== undefined) ui.claim = null;
      if (aimedKind(module) !== null) ui.aim = null;
    }
    if (play.follow !== undefined) {
      ui.followDrag = null;
      delete ui.drag;
    }
    if (turns !== null) {
      Object.assign(ui, { pencilMode: false, pin: null, placingSource: false });
      ui.scroll = null;
      ui.turns = startView(b.w, b.h);
      const { source } = ui.turns;
      ui.cursor = newCursor(source % b.w, Math.floor(source / b.w));
    }
    sequence?.input.start(ui, b);
    tiling?.start(ui, b);
    if (counting) ui.deaths = 0;
    if (play.picks !== undefined) ui.picks = [null, null];
    if (play.sets !== undefined || play.dictionary !== undefined) ui.spotItem = null;
    // The app reads a `Ui` with a pencil mode as one that takes notes.
    if (play.tie !== undefined) Object.assign(ui, { pencilMode: false, pin: null });
    // A sheared store has no cell at its top left; the cursor starts on
    // the first that is the board's.
    if (module.deal?.outline?.shape === "sheared")
      ui.cursor.x =
        Array.from({ length: b.w }, (_, x) => x).find((x) =>
          inHexagon(b.w, b.h, x, 0),
        ) ?? 0;
    return rowed?.newUi(b, ui) ?? ui;
  };
  const changed =
    sequence === null
      ? fillChanged(module, play, reading)
      : { changedState: sequence.input.changedState };
  const kindInput: GameInput<
    FillParams,
    FillBoard<C>,
    FillUi,
    FillDrawState
  > = ("input" in inputs ? inputs.input : undefined) ?? {};
  const keypad = kindInput.requestKeys;
  const rowHooks =
    rowed === null || keypad === undefined
      ? null
      : rowed.hooks(keypad, changed.changedState ?? null);
  const walk = fillHint(module);
  const { rulesOut } = walk;
  // A board probed at its slots goes on by probing where the ladder stops, and
  // one opened a square at a time asks for what the ladder proves safe.
  // A board probed by rows is hinted by the notes' walk, and ends by
  // suggesting a row (`row-hint.ts`).
  const hint =
    module.probed === undefined || rows !== null
      ? walk.hint
      : opensCells(module.probed)
        ? digHint(module, deal, walk.hint)
        : probedHint(module, walk.hint);
  const planned =
    play.sequence === undefined ? null : sequenceHint(module, play.sequence);
  // A board that keeps notes is hinted by the candidate walk.
  const noted = notes ? candidateFill(module, tierOfBoard(module), newUi) : null;
  const walked = rows !== null ? rowHint(module, noted) : noted;
  // A board of turned pieces is hinted by its own walk.
  const turned = turns === null ? null : turningHint(module);
  // A tiling's corners and pairs are notes of its own.
  const reasoned = play.reasoning === undefined ? null : tilingHint(module);
  const oneRow = deal.settings.some(givesWidth);
  // Beside rows with no notes, the player marks nothing a check could read.
  const unmarked = rows !== null && !notes;
  const revealer = {
    revealOne: (b: FillBoard<C>, solved: FillBoard<C>) =>
      play.spans !== undefined
        ? revealSpan(module, b, solved)
        : play.turns !== undefined
          ? revealTurn(module, b, solved)
          : revealOne(module, b, solved),
  };
  const loaded = loadCheck(module, newState, revealer);
  return {
    id,
    defaultParams,
    menu,
    encodeParams: params.encodeParams,
    decodeParams: params.decodeParams,
    validateParams: params.validateParams,
    ...(oneRow
      ? {
          notApplicable: {
            transposeParams: ONE_ROW,
            ...(unmarked ? { "mistakes.find": NO_MARKS } : {}),
          },
        }
      : deal.square === true
        ? { notApplicable: { transposeParams: SQUARE_GRID } }
        : typeof deal.outline?.shape === "string" && deal.outline.shape !== "square"
          ? { notApplicable: { transposeParams: HEXAGON } }
          : { transposeParams: turnedParams(deal) }),
    paramConfig: params.paramConfig,

    ...probing.hooks,
    newState,
    newUi,

    ...inputs,
    interpretMove: probing.interpretMove,
    ...(typed === null || typed.done === null ? {} : { doneClues: typed.done.verbs }),
    executeMove: (b, m) => applyMove(module, b, fillMoveOf(m, `${id}: executeMove`)),
    // Notes dealt full are never unnoted, and either strike a placed value as
    // it is placed or see none placed, so Mark-all would find nothing to do.
    ...(!notes || notesDealtFull(module)
      ? {}
      : { markAll: (b: FillBoard<C>) => markAll(module, b) }),
    ...changed,
    ...rowHooks,
    input: {
      ...kindInput,
      ...rowHooks?.input,
      ...(keysActAt === null ? {} : { keysActAt }),
      // A held press would become the right button and end a gathering drag. A
      // row scored by place holds nothing over, so there is no second action.
      ...(!notes && (module.play?.select === "any" || rows?.places !== undefined)
        ? { ignoresSecondaryButton: true }
        : {}),
    },
    status: (b) => status(module, reading, b),

    solve: (orig, curr, aux) => solve(module, orig, curr, aux),
    rules,
    // A callout marks what a step does, drawn the hint's way: a dot outlined
    // where it sits, not on the square its index names.
    // A board numbered along one path, and one of turned pieces, mark a square
    // by its index, as its hint does.
    callouts: rulesCallouts(
      rules,
      play.sequence === undefined && turns === null
        ? Object.fromEntries([
            ...Object.entries(markedSorts(module)).map(([sort, { at, kind }]) => [
              sort,
              drawnAs(kind, (i: number, b: FillBoard<C>) => at(b, i)),
            ]),
            // A clue at the board is marked where its record is drawn.
            ...Object.entries(deal.universes).flatMap(([kind, universe]) =>
              universe === "board"
                ? [
                    [
                      `clue ${kind}`,
                      drawnAs(CELL, (k: number, b: FillBoard<C>) =>
                        recordPoint(b.h, k),
                      ),
                    ],
                  ]
                : [],
            ),
          ])
        : { cell: byIndex(SQUARE) },
    ),
    deal: { ...probing.dealHooks, ...loaded.held },
    ...(unmarked
      ? {}
      : {
          mistakes: {
            find: (b: FillBoard<C>) => findMistakes(module, b),
            clear: (b: FillBoard<C>, mistakes: readonly FillMistake[]) =>
              clearMistakes(module, b, mistakes),
          },
        }),
    // A board of rows places no value, so has none to reveal.
    ...(writesRows(module) ? {} : { search: loaded.search ?? revealer }),
    // A board of turned pieces has no text copy: its wires are no characters.
    ...(turns !== null ? {} : { textFormat: textOf(module, play, reading) }),
    ...(prefs.length === 0 ? {} : { prefs }),
    ...(along === null || play.along?.panel === undefined || play.list === undefined
      ? {}
      : { reference: recordPanel(module, play.list, along, play.along.panel) }),
    ...(play.sets === undefined || play.alone === undefined
      ? {}
      : { reference: setPanel(module, play.sets, play.alone) }),
    // A board of rows has its own (`row-input.ts`).
    ...(play.dictionary?.fits === undefined
      ? {}
      : { reference: wordPanel(module, play) }),
    // A plain number has no cells to be done with, so is never counted.
    ...(!numbersCounted &&
    play.status === undefined &&
    play.claims === undefined &&
    !counting &&
    rowed === null
      ? {}
      : {
          // The size of the box a claim drag spans while one does, the stated
          // line, then the numbers not yet done, while any is left.
          statusbarText: (b: FillBoard<C>, ui: FillUi) => {
            const left = numbersCounted ? render.numbersLeft(b) : 0;
            const size = claimSize(ui);
            return [
              ...(size === null ? [] : [size]),
              ...(play.status === undefined ? [] : [statusLine(play.status, deal, b)]),
              ...(left > 0 ? [`Clues left: ${left}`] : []),
              ...(play.check !== undefined
                ? checkStatus(module, b, ui.deaths ?? 0)
                : []),
              ...(opening
                ? openingStatus(b, module.probed?.opens as number, ui.deaths ?? 0)
                : []),
              ...(rowed === null ? [] : [rowed.status(b, ui)]),
            ].join(" · ");
          },
        }),
    ...(rulesOut === undefined ? {} : { rulesOut }),
    hint: {
      ...(spanned
        ? spansHint(module, (b, edit) => applyMove(module, b, edit))
        : (turned ?? reasoned ?? planned ?? walked ?? hint)),
      marks: { roles: module.hintMarks },
      play: {
        gesture: (b, ui, ds, move, step) => {
          if (rowed !== null && typed !== null)
            return rowed.gesture(b, ui, ds, move, (tapped) =>
              typed.gesture(b, tapped, ds, move),
            );
          if (typed !== null) {
            // On a board in an order, the step is shown where its view draws it.
            const lines = orderOf(b, ui);
            return lines === null
              ? typed.gesture(b, ui, ds, move)
              : typed.gesture(viewOf(b, lines), ui, ds, toView(b, lines, move));
          }
          // A board of buttons makes edits alone.
          if ("type" in move)
            throw new Error(`${id}: no gesture for ${JSON.stringify(move)}`);
          if (turns !== null) return turns.gesture(b, ui, ds, move);
          if (sequence !== null) return sequence.input.gesture(b, ui, ds, move);
          if (tiling !== null)
            return tiling.gesture(b, ui, ds, move, step, (reasoned ?? hint).keepTrack);
          if (trace !== null) return trace.gesture(b, ds, move);
          if (following !== null) return following.gesture(b, ds, move);
          if (spans !== null) return spans.gesture(b, ds, move);
          if (hubs !== null) return hubs.gesture(b, ui, ds, move);
          return buttonGesture(
            module,
            hint,
            buttons as FillInput<C, FillDrawState>,
            { b, ui, ds },
            move,
            step,
          );
        },
      },
    },

    colors: render.colors,
    preferredTileSize: render.preferredTileSize,
    computeSize: render.computeSize,
    newDrawState: render.newDrawState,
    redraw: render.redraw,
    animLength: turns !== null ? turnAnimLength : placeAnimLength(play),
  };
}
