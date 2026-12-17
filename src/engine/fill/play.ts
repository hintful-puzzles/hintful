/**
 * How a fill game is played, as its description's `play:` declares it
 * (`FillPlay`), and the engine's `Ui`. The input built from them is a board
 * of buttons' (`buttons.ts`) or a board of numbers' (`numbers.ts`): every
 * move is an `Edit`, so no game writes its own input
 * (`openspec/changes/a-game-from-its-description-alone`, design.md § 5).
 */

import type { Point } from "../contract/types.ts";
import type { CandidateReading } from "../hint/candidate-hint.ts";
import type { DotCursor } from "../input/dot-cursor.ts";
import {
  type GridCursor,
  GridDrag,
  isMouseDown,
  newCursor,
  newDrag,
  stripModifiers,
} from "../input/pointer.ts";
import type { LineDrag } from "../mechanics/line-drawing.ts";
import type { EdgePainterName } from "../render/pieces/edge.ts";
import type { AimDrag } from "./aim-drag.ts";
import type { Way } from "./along.ts";
import type { ClaimDrag } from "./claim-drag.ts";
import type { ClickCycles } from "./click.ts";
import type { FollowDrag } from "./follow/input.ts";
import type { ReorderDrag } from "./order.ts";
import type { SelectShape } from "./select.ts";
import type { SequencePlay } from "./sequence/hint.ts";
import type { SequenceUi } from "./sequence/selection.ts";
import type { SquarePress } from "./square-drag.ts";
import type { NoteDrag } from "./tiling/notes.ts";
import type { TilingReasoning } from "./tiling/reasons.ts";
import type { TurnedView } from "./turning/turning.ts";

/** A value the player places: what its verb does, as the Controls paragraph
 * completes "Click a square to …", the key or keys that place it, a letter
 * or a digit, and how it is printed and painted. */
export interface PlayValue {
  readonly does: string;
  readonly key: string | readonly string[];
  /** A cell's value's text; a value on an edge has none, its painter
   * printing it (`EDGE_VALUE_PAINTERS`). */
  readonly glyph?: string;
  readonly paint: string;
}

/** A wash the player switches on and off (`FillPlay.highlights`): the
 * surface it paints (`goal`, where the player is going, or `error`, the
 * mistake's), its preference, and whether that is on by default. */
export interface FillHighlight {
  readonly paint: "goal" | "error" | "faded";
  readonly pref: { readonly kw: string; readonly name: string };
  readonly on: boolean;
}

/** What a carry holds (`carry.ts`): a cell's value, 0 for none, and where
 * it holds none the cell's notes; and the pointer, in pixels, where it is
 * drawn. */
export interface Carried {
  readonly value: number;
  readonly notes: number;
  at: Point;
}

