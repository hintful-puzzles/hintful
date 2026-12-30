/**
 * The engine's shared puzzle vocabulary: geometry, colors, config descriptions
 * and the change notifications the engine emits.
 *
 * Every name here belongs to a contract the **engine** states and a game
 * implements: `Color` is what `Game.colors()` returns, `Rect`/`Point`/`Size`
 * are the drawing API's coordinate records. The app is a consumer. Several are
 * upstream's C structures seen through a JS lens (a `Color` is an RGB triple in
 * 0..1, not a CSS string), which is why they read the way they do.
 *
 * It lives in the engine rather than the app because the engine and the games
 * import nothing above them, which the layering test asserts.
 */

/** An RGB triple, each component in 0..1 — the puzzle drawing API's color
 * representation, as fed to and returned by a game's `colors()`. */
export type Color = [number, number, number];

export type Point = {
  x: number;
  y: number;
};

export type Size = {
  w: number;
  h: number;
};

export type Rect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

/** The random stream `Game.newDesc` draws from (`engine/random/`). */
export type RandomState = {
  seedbuf: Uint8Array; // 40 bytes
  databuf: Uint8Array; // 20 bytes
  pos: number; // 0..20
};

/** The text a ring keeps clear of: the element's value, which it encloses,
 * and the rest nearby (a clue in the element's corner, a neighbor's text),
 * which its stroke may go round or leave outside but never cross. */
export interface RingClear {
  readonly enclose: readonly Rect[];
  readonly avoid: readonly Rect[];
}

/**
 * What a flash shows on an element, by `render/win-wave.ts`'s constants: none,
 * the win highlight's body or its lead, or a loss's blink. The win's
 * highlight has two tones and not one, because no one color reads on every
 * board: the body's yellow is lost on a yellow field, the lead's white on a
 * white cell, and each shows where the other cannot. Two bits in a tile's
 * cache key.
 */
export type WinTone = 0 | 1 | 2 | 3;

/** What `Game.redraw` is told about a flash. */
export interface Flash {
  /** Seconds into the flash the game's own `flashLength` asked for, and 0
   * when none is running, a win included. */
  readonly time: number;
  /** Whether a win flash is running, for a game that works its route out
   * (walks its loop, measures from its source) only when one is. */
  readonly winning: boolean;
  /** Which part of the win's highlight is on the element at `position`, and
   * `WIN_NONE` when none is. Ask for every element that can light, on
   * every frame, and for no other: the range of positions asked about is the
   * route the highlight travels. */
  win(position: number): WinTone;
}

/** A pointer button, by the verb slot it applies. */
export type GestureButton = "primary" | "secondary";

/** One thing done with the pointer. */
export type PointerAction =
  /** Press and release at one point: a tap, or a long press for `secondary`. */
  | { readonly kind: "click"; readonly button: GestureButton; readonly at: Point }
  /** Press at `from`, move through `through` in order, release at `to`. */
  | {
      readonly kind: "drag";
      readonly button: GestureButton;
      readonly from: Point;
      readonly through?: readonly Point[];
      readonly to: Point;
    }
  /** Press an on-screen key: a keypad key, the Marks key, or mark-all. */
  | { readonly kind: "key"; readonly code: number };

/** What is left of one field: choice indices, or a checkbox's one value. */
export type Only = readonly number[] | boolean;

/** What is left of each field that is not taken whole, by the field's `kw`. A
 * field left out is taken as it stands. */
export type OnlyOf = Readonly<Record<string, Only>>;

/** One puzzle a game plays. */
export interface Ruleset {
  /** What a player picks it by, everywhere it is named. */
  readonly name: string;
  /** The rule that sets it apart, as its line of the help page's list says it
   * (markdown, after "Name: "). */
  readonly rule: string;
  /**
   * The settings this puzzle does not take whole, by the field's `kw`: the
   * choices it offers of a choices field, by index, or the one value a
   * checkbox has in it. A field left out is taken as it stands. From this the
   * engine builds what the Custom dialog offers while the ruleset is chosen,
   * the refusal of a params set that asks for anything else, and the sentence
   * in the field's help entry (`game-id/only.ts`).
   */
  readonly only?: OnlyOf;
}

