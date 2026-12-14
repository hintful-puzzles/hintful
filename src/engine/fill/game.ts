/**
 * A fill game built whole from its compiled description: every hook of the
 * game contract from the engine's fill board, so a game born from its
 * description writes no TypeScript (`openspec/changes/a-game-from-its-description-alone`,
 * design.md § 2). The compiler writes the module that calls this and
 * registers the game (`describe/sources.ts`, `bornFiles`).
 */

import { type Game, type PresetBoards, UI_UPDATE } from "../contract/game.ts";
import { type MarkRole, SQUARE } from "../contract/hint-words.ts";
import { HEXAGON, SQUARE_GRID } from "../contract/sections.ts";
import type { Point } from "../contract/types.ts";
import type { BoardBounds } from "../game-id/settings/bounds.ts";
import { byIndex, drawnAs, rulesCallouts } from "../hint/callouts.ts";
import { lossCodec } from "../input/loss-count.ts";
import { LEFT_BUTTON, newCursor, stripModifiers } from "../input/pointer.ts";
import { searchTiers } from "../solve/answer-search.ts";
import {
  describedSpace,
  type GridSpace,
  inHexagon,
} from "../solve/describe-runtime.ts";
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
import { type Clues, type FillBoard, spaceOf } from "./board.ts";
import { buttonGesture } from "./button-gesture.ts";
import { type FillInput, fillInput } from "./buttons.ts";
import { type CandidateFillModule, candidateFill } from "./candidates.ts";
import { fillChanged } from "./changed.ts";
import { checkStatus } from "./check.ts";
import { claimSize } from "./claim-drag.ts";
import { countedOf, countRecords } from "./counts.ts";
import type { DealtFillModule } from "./deal/context.ts";
import { dealFill } from "./deal.ts";
import { discKindsOf, discPlaceOf, discRange } from "./discs.ts";
import { type FollowInput, followInput } from "./follow-input.ts";
import { followRender, followText } from "./follow-render.ts";
import {
  aimedKind,
  type ClueMax,
  type FillDeal,
  type FillParams,
  fillParams,
  kindsAt,
  partitionOfKind,
  partKindsOf,
  sizesOf,
  startSettings,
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
import { hubsRender, hubsText } from "./hubs-render.ts";
import { newStateOf } from "./new-state.ts";
import { applyMove, type FillMove, fillMoveOf, markAll } from "./notes.ts";
import { numberInput, typedUi } from "./numbers.ts";
import { orderOf, toView, viewOf } from "./order.ts";
import { offKinds } from "./params/settings.ts";
import type { TallyPreset } from "./params/tally.ts";
import { partsAim } from "./parts-aim.ts";
import { geometryOfParts, partsRender } from "./parts-render.ts";
import { placeAnimLength } from "./place-anim.ts";
import { type FillPlay, type FillUi, newFillUi } from "./play.ts";
import { fillPrefs } from "./prefs.ts";
import { probedHint } from "./probe-hint.ts";
import { listedOf, listRecords } from "./record-list.ts";
import { recordPanel } from "./record-panel.ts";
import {
  type FillDrawState,
  type FillLabels,
  type FillLook,
  type FillRender,
  fillRender,
} from "./render.ts";
import { answerSearched, searches } from "./search.ts";
import { sequenceHint } from "./sequence-hint.ts";
import { sequenceBoard } from "./sequence-input.ts";
import { setPanel } from "./set-panel.ts";
import { solveBoard } from "./solving.ts";
import { spansOf } from "./spans.ts";
import { revealSpan } from "./spans-answer.ts";
import { spansHint } from "./spans-hint.ts";
import { type SpansInput, spansInput } from "./spans-input.ts";
import { spansRender, spansText } from "./spans-render.ts";
import { edgeTextOf, textFormat } from "./text-format.ts";
import { tilingHint } from "./tiling-hint.ts";
import { type TilingInput, tilingInput } from "./tiling-input.ts";
import { tilingRender, tilingText } from "./tiling-render.ts";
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
  readonly menu?: {
    readonly default?: Board;
    /** The tier the default board is dealt at, where it is not the first the
     * menu offers it at. */
    readonly defaultTier?: number;
    readonly tiers: readonly (Board & {
      readonly first: number;
      readonly last: number;
    })[];
    /** The tiers between a board's first and last the menu leaves out. */
    readonly skips?: readonly (Board & { readonly tiers: readonly number[] })[];
    readonly variants: readonly (Board & {
      readonly variations: readonly string[];
      readonly diff: number;
    })[];
    /** The boards of the "More..." section. */
    readonly more?: readonly (Board & {
      readonly variations: readonly string[];
      readonly diff: number;
    })[];
  };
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

type Size = { readonly w: number; readonly h: number };

/** A preset board: its size, and the settings it names, the tally by its
 * size, its counts the size's default. */
type Board = Size & TallyPreset;

/** Whether the status line counts the numbers not yet done with: not a
 * numbered path's, which are placed rather than done with. */
function countsNumbers<C>(module: BornModule<C>, numbered: readonly string[]): boolean {
  return (
    module.play?.sequence === undefined &&
    // A turned piece's number says its shape, and is never done with.
    module.play?.turns === undefined &&
    (numbered.some((k) => module.clueCells?.[k] !== undefined) ||
      // A tiling's numbers are at its faces, which its own renderer counts.
      (module.deal?.tiling !== undefined && kindsAt("faces", module.deal).length > 0))
  );
}

/** The status line `template` states on board `b`: each `{name}` the
 * board's size of that name, its width or height or one its params give. */
function statusOf<C>(template: string, b: FillBoard<C>): string {
  const sizes = b.dealt as Readonly<Record<string, unknown>>;
  return template.replace(/\{([^}]*)\}/g, (_, name: string) =>
    String(name === "w" ? b.w : name === "h" ? b.h : sizes[name]),
  );
}