/** A fill game's `play:`, as its compiled module exports it. */
export interface FillPlay {
  /** Where the values are the answer's domain, each drawn as its numeral and
   * typed into a selected cell (`numbers.ts`): such a board has no `values`
   * and no buttons. `raised`: each value drawn as a block as tall as it,
   * leaning up and right (`render/raised.ts`), or flat by the player's
   * appearance preference. `letters`: each value drawn, said and typed as
   * a letter from A, or as the letter at its place in an alphabet, a digit
   * typing the letter at its place from A. `empty`: the
   * value the answer repeats in a unit is the empty square, drawn as a
   * cross, and a square whose notes lack it is drawn in the ball the clue
   * kind `ball` is drawn as (`glyphs.ts`'s `emptyOf`). `pictures`: each
   * value drawn by its painter in place of its glyph, a note small, unless
   * the player's preference `pref` draws the glyphs; `A` switches it. With
   * no `pref`, always pictures. Each is said by its name in `names`, and
   * labeled by it on the keypad. `features`: each value a set of features
   * (the module's `featuresOf`), feature `k` drawn as `names`' letter `k`
   * in its slot of the square (`render/layers/features.ts`), over notes
   * kept full, and said in a hint by its letters (`featuresSaid`). */
  readonly numbers?: {
    readonly raised?: true;
    readonly features?: { readonly names: string; readonly none?: string };
    readonly letters?: true | string;
    readonly empty?: { readonly ball: string };
    readonly pictures?: {
      readonly paint: Readonly<Record<number, string>>;
      readonly names: Readonly<Record<number, string>>;
      readonly pref?: { readonly kw: string; readonly name: string };
      /** `L` numbers each piece with its value's numeral, and `L` again takes
       * the numbers off. */
      readonly labeled?: true;
    };
    /** Whether the keypad is a typist's keyboard, on a board of letters
     * probed by rows. */
    readonly keyboard?: true;
    /** Whether the tenth value is typed by and drawn as `0`, in place of the
     * letter a keypad's tenth key is. */
    readonly zero?: true;
  };
  /** On a board probed by rows, how a row's score is drawn past it: a dark
   * peg for each of `exact`, and a light one for each of `total` beyond
   * them. */
  readonly pegs?: { readonly exact: string; readonly total: string };
  /** Whether a board of numbers keeps the player's candidate notes, a set of
   * values an open cell (`notes.ts`): the description's mark of them. */
  readonly notes?: true;
  /** Whether the notes are what each open cell can still hold, never a cell
   * left unnoted (the mark's `full`, Subsets'): dealt as its domain, given
   * back whole where a value is cleared, and a cell narrowed to one value
   * holding it (`notes.ts`'s `settleFullNotes`). */
  readonly fullNotes?: true;
  /** Where the board keeps notes, how its hint reads a cell with none until
   * the player chooses (`candidate-hint.ts`'s `CandidateReading`): the
   * convention, `populate`, where the description says nothing. */
  readonly hintNotes?: CandidateReading;
  /** The clue kinds at edges, each drawn in the gap between its cells by
   * the edge painter named: a board with any has a gap between every two
   * cells. */
  readonly gaps?: Readonly<Record<string, EdgePainterName>>;
  /** The clue kinds the player may mark done, each with what one is called
   * (`done.ts`): a press on such a clue grays it, and another restores it. */
  readonly done?: Readonly<Record<string, string>>;
  /** The clues at the board drawn as a row of counts beneath it, by kind the
   * field whose value a record's piece shows and a press on it places
   * (`counts.ts`). */
  readonly counts?: Readonly<Record<string, string>>;
  /** The clue at the board whose records are lists, drawn as a list beneath
   * it (`record-list.ts`). */
  readonly list?: string;
  /** Whether every value is drawn as a band beneath the board (`band.ts`). */
  readonly band?: true;
  /** Whether a drag carries a cell's value, or its notes where it holds
   * none, to the cell it is let go on (`carry.ts`). */
  readonly carry?: true;
  /** Where typing goes along the list's sites (`along.ts`): the player's
   * preferences that move the selection along a site and wash the sites
   * through it, by key and name; and where the list is also a reference
   * aid (`record-panel.ts`), what it calls a record and a site. */
  readonly along?: {
    readonly advance: { readonly kw: string; readonly name: string };
    readonly wash: { readonly kw: string; readonly name: string };
    readonly panel?: { readonly record: string; readonly site: string };
  };
  /** Where the clues one a value at the lines are drawn (`value-margin.ts`):
   * the values before each line's start, the furthest out first, and those
   * past its end, the nearest first; a value in neither is drawn nowhere.
   * Absent, every value before the start. */
  readonly ends?: {
    readonly start: readonly number[];
    readonly end: readonly number[];
  };
  /** The player's preference for how the row of counts reads (`counts.ts`'s
   * `COUNT_STYLES`), by its key and name; absent, each count is its total. */
  readonly countStyle?: { readonly kw: string; readonly name: string };
  /** The sign drawn after the number of each clue kind at a dealt
   * partition's part or at a corner, by kind: a part's clue is drawn at its
   * part's first cell, and a corner's on a disc there. A list is a word a
   * value, and a kind of one value is its sign alone (`signedText`). */
  readonly signs?: Readonly<Record<string, string | readonly string[]>>;
  /** The values the player places, by the description's value. */
  readonly values?: Readonly<Record<number, PlayValue>>;
  /** The values only the deal places, a fixed cell's. */
  readonly given?: Readonly<Record<number, Pick<PlayValue, "glyph" | "paint">>>;
  /** The left button's value. */
  readonly primary?: number;
  /** The right button's, which rules a cell out. */
  readonly secondary?: number;
  /** What a click does: on a board of buttons `toggle`, the default, sets
   * the button's value or empties a cell holding it, and `cycle` goes round
   * empty, the button's value and the other button's; on a board of
   * numbers, by button, the values a press outside notes goes round after
   * empty, leaving a cell holding a value its list does not name. */
  readonly click?: "toggle" | "cycle" | ClickCycles;
  /** The player's preference swapping what the two buttons of a board of
   * buttons do, by its key and name, and the words for it unswapped and
   * swapped. */
  readonly buttonOrder?: {
    readonly kw: string;
    readonly name: string;
    readonly choices: readonly [string, string];
  };
  /** The dealt partition whose parts are played whole (`edit.ts`): a value
   * placed in one square writes the others the module's `wholeOthers`. */
  readonly whole?: { readonly part: string };
  /** The clue kind at a cell that the cell is dealt holding, fixed. */
  readonly dealt?: string;
  /** On a board numbered along one path, the clue kind giving a square's
   * number, and the ladder's techniques as its hint planner asks them
   * (`sequence/hint.ts`). */
  readonly sequence?: SequencePlay;
  /** On an answer on the edges, the clue kind at a cell whose squares are
   * drawn lifted as givens: the domain reads it and fixes their sides. */
  readonly lifted?: string;
  /** Whether a dealt cell is drawn with a dot on its piece, where its kind
   * says more than its value (Clusters' dot, which also counts). */
  readonly dotted?: true;
  /** The variation under which a small cross marks each corner inside the
   * grid (`render/layers/surface.ts`). */
  readonly cornerCrosses?: string;
  /** Whether the leading diagonal of a square board is drawn as a stroke
   * under each square on it (`render/layers/surface.ts`). */
  readonly leadingDiagonal?: true;
  /** The value an open cell reads as for the answer check, where the answer is
   * the other values alone; absent where every cell must be filled. */
  readonly blank?: number;
  /** Where the board is won by checking it (`check.ts`), a button in the
   * corner of its rim: the status line's words while the button is offered,
   * and after a wrong check. */
  readonly check?: { readonly ready: string; readonly wrong: string };
  /** A letter that empties a cell, beside Backspace and Delete. */
  readonly erase?: string;
  /** The note the player may make across a side two squares share
   * (`tie.ts`): the mark on the edges it asserts, and the one value it says
   * the mark holds. */
  readonly tie?: {
    readonly mark: string;
    readonly value: number;
  };
  /** Whether a drag keeps to the row or column it runs along, where it
   * otherwise follows the pointer. */
  readonly straight?: true;
  /** The one button whose drag sweeps, where the other's acts where it began
   * alone; both sweep where absent. */
  readonly sweepWith?: "secondary";
  /** On a board of numbers, the shape of the selection a drag makes, which a
   * typed value fills at once (`select.ts`). */
  readonly select?: SelectShape;
  /** On a square board of numbers with line labels, whether the player may
   * rule a divider between two lines (`dividers.ts`). */
  readonly dividers?: true;
  /** On a square board of numbers with line labels, whether the player may
   * order the lines, a row and the same column together, by dragging a
   * label or with Shift and an arrow (`order.ts`). */
  readonly order?: true;
  /** Where the open cells a definition holds of are washed (`washed`), the
   * preference that draws the secondary piece on one, on by default. */
  readonly wash?: { readonly pref?: { readonly kw: string; readonly name: string } };
  /** On a board of numbers, whether walls are read off the values
   * (`FillModule.walled`). */
  readonly walls?: true;
  /** On a board of numbers, whether squares are shaded finished off the
   * values (`FillModule.finishedCell`). */
  readonly finished?: true;
  /** On an answer on the edges whose primary value is a wall, where a group
   * the walls close off is a single region (`oneRegion`): such a group, its
   * rules all holding there, is shaded finished. */
  readonly closed?: true;
  /** On an answer on the edges whose values are a line and a cross, what a
   * square's lines are: how many it takes (absent where each square's clues
   * say, `FillModule.takesOf`), and whether the answer's lines are one
   * piece. */
  readonly lines?: {
    readonly takes?: number;
    readonly one?: true;
  };
  /** Beside `lines`, they are drawn from square to square
   * (`trace/input.ts`), and whether a drag closes a loop. */
  readonly trace?: {
    readonly loops?: true;
    /** The clue kind the lines run through: a stroke draws the line ahead
     * again (`mechanics/line-ahead.ts`), and each piece is colored by its
     * number (`mechanics/line-chains.ts`). */
    readonly numbered?: { readonly clue: string };
    /** Where lines run one way, the value of one running from its edge's
     * second square to its first; `primary` runs the other way. */
    readonly back?: number;
  };
  /** On an answer on the sides of a grid of squares, a wire (1) or none (2),
   * a board of pieces the player turns and locks (`turning.ts`): the clue
   * kinds saying each square's piece and each walled side, and the size of 0
   * and 1 at which the sides meet round the grid's edge. */
  readonly turns?: {
    readonly piece: string;
    readonly wall: string;
    readonly wraps: string;
    /** A rule read on the squares as turned too, and the preference
     * switching that off. */
    readonly loops: {
      readonly rule: string;
      readonly kw: string;
      readonly name: string;
    };
    /** The ladder's techniques by the idea each rules a turning out with, for
     * the hint's words (`turning/reasons.ts`). */
    readonly reasons: Readonly<
      Record<"fit" | "loop" | "seal" | "strand", readonly string[]>
    >;
  };
  /** The clue the letters spell (`deal.spelled`) whose lengths are boxes
   * beneath the board, which the drawn lines fill (`record-boxes.ts`). */
  readonly boxes?: string;
  /** The dictionary of a clue `deal.spelled` reads (`word-panel.ts`): the
   * clue kind, and the formula saying its record `k` still fits. Or, with no
   * formula, of the rows of words that kind scores (`row-words.ts`). */
  readonly dictionary?: {
    readonly of: string;
    readonly fits?: string;
  };
  /** On an answer on the edges of a king's space whose values are a line
   * and a cross, a board of hubs (`hubs/draw.ts`, `hubs/input.ts`): each
   * square with a number of the clue kind `clue` a disc with a dot toward
   * every square it may join, a line drawn to a square next to it, corner to
   * corner too. */
  readonly hubs?: {
    readonly clue: string;
    /** The preference that lifts a hub whose lines are all drawn, on by
     * default. */
    readonly satisfied: { readonly kw: string; readonly name: string };
  };
  /** On an answer on the edges whose values count lines, a board of spans
   * (`spans.ts`): each square with a number of the clue kind `clue` an
   * island, a line between two islands in a row or column played as one, the
   * count drawn a floor and the player's limit a ceiling. An island marked
   * done (`done`) locks its lines. */
  readonly spans?: {
    readonly clue: string;
    /** The preference that lifts an island whose lines are all drawn, on by
     * default. */
    readonly satisfied: { readonly kw: string; readonly name: string };
    /** The preference that shows where a line could still go, off by
     * default, which G flips. */
    readonly possible: { readonly kw: string; readonly name: string };
  };
  /** On an answer on the cells whose value names the square it links to, a
   * board of linked chains (`follow.ts`): each square draws the direction of
   * the clue kind `arrow`, and its chain's squares are numbered from a given
   * of the clue kind `number`. */
  readonly follow?: { readonly number: string; readonly arrow: string };
  /** Beside `trace`, the techniques whose lines a hint's step also draws
   * from its own, by id, each with what the step adds to its move
   * (`engine/hint/carried.ts`). */
  readonly carries?: Readonly<Record<string, string>>;
  /** On an answer on the edges whose primary value is a line, a mark the
   * player puts on a square, holding a line (the primary value) or none (the
   * secondary): a target beside the edges, each button placing its value,
   * `line` and `none` completing the Controls paragraph's sentences. */
  readonly squares?: {
    readonly mark: string;
    readonly line: string;
    readonly none: string;
  };
  /** On an answer on the edges, the value an edge holds alone among the
   * edges at its two squares (`alone.ts`). */
  readonly alone?: number;
  /** On an answer on the edges, the clue kind at a cell whose numbers the
   * player picks, to see every square holding one (`picks.ts`). */
  readonly picks?: string;
  /** The reference aid of the sets of values the deal deals, one a part
   * (`set-panel.ts`): the clue kind holding them, what a set is called and
   * the panel's title. */
  readonly sets?: {
    readonly of: string;
    readonly record: string;
    readonly title: string;
  };
  /** The clue kind at a cell each clue of which has a color of its own,
   * worn by its square and by the finished region holding it
   * (`render/layers/tints.ts`). */
  readonly colored?: string;
  /** On a board whose closed groups are regions (`closed`), the clue kind
   * at a cell a group is claimed for (`claims.ts`): one the walls close
   * off, every edge inside it open, holding one clue of the kind. Its walls
   * are read as none until its rules hold, so it may still grow; a drag
   * draws one. */
  readonly claims?: string;
  /** The clue kind at a cell drawn as a frame round its square's number,
   * each value's frame named by what its kind says it is (`said`):
   * `square`, `tall` or `wide`. */
  readonly frames?: string;
  /** The clue kind at a cell drawn as a disc on its square, dark or light
   * by what its kind says its value is (`said`): `black` or `white`. */
  readonly stones?: string;
  /** On a board with `trace`, the player's preference for how the board
   * looks, by its key and name: squares inside a grid, or their middles as
   * dots joined by the lines a loop may take. */
  readonly lattice?: {
    readonly kw: string;
    readonly name: string;
    readonly choices: readonly [string, string];
  };
  /** On a board on a tiling, the notes the player may make (`tiling/notes.ts`):
   * of a corner, the angle two edges make at a dot, and of a pair of edges. */
  readonly noted?: { readonly corners?: true; readonly pairs?: true };
  /** On a board on a tiling that takes notes, how the hint's planner reads
   * the ladder (`tiling/hint.ts`). */
  readonly reasoning?: TilingReasoning;
  /** On a board on a tiling, the preference that draws the edges ruled out,
   * on by default. */
  readonly ruledOut?: { readonly kw: string; readonly name: string };
  /** On a board on a tiling, the preference that carries a pressed edge's
   * new value along every edge it forces the way of (`tiling/aid.ts`), by
   * its key, name and words for off, by the grid and by the board. */
  readonly autoFollow?: {
    readonly kw: string;
    readonly name: string;
    readonly choices: readonly [string, string, string];
  };
  /** On a board on a tiling, the preference, on by default, that crosses the
   * edges a drawn line settles by counting: at a cell holding its lines, and
   * round a face holding as many as its clue of kind `counts`. */
  readonly autoRuleOut?: {
    readonly kw: string;
    readonly name: string;
    readonly counts: string;
  };
  /** The status line, each `{name}` in it the board's size of that name
   * (`Region size: {k}`). */
  readonly status?: string;
  /** Washes the player switches on and off (`highlighted`), in the order
   * the first that holds at a cell paints it: each one's paint, its
   * preference, and whether that is on by default. */
  readonly highlights?: readonly FillHighlight[];
  /** The value whose piece covers the number on its cell, and the
   * preference that shows it there, smaller, off by default; a press off
   * the grid flips it (upstream singles.c). */
  readonly covers?: {
    readonly value: number;
    readonly pref: { readonly kw: string; readonly name: string };
  };
  /** Whether an arrow at the grid's edge carries the cursor to the other. */
  readonly wrap?: true;
  /** The clue kind the cell mark names, where the player draws it as a link
   * between a cell and the clue's cell beside it. */
  readonly links?: {
    readonly clue: string;
    /** Where the clue sits at a center, whether an arrow is drawn, moved and
     * taken away with the square opposite about it (`aim-drag.ts`). */
    readonly mirrored?: true;
    /** The preference that rings the clues a square dragged from may point
     * at (`aim-drag.ts`), on by default; without one they are always
     * ringed. */
    readonly rings?: { readonly kw: string; readonly name: string };
    /** The hint's reading of the links: `engine/hint/glance.ts`. */
    readonly glance?: readonly string[];
    readonly askBefore?: readonly string[];
  };
}