/** What a rule modifier's item carries beside its dialog field
 * (`game-id/modifier.ts`). */
export interface Modifier {
  /** What a title and the help call a board the rule applies to: "wrapping",
   * "no loops", "Killer". */
  readonly words: string;
  /** The rule, as its line of the help's list says it after the words
   * (markdown, starting lower-case, ending in a full stop). */
  readonly rule: string;
  /** For a checkbox, the value at which the rule applies. A choice bounds its
   * rule at every value and has none. */
  readonly when?: boolean;
}

/** A label for an on-screen key the game wants offered, and the button code
 * pressing it should deliver. */
export type KeyLabel = {
  label: string;
  button: number;
  /**
   * A palette index this key *enters*, painting the key in that color.
   *
   * For a game whose element is a color there is no character that names it:
   * a bare `"1"` asks the player to learn which color one means, which is the
   * one thing the panel exists to spare them. The index is resolved against
   * the game's own palette by the frontend, so the key and the board agree
   * under every color scheme (`puzzle/components/view.ts` computes that
   * palette; `Puzzle.palette` publishes it).
   *
   * The label still carries the character the key sends, so the swatch teaches
   * the keyboard binding rather than replacing it.
   */
  swatch?: number;
  /**
   * The symbol the board draws on this key's color (`render/symbols.ts`), drawn
   * large on the key with its character small beside it, so that the key is
   * matched to the board by shape as well as by hue.
   */
  symbol?: number;
  /**
   * The keyboard row the key sits on, from 0, for a keypad laid out as a
   * keyboard a player already knows: a line a row, in order, the keys sharing
   * the width. Given on every key of a keypad or on none; without rows the
   * panel lays the keys out by their count.
   */
  row?: number;
  /**
   * The key's picture, as squares across and down: a shape the player lays.
   * It is drawn in the color of `swatch`, which then does not paint the key,
   * with the label small beside it. A keypad with any is laid out in rows of
   * equal keys that share the panel's width.
   */
  cells?: readonly (readonly [number, number])[];
  /**
   * The button the key is dragged onto the board as. The view then presses the
   * key where it is not the one picked (`KeyStatus`), gives the board a drag of
   * this button from the key to where the pointer lets go, and picks again
   * what was picked before.
   */
  drag?: number;
};

/**
 * What the board has shown of the value a key types, drawn on the key in the
 * board's own picture of it (`Game.keyStatus`).
 */
export type KeyStatus = {
  /** The key it is drawn on, by the code it sends. */
  button: number;
  /** Said after the key's label, in the board's words for it: "in place". */
  spoken?: string;
  /** The key's picture as it now lies, in place of `KeyLabel.cells`. */
  cells?: readonly (readonly [number, number])[];
} & (
  | {
      /** The whole key filled, or a disc behind its label, in palette index
       * `swatch`. */
      look: "fill" | "disc";
      swatch: number;
    }
  /** The key's label faint; the key the player has in hand; or a key as it
   * is, with its picture alone to say. */
  | { look: "faint" | "picked" | "plain" }
);

/** One entry in the game-type preset menu; `submenu` makes it a nested group
 * rather than a selectable preset. */
export type PresetMenuEntry = {
  /** The menu's line. */
  title: string;
  /** A preset's name outside the menu, where no section heading stands over
   * it. */
  label?: string;
  params: string;
  submenu?: PresetMenuEntry[];
};