/** Whether params `p` are those of the board `b`. */
const isBoard = (p: FillParams, b: Board): boolean =>
  p.w === b.w &&
  p.h === b.h &&
  Object.entries(b.sizes ?? {}).every(([n, v]) => p.sizes?.[n] === v) &&
  (b.tally === undefined || p.tally?.length === b.tally);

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

/** The board's text copy, by the kind of board it is. */
function textOf<C extends Clues<C> & object>(
  module: BornModule<C>,
  play: FillPlay,
  reading: AnswerReading<C>,
): (b: FillBoard<C>) => string | null {
  if (play.hubs !== undefined) return (b) => hubsText(module, b);
  if (play.follow !== undefined) return (b) => followText(module, b);
  if (play.spans !== undefined) return (b) => spansText(module, b);
  if (module.deal.tiling !== undefined) return (b) => tilingText(module, play, b);
  return (b) => textFormat(reading, b);
}

export function fillGame<C extends Clues<C> & object>(
  id: string,
  module: BornModule<C>,
): FillGame<C> {
  const { play, deal, boards } = module;
  const byDefault = module.menu?.default ?? boards[0];
  // A board gives each setting as it names it, else at its default.
  const sized = (
    board: Board,
    diff = 0,
    variations: readonly string[] = [],
  ): FillParams =>
    startSettings(
      deal,
      {
        w: board.w,
        h: board.h,
        diff,
        ...(variations.length === 0 ? {} : { variations }),
      },
      board,
    );
  // The default board is dealt at the first tier the menu offers it at,
  // unless the description names another, so a menu that starts a board above
  // Easy never opens on a board it hides.
  const defaultTier =
    module.menu?.defaultTier ??
    module.menu?.tiers.find((b) => isBoard(sized(byDefault), b))?.first ??
    0;
  const defaultParams = (): FillParams => sized(byDefault, defaultTier);
  const params = fillParams(
    deal,
    module.tiers,
    defaultParams,
    module.bounds,
    {
      noBoard: (p, setting) =>
        module.noBoard?.(describedSpace([], p.w, p.h), sizesOf(p), setting) ?? false,
      unreached: (p, values, entry) =>
        module.unreached?.(describedSpace([], p.w, p.h), values, entry) ?? false,
    },
    // A preset's setting where the board is one, else the setting's default.
    (p, id) =>
      boards.find((b) => isBoard(p, b))?.settings?.[id] ??
      sized({ w: p.w, h: p.h }).settings?.[id] ??
      0,
  );
  const boardTiers = module.menu?.tiers ?? [];
  const variants = module.menu?.variants ?? [];
  const skips = module.menu?.skips ?? [];
  const more = module.menu?.more ?? [];
  const atTier = (list: typeof variants): FillParams[] =>
    list.map(({ variations, diff, ...board }) => sized(board, diff, variations));
  const menu: PresetBoards<FillParams> = {
    boards: boards.map((b) => sized(b)),
    ...(boardTiers.length === 0
      ? {}
      : {
          tiers: (p: FillParams) => {
            const got = boardTiers.find((b) => isBoard(p, b));
            return got === undefined ? null : [got.first, got.last];
          },
        }),
    ...(skips.length === 0
      ? {}
      : { skips: (p: FillParams) => skips.find((b) => isBoard(p, b))?.tiers ?? [] }),
    ...(variants.length === 0 ? {} : { variants: atTier(variants) }),
    ...(more.length === 0 ? {} : { more: atTier(more) }),
  };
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
  const render: FillRender<C> =
    shaped() ??
    fillRender(
      module,
      look,
      (b, ui) => (trace ?? buttons ?? typed)?.previewed(b, ui) ?? b,
    );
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
  /** The input, each wrong check the player makes counted on the `Ui`: a
   * board's history takes one back, and the count stays. */
  const interpretMove: typeof reads =
    play.check !== true
      ? reads
      : (b, ui, ds, p, button) => {
          const made = reads(b, ui, ds, p, button);
          if (
            made !== null &&
            made !== UI_UPDATE &&
            "check" in made &&
            applyMove(module, b, made).checked !== "right"
          )
            ui.deaths = (ui.deaths ?? 0) + 1;
          return made;
        };
  const newUi = (b: FillBoard<C>): FillUi => {
    const ui = typed === null ? newFillUi() : typedUi(newFillUi(), play);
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
    if (play.check === true) ui.deaths = 0;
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
    return ui;
  };
  const walk = fillHint(module);
  const { rulesOut } = walk;
  // A probed board's walk goes on by probing where the ladder stops.
  const hint = module.probed === undefined ? walk.hint : probedHint(module, walk.hint);
  const planned =
    play.sequence === undefined ? null : sequenceHint(module, play.sequence);
  // A board that keeps notes is hinted by the candidate walk.
  const walked = notes ? candidateFill(module, tierOfBoard(module), newUi) : null;
  // A board of turned pieces is hinted by its own walk.
  const turned = turns === null ? null : turningHint(module);
  // A tiling's corners and pairs are notes of its own.
  const reasoned = play.reasoning === undefined ? null : tilingHint(module);
  return {
    id,
    defaultParams,
    menu,
    encodeParams: params.encodeParams,
    decodeParams: params.decodeParams,
    validateParams: params.validateParams,
    ...(deal.square === true
      ? { notApplicable: { transposeParams: SQUARE_GRID } }
      : typeof deal.outline?.shape === "string" && deal.outline.shape !== "square"
        ? { notApplicable: { transposeParams: HEXAGON } }
        : { transposeParams: turnedParams(deal) }),
    paramConfig: params.paramConfig,

    newDesc: (p, rs) => dealFill(module, deal, p, rs),
    newState,
    newUi,

    ...inputs,
    interpretMove,
    ...(play.check === true ? { uiCodec: lossCodec } : {}),
    ...(keysActAt === null ? {} : { keysActAt }),
    ...(typed === null || typed.done === null ? {} : { doneClues: typed.done.verbs }),
    executeMove: (b, m) => applyMove(module, b, fillMoveOf(m, `${id}: executeMove`)),
    // Full notes are never unnoted and strike a placed value as it is
    // placed, so Mark-all would find nothing to do.
    ...(!notes || module.play?.fullNotes === true
      ? {}
      : { markAll: (b: FillBoard<C>) => markAll(module, b) }),
    // A held press would become the right button and end a gathering drag.
    ...(!notes && module.play?.select === "any"
      ? { ignoresSecondaryButton: true }
      : {}),
    ...(sequence === null
      ? fillChanged(module, play, reading)
      : { changedState: sequence.input.changedState }),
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
        ? Object.fromEntries(
            Object.entries(markedSorts(module)).map(([sort, { at, kind }]) => [
              sort,
              drawnAs(kind, (i: number, b: FillBoard<C>) => at(b, i)),
            ]),
          )
        : { cell: byIndex(SQUARE) },
    ),
    difficulty: searches(module)
      ? searchTiers(module.tiers).contract({
          newState,
          deductionFinishes: (b, cap) =>
            solveBoard(module, b, cap).verdict === "solved",
          answerOf: (b) => answerSearched(module, b),
        })
      : {
          // A board holding its answer has one, whatever the ladder can
          // reach before its clues are revealed.
          solveAtCap: (p, desc, cap) => {
            const board = newState(p, desc);
            return board.held !== null
              ? "solved"
              : solveBoard(module, board, cap).verdict;
          },
        },
    findMistakes: (b) => findMistakes(module, b),
    clearMistakes: (b, mistakes) => clearMistakes(module, b, mistakes),
    revealOne:
      play.spans !== undefined
        ? (b, solved) => revealSpan(module, b, solved)
        : play.turns !== undefined
          ? (b, solved) => revealTurn(module, b, solved)
          : revealOne,
    // A board of turned pieces has no text copy: its wires are no characters.
    ...(turns !== null ? {} : { textFormat: textOf(module, play, reading) }),
    ...(prefs.length === 0 ? {} : { prefs }),
    ...(along === null || play.along?.panel === undefined || play.list === undefined
      ? {}
      : { reference: recordPanel(module, play.list, along, play.along.panel) }),
    ...(play.sets === undefined || play.alone === undefined
      ? {}
      : { reference: setPanel(module, play.sets, play.alone) }),
    ...(play.dictionary === undefined ? {} : { reference: wordPanel(module, play) }),
    // A plain number has no cells to be done with, so is never counted.
    ...(!numbersCounted &&
    play.status === undefined &&
    play.claims === undefined &&
    play.check !== true
      ? {}
      : {
          // The size of the box a claim drag spans while one does, the stated
          // line, then the numbers not yet done, while any is left.
          statusbarText: (b: FillBoard<C>, ui: FillUi) => {
            const left = numbersCounted ? render.numbersLeft(b) : 0;
            const size = claimSize(ui);
            return [
              ...(size === null ? [] : [size]),
              ...(play.status === undefined ? [] : [statusOf(play.status, b)]),
              ...(left > 0 ? [`Clues left: ${left}`] : []),
              ...(play.check === true ? checkStatus(module, b, ui.deaths ?? 0) : []),
            ].join(" · ");
          },
        }),
    ...(rulesOut === undefined ? {} : { rulesOut }),
    hint: {
      ...(spanned
        ? spansHint(module, (b, edit) => applyMove(module, b, edit))
        : (turned ?? reasoned ?? planned ?? walked ?? hint)),
      marks: { roles: module.hintMarks },
      gesture: (b, ui, ds, move, step) => {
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
          b,
          ui,
          ds,
          move,
          step,
        );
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