/** A drag from an island of a board of spans: the island it began on, the
 * line it aims along (`-1` for none), and whether it limits the line rather
 * than drawing it. A `GridDrag`, so the engine ends it where the board
 * changes under it. */
export class SpanDrag extends GridDrag {
  constructor(
    readonly from: number,
    readonly right: boolean,
  ) {
    super();
    this.live = true;
  }
  span = -1;
  /** Whether the pointer has left the island's square. */
  moved = false;
}

/** The engine's `Ui` for a fill game. */
export interface FillUi {
  cursor: GridCursor;
  /** On a board whose parts are claimed by a drag (`FillPlay.claims`), the
   * drag under way, `null` where none is (`claim-drag.ts`). */
  claim?: ClaimDrag | null;
  /** On a board whose squares are marked (`play.squares`), the press on it
   * until its release. */
  squarePress?: SquarePress | null;
  /** On a board whose lines are drawn (`FillPlay.trace`), the line being
   * drawn, `null` where none is. */
  stroke?: LineDrag | null;
  /** On a board of hubs, the drag from a hub: the square it began on, the
   * one it aims at (`-1` for none) and whether the right button holds it;
   * `null` where none is under way. */
  hubDrag?: { from: number; to: number; right: boolean } | null;
  /** On such a board, or one of spans, whether a hub or island whose lines
   * are drawn is lifted. */
  satisfied?: boolean;
  /** On a board of linked chains, the drag from a square
   * (`follow/input.ts`). */
  followDrag?: FollowDrag | null;
  /** On a board of turned pieces, the player's view of it (`turning.ts`). */
  turns?: TurnedView;
  /** On such a board, whether the next press lights the wires from where it
   * lands (the Source key). */
  placingSource?: boolean;
  /** On such a board that wraps, the drag in its margin scrolling it: where
   * it started, and the origin then. */
  scroll?: {
    readonly at: Point;
    readonly origin: TurnedView["origin"];
  } | null;
  /** On a board numbered along one path, what is held, offered and half typed
   * (`sequence/input.ts`). */
  sequence?: SequenceUi;
  /** On a board of spans, the drag from an island (`spans/input.ts`). */
  spanDrag?: SpanDrag | null;
  /** On such a board, whether where a line could go is shown. */
  possible?: boolean;
  /** On a board with `FillPlay.lattice`, whether the player has its squares
   * drawn as dots. */
  lattice?: boolean;
  /** On a board on a tiling (`tiling/draw.ts`), whether the player has its
   * ruled-out edges drawn (`FillPlay.ruledOut`): unset is on. */
  ruledOutShown?: boolean;
  /** On a board on a tiling, the dot and edge the keyboard is at
   * (`tiling/input.ts`), shown while `cursor.visible`. */
  dotCursor?: DotCursor;
  /** Whether a press has parked that cursor on an edge its dot may not be
   * on, which the next arrow key puts right. */
  parked?: boolean;
  /** On such a board, the drawn edge the pointer rests on, whose run of lines
   * is lit, or `-1`. */
  hoverEdge?: number;
  /** On a board on a tiling that takes notes (`FillPlay.noted`), the press in
   * notes mode until its release, `null` where none is. */
  noteDrag?: NoteDrag | null;
  /** On such a board, the automatic follow (`FillPlay.autoFollow`), by its
   * choice: unset is off. */
  autoFollow?: number;
  /** On such a board, whether settled edges are crossed for the player
   * (`FillPlay.autoRuleOut`): unset is on. */
  autoRuleOut?: boolean;
  /** On a board whose arrows aim at clues at centers (`aim-drag.ts`), the
   * drag under way, `null` where none is. */
  aim?: AimDrag | null;
  /** On such a board, whether the player has the rings shown
   * (`FillPlay.links.rings`): unset is on. */
  aimRings?: boolean;
  /** On a board whose numbers the player picks (`FillPlay.picks`), each
   * pick's number, `null` where it holds none. A pick keeps its place, so
   * its color, while the other changes. */
  picks?: [number | null, number | null];
  /** On a board with a reference aid that lights squares (`FillPlay.sets`,
   * `FillPlay.dictionary`), the item picked, by its key in the panel; `null`
   * where none is. */
  spotItem?: string | null;
  /** On a board with a probed clue kind (`probe.ts`), the slot the pointer
   * holds, whose clue is lit until its release. */
  lit?: number;
  /** On a board probed by rows, the row being written, a value a square and
   * 0 for none, the squares it holds over, and whether it may be submitted
   * (`row-input.ts`); `refused`, that it was sent full and refused, until it
   * is edited. */
  entries?: number[];
  holds?: boolean[];
  ready?: boolean;
  refused?: boolean;
  /** On a board with a check, how many have been wrong, which Undo does not
   * take back (`input/loss-count.ts`). */
  deaths?: number;
  /** The drag: where it began, and where the pointer is. A board of numbers
   * keeps none: its one drag is the done marks' sweep, which the engine's
   * target verbs hold (`numbers.ts`); nor does an answer on the edges,
   * whose drag is their sweep. */
  drag?: GridDrag;
  /** The cells a drag that follows the pointer has passed, in order, the
   * first the pressed one. */
  path: number[];
  /** Where the dragging pointer last was, so a fast drag takes the cells it
   * passed between two events. */
  last: Point;
  /** The button the live drag began with, `-1` where none did. */
  dragButton: number;
  /** Whether the dragging pointer is over the board. */
  dragOk: boolean;
  /** Whether `L` armed a link, which the next arrow draws. */
  linkArmed: boolean;
  /** The wash's preference (`FillPlay.wash`): whether the secondary piece is
   * drawn on a washed cell. */
  washedMarks: boolean;
  /** The buttons' order preference (`FillPlay.buttonOrder`). */
  buttonsSwapped?: boolean;
  /** On a board with highlights (`FillPlay.highlights`), each one's
   * preference, in their order: whether it is shown. */
  highlights?: boolean[];
  /** The covering preference (`FillPlay.covers`): whether a number shows on
   * the piece that covers it. */
  hiddenShown: boolean;
  /** On a board of numbers (`numbers.ts`, `typedUi`), whether the keyboard
   * moved the note-taking cell's highlight. */
  cursorFromKeyboard?: boolean;
  /** On a board of numbers that keeps notes alone, the note-taking cell's
   * mode and preferences, and auto-pencil. Any other board has none, since
   * the app reads a `Ui` with a pencil mode as one that takes notes. */
  pencilMode?: boolean;
  pencilSticky?: boolean;
  pencilKeepHighlight?: boolean;
  autoPencil?: boolean;
  /** On a board with ties (`FillPlay.tie`), the square Enter pinned in notes
   * mode, waiting for its partner, or on a tiling with pair notes the edge
   * Space pinned; `null` where none is. */
  pin?: number | null;
  /** On a board of numbers that selects (`FillPlay.select`), the cells
   * selected, a drawn shape's the cursor's first; empty where the selection is
   * the cursor's cell alone. */
  selected?: number[];
  /** Under `select: any`, whether each cell the cursor moves onto joins the
   * selection (Enter's keyboard drag). */
  keySweep?: boolean;
  /** On a board whose lines the player orders (`FillPlay.order`), the
   * header drag under way, `null` where none is. */
  reorder?: ReorderDrag | null;
  /** On a board that keeps notes, how its hint reads a cell with none (the
   * `hint-notes` preference). */
  candidateReading?: CandidateReading;
  /** On a board whose values are drawn raised, the appearance preference:
   * raised (3D), or flat (2D). */
  raised?: boolean;
  /** On a board whose values are drawn as pictures (`numbers.pictures`), the
   * player's preference: pictures, or the glyphs. */
  pictures?: boolean;
  /** On a board whose pieces may be numbered (`numbers.pictures.labeled`),
   * whether they are. */
  labeled?: boolean;
  /** On a board whose values are features (`numbers.features`), the slot of
   * the cursor's square the cursor is on (`features.ts`). */
  slot?: number;
  /** On a board whose cells are parts (`parts/aim.ts`), the square the
   * cursor walks and the triangle of it on the side it last moved toward,
   * which name the selected part; unset, or naming another part than the
   * cursor's, until an arrow or a press sets it. */
  square?: { x: number; y: number; toward: number };
  /** On a board whose cells are parts, its display preferences: whether each
   * part's number is shown at its label point, and whether the notes are
   * drawn as large dots. */
  partNumbers?: boolean;
  largeNotes?: boolean;
  /** On a board with a band of every value (`band.ts`), the value whose
   * squares are spotlit, 0 where none is; and the square in focus, by its
   * badge, whose notes the band strikes from, -1 where none is. */
  spotlit?: number;
  focus?: number;
  /** On a board with a band, the value the keyboard cursor is on in it, by
   * its index there, -1 where the cursor is on the board. */
  bandAt?: number;
  /** On a board whose pieces all point (`glyphs.ts`'s `waysOf`), what Enter
   * or Space armed the selection to take from the next arrow key: a value,
   * or a note; `null` where nothing is armed. */
  armed?: "value" | "note" | null;
  /** On a board whose values are carried (`FillPlay.carry`), what the
   * pointer holds, `null` where it holds nothing. */
  carry?: Carried | null;
  /** On a board whose counts' style is a preference (`FillPlay.countStyle`),
   * the player's choice, by its index in `COUNT_STYLES`. */
  countStyle?: number;
  /** On a board typed along its list's sites (`FillPlay.along`): the way a
   * typed value moves the selection; the record of the list picked up,
   * `-1` where none is; and the two preferences, moving the selection and
   * washing the sites through it. */
  way?: Way;
  held?: number;
  advance?: boolean;
  runWash?: boolean;
}

export function newFillUi(): FillUi {
  return {
    cursor: newCursor(),
    drag: newDrag(),
    path: [],
    last: { x: 0, y: 0 },
    dragButton: -1,
    dragOk: false,
    linkArmed: false,
    washedMarks: true,
    hiddenShown: false,
  };
}

/** A press on the board puts a lit item (`FillUi.spotItem`) out: whether
 * this one did. */
export function putOutSpot(ui: FillUi, raw: number): boolean {
  const lit = (ui.spotItem ?? null) !== null && isMouseDown(stripModifiers(raw));
  if (lit) ui.spotItem = null;
  return lit;
}

/** Whether an edge holding `v` holds a line, whichever way it runs. */
export const isLineValue = (
  play: Pick<FillPlay, "primary" | "trace">,
  v: number,
): boolean => v !== 0 && (v === play.primary || v === play.trace?.back);