export type DrawTextOptions = {
  align: "left" | "center" | "right";
  baseline: "alphabetic" | "mathematical";
  fontType: "fixed" | "variable";
  size: number;
  /** Over a hint's hatch, the radius round the origin kept clear of the
   * bands, beside the halo every glyph there has: a note a hint strikes clears
   * the reach of the X drawn through it after it. */
  clearRadius?: number;
};

/** The board on screen as one id, `params:desc` with the full params, used for
 * everything: showing, sharing, saving and reopening (`Midend.emitIdChange`). */
export type NotifyGameIdChange = {
  type: "game-id-change";
  currentGameId: string;
};

/** Which run lies one Undo before a run's first position, or one Redo after
 * its last: the same board before or after a Start over, or another board. */
export type OtherRun = "restart" | "board";

export type NotifyGameStateChange = {
  type: "game-state-change";
  status: "ongoing" | "solved" | "solved-with-help" | "lost";
  /** The position and the moves of the run in play, play from a fresh board
   * (a New game, a loaded or shared one, or a Start over), counted from it. */
  currentMove: number;
  totalMoves: number;
  /** Whether the run holds anything played: a move, or what a board opened
   * without its moves was left with. */
  begun: boolean;
  canUndo: boolean;
  canRedo: boolean;
  /** Which run this is, among those this page has had in play. It changes
   * when the board is replaced or started over, and a run brought back by
   * Undo or Redo comes back under the number it had. */
  board: number;
  /** What Undo at move 0 brings back: the same board before a Start over, or
   * the board this one replaced. */
  boardBefore: OtherRun | null;
  /** What Redo at the last move returns to: the same board started over, or
   * the board an Undo left. */
  boardAfter: OtherRun | null;
  /**
   * Whether any cell on the board carries a pencil mark, for a game that offers
   * the Mark-all press; always `false` for a game that does not. The chrome uses
   * it to name which of the press's two jobs it is about to do: *Fill* all
   * pencil marks on a bare board, *Update* them once there are marks to narrow.
   */
  hasPencilMarks: boolean;
  /**
   * Whether the game's pencil mode is on, for a game whose keypad has the Marks
   * key; always `false` for one without the mode. Sent with every transition,
   * because four inputs flip the mode (the Marks key, the P shortcut, a sticky
   * right press, and a tap in Right-click mode) and the key shows it whichever
   * did.
   */
  pencilMode: boolean;
  /** `ReferenceAid.watches` for the `Ui`, left out for a game without a
   * reference aid. */
  referenceWatch?: string;
  /** `Game.keyStatus` for the board on screen, left out for a game without
   * the hook. */
  keyStatus?: KeyStatus[];
};

/** The save just opened could not be replayed: the board is as it was left,
 * and the moves that led there are gone. Sent after the change of state that
 * shows it. */
export type NotifyUndoLost = { type: "undo-lost" };

export type NotifyParamsChange = {
  type: "params-change";
  params: string;
};

/** A run of a hint sentence's words: one reference to a mark, by its index
 * in the words' references (`Narration.refs`), or literal words (`ref` null). */
export interface HintSpan {
  text: string;
  ref: number | null;
}

export interface NotifyStatusBarChange {
  type: "status-bar-change";
  statusBarText: string;
  activeHintExplanation?: string;
  /**
   * The same sentence in runs, each reference to a mark its own run, as each
   * scheme says it: a color it names may have a dark word of its own
   * (`ColorWord`, `color-word.ts`). The worker does not know the scheme, as
   * with the palette (`Midend.darkPalette`): it sends both, and the frontend
   * shows the one in force, so a scheme switched while the hint is up re-words
   * it. Absent for a step with no words.
   */
  activeHintSpans?: { light: HintSpan[]; dark: HintSpan[] };
  /**
   * What each reference of the sentence marks on the board, in the order of
   * the spans' `ref`, so the frontend knows its measure of the marks is stale
   * when the marks change under unchanged words: a step a move narrows keeps
   * its sentence and loses a ring. Absent with the spans.
   */
  activeHintMarks?: string[];
  /** Which hint step shows, and whether whole or at where to look
   * (`EngineCore.hintShown`); `null` with none. */
  hintShown: number | null;
  /** The references of the sentence whose marks the move now animating
   * carries along or takes down, so they are not where they were measured at
   * rest. Sent as the move starts and as it lands; empty at rest. */
  movedMarks: number[];
  /**
   * The words shown are a check's verdict on the last move (`Game.hint.judgeMove`)
   * and not a hint step: whether a deduction reached it. Absent for a hint.
   */
  activeCheck?: "followed" | "unforced";
  /**
   * Where the displayed hint sits in its **journey**, 1-based, and how many
   * legs the journey has — so the chrome can say "Step 2 of 3" while a single
   * deduction plays out over several moves.
   *
   * A *journey* is the collection's own unit (`engine-hints`, "One deduction
   * firing is one journey"): the step on display plus every following step
   * flagged `continuesPrevious`. It is deliberately not the position in the
   * stored plan — for a plan-based game like Inertia that would read "Step 3
   * of 47", which is a fact about the solver, not about the hint the player is
   * being shown. `null` when there is no displayed hint; `length` is 1 for a
   * single-leg hint, and the chrome shows nothing then.
   */
  hintJourney: { index: number; length: number } | null;
}

export type PuzzleId = string;
export type EncodedParams = string;

/**
 * A board a generator dealt that nobody has played: what `Game.newDesc`
 * returned, with the params it was dealt at in their full encoding. The app
 * deals one ahead of each New game and hands it back through
 * `EngineCore.newGame`. It is what the generator wrote and nothing has read
 * it since, so it is good only for the build that dealt it.
 */
export interface DealtBoard {
  params: EncodedParams;
  desc: string;
  /** The generator's `aux`, or `null` where it returns none. */
  aux: string | null;
  /** What the player may aim to finish it in, worked out where the board was
   * dealt so that nobody waits for it; `null` where the game gives none. */
  target: MoveTarget | null;
}

/** How few moves the player may aim to finish a board in: the length of a line
 * the engine found from the board as dealt, `proved` where no line is shorter. */
export interface MoveTarget {
  readonly moves: number;
  readonly proved: boolean;
}

/** The Custom dialog's preview of the params its values describe, or why they
 * are refused. A result rather than a string, because the answer on success is
 * itself a string and the refusal would otherwise have to hide inside it. */
export type CustomParamsEncoding =
  { ok: true; params: EncodedParams } | { ok: false; error: string };

/** One field in a config dialog (custom game params, or preferences). */
export type ConfigItem =
  | { type: "string"; name: string }
  | { type: "boolean"; name: string }
  | { type: "choices"; name: string; choicenames: string[] };

/**
 * A field whose value decides what other fields of the form offer, as a
 * game's ruleset does and a rule modifier may (`only.ts`). A form shows a
 * narrowed field at a value it is offered, and submits that value
 * (`config-narrowing.ts`).
 */
export interface ConfigNarrowing {
  /** The deciding field's id: a `choices` field or a checkbox, which nothing
   * narrows. */
  by: string;
  /** For each value of `by`, in order (a checkbox's are off, then on), the
   * fields it narrows by id: the choice indices it leaves of a `choices`
   * field, or the one value of a checkbox. */
  only: Record<string, number[] | boolean>[];
}

/** A whole config form: its fields, keyed by field id. It carries no title
 * because a game's display name is not the engine's to know. */
export type ConfigDescription = {
  items: { [id: string]: ConfigItem };
  narrowing?: ConfigNarrowing[];
};

/** The values of a `ConfigDescription`'s fields, keyed by the same ids.
 * A `choices` field's value is its zero-based index. */
export type ConfigValues = Record<string, string | boolean | number>;

/**
 * The solve timer as the player sees it: `null` while this game's timer is
 * switched off (the `show-timer` preference), otherwise the whole seconds
 * elapsed and whether help was taken on this board — a hint shown, a check
 * that found something, or the solver used — so a time is never presented as
 * unassisted when it was not.
 *
 * Sent only when one of those changes, which is at most once a second: the
 * midend ticks at the animation rate, and the chrome has no use for the rest.
 */
export interface NotifyTimerChange {
  type: "timer-change";
  timer: TimerReadout | null;
}

export interface TimerReadout {
  seconds: number;
  assisted: boolean;
}

/**
 * The moves made against the target of the board in play, or `null` where the
 * board has no target or the player has it switched off (the `show-target`
 * preference). Sent only when one of its parts changes.
 */
export interface NotifyMovesChange {
  type: "moves-change";
  moves: MovesReadout | null;
}

export interface MovesReadout {
  readonly count: number;
  readonly target: MoveTarget;
  /** What is counted, one and several. */
  readonly called: readonly [one: string, many: string];
  /** Whether help was taken on this board, as {@link TimerReadout} has it. */
  readonly assisted: boolean;
}

/**
 * The board in play as the bytes a save holds, sent whenever they may have
 * changed, so that the page has them when it is hidden or unloaded: an
 * unloading page gets no reply to a request. The worker sends it, not the
 * midend.
 */
export interface NotifySaveChange {
  type: "save-change";
  save: Uint8Array<ArrayBuffer>;
}

export type ChangeNotification =
  | NotifySaveChange
  | NotifyGameIdChange
  | NotifyGameStateChange
  | NotifyParamsChange
  | NotifyStatusBarChange
  | NotifyTimerChange
  | NotifyMovesChange
  | NotifyUndoLost;

export type GameStatus = NotifyGameStateChange["status"];

/**
 * What the check behind Check & save and Check without saving found
 * (`EngineCore.check`), asked of `Game.mistakes` first and then of the hint:
 *
 * - mistakes: `count` entries are wrong, and they are highlighted.
 * - a dead end: the hint says to go back from here, in `reason`'s words, and
 *   marks the cause where its words name one.
 * - out of reach: the hint's search could not settle the position, so the
 *   check could not either.
 * - sound: nothing found; `mistakesChecked` when `mistakes.find` ran, so the
 *   report may say "no mistakes".
 *
 * `judged` on a sound or unsettled board: the last move was judged
 * (`Game.hint.judgeMove`), and its verdict is shown under the board.
 */
export type CheckVerdict =
  | { kind: "mistakes"; count: number }
  | { kind: "dead-end"; reason: string }
  /** The board can be solved from here: its marks agree with its one answer, or
   * a search found the way. */
  | { kind: "solvable"; judged?: boolean }
  /** Nothing is wrong, and nothing found whether it can be solved. */
  | { kind: "unsettled"; judged?: boolean };

export enum PuzzleButton {
  // The middle button's codes (0x0201, 0x0204, 0x0207) are left unused.
  LEFT_BUTTON = 0x0200,
  RIGHT_BUTTON = 0x0202,
  LEFT_DRAG,
  RIGHT_DRAG = 0x0205,
  LEFT_RELEASE,
  RIGHT_RELEASE = 0x0208,
  CURSOR_UP,
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  /* UI_* are special keystrokes generated by front ends in response
   * to menu actions, never passed to back ends */
  UI_LOWER_BOUND,
  UI_QUIT,
  UI_NEWGAME,
  UI_SOLVE,
  UI_UNDO,
  UI_REDO,
  UI_UPPER_BOUND,
  /* Not upstream's: toggles a game's pencil mode (pointer.ts). */
  PENCIL_MODE,

  MOD_CTRL = 0x1000,
  MOD_SHFT = 0x2000,
  MOD_NUM_KEYPAD = 0x4000,
  MOD_MASK = 0x7000 /* mask for all modifiers */,
}

/**
 * Where a game's palette departs from the collection's handling of the color
 * schemes, by palette index. A game states it with its own `COL_*` constants
 * (`Game.paletteScheme`).
 */
export interface PaletteScheme {
  /** The color the board is painted in. The page around the canvas takes it. */
  board: number;
  /**
   * Pairs whose dark-scheme values are exchanged.
   *
   * Inverting lightness turns an emboss into an inset, so a bevel's highlight
   * and lowlight trade values to keep the light coming from one side. A
   * highlight used as a cursor or a selection is not a bevel and stays out.
   */
  darkSwaps: readonly (readonly [number, number])[];
}

/**
 * What the app learns about a game once, at construction, and never asks again.
 *
 * Every field is produced by `Midend.getStaticProperties` and relayed, under
 * the same name, into a `Puzzle` field, so the chain is easy to extend and its
 * far end easy to forget: `contract-surface.test.ts` sweeps this interface, as
 * it sweeps `Game`, for a field nothing reads.
 *
 * There is no `canConfigure` and no `canSolve`: every game has a `paramConfig`
 * and a `solve` (`Game` requires both), so the "Custom type…" and "Show
 * solution…" entries are unconditional.
 */
export interface PuzzleStaticAttributes {
  canHint: boolean;
  /** The board can be checked (`EngineCore.check`): the game finds mistakes,
   * or has a hint to ask whether the position is a dead end. */
  canCheck: boolean;
  /** The game supports "fill all pencil marks" (upstream's `M` key). Gates
   * the toolbar mark-all button. */
  canMarkAll: boolean;
  /** The title of the game's reference aid (`Game.reference`), which labels
   * its toggle, or null when it has none. */
  referenceTitle: string | null;
  /** The game has no action of its own for the secondary button, so the view
   * does not detect one from a long press or a two-finger tap, and the bar
   * offers no toggle — see `Game.ignoresSecondaryButton`. */
  ignoresSecondaryButton: boolean;
  wantsStatusbar: boolean;
  /** `Game.paletteScheme`, with what the game left out filled in. */
  paletteScheme: PaletteScheme;
}

/** One entry in a game's reference aid: a piece from the puzzle's inventory,
 * or a word of its dictionary, with its status on the board. Plain data
 * (crosses the Comlink worker boundary). `key` is a stable id the panel echoes
 * back to `selectReference`; `label` is the text/accessible rendering; `pips`
 * is optional face-value data for a domino-style pip render; `status` is
 * derived from the board as the player has it, never from the solution:
 * `ruledOut` is an item the player's own marks no longer leave room for. */
export interface ReferenceItem {
  key: string;
  label: string;
  pips?: readonly number[];
  /** The squares of the shape the item is, each across and down from its top
   * left, drawn beside the label. */
  cells?: readonly (readonly [number, number])[];
  status: "outstanding" | "placed" | "conflict" | "ruledOut";
}

/** A run of a reference's items under an optional heading, in an optional
 * group: where a model names groups, the panel shows one group at a time,
 * for a list too long to show whole. */
export interface ReferenceSection {
  heading: string | null;
  group: string | null;
  items: ReferenceItem[];
}

/** A filter the reference panel offers beside "All": the items whose status
 * is one of `statuses`. */
export interface ReferenceFilter {
  label: string;
  statuses: readonly ReferenceItem["status"][];
}

/** A game's reference-aid model: the panel's line of instructions, whether it
 * offers a search box and which filters, the items in sections, the
 * spotlighted key, and the keys the displayed hint step reads
 * (`HintStep.reference`), which the midend fills in: a game returns
 * `hinted: []`. The panel's title is the aid's own (`ReferenceAid.title`). */
export interface ReferenceModel {
  instructions: string;
  search: boolean;
  filters: readonly ReferenceFilter[];
  sections: ReferenceSection[];
  selected: string | null;
  hinted: readonly string[];
}

/**
 * Drawing font selection
 */
export interface FontInfo {
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
}
