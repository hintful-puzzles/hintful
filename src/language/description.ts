/**
 * A description's shape: what a `*.description.yaml` file states, and what the
 * compiler reads once `load.ts` has parsed its formulas and clauses. Every
 * formula is in the syntax of docs/descriptions.md § "The formula syntax", and
 * every string marked prose is markdown.
 *
 * `describe/description.schema.json` validates a file against the same shape.
 */

import type { Binder, Expr } from "./formula.ts";
import type { Piece } from "./narration.ts";

/**
 * Markdown.
 */
export type Prose = string;
/**
 * Binders, as after `forall`: `x in S where P, y = t, ...`.
 */
export type Binders = Binder[];
/**
 * A formula.
 */
export type Formula = Expr;
/**
 * A part of a hint step's sentence, whole, with slots: `{term}`, `{word}`, `{role}`, `{role: one | several}`, `{role term: words}` (`engine/hint/stated.ts`).
 */
export type Clause = Piece[];
export type OutlineShape = "square" | "sheared" | "hexagonal";
/**
 * The answer's shape.
 */
export type Shape = Formula[];
/**
 * What a move sets: each entry's binders, the last of them the cell assigned, and a term for each layer it assigns, read on the position before the move. An entry with no binders assigns layers over the board.
 *
 * @minItems 1
 */
export type Assignments = ({ for?: Binders } & {
  [k: string]: Formula | Binders;
})[];
/**
 * Letters a board of numbers draws its values as: `true`, capitals from A; or an alphabet, value 1 its first letter, 2 its second and on, each letter typed by either case and drawn in the case written, no two alike (Group's `eabcdf…`, its identity first as `e`).
 */
export type Letters = true | string;
/**
 * @minItems 1
 */
export type BoardList = string[];
/**
 * A setting the params give (`engine/game-id/settings/`, and `engine/fill/params/` for a `set`, `tally` or `blocks`), by its `kind`. It `gives` a variation of its name (a flag) or a size of its name (a number, or a choice, each choice a ruleset), written in a brief ID; without, or where a choice gives a `ruleset`, only the deal reads it, by its name, and only a full ID writes it. A planning game's gives one of these, and is written after the size and read in any order, one given again as its last. Its Custom field is `kw`, `name` and `doc`, and `words` what a board's name says of it where it is not the usual.
 */
export type Setting =
  | {
      kind: "flag";
      /**
       * With `gives: variation`, the tiers a board with it on takes, where not every one, as a choice's `tiers`.
       *
       * @minItems 1
       */
      tiers?: string[];
      /**
       * With `gives: variation`, what a board with it on leaves of other settings.
       */
      only?: SettingOnly;
      gives?: "variation";
      /**
       * Written after the tier, where not after the size.
       */
      after?: "tier";
      letter?: string;
      kw: string;
      name: string;
      doc?: string;
      /**
       * Said where it is on; or, where its default goes by the board's size (`onBelow`), said where it is on or off against it.
       */
      words?:
        | string
        | {
            on: string;
            off: string;
          };
      /**
       * Written where it is off, absent read as on: `off` as its letter and 0 (Mosaic's `h0`); `offAlone` as its letter alone, the flag on by default (Tracks' `o`).
       */
      written?: "off" | "offAlone";
      /**
       * With `gives: variation`, a letter written where it is off (Guess's `B` beside `b`): either is read, and a string with neither is off.
       */
      offLetter?: string;
      /**
       * Of a flag only the deal reads, the symmetry the clues left keep while it is on (`deal.symmetric`).
       */
      symmetry?: Symmetry;
      /**
       * On by default on a board narrower than this.
       */
      onBelow?: number;
      rule?: string;
      note?: string;
      /**
       * With `gives: variation`, the most lines a board of each width may have with it on, where its rule bounds the size (Solo's X needs 4 numbers).
       */
      most?: number[];
      /**
       * With `gives: variation`, the size bounds a board with it on keeps, as `play.bounds` states them (Solo's Killer holds at most 9).
       */
      bounds?: {
        sum?: SizeBound;
        area?: SizeBound;
        shorter?: SizeBound;
        longer?: SizeBound;
      };
      /**
       * Of a flag only the deal reads, the sizes at which no board is dealt with it on, a truth of the sizes: a board of them is refused with it on, as having none with its `name` (Crossing's symmetric walls, which no joined layout of a board two squares wide and an even length keeps).
       */
      noBoard?: Formula;
      /**
       * Of a flag only the deal reads, by a tier's name, the size bounds a board of that tier keeps where the flag is off: a board outside them is refused as having no such tier, named by `words.off` (ABCD's Unreasonable needs more than nine squares unless clues are hidden).
       */
      offBounds?: {
        tiers: {
          [k: string]: {
            sum?: SizeBound;
            area?: SizeBound;
            shorter?: SizeBound;
            longer?: SizeBound;
          };
        };
      };
    }
  | {
      kind: "number";
      /**
       * Of a number only the deal reads, that it may be no number, as a limit may be none: the `letter` the params write in place of its own and the number, and the `words` a board's name then says. Typed as any negative number, which `doc` says.
       */
      none?: {
        letter: string;
        words: string;
      };
      /**
       * Of a number only the deal reads, that a brief ID writes it too (upstream slide.c's limit), and holds it to its range.
       */
      brief?: true;
      /**
       * Any number in its range, not a whole one alone, written as C's `%g` writes it and read as its `atof` does. Of a share of barriers alone: a planning game's (`deal.network`), or turned pieces' (`deal.sample.turned`).
       */
      decimal?: true;
      /**
       * Left out of every ID where it is its default, which an ID without it is read as (upstream sixteen.c's number of shuffles).
       */
      omitted?: true;
      /**
       * The size of its name, which the rules read (ABCD's letters): its `min` and `max` are the size's. A planning game's may have no `max`.
       */
      gives?: "size";
      /**
       * Written after the tier, where not after the size.
       */
      after?: "tier";
      /**
       * `""` for a size the params write first, bare, as a board whose grid is the sum of sizes does (Ball Sort's `7h4e2`): at most one setting, and of a size.
       */
      letter: string;
      kw: string;
      name: string;
      doc: string;
      min: number;
      max?: number;
      default: number;
      /**
       * `{n}` the number, `{s}` and `{es}` those letters unless it is 1, `{percent}` a hundred times it, rounded, and `{id}` the size of that name (`{n}x{tries}`).
       */
      words?: string;
      /**
       * By a variation's name, the least it may be with the variation on, where that is more than `min` (ABCD's letters under no diagonal touching), or `w`, the grid's width (Guess's colors with no duplicates).
       */
      least?: {
        [k: string]: number | "w";
      };
      /**
       * Of the width, a number setting that gives a size: the two multiplied are at most the most squares any board may have (`MAX_BOARD_AREA`), a board probed by rows being drawn that large.
       */
      times?: string;
      /**
       * A full ID's board has at most `most[v]` of `what` (a plural noun), this number times the number setting `by`, where the number setting `with` is `v`; a `with` value `most` does not name has no bound (Ball Sort's balls, the colors times the tube's height: at most 48 with one empty tube, 30 with three).
       */
      crowded?: {
        with: string;
        by: string;
        what: string;
        most: {
          [k: string]: number;
        };
      };
      /**
       * The side of the grid it must be less than (Salad's symbols, fewer than a line's squares), or `area`, the board's squares (Palisade's region size, so a board is more than one region).
       */
      under?: "w" | "h" | "area";
      /**
       * Of a number that gives a size, the sizes at which no board is dealt, a truth of the sizes and of it: a full ID's board of them is refused as having none with its `words` (Palisade's regions of two, every one of whose boards is ambiguous unless the grid is one square wide or high).
       */
      noBoard?: Formula;
      /**
       * Where an ID leaves it out, the board's width, in place of `default` (upstream palisade.c's region size: `5` is a 5x5 board in regions of 5).
       */
      absent?: "w";
      /**
       * Never more than the board's squares (Map's regions), or than its shorter side, as the side of a block that fits the grid.
       */
      atMost?: "area" | "side";
      /**
       * An ID's 0, or its letter with no number after it, is read as the default, where the number is never 0 (upstream twiddle.c's block).
       */
      zero?: "default";
      /**
       * Where a board's name leaves it out. `default`, of a size, at its default, where it says any other size it has `words` for; a setting that is no size goes unsaid at its default with no word. A number, of any setting, at that value, so its default is said (upstream flood.c's extra moves, unsaid at 0). `never`: every board's name says it, so a menu whose boards differ by it names each (Numgame's large numbers).
       */
      unsaid?: "default" | "never" | number;
      /**
       * Where an ID leaves it out, one for every this many squares, rounded down, in place of `default` (upstream map.c's regions, one in 8).
       */
      onePer?: number;
      /**
       * The squares a board always has beyond it: more than the board's squares less this many is refused (Mines' mines, nine squares clear of them for a safe first opening).
       */
      spare?: number;
      /**
       * Typed in Custom as `N%`, it is that share of the board's squares, rounded down.
       */
      percent?: "area";
      /**
       * Read with a `.` and digits after the number, which are dropped: upstream map.c's old IDs wrote its regions as a decimal, and its reader takes the whole part.
       */
      fraction?: true;
      /**
       * By a tier's name, above the lowest, the least it may be on a board of that tier (`min`), and `under: area` where it must there be fewer than the board's squares: a board past them is refused as having no such tier (Map's maps of few regions, or a region a square, above Easy).
       */
      tiers?: {
        [k: string]: {
          min?: number;
          under?: "area";
        };
      };
    }
  | {
      kind: "choice";
      /**
       * `size`, the size of its name, each value a ruleset, or where the setting states its own Custom field (`kw`, `name` and `doc`) a value of the size said by its choice's `words` where it is not the default, and no ruleset (Same Game's scoring); or `ruleset`, each choice a ruleset only the deal reads, since the game ID carries what it dealt (Flip's patterns).
       */
      gives?: "size" | "ruleset";
      /**
       * Written after the tier, where not after the size.
       */
      after?: "tier";
      letter?: string;
      kw?: string;
      name?: string;
      doc?: string;
      default?: number;
      /**
       * @minItems 2
       */
      choices: {
        name: string;
        words?: string;
        symmetry?: Symmetry;
        /**
         * The shape `space.grid.outline` gives a board of this choice.
         */
        outline?: OutlineShape;
        /**
         * The tiling a board of this choice is on, where `space.tiling` is by this setting.
         */
        tiling?:
          | "square"
          | "honeycomb"
          | "triangular"
          | "snubsquare"
          | "cairo"
          | "greathexagonal"
          | "kagome"
          | "octagonal"
          | "kites"
          | "floret"
          | "dodecagonal"
          | "greatdodecagonal"
          | "greatgreatdodecagonal"
          | "compassdodecagonal"
          | "penrose_p2_kite"
          | "penrose_p3_thick"
          | "hats"
          | "spectres";
        /**
         * A board of this tiling may be dealt either way round: turned on its side it is the same tiling.
         */
        turns?: true;
        /**
         * What the params write for the choice, in a setting with no `letter`; `""`, the default's alone, is written as nothing. A ruleset (a choice that gives a size or a ruleset) is written at its default too (Salad's `L`), any other choice never (upstream solo.c's `m4`, Seismic's `T`).
         */
        code?: string;
        /**
         * A size's ruleset's clue kinds dealt only on its boards: a kind a choice names is dealt, drawn and written in the ID on a board of a choice naming it alone, and one no choice names on every board (Salad's border clues under Letters, its balls under Numbers).
         */
        deals?: string[];
        /**
         * A size's ruleset whose boards of numbers (`play.numbers`) draw, say and write their values as letters from A, or in an alphabet's order, where a ruleset without draws numerals (Salad's Letters; Group's identity first as `e`, or not); a letter types the value it draws, or at its place from A on a board of numerals, and so does a digit (`engine/fill/glyphs.ts`).
         */
        letters?: Letters;
        bounds?: {
          square?: true;
          /**
           * Both sides are odd (Pegs' Cross, whose arms meet at a middle square).
           */
          odd?: true;
          sum?: SizeBound;
          area?: SizeBound;
          shorter?: SizeBound;
          longer?: SizeBound;
          /**
           * The width alone, of a tiling whose two sides are not alike (Loopy's Penrose kites).
           */
          width?: SizeBound;
          /**
           * By a tier's name, the bounds a board of that tier keeps, and only one whose number sizes are `sizes` where given: a board outside them is refused as having no such tier (Salad's Normal with 2 symbols, none on a Letters board below 8x8).
           */
          tiers?: {
            [k: string]: {
              sizes?: {
                [k: string]: number;
              };
              sum?: SizeBound;
              area?: SizeBound;
              shorter?: SizeBound;
              longer?: SizeBound;
              /**
               * Sizes, `WxH`, at which the tier has no board on a board of the choice, either way round, where no one bound says which (Path's Pairs, small on both sides).
               *
               * @minItems 1
               */
              none?: string[];
            };
          };
        };
        /**
         * A size's ruleset's rule.
         */
        rule?: string;
        /**
         * The tiers the choice takes, where not every one, at any size: the Custom dialog offers it only these, a full ID asking another is refused, and the help says so (`engine/game-id/only.ts`; Group's identity hidden, never Easy, where no Latin deduction tells its two blank lines apart). A tier refused at some sizes alone is `bounds.tiers`'.
         *
         * @minItems 1
         */
        tiers?: string[];
        /**
         * What the choice leaves of other settings, as `tiers` says it of the difficulty.
         */
        only?: SettingOnly;
        /**
         * The narrowest board a size's ruleset has an answer on.
         */
        least?: number;
      }[];
    }
  | {
      kind: "code";
      /**
       * Written after the tier, where not after the size.
       */
      after?: "tier";
      letter: string;
      /**
       * Several settings written in every ID as the `letter` and one code, in place of a letter or code of their own: by each code, the value of each, a choice's name or a flag's true or false (upstream ascent.c's mode). Each gives a size or a variation. Of two codes of the same values the first is written, and the other read alone.
       */
      codes: {
        [k: string]: {
          [k: string]: string | boolean;
        };
      };
      /**
       * The code that an ID without the letter is read as.
       */
      absent: string;
    }
  | {
      kind: "set";
      /**
       * Written after the tier, where not after the size.
       */
      after?: "tier";
      /**
       * Each a clue kind the deal deals where it is on, by its letter in a full ID, in this order, and a check box in Custom; every one on where no letter is written, and a board's name saying which are on or off, whichever list is shorter (Mathrax's `A S M D E O`).
       *
       * @minItems 1
       */
      members: {
        letter: string;
        kind: string;
        kw: string;
        name: string;
        doc: string;
        word: string;
      }[];
    }
  | {
      /**
       * A clue at the board of a length and its count (Boats' fleet): its size by its letter, its counts after a comma at the end (`f3` and `,3,2,1`). The kind is skipped as derived, drawn beneath the board (`engine/fill/tally-display.ts`), and laid by `deal.sample: pieces`.
       */
      kind: "tally";
      /**
       * Written after the tier, where not after the size.
       */
      after?: "tier";
      letter: string;
      size: {
        kw: string;
        name: string;
        doc: string;
        max: number;
        default: number;
      };
      counts: {
        kw: string;
        name: string;
        doc: string;
      };
      /**
       * The one tier a tally of one piece is dealt at.
       */
      single?: string;
    }
  | {
      /**
       * The one size of a grid measured `n + a` by `n + b` (`grid: { w: "n + 2", h: "n + 1" }`), written in the ID in place of its width and height and followed by `letter` on a board turned on its side (Dominosa's `6t`).
       */
      kind: "span";
      letter: string;
      kw: string;
      name: string;
      doc: string;
      min: number;
      max: number;
      default: number;
      words: string;
    }
  | {
      /**
       * Two sizes the params give as one field, the fewest and the most: `N`, or `N-M` for a range a deal picks within (Black Box's balls). The ID writes each after its letter (`m3M6`), and a preset board names each the same way.
       */
      kind: "range";
      /**
       * @minItems 2
       * @maxItems 2
       */
      sizes: string[];
      /**
       * @minItems 2
       * @maxItems 2
       */
      letters: string[];
      kw: string;
      name: string;
      doc: string;
      min: number;
      max: number;
      default: number;
      /**
       * What a board's name says of it, `{n}` the field's value and `{s}` an `s` unless that is 1.
       */
      words: string;
      /**
       * Both are fewer than the board's squares; an ID's most may be more, since it names a board already dealt.
       */
      under?: "area";
    }
  | {
      /**
       * The two sizes of `blocks(a, b)`, the grid `a * b` on a side, as Custom's columns and rows and the ID's `{b}x{a}`. The ruleset whose variation replaces the blocks with a dealt partition is on exactly where `a` is 1, written `{b}` and `letter` (Solo's `9j`).
       */
      kind: "blocks";
      letter: string;
      columns: {
        kw: string;
        name: string;
        doc: string;
      };
      rows: {
        kw: string;
        name: string;
      };
      rulesets: {
        [k: string]: string;
      };
    };
/**
 * A symmetry a pattern keeps (`engine/generate/symmetry.ts`): the board turned a half or a quarter, or reflected left to right, top to bottom, in its main diagonal, both ways, in both diagonals, or all eight ways.
 */
export type Symmetry =
  | "none"
  | "halfTurn"
  | "quarterTurn"
  | "mirrorLeftRight"
  | "mirrorTopBottom"
  | "mirrorDiagonal"
  | "mirrorBothWays"
  | "mirrorBothDiagonals"
  | "mirrorEightWays";
/**
 * On slots, the four sides in the order written, each side's slots left to right or top to bottom, or with `backwards` right to left or bottom to top (Salad's top, left, bottom, right; upstream Undead's clockwise from the top left: top, right, bottom backwards, left backwards); absent, the space's order, top, bottom, left, right.
 *
 * @minItems 4
 * @maxItems 4
 */
export type SlotSides = (
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "top backwards"
  | "bottom backwards"
  | "left backwards"
  | "right backwards"
)[];
/**
 * A dealt relation's set for each cell `c`: a formula of `c`; or grown at random. `grow`, a formula of `c`, starts each cell's set. Then `add` times, or until none can be added, a set gains a cell that is `within` its bound (a formula of `c`) and `beside` a member `d` of it (a formula of `d`): one in the fewest sets, then one for the smallest set, at random among equals, so the sets stay even. With `distinct`, dealt again while two cells have the same set.
 */
export type RelationSource =
  | Formula
  | {
      grow: Formula;
      beside: Formula;
      within: Formula;
      add: Formula;
      distinct?: true;
    };
/**
 * One formula, or one a tier by its name, each tier named.
 */
export type ByTier =
  | Formula
  | {
      [k: string]: Formula;
    };
/**
 * One partition `deal.divide` divides, cut as its division says.
 */
export type Divide = Division & {
  partition: string;
};
/**
 * How a division cuts the board into connected parts: by `pairs` and `most`, by `sizes`, into `equal` parts, into `dominoes`, into `rectangles`, grown `symmetric`, or grown from `seeds` (`engine/fill/divide.ts`).
 */
export type Division =
  | {
      /**
       * Into parts each the same turned half a turn about its center, grown two squares at a time from centers laid where they fit, a center moving where a part grows lopsided; the wiggliest of ten draws, by how many squares two neighbors at right angles of which are in one other part (upstream galaxies.c's, `engine/generate/symmetric.ts`). A clue whose meaning holds at a part's center alone is dealt there.
       */
      symmetric: true;
    }
  | {
      /**
       * Into rectangles, none of one square and none as wide or as high as the board but on a board under four a side, at most a sixth of the board each, on a base grid then stretched to the board's size (upstream rect.c's, `engine/generate/rectangles.ts`).
       */
      rectangles: true;
      /**
       * A decimal setting, upstream Rectangles' expansion factor: the base grid is the board's sides over one more than its value, and its rows and columns are stretched to the board's at random, which gives fewer and larger rectangles. 0, or with none, the base grid is the board.
       */
      stretch?: string;
    }
  | {
      dominoes: true;
    }
  | {
      pairs: number;
      most: number;
    }
  | {
      by?: string;
      /**
       * @minItems 1
       */
      sizes: number[][];
    }
  | {
      /**
       * A size the params give: that many squares scattered at random, each a part, grown a neighboring square at a time in a random order until every square is in one (upstream map.c's `genmap`, `engine/generate/divide.ts`'s `growFromSeeds`).
       */
      seeds: string;
    }
  | {
      equal: number | string;
      /**
       * No part holds a ring: its squares joined edge to edge are a tree, no four in a square and none going round a square outside it. A ringed part is divided again with its neighbors until none is left; the draw is refused where that fails (Separate's regions).
       */
      trees?: true;
    };
export type CountOrFormula = number | Formula;
export type Technique =
  | (Statement & {
      id: string;
      /**
       * One of `tiers`, or of one of `scales`.
       */
      tier: string;
      from?: From;
      until?: Until;
      most?: Most;
      asked?: Asked;
      rung?: Rung;
    })
  | {
      /**
       * `<library>.<technique>`, as the library states it.
       */
      use: string;
      tier: string;
      from?: From;
      until?: Until;
      most?: Most;
      asked?: Asked;
      rung?: Rung;
    }
  | {
      kind: string;
      /**
       * The technique's id in this game.
       */
      as: string;
      with?: object;
      /**
       * The game's own words, laid over what the kind brings; the technique it expands into is checked against the statement's `says`. `false` places the kind without words, for a game whose hint narrates the firing itself.
       */
      says?: object | false;
      tier: string;
      from?: From;
      until?: Until;
      most?: Most;
      asked?: Asked;
      rung?: Rung;
    };
/**
 * A formula over the binding, or a term only the game's code can know, by its kind: the game's hook for the technique returns it (`SuppliedById` in the compiled module), and a wording's `when` cannot read it. `several` is the engine's: whether the step decides more than one element, over all its legs. `spells` is a set of a spelled clue's records (`deal.spelled`): the words they spell, as the board writes them, each once, alphabetical, said as `{term}` (a list), `{either term}` (alternatives) or `{term: one | several}` (by how many); `{numeral term}` counts them, and a step's reference (the dictionary) marks them.
 */
export type SaidTerm =
  | Formula
  | {
      spells: Formula;
    }
  | {
      supplied: "flag" | "number" | "element" | "elements" | "several";
    };
/**
 * A set of elements, or where the step marks elements of several sorts in one role, a set of each by its sort's name (`{ face: "{f}", cell: "{c}" }`), or `{ supplied: elements }` where only the game's code can find them.
 */
export type SaidMark =
  | Formula
  | {
      [k: string]: Formula;
    }
  | {
      supplied: "elements";
    };
/**
 * Why this wording may run past the line a hint's sentence keeps to (`NARRATION_LIMIT`), which the hint walk then lets it. On a part it covers every wording the part states. `npm run describe` refuses one on wordings that cannot run past the line, and asks for one on a wording past it on every board.
 */
export type Long = string;
/**
 * The same deduction said for what the board shows: tried in order, the first whose `when` holds giving the step its clauses, a part it leaves out taken from the clauses beside the list. A firing's `when` reads the binding, the terms, and the marks by role. Only the last may leave out `when`.
 *
 * @minItems 1
 */
export type Wordings = {
  when?: Formula;
  aim?: Clause;
  answers?: Clause;
  look?: Clause;
  follows?: Clause;
  move?: Clause;
  effect?: Clause;
  again?: Clause;
  later?: Clause;
  long?: Long;
}[];
/**
 * A tier above the technique's own, on its scale: the ladder runs it only at a cap that high, and a firing grades at its own tier. Solo's reading of the partial cages the region rule works out grades as a cage's reading, and only where the region rule is in reach.
 */
export type From = string;
/**
 * A tier above the technique's own: at a cap that high the ladder does not run it, where a technique there strikes all it does and a grade should not rest on the weaker one.
 */
export type Until = string;
/**
 * How many times a board of the technique's own tier fires it at most: one the ladder finishes at that tier only by firing it more is graded a tier above (upstream undead.c's Easy, three passes over its sightlines at most, the last narrowing nothing). The hint and the solve run it as often as it fires.
 */
export type Most = number;
/**
 * Where a hint's walk asks this technique. `first`: every technique listed after it waits until it has nothing to do, for one that keeps the marks current with what the later ones read (Tracks' squares' own sides). `last`: asked only once every technique listed before it has nothing, for one whose premise presumes that. Without it the walk takes whichever firing continues its latest steps. The solve and the deal take the list's order either way.
 */
export type Asked = "first" | "last";
/**
 * The game's hint rungs a firing of this is recorded under, among its hintRungs: one, or several where one firing records under more than one (an Unequal sign's two ends).
 */
export type Rung = string | string[];
export type Techniques = Technique[];

/**
 * A game's description: its help page, its formal rules, or both. The formal rules come whole.
 */
export interface Game {
  /**
   * The id, as the app's registry has it, or a family's other game.
   */
  game: string;
  help?: Help;
  /**
   * What the player produces: latin, shading, lines, ... The technique check's `inherit` reads it for the games whose techniques a candidate may share. Not the catalog's family, which is what a player browses by and is the game's `catalog.ts`'s, as is its name.
   */
  produces?: string;
  /**
   * The numbers the rules are stated over, each a range: the worlds the soundness check builds. Not the Custom dialog's bounds, which the game's `paramConfig` states for the boards it deals. `max` is left out where the rules set none.
   */
  sizes?: {
    [k: string]: {
      min: number;
      max?: number;
      /**
       * Where the size is a multiple of it alone (Unruly's even sides): a fill game's Custom dialog refuses another.
       */
      step?: number;
      /**
       * A size read off the board's clues rather than given by the params (the last number of a path round the squares off the board).
       */
      of?: Formula;
    };
  };
  space?: Space & {};
  answer?: {
    value: {
      /**
       * What holds a value: a cell, or the edge between two cells side by side (Separate's walls), where the space has its edges.
       */
      sort: "cell" | "edge";
      domain: Formula;
      /**
       * Whether a value may run past 31, the most a mask of 32 bits holds: Ascent's number on a square, up to the board's square count. A cell's candidates are then read by membership, a count, the least and a binder, never as a set, and the domain is `range(a, b)` or `{d in range(a, b) where P}`.
       */
      wide?: boolean;
      /**
       * The cell a cell's value names, a term of the cell `c` and the value `d`, none where it names none: what `to(c)` reads and `chain(c)` follows. Rome's arrows are `step(c, d)`; Signpost's links `compass(c, clue(arrow, c), d)`.
       */
      to?: Formula;
      /**
       * The one value of the domain that appears more than once in a unit, and how many times: `times(d)` reads it, 1 for every other value. Salad's empty square.
       */
      repeat?: {
        value: Formula;
        times: Formula;
      };
    };
  };
  /**
   * The answer functions the board may give values of: givens, not clues. On a fill game, `given: [value]` states the clue kind `given`, at a cell, over the answer's domain, first among the kinds so a hide takes it first, and `play.dealt` unless the file names its own.
   */
  given?: string[];
  /**
   * What the player can write down. A mark on the answer's elements whose notation is `set of` the answer's domain, with no `of` or `means`, is the player's candidate notes: a board of numbers keeps them (`engine/fill/notes.ts`) and is hinted by the candidate walk (`engine/fill/candidates.ts`).
   */
  marks?: {
    [k: string]: {
      sort: string;
      notation: string;
      /**
       * For a mark on the edges, on a tiling's angles, or on the cells of an answer that is not on the cells, a technique reads: the number of the answer it narrows, read of the element `at`. The mark is read `name(e)`, the values it may still hold, and narrowed by `strike(e, d)`. On the answer's own elements, `value(at)`: the values each may still hold, which the violation check reads as the element's domain (Bridges' line).
       */
      of?: Formula;
      /**
       * For a mark on the cells that names one clue (`notation: "one of clues(kind)"`): what the cell `at` naming the clue `v` says of one answer, which Check & Save judges each mark by. The mark is read `name(c)`, the clue or none, and made by `mark(c, q)`.
       */
      means?: Formula;
      /**
       * For the cell mark that names one clue: what it needs to stand, read of the cell `at` on the board's values. An edit drops every mark whose `while` the values it leaves break (Tents' link needs `value(at) = 1`).
       */
      while?: Formula;
      /**
       * For candidate notes: they are what each open square can still hold, never a square left unnoted (Subsets'). Every open square's are its whole domain as dealt and again where its value is cleared, a square narrowed to one value holds it, and a strike that would leave a square nothing is no strike there. The hint reads them as written, so the board has no hint-notes preference (`play.hintNotes`).
       */
      full?: true;
    };
  };
  /**
   * A planning game's wires, which join across the sides of its cells (`engine/position/network.ts`): what `deal.network` grows, the ID's `network` writes and `draw`'s `network` draws. `wires` is a layer of `range(0, 15)`, the bits of the sides a cell has an arm on (1 right, 2 up, 4 left, 8 down). `across` is the one table of `space.tables`, from a cell and a side's bit to the cell across that side, none at a barrier. `wraps` is a size of 0 and 1 that a choice gives: at 1 the sides meet round the edge of the grid, and at 0 a barrier runs all round it. `source` is the cell a tree is grown from, and reads the grid's geometry alone. `lit` is the one of the `views`, of a cell alone, that holds of the squares joined to the source, which are drawn lit.
   */
  network?: {
    wires: string;
    across: string;
    source: Formula;
    lit: string;
    wraps: string;
  };
  define?: Define;
  /**
   * How a rule is seen broken, `name(params)` to its clause: `when`, a formula the techniques read as a definition; `look`, the words naming what broke, which a technique's `{broke}` says where this break is the one its witness holds; and `terms`, formulas over the parameters those words read, read on the marks the break was found on (under a supposition where it was read under one).
   */
  breaks?: {
    [k: string]: {
      when: Formula;
      terms?: {
        [k: string]: Formula;
      };
      look: string;
    };
  };
  /**
   * A planning game's definitions the game reads beside its rules, each of cells, its last parameter the cell: the compiled module's `views` gives the cells each holds of, for values of the others.
   */
  views?: string[];
  shape?: Shape;
  rules?: Rules;
  implied?: Implied;
  breaches?: Breaches;
  clues?: Clues;
  freedom?: {
    /**
     * For a planning game, `permute` claims every move is legal everywhere and moves the pieces the same way on every position, which the dead-end checker checks; `transition` claims nothing.
     */
    kind: "fill" | "act" | "permute" | "transition" | "query";
  };
  /**
   * A planning game's position: its layers, each a value a cell, by name, read in a formula as a function of a cell.
   */
  position?: {
    [k: string]: Layer;
  };
  /**
   * A planning game's moves, by name, in the order a position's moves are listed.
   */
  moves?: {
    [k: string]: {
      /**
       * Its arguments, as a technique's binders: plain numbers and elements.
       */
      for: Binders;
      /**
       * Its guard, over the position; absent is true.
       */
      when?: Formula;
      set: Assignments;
    };
  };
  /**
   * Formulas over the position, all true of a finished one.
   *
   * @minItems 1
   */
  finish?: Formula[];
  /**
   * Formulas over the position, any true of a lost one.
   */
  lose?: Formula[];
  deadEnds?: DeadEnds;
  /**
   * How the player plays, for a game the engine plays. A fill game's (`engine/fill/play.ts`): each value they place, the two buttons' values, the drag, and the link drawn as the one cell mark. A planning game's (`engine/position/game.ts`): its `gestures`, `weighs`, `draw`, `losses`, `left`, `noMistakes`, `waits`, and the menu's `boards`, `default` and `hintMarks`.
   */
  play?: {
    /**
     * A planning game's gesture for its move, by the move's name. A `tap`, a `hold`, an `aim`, a `carry`, a slide of a `line`, a move of a `block` or a `point` put anywhere. Of a tap: `tap`, the binder the pressed cell gives, and `does`, what the press does, as the controls say it after "Click a square to". Without `arrows` the arrow keys move a cursor. `arrows` has them make the move instead: each presses the cell beside the one the position gives its binder `beside`, on the side the arrow points away from, so the piece there moves the way the arrow points, and `does` is what they do, as the controls say it after "the arrow keys". The position gives a binder `g in cells where L(g) = v` whose layer `L` is `arranged: "1"` or has `v` as its `once`. A free binder neither gives is refused, and so is a second gesture, which the one press could not tell from the first, but for `keys` and `drag` beside a tap: the keys have the one, the drag the other, and the tap a press that starts no drag. `otherwise` names the move the press makes where this one is not legal: it has no gesture of its own, and its binder of the same name is given the same cell. On a board of `paths` (`id`), where the tapped binder of each move is `a in cells where head(a) = 1`, a press on any of a path's cells gives its head. A hold (`engine/position/hold.ts`) takes a piece of several cells, the cells of the one layer its move assigns that hold its number: `hold` is the binder that is the piece's first cell, `toward` the neighbor of it (`in adj4`) it goes to, and the move has no other binder. The player drags the piece, or picks it up at the cursor, walks it and puts it down, anywhere a line of that move of it alone can bring it, and the whole journey is one move. An aim (`engine/position/aim-input.ts`) is a token sent one way of eight: `aim` is the binder that is the token's cell, which the position gives (`b in cells where L(b) = v`), `toward` the neighbor of it (`in adj8`) it goes to, and the move has no other binder. An arrow key or a number-pad digit names the neighbor in its direction, a press on another cell the one in the octant it falls in, and a press on the token, dragged out and let go, the one the arrow drawn on the token points to, where letting go on the token calls it off. A slide (`engine/position/slide-input.ts`) has `line`, the binder that is the line (`in lines`), `to`, the cell of it that its first cell's piece goes to (`in cells(L)`), and `by`, that cell's place along it (`= index(t, cells(L))`). The move has no other binder, and `freedom` is `permute`. An arrow stands at each end of a line that may slide one square toward it: a left click or Enter slides it that way, and a right click or Space the other. The cursor walks the arrows. `squares: true` is for a game whose squares slide their lines too, by any distance the move allows: the player drags a line by one of them, the cursor walks them as well, Ctrl and Shift with an arrow key slide the line under it, and Enter and Space on a square lock the arrow keys to one or the other. The player's move says which way the line went, as the compiled one cannot. A tap `of` a layer `L` gives its binder, a number, the pressed cell's value of `L` and not the cell: so a press makes the move that names the value it shows (Flood's fill of a square's color). Its move is made by any cell of that value, and the hint presses the first in reading order beside a cell whose value of `L` the move changes, or else the first. A tap that `selects` a view `V`, a definition of two cells, makes its move in two presses: the first selects the cells `V` holds of with the pressed cell as its first parameter, where the binder of a legal move is among them, and a second press on one of them makes that move. The right button selects as the first press does, and on selected cells lets them go, as a press where no move is does; the status bar says how many are selected and what the move would add to `score`, and the hint presses twice where its move's cells are not selected. Such a tap gives a cell, and has no `of`, `otherwise` or `arrows`.
     */
    gestures?: {
      [k: string]:
        | {
            tap: string;
            does: string;
            otherwise?: string;
            of?: string;
            selects?: string;
            arrows?: {
              beside: string;
              does: string;
            };
          }
        | {
            line: string;
            to: string;
            by: string;
            squares?: true;
          }
        | {
            block: string;
            side: string;
            does: string;
            back: {
              move: string;
              does: string;
            };
          }
        | {
            point: string;
            /**
             * @minItems 3
             * @maxItems 3
             */
            at: string[];
            does: string;
            snap?: {
              kw: string;
              name: string;
            };
          }
        | {
            /**
             * @minItems 2
             * @maxItems 2
             */
            pick: string[];
            noun: string;
            does: string;
            buttons: {
              [k: string]: {
                /**
                 * What the button shows.
                 */
                sign: string;
                /**
                 * The characters whose keys choose it, each one key.
                 */
                keys: string;
              };
            };
          }
        | {
            carry: true;
            from: string;
            to: string;
            /**
             * The target is a column of the grid, in place of the cell the pointer is let go on: a press anywhere on a column is on the tube that stands there (the board's `tubes` draw says where), the source is the one legal move's `from` in that column, and the move made is the one whose `to` lies in the column pressed second. The cursor is a column, moved among the tubes by the arrow keys, and Enter or Space picks up and puts down at it. Left out, the cell is the target.
             */
            target?: "col";
            does: string;
          }
        | {
            hold: string;
            toward: string;
          }
        | {
            aim: string;
            toward: string;
          }
        | {
            keys: string;
            toward: string;
            otherwise?: {
              move: string;
              keys: string;
              toward: string;
            };
          }
        | {
            drag: string;
            behind: string;
          };
    };
    /**
     * What a planning game's move adds to its move count, by the move's name: a number, read on the position before the move and its binders. 1 for a move not named. Each move of a Solve adds its own.
     */
    weighs?: {
      [k: string]: Formula;
    };
    /**
     * What a planning game draws (`engine/position/look.ts`): one `pair` and at most one `diagram`, `tiles` alone, the `network` alone, `pieces` alone, `paths` alone, `colors` alone, `discs` alone, `tubes` alone, `points` alone, or `cells` with the `mover` that stands on them.
     *
     * @minItems 1
     */
    draw?: (
      | {
          tiles: string;
          hole?: number;
          sort: string;
        }
      | {
          network: string;
          sort: string;
          count: string;
        }
      | {
          pieces: string;
          main?: 1;
          wall?: string;
          gate?: string;
          goal?: string;
        }
      | {
          paths: string;
          stitched?: true;
          lost?: string;
        }
      | {
          colors: string;
          bounds: "unlike" | "joined";
          empty?: 0;
          from?: Formula;
        }
      | {
          discs: string;
          sort: string;
          hole: number;
          off?: number;
          /**
           * The sort of a step's mark that is a whole jump, named by two cells, the piece's and the hole's, in pairs: stripes across the jump's three squares, or, outlined, an arrow on it (the jumps a step sets against its own).
           */
          jumps?: string;
        }
      | {
          tubes: string;
        }
      | {
          cards: string;
          sort: string;
          row: number;
          target?: string;
          /**
           * @minItems 1
           */
          beneath?: (
            | string
            | {
                layer: string;
                /**
                 * @minItems 1
                 */
                glyphs: string[];
              }
          )[];
        }
      | {
          cells: string;
          /**
           * @minItems 2
           */
          painters: (
            | "floor"
            | "wall"
            | "gem"
            | "mine"
            | "stop"
            | "pit"
            | "deepPit"
            | "target"
            | "barrel"
          )[];
          /**
           * A layer of 0 to 26 a cell (`range(0, 26)` or less), its value written on this layer's `barrel` as the letter A to Z, 0 for none. A pushed barrel takes its letter with it.
           */
          letters?: string;
        }
      | {
          mover: string;
          /**
           * A move of the description that takes the token one square: a move that takes it further travels the shortest series of these, in the position before it, so a walk goes round what is in its way. Where no series reaches, the board changes at once.
           */
          travel?: string;
          /**
           * The sort of a step's mark that is a whole push, named by two cells, the piece's and the square it is pushed onto, in pairs: a ring round both squares, stripes across them, or, outlined, an arrow from the one to the other (the pushes a step sets against its own). With it, a step of the board may stripe.
           */
          pushes?: string;
        }
      | {
          tiling: string;
          sort: string;
        }
      | {
          solid: string;
          faces: string;
        }
      | {
          /**
           * @minItems 3
           * @maxItems 3
           */
          points: string[];
          lines: string;
          density: number;
          crossed?: {
            kw: string;
            name: string;
            default: boolean;
          };
          numbers?: {
            kw: string;
            name: string;
            /**
             * @minItems 2
             * @maxItems 2
             */
            choices: string[];
          };
        }
      | {
          pair: string;
          first: 0 | 1;
          glyphs: {
            "0": string;
            "1": string;
          };
        }
      | {
          diagram: string;
        }
    )[];
    /**
     * What the status bar of a planning game calls the boards the player's own moves have lost, with how many, from the first one on (`Snags`). Undo and Redo do not change the count, and a save keeps it. Stated where the game has a `lose`, and only there.
     */
    losses?: string;
    /**
     * The size of a planning game that the status bar says beside the moves made, as their limit (`Moves: 3 (limit 23)`): one the `id` writes as a `number`, as Flood's is. Not where `left` counts paths in place of the moves.
     */
    limit?: string;
    /**
     * The layer of a planning game's position that its moves score, a count `over: board` of `integers`, which the status bar says after the moves made (`Moves: 7   Score: 12`), as Same Game's is.
     */
    score?: string;
    /**
     * What the status bar of a planning game of paths calls them, with how many are left (`Threads`, for `Threads left: 12`), in place of the moves. Only where the `id` writes paths, or the board draws `cells`, whose squares painted as a gem it counts (`Gems: 4`).
     */
    left?: string;
    /**
     * Why no move of a planning game can be a mistake: its reason for having no mistake check (`Game.notApplicable`). A planning game with no `waits` states it.
     */
    noMistakes?: string;
    /**
     * Why a planning game's board turned on its side would be another puzzle (`Game.notApplicable`), in a game whose moves read a direction: squares that fall, a falling piece. The engine then offers no turned board. Without it a planning game's board may be turned.
     */
    noTranspose?: string;
    /**
     * What the controls call a path (`thread`) in a planning game whose player marks that one path waits on another (`engine/position/waits.ts`), whether or not it is so. The engine gives the marks their input and its words (`engine/position/wait-input.ts`), and a click then acts on its release. A mark says that the second is on the first one's way out, the definition `deal.lay` names as `out`, so it is stated only there. Check compares the marks with it, so the game has no `noMistakes` and no `deadEnds`. A mark is not counted as a move, and goes when either path does.
     */
    waits?: string;
    /**
     * The values are the answer's domain, a line of numbers: each drawn as its numeral, typed into a selected square by its key (`engine/fill/numbers/numbers.ts`). A board played so has no `values` and no buttons.
     */
    numbers?: {
      /**
       * Each value is drawn as a block as tall as it, its top up and right of its square with the numeral on it (upstream towers.c's 3D towers, `engine/render/raised.ts`): a press on a top is its square's, and the player's appearance preference draws them flat. On a board with no gaps and no clues at parts.
       */
      raised?: true;
      /**
       * Each value is drawn, said and typed as a letter from A, which either case types, and a digit types the letter at its place (ABCD's); or, an alphabet, the letter at its place in it. Not raised.
       */
      letters?: Letters;
      /**
       * Each value is a set of features, `of` it (a formula of `d`, a set of numbers from 0), each drawn as its letter in `names` at a fixed slot of its square, the letter at its place (Subsets' sets of letters): a placed value's features drawn and a cross in every other slot; on an open square, each feature every note has drawn, a cross where none has one, and nothing between. Over notes kept full (the mark's `full`), and not raised, lettered, pictured or with an empty square.
       */
      features?: {
        of: Formula;
        names: string;
        /**
         * What a hint calls the value with no feature (Subsets' "the empty set"); any other value it calls by its features' letters in braces, "{A,C}". Absent, that value is "{}".
         */
        none?: string;
      };
      /**
       * Each value is drawn by the painter named, in place of its glyph: placed, as a piece filling its square; noted, small in a two-by-two grid, or where every piece points (an arrow), on the side of its square it points to; in a row of counts, as its record's piece (upstream Undead's monsters). The player's preference `pref`, pictures by default, draws the glyphs instead, and `A` switches it, so no glyph is typed by A; with none, the board is always pictures (Rome's arrows). Every value the player places has a painter, from 1, and a name in `names`: what a hint calls it and its key's label on the keypad, capitalized. Not raised, and with no empty square. On a board that deals its notes full (beside rows), each value's note is a block in a place of its own.
       */
      pictures?: {
        paint: {
          [k: string]: string;
        };
        names: {
          /**
           * A word, or a sign of one character that is no letter (Magnets' + and −).
           */
          [k: string]: string;
        };
        pref?: {
          kw: string;
          name: string;
        };
        /**
         * `L` numbers each piece with its value's numeral, and `L` again takes the numbers off (upstream guess.c's labels). Each painter has a color to write a numeral over it in.
         */
        labeled?: true;
      };
      /**
       * The keypad is a typist's keyboard, the letters in QWERTY rows with Submit and Clear flanking the last (a word game's). With `letters: true`, on a board probed by rows; where its rows are scored by place, each key shows the best mark its letter has had.
       */
      keyboard?: true;
      /**
       * The tenth value is drawn and typed as `0`, in place of the letter a tenth key otherwise is (upstream guess.c's tenth color). Not with `letters` or `empty`.
       */
      zero?: true;
      /**
       * The value the answer repeats in a unit is the empty square (Salad's): drawn as a cross and noted as an X, and typed by `X`, `-` or `_`, its glyph's key typing nothing. `O`, `+` or `=` strikes it from a square's notes, all of them the rest where it has none, or puts it back: a square whose notes lack it is drawn in a ball, bare where they are every other value.
       */
      empty?: {
        /**
         * The clue kind at a square that holds no value, whose square is not empty: drawn as the ball the player's `O` draws.
         */
        ball: string;
      };
    };
    /**
     * Where `marks` declares candidate notes, how the hint reads a square with none until the player chooses (the hint-notes preference): `implicit`, as every number its row and column leave it, writing notes only where a step rests on them; `populate`, every candidate penciled in first. `populate` where it is left out (`docs/hints-candidates.md` § "Choosing the default").
     */
    hintNotes?: "implicit" | "populate";
    /**
     * The clue kinds at edges, each drawn in a gap between its two cells by the painter named (`engine/render/pieces/edge.ts`): a board with any is drawn with a half-tile gap between every two cells.
     */
    gaps?: {
      [k: string]: string;
    };
    /**
     * Clues at the board the deal derives, each drawn as a row of counts beneath the board (`engine/fill/counts.ts`), by kind the field whose value is a value the player places: each record that value's piece and its last field's number, red where the rules break it. A press on a record's piece or number places its value in the selected square, as its key does. The row is as wide as the board and its right margin, and a record whose value is all placed is gray.
     */
    counts?: {
      [k: string]: string;
    };
    /**
     * A clue at the board whose records are lists, drawn as a list beneath the board (`engine/fill/record-list.ts`, upstream crossing.c's `draw_numbers`): each record its members' digits, in columns as many rows deep as fit the board's width, struck where its meaning holds of the board as placed and red where the rules break it. A hint's ring and outline go round a record where it is drawn.
     */
    list?: string;
    /**
     * On a board of `numbers`, every value a square can hold drawn as a band beneath the board (`engine/fill/band.ts`, upstream subsets.c's tally of the sets), laid as a `list`'s records are: each value its glyph, or where the values are `features`, its letters with `_` for each it lacks; gray where a square holds it, red where more than one does. Not beside a `list` or `counts`, which are drawn there too.
     */
    band?: true;
    /**
     * On a board of `numbers`, a drag carries a cell's value to another (`engine/fill/carry.ts`, upstream map.c's drag): a press picks up the value of the cell under it, or its notes where it holds none, drawn under the pointer, and the release puts them on the cell it is let go on; with the right button, or while notes are typed, it toggles the value carried as a note there instead. A release that changes nothing is a tap, which selects. Not where the values are `features` or every piece points, whose drag is their own, nor beside a `select`ion or typing `along` a list.
     */
    carry?: true;
    /**
     * On a board of `numbers` with a `list` the deal reads one record a binding of `deal.records` (Crossing's runs), typing goes along those sites, each binding's ordered cells (`engine/fill/list-typing.ts`): a value typed moves the selection to the next square of the site it is filling, the way (row or column) set by the arrow last pressed, snapped to the one site through a square that lies in one, and turned by a second press on a square two sites cross; the sites through the selection are washed, the row's and the column's each its own color, unless a hint shows. A press on a record of the list picks it up, every site it still fits washed and its members previewed where one alone does, and a press on such a site writes it in whole; with a square selected for typing, a press on a record that fits a site through it writes it there, the site already the more written-in first. A record fits a site as long as it, agreeing with every value typed there, and read along no other. `advance` and `wash` are the player's preferences, on by default, that move the selection and wash the sites, by key and name.
     */
    along?: {
      /**
       * The list is also a reference aid (`engine/fill/record-panel.ts`, Crossing's Numbers), titled by `record`'s plural: its records grouped by length, each placed where it holds, in conflict where the rules break it, fitting where a press would write it in (a site through the square selected for typing, or with none selected, any site), and ruled out otherwise; searched, and filtered to those that fit or are placed. A pick is a press on the record in the list. `record` and `site` are what the game calls a record and a site, each a noun its plural adds `s` to; a record's members and a square are called by `words`.
       */
      panel?: {
        record: string;
        site: string;
      };
      advance: {
        kw: string;
        name: string;
      };
      wash: {
        kw: string;
        name: string;
      };
    };
    /**
     * Where the clues one a value at the lines, a kind whose `per` lists its values, are drawn (`engine/fill/value-margin.ts`): `start`'s values before each line's start, the furthest out first, and `end`'s past its end, the nearest first, each value at one end, its heading in that end's corner (upstream Magnets' + counts top and left, its − counts bottom and right). Absent, every value before the start.
     */
    ends?: {
      start: number[];
      end: number[];
    };
    /**
     * The player's preference for how each count of the row of `counts` reads, by its key and name (upstream Undead's `count-style`): the total, how many are placed past it (negative while some are left), placed over total, or left to place over total, the default. Absent, a count is its total.
     */
    countStyle?: {
      kw: string;
      name: string;
    };
    /**
     * On a board of buttons, the player's preference for which button places which of the two values, by its key and name, `choices` the words for it unswapped and swapped. Swapped, each button does the other's click, and Enter and Space with it, since each does what its button does (upstream Slant's `left-button`). Both buttons place a value then, so neither rules out.
     */
    buttonOrder?: {
      kw: string;
      name: string;
      /**
       * @minItems 2
       * @maxItems 2
       */
      choices: string[];
    };
    /**
     * On a board of buttons whose values are on the squares, the one note the player may make across a side two squares share (upstream Slant's mark that two squares slant alike): the mark on the edges `mark` holding just `value`. In notes mode, which the Marks key switches on, a press marks the side of its square nearest it, a drag marks every side it passes that looked the same, and Enter marks a square, then its neighbor. Drawn as two bars across the side. Check & Save marks one the answer's `of` does not give `value`.
     */
    tie?: {
      mark: string;
      value: number;
    };
    /**
     * The clue kinds the player may mark done, each with what one is called ("sign"), which the help page's sentence on the mark says (`engine/fill/clues-done.ts`): a press on such a clue, with either button, grays it, a drag on grays those that looked the same, and Shift or Ctrl with an arrow marks the one beside the selected square. Each is a kind drawn in a gap (`gaps`), at a part (a press on its drawn text), or at a slot (a press in its margin square), on a board of `numbers`: with an arrow, Shift or Ctrl marks the gap's clue that way, on a board of parts the next part's that way, and on a board of slots the clue at that end of the cursor's line.
     */
    done?: {
      [k: string]: string;
    };
    /**
     * The values the player places, by the description's value: what its verb does ("place a tent"), the letter that places it, its three-character glyph in the text format, and the painter that draws it. A value on an edge (`answer.value.sort: edge`) has no glyph: its painter, an edge painter, gives its text.
     */
    values?: {
      [k: string]: {
        does: string;
        /**
         * The key that places the value, a capital letter, a digit, `/` or `\\`, or a list of them.
         */
        key: string | string[];
        glyph?: string;
        paint: string;
      };
    };
    /**
     * The values only the deal places, a fixed cell's: their glyph and painter.
     */
    given?: {
      [k: string]: {
        glyph: string;
        paint: string;
      };
    };
    /**
     * The left button's value, which a click toggles with open.
     */
    primary?: number;
    /**
     * The right button's value, which rules a cell out; unless its painter is one of a pair of alike pieces (Unruly's disc), when it is a placement.
     */
    secondary?: number;
    /**
     * The value an open cell reads as for the answer check, where the answer is the other values alone (Tents' grass).
     */
    blank?: number;
    /**
     * A letter that empties a cell, beside Backspace and Delete.
     */
    erase?: string;
    /**
     * A drag keeps to the row or column it runs along, for a game whose clues are on rows and columns, and one whose values are lines; otherwise it follows the pointer. Either way it gives every square it passes that held what the pressed square held what the pressed square became.
     */
    straight?: true;
    /**
     * The one button whose drag sweeps; the other's drag acts where it began alone (Light Up's bulbs, a row of which light each other). Both sweep where absent.
     */
    sweepWith?: "secondary";
    /**
     * On a board of `numbers`, the selection a drag makes, so that a value typed goes into every square of it at once, as one move: `diagonal`, the squares from the selected one to the pointer where they lie on a diagonal (upstream Group's, along a table's leading diagonal), passing over a given that already holds the value; `any`, each open square a drag passes over (upstream Filling's), and from the keyboard each the cursor moves onto between two Enters and each Space adds or takes away, Escape letting all go. A typed note goes on each square of the selection, or comes off each where all hold it.
     */
    select?: "diagonal" | "any";
    /**
     * On a square board of `numbers` with `labels`, whose rows and columns stand for the same things, the player may rule a divider between two lines, drawn as a wall across the board between those two rows and those two columns at once (upstream Group's, round a subgroup): a press in the labels' margin toggles the one nearest it, and `|` and `-` the one after the cursor's column or row. It is a move, undone as any, and a restart takes every divider away.
     */
    dividers?: true;
    /**
     * On a square board of `numbers` with `labels`, whose rows and columns stand for the same things, the player may put the lines in an order of their own, a row and the same column moved together, each value staying on its line (upstream Group's, to line up a subgroup): a label dragged along its margin carries its line to where it is let go, and Shift with an arrow moves the cursor's column or row a place. Where `dividers` are on, a press on the labels that does not drag toggles the divider nearest it on its release, and a divider whose two lines an order parts is taken away. It is a move, undone as any, and a restart puts the lines back in their own order. Offered only where nothing else is fixed to a line's place: the space's units are the rows and columns alone, and every clue sits at a cell.
     */
    order?: true;
    /**
     * A wash over the open cells where `when` holds of the values, `c` the cell (Light Up's lit squares). An open washed cell reads as the secondary value to the live errors, and a placement's consequences there are what the board shows, so the hint neither makes nor says them. `pref`, where given, is a preference, on by default, that draws the secondary piece on a washed cell; off, it is left out.
     */
    wash?: {
      when: Formula;
      pref?: {
        kw: string;
        name: string;
      };
    };
    /**
     * Where a wall is drawn between two squares side by side, read off the values or the clues: a formula of `e`, the pair, true where it is (Filling's wall between two numbers that differ, or round a region that has all its squares; a wall a board of lines gives). On a board of `numbers` the board's rim is a wall as well, and on an answer on the edges it is not.
     */
    walls?: Formula;
    /**
     * On a board of `numbers`, the squares shaded finished, read off the values: a formula of `c`, true where the square is (Filling's, in a region holding as many squares as its number).
     */
    finished?: Formula;
    /**
     * On an answer on the edges whose `primary` value is a wall and `secondary` none (a partition as walls), when a group the walls close off is a single region whatever its open edges hold: a formula of `G`, the group's squares, true where it is (Palisade's `|G| <= k`, a group no larger than a region). The live errors read each open edge inside such a group as none, so a number inside counts its walls and a wall left standing inside is a wall inside a region; and the group is shaded finished where no rule breaks inside it: at an edge both of whose squares it holds, or at a clue at one of its squares.
     */
    closed?: Formula;
    /**
     * Beside `trace`, a clue `deal.spelled` reads, and boxes beneath the board for its lengths (`engine/fill/record-boxes.ts`): as many of each length as the lengths' clue counts, ascending, a box a letter. A piece of line that runs one of the clue's records, whole and the way it reads, takes the first free slot of its length, the pieces in reading order, and wears that slot's color on its lines, its letters' discs and its boxes, which show its letters.
     */
    boxes?: string;
    /**
     * Beside `trace`, a reference aid of the clue `of` that `deal.spelled` reads (`engine/fill/word-panel.ts`): every word of each length the answer has, each marked drawn where a piece of line runs one of its records whole, fitting where `fits` holds of one, else ruled out. A pick lights the squares of the records spelling the word that still fit. With no `fits`, `of` is a kind probed by rows of words scored by place (`row-words.ts`): every answer of the row's length and every other word fitting every score, a pick writing it into the row.
     */
    dictionary?: {
      /**
       * The spelled clue kind.
       */
      of: string;
      /**
       * Whether the player's lines and crosses still allow record `k` of `of`.
       */
      fits?: Formula;
    };
    /**
     * Beside `trace`, what the rules carry on from the lines a hint's step draws (`engine/hint/carried.ts`): by technique id, in the order said, what the step adds to its move for that technique's lines, a clause whose `{ring: words}` are those edges. A step draws every line a named technique offers because of what the step set, to the end of the run, so the player is not asked for it a square at a time. The technique is one of the ladder's, run where it stands; one stated beneath a technique that decides the same is only ever carried, and states no words.
     */
    carries?: {
      [k: string]: Clause;
    };
    /**
     * On an answer on the edges whose `primary` value is a line, `secondary` a cross and `blank` the cross, what a square's lines are. No square takes more than `takes` lines, a number or a formula of `c` reading the clues (one line where a numbered square is a path's end), less its `exits`, a formula of `c` counting the lines that leave the board there, and none where the player marked it to hold none (`squares`). An open edge at a square holding all it takes reads as the `blank` value to the rules, the live errors, the hint and the deal, and a line past that is refused, as is marking none on a square a line runs to or leaves by. With `one`, the answer's lines are one piece, a loop or a path, so once a piece is complete, every square in it holding all it takes, every open edge reads as `blank`, and a clue it leaves short shows.
     */
    lines?: {
      takes: number | Formula;
      exits?: Formula;
      one?: true;
    };
    /**
     * Beside `lines`, the lines are drawn from square to square (`engine/mechanics/line-drawing.ts`): the left button drags a line along the edges it passes, draws back over its end to take steps back, takes lines up where it passes only lines, and clicks an edge; the right button crosses one and drags to cross every edge it passes; and from the keyboard the cursor walks the squares, Enter starting and drawing a line, Ctrl+arrow drawing one side and Shift+arrow crossing it. No drag, click or key gives a square more than it takes. With `loops`, a drag back onto its first square closes a loop there.
     */
    trace?: {
      loops?: true;
      /**
       * Where the lines run one way, the value of a line read from its edge's second square to its first, the right or lower one to the other; `primary` is the line read the other way, and both are painted `line`. Each is drawn as an arrow, a run's first square ringed. A square takes one line in and one out and no run closes on itself; a drag lays its lines the way it passes them, and a click turns a line round and then takes it off.
       */
      back?: number;
      /**
       * The lines run through numbers, the clue kind `clue` at cells. Where `ordered` holds, a formula of the sizes, one line runs through the numbers in order; else each line joins two like numbers. A stroke from a number or from the middle of a line draws the line ahead again (`engine/mechanics/line-ahead.ts`, Flow Free's). Each piece of line takes its number's color (`engine/mechanics/line-chains.ts`): one a pair, spread so pairs given near each other differ, or along numbers in order one a number, changing at each. A number is drawn as a disc ringed in its color and filled once its lines are whole, a piece that breaks a rule is red whole, and the win flash travels the lines as the numbers are read.
       */
      numbered?: {
        clue: string;
        ordered?: Formula;
      };
    };
    /**
     * On an answer on the edges whose `primary` value 1 is a line and `secondary` 2 a cross, a mark the player puts on a square beside them, saying it holds a line or none: `mark` is a mark on the cells, a set of range(1, 2) with an `of`, which the ladder narrows. A square is a target beside the edges: a press near its middle addresses it, and the right button reaches an edge only close along it. A left drag from a square holding a line draws the edges it crosses; any other drag marks the squares along a row or column that held what the first held. A click acts on its release. The buttons place their values on it, `line` and `none` completing the Controls paragraph's sentences for them. A square that holds a line, marked or drawn to, is washed, and one marked to hold none wears a cross. Check & Save judges each mark, a board is solved only with its marks holding, and a hint places them.
     */
    squares?: {
      mark: string;
      line: string;
      none: string;
    };
    /**
     * On an answer on the edges, the value an edge holds alone among the edges at its two squares (Dominosa's domino): placing it empties every other edge at both squares, any other value is refused on an edge at a square holding it, and each open edge there reads as the `blank` value to the rules, the live errors, the hint and the deal.
     */
    alone?: number;
    /**
     * On an answer on the edges, the clue kind at a cell whose numbers the player picks, two at once, to see every square holding one (Dominosa's): a digit key, or a right press on the middle of a square, picks its number and drops it again, and each pick is drawn in its own color. A press off a middle is the edge's. The picks are a view, not saved, and dropped when the board is solved.
     */
    picks?: string;
    /**
     * A reference aid (`engine/fill/set-panel.ts`, Dominosa's) listing every set of values the deal deals (`deal.everySet`), on an answer on the edges with `alone`, whose parts are pairs of squares: each set is outstanding, placed where one edge holding `alone` has it at its squares, and in conflict where two do. A pick lights every pair of squares side by side that holds the set, and a press on the board puts the light out. A view, not saved, and dropped when the board is solved. `record` is what the game calls a set, and `title` heads the panel.
     */
    sets?: {
      of: string;
      record: string;
      title: string;
    };
    /**
     * The clue kind at a cell each clue of which has a color of its own, one of four region fills, clues nearer each other than any third taking different ones: worn by its square, and, where the board shades a finished region (`closed`), by the finished region holding it (Rectangles', as LinkedIn's Patches colors its clues). A finished region holding none keeps the plain finished shade.
     */
    colored?: string;
    /**
     * On a board that states `closed`, the clue kind at a cell a group is claimed for: a group the walls close off, every edge inside it open, holding one clue of the kind, is that clue's claim, as a rectangle the player drags round a clue is (Rectangles'). Until its rules hold, read on it alone, its walls are read as none by the rules, the live errors, the hint and Check & Save, so it may still grow, but where the square across is in another claim or a finished region; and where the kind is `colored`, its squares and sides wear its clue's fill and line color. No open mark is drawn inside a claim. A drag across squares draws one in place of sweeping edges, a right drag clears inside a rectangle, a drag from inside a claim moves its sides, and Enter or Space on a square's middle does the same from the keyboard.
     */
    claims?: string;
    /**
     * The clue kind at a cell drawn as a disc on its square in place of a number, dark or light by what the kind says its value is (`said`), every value of its `range(a, b)` said `black` or `white` (Pearl's pearls). A broken one is ringed in the mistake's color.
     */
    stones?: string;
    /**
     * On an answer on the sides of a grid of squares (`space.tiling: square`), 1 a wire crosses a side and 2 none does, a board of pieces the player turns (`engine/fill/turning/`, upstream Net's): each square holds wires, turned a quarter at a time and locked, which the game ID writes (`id: { turned }`), and the player's side notes are the answer's values. `piece` is the clue kind at a cell saying which piece a square holds (1 a dead end, 2 a straight, 3 a corner, 4 a T, 5 a cross), `wall` the clue kind at edges saying no wire crosses a side, and `wraps` the size of 0 and 1 a ruleset gives: at 1 the sides meet round the edge of the grid. The rules read what the player recorded, locks first, then notes, then walls. `loops` names a rule also read on the squares as turned, before they are locked, its breaking sides drawn in error, and the preference that switches that off. `reasons` names the ladder's techniques by the idea each rules a turning out with, for the hint's words, and each technique once: `fit`, a known side; `loop`, also a loop; `seal`, also a group sealed off; `strand`, also a square beside it left no way to turn. Each idea rules out what the ones before it do. A firing that leaves a square one way locks it, and one that leaves a side one way notes it (`turning/hint.ts`, whose step ids `steps` words).
     */
    turns?: {
      piece: string;
      wall: string;
      wraps: string;
      loops: {
        rule: string;
        kw: string;
        name: string;
      };
      reasons: {
        fit: string[];
        loop: string[];
        seal: string[];
        strand: string[];
      };
    };
    /**
     * On an answer on the edges of a king's space (`edges: king`) with `lines.takes`, a board of hubs (`engine/fill/hubs/draw.ts`, `hubs/input.ts`, upstream Spokes'): each square with a number of the clue kind `clue` (at cells, a 0 or none being a square without one) a disc with a dot toward each square it may join, the lines drawn between squares, corner to corner too. A press on a hub aims at the dot it points toward and a drag from it toward the square it goes to; the left button draws the line and the right marks the edge unused, either clearing what is there. No line is drawn across a line, nor past a hub's number. `satisfied` is the preference, on by default, that lifts a hub whose lines are all drawn.
     */
    hubs?: {
      clue: string;
      satisfied: {
        kw: string;
        name: string;
      };
    };
    /**
     * On an answer on the cells numbered along one path (`engine/fill/sequence/sequence.ts`): `number` is the clue kind at a cell that gives a square's number, a clue meaning `value(at) = v`, whose square is dealt holding it. `readings` and `places` name the ladder's techniques as the hint planner asks them (`sequence/hint.ts`): each reading the striking techniques it runs, `touch` then `reach` then `route`, and each of `places` the placing technique asked of a reading, a number's only square, the square a path ends in, the only number left beside its neighbor and the only number left. The steps the planner speaks are the description's `steps`.
     */
    sequence?: {
      number: string;
      readings: {
        touch: string[];
        reach: string[];
        route: string[];
      };
      places: {
        onlySquare: string;
        deadEnd: string;
        beside: string;
        only: string;
      };
    };
    /**
     * On an answer on the cells whose value names the square it links to (`answer.value.to`), a board of linked chains (`engine/fill/follow/follow.ts`, upstream Signpost's): each square draws the direction of the clue kind `arrow` (1 up, on clockwise to 8), a drag from a square to another links them, and the squares a chain of links runs through are numbered from a given of the clue kind `number`, or lettered where it reaches none. A number and the next are linked by the board itself where the first's value can name the second.
     */
    follow?: {
      number: string;
      arrow: string;
    };
    /**
     * On an answer on the edges whose values count lines, `1` none and `blank: 1`, a board of spans (`engine/fill/spans/spans.ts`, upstream Bridges'): each square with a number of the clue kind `clue` (at cells) an island, and between two islands in a row or column, a square at least between them, one line, whose edges all hold the one value. The count the player draws is a floor, since more lines may be to come, and they may set a limit under it, which the ladder reads as the line's candidates. A clue kind of `done` over the islands marks one done, which locks its lines at what they hold. A drag from an island toward the next in that direction draws one more line, and past the limit takes the line off; with the right button it lowers the limit a step, down to none, drawn as crosses, and then lifts it. A click on an island marks it done. The keyboard cursor walks the islands, a number typed jumps to the nearest island showing it (`a` to `f` for 10 to 15, `0` for 16), Enter and an arrow draw a line, Space marks done, Ctrl and an arrow draws in one go and Shift and an arrow limits. `satisfied` is the preference, on by default, that lifts an island whose lines are all drawn, and `possible` the one, off by default and flipped by G, that shows where a line could still go.
     */
    spans?: {
      clue: string;
      satisfied: {
        kw: string;
        name: string;
      };
      possible: {
        kw: string;
        name: string;
      };
    };
    /**
     * On a board with `trace`, the player's preference for how the board looks, by its key and name, `choices` the words for it as squares inside a grid, the default, and as their middles, dots joined by the lines a loop may take.
     */
    lattice?: {
      kw: string;
      name: string;
      /**
       * @minItems 2
       * @maxItems 2
       */
      choices: string[];
    };
    /**
     * On a board on a tiling with `noted` and `autoRuleOut`, whose `counts` kind the planner quotes, how the hint's planner reads the ladder (`engine/fill/tiling/hint.ts`): the technique that reasons in each way the planner words or notes, each saying the terms its role asks (`engine/fill/tiling/reasons.ts`) and the description's `steps` wording it; and `ahead`, the techniques a hint tries before the ladder's first. A technique in no role is said by its own `says`.
     */
    reasoning?: {
      bound?: string;
      settles?: string[];
      exit?: string;
      matching?: string;
      faceParity?: string;
      dotParity?: string;
      related?: string;
      cornerCount?: string;
      cornerAtDot?: string;
      cornerAcross?: string;
      cornerOpposite?: string;
      cornerFromPair?: string;
      pairAtFace?: string;
      pairAtDot?: string;
      pairFromCorner?: string;
      linkFace?: string;
      linkDot?: string;
      ahead?: string[];
    };
    /**
     * On a board on a tiling, the marks the player may note, by name: the mark on the angles, a set of `range(0, 2)` whose `of` counts a corner's lines, noted as at least one, at most one or exactly one; and the relation over the edges, noted as a pair alike or opposed. Notes mode, which the Marks key switches on, turns a tap to a corner and a drag from edge to edge to a pair; Enter notes the corner clockwise of the cursor's edge, and Space pins an edge and pairs it with the next. A note narrows what the ladder reads, and Check & Save marks a wrong one.
     *
     * @minItems 1
     */
    noted?: string[];
    /**
     * On a board on a tiling (`space.tiling`), the preference, on by default, that draws the edges ruled out, faint; without it they are always drawn. A red cross over one the mistake check flags is drawn either way.
     */
    ruledOut?: {
      kw: string;
      name: string;
    };
    /**
     * On a board on a tiling, the preference, off by default, that carries a pressed edge's new value along the edges that have no other way to go on, `choices` its words for off, for following the grid's shape alone and for following what the board leaves open too (ruled-out edges skipped).
     */
    autoFollow?: {
      kw: string;
      name: string;
      /**
       * @minItems 3
       * @maxItems 3
       */
      choices: string[];
    };
    /**
     * On a board on a tiling, the preference, on by default, that rules out in the same move the edges a drawn line settles by counting: the rest at a dot holding as many lines as it takes (`lines.takes`), and round a face holding as many as its clue.
     */
    autoRuleOut?: {
      kw: string;
      name: string;
      /**
       * The clue kind at a face that counts the lines round it.
       */
      counts: string;
    };
    /**
     * The clue kind at a cell drawn as a frame round its square's number, each value's frame named by what the kind says it is (`said`), every value of its `range(a, b)` said one: `square`, `tall` (higher than wide) or `wide` (Patches' shapes). The number inside is set smaller to fit, and the frame keeps inside the band a hint's outline draws round the square. A frame names its value nowhere else: the kind is drawn as no number.
     */
    frames?: string;
    /**
     * On a board probed by rows, which must state it, how a row's score is drawn past it: a hole a square of the row, a dark peg for each of the field `exact`, then a light one for each of the field `total` beyond them (Mastermind's black and white pegs).
     */
    pegs?: {
      exact: string;
      total: string;
    };
    /**
     * The status line, each `{name}` in it replaced by the board's size of that name (Palisade's `Region size: {k}`) or a `range` setting's field (`3-6`), and each `{#v}` by the number of cells holding the value `v`. It comes before the count of clues left, where the board has one.
     */
    status?: string;
    /**
     * Washes the player switches on and off, each over the cells, placed or given included, where its `when` holds of the values, `c` the cell (Rome's squares already leading to a goal, and its loops): an aid to reading the board, which neither the live errors nor the hint read. Each is a preference by `pref`'s key and name, on unless `on` is false, and paints a cell in its `paint`: `goal`, the wash of where the player is going, or `error`, the mistake's wash, each on the cell's surface; or `faded`, which leaves the surface and draws the cell's piece quieter, a piece in error keeping the error's color (upstream Slant's lines joined to the edge). Where two hold of a cell, the first listed paints it. An open cell's value reads as none there, below 1, so `value(g) > 0` asks for a placed one.
     *
     * @minItems 1
     */
    highlights?: {
      when: Formula;
      paint: "goal" | "error" | "faded";
      pref: {
        kw: string;
        name: string;
      };
      on?: boolean;
    }[];
    /**
     * The variation under which a small cross is drawn at each corner inside the grid, the cue that a rule reaches the squares diagonally beside one (upstream ABCD's no-diagonal mode).
     */
    cornerCrosses?: string;
    /**
     * On a square board whose rows and columns stand for the same things, the leading diagonal, where a row meets the same column, drawn as a stroke under each square on it, in the order the player gives the lines (upstream Group's): a guide no rule reads.
     */
    leadingDiagonal?: true;
    /**
     * On a board with a probed clue kind, the board is won by checking it (`engine/fill/check.ts`) and never by the marks alone: a button in the top left corner of the rim, offered while the marks, open squares read as `blank`, break no rule and no clue but a probed one. A wrong check shows one probed clue the marks would give otherwise, revealing it where the player had not, and the status line counts the wrong ones; a probed clue is then never a live error. Its keys are the status line's words: `ready` while the button is offered, `wrong` after a wrong check.
     */
    check?: {
      /**
       * The status line's words while the button is offered.
       */
      ready: string;
      /**
       * The status line's words after a wrong check, until the board next changes.
       */
      wrong: string;
    };
    /**
     * A value whose piece covers the number on its cell, and a preference, off by default, that shows the number there smaller; a press off the grid flips it (upstream's Singles).
     */
    covers?: {
      value: number;
      pref: {
        kw: string;
        name: string;
      };
    };
    /**
     * An arrow at the grid's edge carries the cursor to the other edge (upstream's Singles and Same Game). A planning game's is a tap's, with no `arrows`.
     */
    wrap?: true;
    /**
     * What a click does. On a board of buttons, `toggle` (the default) sets the button's value or empties a cell holding it, and `cycle` goes round empty, the button's value and the other button's, the right button the other way round. On a board of numbers, by button: the values a press outside notes goes round after empty, in order, in place of selecting the square, a cell holding a value its list does not name left as it is (upstream Magnets' left button: empty, + where pressed, − where pressed).
     */
    click?:
      | ("toggle" | "cycle")
      | {
          /**
           * @minItems 1
           */
          primary: number[];
          /**
           * @minItems 1
           */
          secondary: number[];
          /**
           * A press of `button` past the last value of its list, `value`: it empties the square, and its part's other open squares where `play.whole` plays it whole, and strikes `value` from their notes, none read as every value; the next press gives the value back. A part whose open squares hold just the other values is drawn as `glyph` across it (upstream Magnets' `?`, a magnet either way round).
           */
          strike?: {
            button: "primary" | "secondary";
            value: number;
            glyph: string;
          };
        };
    /**
     * A part of a dealt partition played whole (upstream Magnets' tile): a value placed in one of its squares writes each of its other open squares `others`, a formula of the value `d`, and emptying one empties them.
     */
    whole?: {
      part: string;
      others: Formula;
    };
    /**
     * The clue kind at a cell that gives the cell's piece and its shape (Boats' given segments): its domain fixes the cell, which is drawn as its piece, shaped as in the answer, and never as a number.
     */
    shape?: string;
    /**
     * The clue kind at a cell that the cell is dealt holding: its value is the cell's, which no edit changes. Its meaning is `value(at) = v`, alone or before an `and`; one that says more is drawn with a dot on its piece.
     */
    dealt?: string;
    /**
     * On an answer on the edges, the clue kind at a cell whose squares are drawn lifted as givens: the answer's domain reads it and fixes their sides (upstream tracks.c's clue squares).
     */
    lifted?: string;
    /**
     * The default board, one of `boards`, where it is not the first, or one of them with a deal flag on by its letter alone, as the ID writes it (Magnets' `5x6S`, clues stripped); a planning game's may name another tier of one of them (`l1dn`, where the menu offers `l1de`).
     */
    default?: string;
    /**
     * The tier the default board is dealt at, one the menu offers it at, where it is not the first (upstream's Adjacent, 5x5 Normal where the menu offers 5x5 from Easy).
     */
    defaultTier?: string;
    /**
     * The first and last tier a board of `boards` is offered at, by its `WxH`, where it is not every tier.
     */
    boardTiers?: {
      /**
       * @minItems 2
       * @maxItems 2
       */
      [k: string]: string[];
    };
    /**
     * The tiers between a board's first and last that the menu leaves out, by the board's name in `boards`: a tier whose deal takes seconds at that size where the tiers around it do not (Group's 8x8 at Hard).
     */
    boardSkips?: {
      /**
       * @minItems 1
       */
      [k: string]: string[];
    };
    /**
     * The clue kinds written as a number on their cell that are drawn plain: a number whose meaning reads no block of cells (Range's, which sees along its row and column), so it has no block to outline, never turns faint, and is not counted in the status bar.
     */
    plain?: string[];
    /**
     * A planning game's has no `tiers`, and an area's `max` is the most squares its Custom dialog takes. What the size alone cannot say of a board: bounds on its two sides together, `sum` (w + h), `area` (w × h), `shorter` and `longer`; and in `tiers`, by a tier's name, further bounds on a board of that tier. A board outside them is refused, a tier's as having no such tier.
     */
    bounds?: {
      sum?: SizeBound;
      area?: SizeBound;
      shorter?: SizeBound;
      longer?: SizeBound;
      /**
       * A planning game's bounds on a board it deals, held only where a board is dealt (the Custom dialog, a type link, New game): a game ID outside them still loads, as one upstream's generator wrote may. Its keys are `play.bounds`' own.
       */
      dealt?: {
        sum?: SizeBound;
        area?: SizeBound;
        shorter?: SizeBound;
        longer?: SizeBound;
      };
      tiers?: {
        [k: string]: {
          sum?: SizeBound;
          area?: SizeBound;
          shorter?: SizeBound;
          longer?: SizeBound;
          /**
           * Sizes, `WxH`, at which the tier has no board, either way round, though the bounds hold of them: measured, as no deal finds one (Magnets' Normal at 3x6, none in 900,000 boards, where 3x5 and 3x7 have).
           *
           * @minItems 1
           */
          none?: string[];
        };
      };
    };
    /**
     * The boards after the menu's grid, one for each modifier: a size, as `boards` writes one, `with` the variations on or a deal setting turned on, each by its name (Keen's multiplication-only), and its tier.
     */
    variants?: MenuBoard[];
    /**
     * The boards of a "More..." section after the rest, each as `variants` states one (Loopy's rarer tilings).
     */
    more?: MenuBoard[];
    /**
     * The cell mark naming a clue, which the player draws: a link between a cell and the clue's cell beside it, or, where the clue sits at a center on an answer on the edges, an arrow in the square aimed at it, by a drag from the clue to the square, an arrow dragged to another square moving it and off the board taking it away.
     */
    links?: string;
    /**
     * Needs `links` drawn as arrows: the preference that, while a drag from a square with no arrow seeks its clue, rings every clue the square may point at, the one picked thicker; on by default (Galaxies'). Without it they are always ringed. `kw` keys the saved choice and `name` is the Settings line.
     */
    rings?: {
      kw: string;
      name: string;
    };
    /**
     * Needs `links` drawn as arrows: an arrow is drawn, moved and taken away with the arrow in the square opposite about its clue, half a turn round it, so a drag that would leave either off the board or in a square round another clue draws neither (Galaxies').
     */
    mirrored?: true;
    /**
     * The techniques that read a link the board shows at a glance, by id: the hint runs them once on the drawn links before each step, so it never asks for one of those, and asks for a deeper link only where it lets a later technique fire (`engine/hint/glance.ts`). Needs `links`.
     *
     * @minItems 1
     */
    glance?: string[];
    /**
     * The techniques, by id, before which the hint asks for a deeper link where one lets a technique above them fire. It asks once more after the last technique, for any, and there for a link that lets nothing fire where no link does. Needs `glance`.
     */
    askBefore?: string[];
    /**
     * The sign drawn after the number of each clue kind at a dealt partition's part or at a corner, by kind (Keen's `+` and `×`): a part's clue is drawn at the part's first square, its number and its sign, above the notes, and a corner's on a disc where its four squares meet. A kind of one value is drawn as its sign alone (Mathrax's `=`), and a list is a word a value, from the kind's least (Mathrax's parity, `[E, O]`).
     */
    signs?: {
      [k: string]: string | string[];
    };
    /**
     * Fixed text in the margin, which is not a clue: `start`, before each row and column, a formula of `i`, the line's index along its axis from 0 (Kakurasu's weights, `i + 1`).
     */
    labels?: {
      start?: Formula;
      /**
       * `start` is a value, drawn as the board of numbers draws it (Group's headers, each line's element).
       */
      glyph?: true;
    };
    /**
     * The sizes the preset menu offers, `WxH` (or as `blocks` writes them), each followed by the sizes beyond the grid's it gives by their letters (`8x8s2`, two stars; a size it does not name is at its `min`), a planning game's with the letter of each variation it has on, smallest first, each at every tier unless `boardTiers` says otherwise; the first at the easiest tier is the default board unless `default` names another. A game born from its description (`catalog:`) states them. A planning game may state several lists, by name: the menu then calls a board its size and its list's name (`3x3 easy`), and offers the boards smallest first, those of one size in the order of their lists. A list called `(unnamed)` is named by its boards' settings, as a board of one list with no name is (`12x12, 3 colors`).
     */
    boards?:
      | BoardList
      | {
          [k: string]: BoardList;
        };
    /**
     * A fill game's names for boards of `boards`, by the board as written there: the menu calls it that in place of its params' words (Guess's `Standard`).
     */
    boardNames?: {
      [k: string]: string;
    };
    /**
     * What each mark of the hint means in this game (`Game.hint.marks`), which the help's `{{hint-marks}}` lists. A game born from its description (`catalog:`) states the roles its steps draw.
     */
    hintMarks?: {
      ring?: string;
      outline?: string;
      stripes?: string;
      strike?: string;
    };
  };
  /**
   * A game born from its description: its catalog entry (`engine/contract/catalog.ts`'s `PuzzleData`). The compiler then writes `<id>.catalog.ts` and `<id>.game.ts`, which registers `fillGame` of the compiled module, or `positionGame` of a planning game's.
   */
  catalog?: {
    name: string;
    aliases?: string[];
    description: string;
    objective: string;
    /**
     * Typed by `PuzzleData`, which the generated entry is: the typecheck refuses one that is not.
     */
    collection: string;
    /**
     * Typed by `PuzzleData`, which the generated entry is: the typecheck refuses one that is not.
     */
    family: string;
    similar?: string;
  };
  /**
   * The settings the params give, by name, in the params' order and the Custom dialog's: those written after the size, the tier, then those written after it (`after: tier`).
   */
  settings?: {
    [k: string]: Setting;
  };
  /**
   * A game's game ID, its segments in order. A planning game's (`engine/position/desc.ts`) write each layer of its position, and each relation its board deals, once, as `bits`, a `list`, `values`, a `network`, `pieces` or `paths`. A fill game's (`engine/fill/segments/`): `runs: <kind>`, the cells a clue kind sits at as upstream's run code (`_`, `a`-`y`, `z`); `numbers: <kind>`, the kind's values, the first after `before` (nothing by default) and each other after a comma, an absent clue written as nothing, in the space's order or with `order: columns` the columns first. Absent, `numbers` of every clue kind in turn, a comma between them.
   *
   * @minItems 1
   */
  id?: (
    | {
        bits: string;
        upper?: true;
        before?: string;
      }
    | {
        list: string;
        turned?: string;
        before?: string;
      }
    | {
        values: string;
        digits?: true;
        /**
         * One letter for each value from 0, none twice and none lower and upper of one letter. Not with `digits` or `least`.
         */
        letters?: string;
        /**
         * The least value a desc holds, where it is above the domain's least: a value below it is one no board starts with (Same Game's empty square, 0).
         */
        least?: number;
        /**
         * Writes a layer that is 1 on one cell (`once`) in this stream: that cell, whose value is the one at place `of` in `letters`, is written `letter` in place of that value's own letter, and reading `letter` gives that value and the layer's 1 there (Inertia's ball, `S` for the stop square `s` it stands on). The layer is written by no other segment, and needs `letters`.
         */
        mark?: {
          /**
           * A layer of 0 and 1 that is 1 once.
           */
          layer: string;
          /**
           * The other case of the letter at place `of`, so it is no letter of its own.
           */
          letter: string;
          /**
           * The value whose cell the layer marks.
           */
          of: number;
        };
        before?: string;
      }
    | {
        /**
         * The layers, each a value a cell.
         *
         * @minItems 2
         */
        table: string[];
        rows: {
          /**
           * The value of each layer of `table`, in its order.
           */
          [k: string]: number[];
        };
        /**
         * More letters, one for each next value of a layer (Sokoban's barrels named A to Z): the first letter stands for the tuple `row`, and each next letter for the same with `layer`'s value one higher.
         */
        series?: {
          letters: string;
          layer: string;
          row: number[];
        };
        before?: string;
      }
    | {
        tubes: string;
        /**
         * One letter for each color from 1, none twice.
         */
        letters: string;
        /**
         * What is written between one tube and the next.
         */
        break: string;
        before?: string;
      }
    | {
        network: string;
        before?: string;
      }
    | {
        pieces: string;
        main?: 1;
        wall?: string;
        gate?: string;
        before?: string;
      }
    | {
        paths: string;
        way: string;
        head: string;
        before?: string;
      }
    | {
        joins: string;
        before?: string;
      }
    | {
        /**
         * @minItems 3
         * @maxItems 3
         */
        circle: string[];
      }
    | {
        blank: string;
      }
    | {
        at: string;
        before?: string;
      }
    | {
        number: string;
        before?: string;
        optional?: true;
      }
    | {
        runs: string;
      }
    | {
        spans: string;
      }
    | {
        held: "places" | "bitmap" | "bytes";
        count?: string;
        before?: string;
      }
    | {
        turned: string;
        wall: string;
      }
    | {
        wallRuns: string;
        after: string;
      }
    | {
        walls: string;
      }
    | {
        borders: string;
      }
    | {
        pairs: string;
        before?: string;
      }
    | {
        repeated: string;
      }
    | {
        letterRuns: string;
        before?: string;
      }
    | {
        lists: string;
        order?: "columns";
      }
    | {
        each: string;
        letters: string;
        given: string;
      }
    | {
        cells: string;
        bracketed?: true;
        marks?: {
          [k: string]: string;
        };
      }
    | {
        dots: string;
        closed?: false;
        before?: string;
        /**
         * @minItems 2
         * @maxItems 2
         */
        cases: number[];
      }
    | {
        digits?: string;
        /**
         * By code, what it writes: a kind, its number following the code (Mathrax's `A`, a sum); a kind and one of its values, the code whole (`parity 0`, Light Up's `B` as `wall 0`); or that and a kind whose digit may follow it on its element (Sticks' `B` as `block 0, joins`), a whole number with `apart`, and where a value follows the kind, the value it holds where no number does, which is then never written (Patches' `S` as `shape 1, number 0`: `S` a square `?`, `S3` a square 3, and `S_3` a square `?` and then a 3). A code may write a value of `digits`' own kind whole (Patches' `A` as `number 0`). Where a square holds `digits`' own number, a code that writes it too is written (Patches' `S3`), and else the number alone, the square's other clues following from it (Light Up's numbered wall). The longest code that matches is read. A code that is a number stands whole for a kind in place of one of `digits`' own, past its largest (Bricks' `7`, `hole 0`).
         */
        codes?: {
          [k: string]: string;
        };
        /**
         * The last run is left off, but for its whole 26s, and the stream comes last (upstream Boats').
         */
        lastRun?: false;
        /**
         * `digits`' number counted from 0, each written one less than it is (upstream Map's colors).
         */
        from?: 0;
        apart?: string;
        /**
         * A one-valued kind written as runs of 1 to 26 elements side by side, `A` to `Z`, where a run of letters in lower case is of elements with no clue (upstream ascent.c's walls).
         */
        capitals?: string;
        /**
         * The clue kind a number is where it is written on a square of the outline's rim, on a board that has one; that square holds `capitals`' kind, the outline's off one, too (upstream ascent.c's arrows round the board). With `digits`, `apart` and `capitals`.
         */
        rim?: string;
        /**
         * Written before the segment, and the segment only where a clue of its kinds is dealt (Towers' `,` before its givens), unless `always`.
         */
        before?: string;
        /**
         * With `before`, the segment is written where no clue of its kinds is dealt too, as its runs of blanks (Seismic's `,zj`, Mathrax's `,`).
         */
        always?: true;
        /**
         * Written after the segment, wherever the segment is written (Salad's `,` after its border letters, on a board that deals them).
         */
        after?: string;
        /**
         * `digits`' number written as the board draws it, one character (`engine/fill/glyphs.ts`): a numeral or by the ruleset a letter, the empty square `X` (Salad's). The kind is `given`, or a clue with `glyph`.
         */
        glyphs?: true;
        /**
         * `digits`' number written as one character of the desc alphabet, 0 to 9 then A to Z, its values within 0 to 35; the lowercase letters are the runs (upstream tracks.c's sides of a square).
         */
        alphabet?: true;
        sides?: SlotSides;
      }
    | {
        numbers: string;
        before?: string;
        /**
         * What stands between two elements, where not a comma (Towers' `/`).
         */
        between?: string;
        order?: "columns";
        sides?: SlotSides;
        /**
         * What an element without a clue is written as, where not nothing (Boats' `-`).
         */
        hidden?: string;
        /**
         * A comma after every element, the last too, rather than between two (Boats').
         */
        closed?: true;
        /**
         * Each value one character of the desc alphabet, 0 to 9, a to z, A to Z, and an absent one `hidden`, which it needs; a run's characters side by side, a kind at lines a run an axis and any other one run, the runs between commas (or `between`), or with `closed` a comma after each (upstream Magnets').
         */
        alphabet?: true;
        /**
         * A kind one a value is written a value at a time, each value's runs in turn, rather than each element's values in turn (upstream Magnets' + counts, then its −).
         */
        byValue?: true;
        /**
         * On a kind at lines, `sign` before a line's number puts a clue of `kind`, a cell's, at the square at one end of that line, valued the direction off the board there, as `step` numbers them: `columns` for a column (1 up, 2 down) and `rows` for a row (3 left, 4 right). The segment writes both kinds (upstream tracks.c's two exits).
         */
        ends?: {
          sign: string;
          kind: string;
          columns: 1 | 2;
          rows: 3 | 4;
        };
      }
    | {
        records: string;
        sides: string;
        /**
         * What a cell with no clue of `records` is written as, where not 0 (Subsets' `_`).
         */
        hidden?: string;
        /**
         * Each number written counted from 0, one less than its value (Subsets' sets, the empty set, value 1, written 0); it needs `hidden`.
         */
        from?: 0;
        /**
         * A comma between two records rather than after each (upstream's Subsets).
         */
        closed?: false;
      }
    | {
        blocks: string;
        before?: string;
        after?: string;
        counts?: false;
      }
    | {
        parts: string;
        before?: string;
        codes: {
          [k: string]: string;
        };
      }
  )[];
  /**
   * A fill game's params write the grid's width and height each after a letter, in this order (Black Box's `w8h8`), in place of `WxH`. A preset board is still written `WxH`.
   *
   * @minItems 2
   * @maxItems 2
   */
  sizeLetters?: string[];
  /**
   * A fill game's params fields are read in any order, one given again as its last (Guess's `c6p4g10Bm`): on a board of one row, whose width a number setting `w` writes by its letter.
   */
  anyOrder?: true;
  /**
   * A fill game's letter for each tier in its params' `d<letter>`, in the tiers' order; absent, each tier's initial, lowercased.
   */
  tierLetters?: string;
  /**
   * A bare letter older game IDs write before the tier for a tier (Light Up's `r`, the recursive solver): read, and never written.
   */
  tierFlag?: {
    letter: string;
    tier: string;
  };
  /**
   * The tier a params string naming none is read as, where it is not the default board's (Pearl reads a `d`-less ID as Easy, as upstream does, and opens on Normal).
   */
  unnamedTier?: string;
  /**
   * Bare letters older game IDs write for a setting this game has no field for, each after the size and the settings written with it, or after the tier (Adjacent's `a` after the size, from when upstream dealt it as a mode of Unequal; Rectangles' after its `e`): read, changing nothing, and never written. A letter followed by `#` was written with a number after it, which is read and dropped with it (Mines' `X#` and `Y#`, the first square).
   */
  unusedLetters?: {
    [k: string]: "size" | "tier";
  };
  /**
   * Retired tier letters older game IDs write after `d`, each read as the tier it names and never written (Bricks' `t`, upstream's Tricky, which dealt only Normal boards).
   */
  tierAliases?: {
    [k: string]: string;
  };
  /**
   * What the generator chooses, in words; `sample` where the deal samples an answer and derives the clues from each kind's `means`, and `hide` where it then hides a kind's clues. A planning game's (`engine/position/deal.ts`) is its `relations`, and its `scramble`, its `shuffle` (of a `network`, where it grows one), its `arrange`, its `carve`, its `lay`, its `starts`, its `graph` or its `random`, with a `limit` beside it.
   */
  deal?: {
    /**
     * A planning game's: how the deal makes each relation of `space.relations`, by its name: from one source, or `by` a ruleset setting, from the source under each choice's name. A source reads the grid's geometry alone: no layer, dealt relation, table or size beyond the grid's.
     */
    relations?: {
      [k: string]:
        | RelationSource
        | {
            by: string;
            from: {
              [k: string]: RelationSource;
            };
          };
    };
    /**
     * A planning game's start, by the name of its one move: from the finished board, read off `finish` as a planner reads it, each move legal there is played with these odds, in the order the rules list them, where it is still legal; dealt again while the board is finished. Where moves commute and undo themselves, odds of a half make each board they reach as likely as any other.
     */
    scramble?: {
      [k: string]: number;
    };
    /**
     * A planning game's start, where its `freedom` is `permute` and its layers are its pieces and, where one `turns` them, that one: as many random moves from the finished board, read off `finish` as a planner reads it, as the number setting `times` says. The status bar gives that number as the target. `only` is by a move's name a formula of its binders, and the ones it holds of are played; a move it does not name is played whatever its binders. A move is not played where the one that undoes it has been, or where fewer moves the other way would do the same, unless a move since has changed a cell it changes; where that leaves no move, any is played. Moves that do the same are one. Dealt again while the board is finished; after 100 finished starts its moves may take each other back, since a board with few moves may have no other start. Where `times` is 0, the start is the `arrange` beside it, or as many moves as `unset` says, or at random one more, so that moves that are odd permutations can deal every arrangement they reach. `unset` is a number that reads the grid's geometry and the sizes alone. One of the two is stated where it may be 0, and neither elsewhere.
     */
    shuffle?: {
      times: string;
      unset?: Formula;
      only?: {
        [k: string]: Formula;
      };
    };
    /**
     * The finished board a planning game's `shuffle` starts from, in place of one read off `finish`: a spanning tree of the `network`, grown at random from its source with no cell of four arms, which the deal keeps as its solution. The sides it leaves bare are where a barrier may stand, and `barriers`, a `decimal` setting from 0 to 1, is the share of them where one does. The deal throws where the rules do not call the tree finished. Each time the shuffle leaves it finished, another is grown.
     */
    network?: {
      barriers: string;
    };
    carve?: Carve;
    /**
     * A planning game's start, of the ID's paths (`engine/position/path-deal.ts`), which a press takes off by their heads. Paths of 2 to `longest` cells are laid at random until no other fits, none on its own way out, and none that would have paths wait on each other in a circle: a path waits on each one on its way out. `out` is the definition of the way out, of a head and a cell of it. Of the position it reads the way that head points, and nothing else. The deal throws where the rules cannot empty the board it laid. Every other layer is `blank` in the `id`.
     */
    lay?: {
      out: string;
      longest: number;
    };
    /**
     * A planning game's start by its ruleset: `by` is the choice that gives a size, and `from` is the start of each of its choices, by its name.
     */
    starts?: {
      by: string;
      from: {
        [k: string]:
          | {
              carve: Carve;
            }
          | {
              scatter: Scatter;
            };
      };
    };
    /**
     * A planning game's start: each cell of this layer, which the ID writes as free values (`id` `values`), a value of its domain at random, in reading order, each as likely as any other, and every other layer 0. Dealt again while the board is finished. With `limit`, the board is finished with no limit while it is dealt.
     */
    random?: string;
    /**
     * A planning game's start: each cell of this layer, which the ID writes as free values (`id` `values`) and whose values from 1 are colors, a board built backward from the empty one by upstream samegame.c's `gen_grid` (`engine/position/backward-deal.ts`): blobs of two squares dropped in one at a time, each where removing it, with what is above falling and the columns closing, gives back the board before. Every other layer is 0. The engine's falling removal of a group undoes it, so the formula of a move is read nowhere, and each board is cleared by the line it was built by. Any game of groups that fall: Same Game.
     */
    backward?: string;
    /**
     * A planning game's start for the hint's `pushes` planner (`engine/position/unplay.ts`), dealt by playing its pushes backward as upstream sokoban.c's `sokoban_generate` does: a ring of wall round untouched rock and the token on one square of it, then each round one pull at random of a piece drawn one square toward the token, a piece invented on a goal where rock is pulled, the token's route to it carved through as little rock as it can, and the rock no round touched wall. `move` is the planner's move. A level is unplayed again until the planner's search finishes it within `budget` positions, up to a number of tries that grows with the board's area, the last kept as it is. The planner's layers are made (the ground its first wall value or 0, the goals, the pieces and the token); every other layer must be `carried`, and is 0. Any game where a token pushes pieces onto goals: Sokoban.
     */
    unplay?: {
      move: string;
      budget: number;
    };
    /**
     * A planning game's start of balls in tubes (`engine/position/tubes-deal.ts`): this layer, which the ID writes as `tubes` and is the position's only one, has each color from 1 to its most as many balls as a tube is high, shuffled into the first tubes (the columns) from the bottom up, the other tubes empty. Dealt again while a tube holds one color. Any game of balls or discs sorted into columns.
     */
    tubes?: string;
    /**
     * A planning game's start by its ruleset, of a board of pieces on cells that jump (`engine/position/shapes-deal.ts`): `by` is the choice that gives a size, and `from` is the board of each of its choices, by its name. `layer` is the one the ID writes as free values, a cell each `piece`, `hole` where a piece is missing and `off` where there is no square; no other layer is made. A board is either its `squares`, a formula of the cells that hold a piece, off the rest, with a `holes` list of classes, a formula each of the cells a hole may be at (one class is picked at random and then a cell of it; where there is one of either, no draw is made), or grown: `reverse` names a move that carries a piece from a cell over a cell to a cell (the carry's source, the one fixed and its target), which is played backward from the `seed` cells' pieces, each time one of the cheapest, the dearest, adding two squares, only in the first half of as many moves as there are cells (upstream pegs.c's `pegs_generate`); `spans` deals it again until the board touches all four edges. Any game of pieces that jump on a board of squares: peg solitaire, Hi-Q, Halma's endgames.
     */
    shapes?: {
      by: string;
      layer: string;
      piece: number;
      hole: number;
      off: number;
      from: {
        [k: string]:
          | {
              squares: Formula;
              /**
               * @minItems 1
               */
              holes: Formula[];
            }
          | {
              reverse: string;
              seed: Formula;
              spans?: boolean;
            };
      };
    };
    /**
     * Beside `random`: the size `size`, which the ID writes (`id` `number`), is the count of moves of the hint's `looks` planner's line from the start, played with no limit, plus the number setting `extra`, which only the deal reads. A start the line does not finish is dealt again. Any game whose limit is the planner's count and a leniency: Flood.
     */
    limit?: {
      size: string;
      extra: string;
    };
    /**
     * A planning game's start of numbers dealt from decks onto a list board (`engine/position/cards-deal.ts`): each deck in order gives `count` cards, a number setting only the deal reads, or where it names none the places the others leave, drawn without replacement from its `values`, each `copies` times; the cards fill `layer`, which the ID writes as free values, in the decks' order; a `layer` of `integers` is held exactly, and its ID's values read from the least card to the most. Every other layer is `blank` in the ID and starts at 0. The compiler holds the decks to fill every board the settings allow: at most one names no count, and each holds as many cards as it may be asked for. Any game of numbers dealt as cards: Countdown's numbers round.
     */
    cards?: {
      layer: string;
      /**
       * @minItems 1
       */
      decks: {
        /**
         * @minItems 1
         */
        values: number[];
        copies?: number;
        count?: string;
      }[];
    };
    /**
     * A planning game's start of points and lines (`engine/position/graph-deal.ts`), on a list board drawn as `points`: the dealt relation `relation`, a planar graph of the points scattered on their square, each joined to at most `degree` others (upstream untangle.c's `new_game_desc`). The points are numbered at random round the circle the `id` lays them on until two lines cross, so no board is dealt finished, and the scattered places are the deal's answer. The `id` writes the relation as `joins` and lays every layer as a `circle`.
     */
    graph?: {
      relation: string;
      degree: number;
    };
    /**
     * Beside `cards`: the size `size`, which the ID writes (`id` `number`), dealt from what the hint's `folds` planner measures of the cards: one value at random, from the least to the most of `within`, of those it makes in exactly `fewest` moves, one count a tier, easiest first. Cards that make none are dealt again. A tier is then that count: a board is solved at a tier where the planner makes its size within the tier's count. Any game whose target is made from what is dealt: Countdown's numbers round.
     */
    aim?: {
      size: string;
      /**
       * @minItems 2
       * @maxItems 2
       */
      within: number[];
      /**
       * @minItems 1
       */
      fewest: number[];
    };
    /**
     * The tables a regular solid's rolls over the tiling its faces tile are (`engine/position/rolls.ts`, upstream cube.c's), read off the solid's geometry for each board the params name, never written in the ID, on a board of `space.tiles` with `space.faces`.
     */
    rolls?: {
      /**
       * A table `of: [cell, num], to: cell`: the tile the solid on a tile lands on, rolled across its side to the left (0), right (1), up (2) or down (3), a triangle's sloping side read as left or right; none off the tiling.
       */
      lands: string;
      /**
       * A table `of: [cell, num, face], to: face`: after that roll, the face whose paint each face's place carries, the solid sitting on every tile in one pose.
       */
      carries: string;
      /**
       * A table `of: [], to: face`: the face resting on the tiling.
       */
      down: string;
    };
    /**
     * A planning game's start (`engine/position/sprinkle.ts`): on `layer`, as many cells as each formula in `counts`, by the value it names, shuffled over the board, the rest 0; the layer `once.layer`, which is 1 once, set down on one of the cells the view `once.on` holds of; then, with `fill` and `keep`, `fill.count` of the cells that still hold 0 and that the view `fill.where` holds of, given `fill.value`. A board is dealt again unless there are that many such cells, and none of the board is more than `keep.near` steps, to any of the eight neighbors, from one; for every `keep.patience` boards dealt again, `keep.near` is one more. The two layers are the whole position, and the formulas read the sizes alone. Upstream inertia.c's `gengrid` deals so, and cube.c's `new_game_desc` with `spread`.
     */
    sprinkle?: {
      layer: string;
      /**
       * On a board of `space.tiles`, each count is spread evenly over the classes of tile the solid's faces rest on (the tetrahedron's four, the octahedron's two, one for the others), each class's share shuffled over its own tiles. States `room`.
       */
      spread?: "classes";
      /**
       * The deal's room, which the params refuse a board short of, naming what it is too small to place, as they refuse the tiling's bounds.
       */
      room?: {
        /**
         * What a board with too few cells, or too few of a class, for the counts is too small to place, said as `The grid is too small to place <counts>.`
         */
        counts: string;
        /**
         * What a board with no cell left over for `once.layer` is too small to place, said as `The grid is too small to place <once>.`
         */
        once: string;
        /**
         * What the Custom form says of the room, a sentence after the tiling's second side's bounds.
         */
        doc: string;
      };
      counts: {
        [k: string]: Formula;
      };
      once: {
        layer: string;
        /**
         * A view of a cell.
         */
        on: string;
      };
      fill?: {
        value: number;
        count: Formula;
        /**
         * A view of a cell.
         */
        where: string;
      };
      keep?: {
        near: number;
        patience: number;
      };
    };
    /**
     * A planning game's start: the values of `layer`, its one layer, an arrangement of as many as the cells, from 0 or from 1, in a random order, each as likely as any other. Where the dead-end claim `mend` holds, two random cells `c` that `swap` holds of exchange their values, which must leave the claim false: the deal throws where it does not. Dealt again while the board is finished. A claim that misses a board no moves finish lets it be dealt.
     */
    arrange?: {
      layer: string;
      mend: string;
      swap: Formula;
    };
    /**
     * What no deal deals, which only a game ID carries: a clue kind, several, or by kind `all` of it or the values of a kind at cells or centers it never derives. A whole kind: Pattern's given squares, which only upstream's pictures hold. A value: one that holds wherever a more telling one does (Boats' segment of unknown shape), or one only upstream's hand-made boards hold (Galaxies' black dot).
     */
    never?:
      | string
      | string[]
      | {
          [k: string]: "all" | number[];
        };
    /**
     * A clue kind at every cell dealt as a Latin square's numbers, never derived from the answer; each cell holding the value `under` is then numbered again to repeat a number of its row or column, one single in both where there is one (upstream's singles.c `best_black_col`). With no `hide`.
     */
    latin?: {
      kind: string;
      under: number;
    };
    /**
     * A clue kind at every cell, never derived from the answer, which each part of the answer's walls (`sample.walls`, parts of one size) holds a set of values of that no other part holds, every set from the kind's least to its most held by one: a domino of each pair of numbers. Two parts then exchange their sets, or one turns its own, until the ladder finishes the board at the tier, the draw refused after 100 exchanges that leave no fewer edges undecided (`engine/fill/deal/every-set.ts`). A search tier deals such a board and exchanges its sets while the search still proves one answer. With no `hide` (Dominosa's numbers).
     */
    everySet?: string;
    /**
     * A clue kind at every cell, never derived from the answer, which each part of the answer's walls (`sample.walls`) holds each value of once, from the kind's least, in a random order; two clues inside a part are then swapped until the lowest tier finishes the board, unread ones first, the draw refused after 100 swaps that leave no fewer edges undecided (`engine/fill/deal/once-each.ts`). A search tier deals such a board and swaps its clues inside a part while the search still proves one answer. With no `hide` (Separate's letters).
     */
    onceEach?: string;
    /**
     * A board drawn again where the techniques `by` alone, the rest of the ladder off but what runs on placing, place every square of the answer holding the value `places`, a formula of the sizes: one that never asks for the rest of the ladder (upstream salad.c's Number Ball boards whose empty squares all fall with no number placed).
     */
    refuse?: {
      /**
       * @minItems 1
       */
      by: string[];
      places: Formula;
    };
    /**
     * A board drawn again unless this holds of its clues and sizes as its answer derives them, before any is hidden: one formula, or one by tier, each tier named (upstream undead.c's boards of more than one kind of monster).
     */
    keep?: ByTier;
    /**
     * A clue kind at a cell of which two side by side with the same value are both taken off, in reading order: the board's answer is then the one the ladder finds, not the sample. With no `hide`.
     */
    unpair?: string;
    /**
     * Under a variation or a ruleset, the clues of one hidden kind are moved off their squares onto others, as a kind of their own, by a matching random among those that move the most (`engine/fill/deal/move-out.ts`), and that board's deal hides none: it is kept where its tier finishes it, else matched again. A clue the kind's `keep` keeps, and one with nowhere to go, stays. A square moved onto keeps its off clue (upstream ascent.c's numbers moved out to arrows).
     */
    move?: {
      /**
       * The clue kind at a cell that is moved, one `hide` names.
       */
      from: string;
      /**
       * The clue kind at a cell it becomes, keeping its value.
       */
      to: string;
      /**
       * The set of squares the clue at `at` may be moved onto.
       */
      onto: Formula;
      /**
       * The variation or ruleset under which clues are moved.
       */
      when: string;
    };
    /**
     * The clue kinds the deal hides from the answer's, in one random order, a tier at a time from the lowest the board's rulesets take: the clues the finishing ladder never read go first, then each other, in a random order, is taken off while the board still finishes at the tier. One kind, a list of them, or by kind how it is hidden, each kind in the deal's order.
     */
    hide?:
      | string
      | string[]
      | {
          [k: string]: null | {
            /**
             * Its clues are each tried, at each tier, before those of a kind without, each side in one random order (upstream towers.c's and mathrax.c's givens, then their clues).
             */
            first?: true;
            /**
             * A number, a formula of `at` read on the clues as dealt: a clue with a higher one is hidden first, so the board keeps those with the lowest; alike, in a random order, and within each side of `first` (Adjacent's givens, those with fewest bars beside them kept, as upstream unequal.c's `gg_best_clue` adds a given where its cell has fewest clues). One formula, or one by the tier of the board asked for, each tier named, where the order is a tier's own (upstream slant.c takes the numbers that give most away first above Easy, and in a random order at Easy).
             */
            by?: ByTier;
            /**
             * A set of squares, a formula of `at` read on the clues as dealt, the same set from each of its squares: before any clue of the kind is tried by itself, each such set's clues are tried together, in the order of their first clue (upstream filling.c's `minimize_clue_set` takes a whole region of numbers off first, which leaves a region with none). With no shortest run.
             */
            together?: Formula;
            /**
             * Added rather than hidden: the board starts with only the clues `keep` keeps, and clues are added in a random order while each takes the ladder further, until it finishes the board at the tier and not below, then each added one is taken off where it still does (upstream tracks.c's `add_clues`). Where the kind is `play.lifted`, no square without its clue shows two lines from the squares beside it. The one hidden kind, at cells, saying nothing but its `keep`, on a board of no search tier.
             */
            added?: true;
            /**
             * A truth, a formula of `at` read on the clues as dealt: a clue where it holds is never hidden (Group's givens on the identity's row and column, where the identity is shown).
             */
            keep?: Formula;
            /**
             * The tier from which the deal hides it: a board below that tier shows every clue of the kind (Towers' clues at Easy).
             */
            from?: string;
            /**
             * A flag of the settings under which alone it is hidden, where a board with the flag on that hides none of it is drawn again (Boats' `S`, Remove numbers); or a ruleset or a variation, on whose boards alone it is hidden (Patches' sizes and shapes).
             */
            when?: string;
            /**
             * A clue of it hidden is turned to this value of its kind's, rather than taken off, which the deal then never derives (Patches' size turned to 0, its `?`). A kind of clues at cells, its clues each still there.
             */
            to?: number;
            /**
             * Another hidden kind at the same places whose clue goes first: this kind's clue at a place is tried straight after that one's goes, and kept while that one is shown, so a clue is weakened before it is taken off (Salad's number given to the bare ball that says only its square is not empty, then the ball, as upstream salad.c's).
             */
            after?: string;
            /**
             * Its last clue of a value is never hidden: a clue goes only while another of its value stays shown, as the board stands, so every value the answer gives it keeps a clue (upstream map.c's colors, a region of each left for the player to drag from).
             */
            last?: true;
            /**
             * A board on which the deal hides every clue of it: one below the tier `below`, with the variation `with` on or of the ruleset `with`, and within the size bounds given beside them, as `play.bounds` states them, each where given. The answer is drawn again until the board finishes without the kind (upstream towers.c's Easy boards up to 5x5, which show no given; solo.c's Killer boards, which show none; salad.c's Letters boards below 8x8, which show none).
             */
            whole?: {
              below?: string;
              with?: string;
              sum?: SizeBound;
              area?: SizeBound;
              shorter?: SizeBound;
              longer?: SizeBound;
            };
          };
        };
    /**
     * By clue kind at cells, a formula of `at` giving the cells it is the one clue of: the deal shows one in each such group, at a random member, valued as its meaning holds with it the only clue of its kind (Sticks' number, one on each line). Its meaning may then read its own kind's clues.
     */
    oneIn?: {
      [k: string]: Formula;
    };
    /**
     * By clue kind at cells, a kind of `oneIn`'s: the deal shows a clue of it on each square that kind's clues are on, valued as its meaning holds there, and a search tier's mend moves it with that kind's clue (Patches' shape, beside each number). A size's ruleset may deal it on its boards alone (`deals`).
     */
    beside?: {
      [k: string]: string;
    };
    /**
     * By clue kind at the board with one field at cells, a kind the ID does not write: its records are read off each board as it loads, one for every trail of squares side by side, none twice, whose `letters` spell a word of the common list (`engine/generate/word-list`) as long as one of `lengths`. The field holds each square's place along the trail, from 1, and 0 off it.
     */
    spelled?: {
      [k: string]: {
        /**
         * The clue kind at cells holding a square's letter, 1 for a to 26 for z, and none on a dark square.
         */
        letters: string;
        /**
         * The clue kind at the board whose field `len` holds the lengths.
         */
        lengths: string;
      };
    };
    /**
     * By clue kind at the board, its records read off the sampled answer: one for each binding of `for`, each field a formula of the binding, a list field the ordered cells whose values it lists (Crossing's numbers, each a run's digits). The records are sorted, field by field, a list shorter first and then member by member, so their order says nothing of where each is read. The binding may read the kinds dealt before it.
     */
    records?: {
      [k: string]: {
        for: Binders;
        [k: string]: Formula | Binders;
      };
    };
    /**
     * A dealt partition divided at random, apart from the answer, or a list of them divided in turn. With `pairs` and `most`, into small parts (upstream keen.c): each square in a random order joined, at odds `pairs`, to its first neighbor in that order still alone; then each square left alone joined to its first neighboring part of fewer than `most` squares, the draw thrown away where one is left alone still. With `sizes`, one part at a time grown to a size drawn from a list (`engine/generate/divide.ts`'s `growToSize`), a part with no room left ending short: the first list, or with `by` a size the params give, one list a value of it from its least. With `equal`, the board tiled by connected parts of that many squares each (upstream divvy.c, Solo's jigsaw blocks): a number, a size the params give, or `w`, the board's width. With `dominoes`, the board tiled by pairs of neighboring squares at random, one square left alone where its area is odd (upstream laydomino.c).
     */
    divide?: Divide | Divide[];
    /**
     * One clue a place of `kinds`, dealt from those the answer derives there. With `pick: first`, kinds at one place, each element keeping the first in `kinds`' order that the answer makes there, of those on (upstream mathrax.c's cascade). Else, `pick: turn`, kinds at a dealt partition's parts, the kinds in turn, in `kinds`' order and over and over, each to the first part in a random order that holds none yet and where its clue is not poor, or else where it is; until a round deals none (upstream keen.c's even mix). `poor` and `never` are formulas of the part `at` and the clue's value `v`; a poor clue may be poor only from a tier (`from`), and a clue `never` refuses is not dealt.
     */
    oneKind?: {
      /**
       * @minItems 1
       */
      kinds: string[];
      pick?: "turn" | "first";
      poor?: {
        [k: string]:
          | Formula
          | {
              when: Formula;
              from: string;
            };
      };
      never?: {
        [k: string]: Formula;
      };
      /**
       * Some of `kinds` dealt alone where the flag `when` of the settings is on (Keen's multiplication only).
       */
      alone?: {
        when: string;
        /**
         * @minItems 1
         */
        kinds: string[];
      };
    };
    /**
     * A dealt partition grown round the sampled answer: a part round each cell of the sample's value, joined until each holds `holds` of them; one of the answer's pieces of `holds` cells in `closed.oneIn[tier]` dealt as a part of its own, at most one part in `closed.atMostOneIn`, and none without `closed`; no other part under `smallest` cells; then the parts mended until the ladder finishes the board at the tier and not at the tier below. `holds`, `smallest` and `parts` are each a number or a formula of the board's sizes.
     */
    grow?: {
      partition: string;
      holds: CountOrFormula;
      smallest: CountOrFormula;
      /**
       * How many parts a board has, where the rules fix it: a desc with another count is refused.
       */
      parts?: CountOrFormula;
      closed?: {
        oneIn: number[];
        atMostOneIn: number;
      };
    };
    /**
     * A dealt partition merged on the sampled answer: each cell a part of its own while the answer is drawn, then each two neighboring parts, the pairs of neighboring cells in a random order, joined wherever the answer, its clues derived on the joined partition, still keeps every rule (upstream rome.c's `generate_regions`). What is left is a partition no two of whose neighboring parts can join.
     */
    merge?: {
      partition: string;
    };
    /**
     * A draw is hidden from where the asked tier finishes it with every clue, and not only where the lowest tier does: for a puzzle whose full boards the lowest tier seldom finishes, which would otherwise be drawn again and again (Pearl's: one in a hundred).
     */
    hideFrom?: "askedTier";
    /**
     * A search tier's deal strips every draw from every clue, and not from a board of the lowest tier but one draw in eight: quicker where the lowest tier's boards leave the search little to strip (Sticks').
     */
    stripFrom?: "everyClue";
    /**
     * The boards a fill game's deal has none of at a tier, by measure and not by rule, so a full ID asking one is refused at once as having no such tier (Bridges' three islands above Easy). Each entry holds of the sizes and the settings' numbers.
     */
    unreached?: {
      /**
       * @minItems 1
       */
      tiers: string[];
      /**
       * A truth of the sizes and of the deal's number settings and flags (1 on, 0 off), by their names.
       */
      when: Formula;
      /**
       * A variation that must be on for it to hold.
       */
      with?: string;
      /**
       * A variation that must be off for it to hold.
       */
      without?: string;
      /**
       * What the refusal says has no board of the tier: `puzzle of 3 islands` reads "No puzzle of 3 islands is Normal." Left out, the board's size and ruleset say it ("No 2x3 Orthogonal puzzle is Hard.").
       */
      of?: string;
    }[];
    /**
     * The clues `hide` leaves keep a symmetry: a symmetry by its name, or a deal option whose choices name them. A clue a square of whose orbit has none goes first, and each other with the clues of its orbit still shown.
     */
    symmetric?: string;
    /**
     * The flag of the settings under which the hide tries every clue, and as many as the board's shorter side where it is off, which deals a large board sooner.
     */
    thorough?: string;
    sample?:
      | {
          thinned: {
            value: number;
          };
          rest: number;
        }
      | {
          build:
            | true
            | {
                value: number;
                /**
                 * The cells taken in turn, and not at random: the rows from the bottom, each from the left (Bricks' wall, laid on what is below it).
                 */
                order?: "upward";
                /**
                 * The chance a cell that may still hold `value` takes it; otherwise it takes another value it may hold, and every cell is decided in turn.
                 */
                share?: number;
                /**
                 * The least share of the cells no clue fixes that the answer gives `value`: a sample short of it is drawn again.
                 */
                least?: number;
                /**
                 * How many cells, the first in the build's order, take `value`, a formula of the sizes; the rest take any value, or by `prefer` (upstream Magnets' neutral squares, a tenth of the board and no more than 5). A first cell that may not hold `value` draws the answer again.
                 */
                count?: Formula;
                /**
                 * With `count`, the values a later cell takes in order of preference: the first it may still hold (upstream Magnets' +, then −, then neutral).
                 *
                 * @minItems 1
                 */
                prefer?: number[];
              };
          /**
           * Where a placement leaves a cell no value, the build gives it `value`, which its domain need not hold there, and goes on: no more than `most` cells, a number or a formula of the board's sizes, or the draw is thrown away (upstream rome.c's goals, laid where no arrow fits).
           */
          fallback?: {
            value: number;
            most: CountOrFormula;
          };
          first?: FirstCells;
          /**
           * Before the build, each sightline through the cells of the kind `through` that a clue of the kind `ends` sees from both of its slots, the fewest squares first: its undecided cells given, at random, a filling whose two clues no other filling of them derives, until no more than `open` cells are undecided, a formula of the sizes and of `n`, the cells the first cells leave undecided, or one a tier by name (upstream undead.c's `get_unique` and its `filling`). The build decides the rest.
           */
          sightlines?: {
            through: string;
            ends: string;
            open: ByTier;
          };
        }
      | {
          picture: {
            value: number;
            rest: number;
          };
        }
      | {
          latin: true;
        }
      | {
          word: "answers";
        }
      | {
          uniform: true;
          first?: FirstCells;
        }
      | {
          once: true;
        }
      | {
          group: {
            tables: {
              /**
               * @minItems 1
               *
               * This interface was referenced by `undefined`'s JSON-Schema definition
               * via the `patternProperty` "^[1-9][0-9]*$".
               */
              [k: string]: string[][];
            };
            hidden?: string;
          };
        }
      | {
          walls: Division;
          mend?: true;
        }
      | {
          areas: true;
        }
      | {
          search: true;
        }
      | {
          pieces: {
            value: number;
            rest: number;
          };
        }
      | {
          dominoes: {
            value: number;
          };
          rest: number;
        }
      | {
          loop: {
            value: number;
            toward?: {
              [k: string]: number | number[];
            };
          };
          rest: number;
        }
      | {
          words: {
            forth: number;
            back: number;
            letters: string;
            lengths: string;
            count: string;
            /**
             * @minItems 2
             * @maxItems 2
             */
            cover: number[];
          };
          rest: number;
        }
      | {
          spans: {
            number: string;
            islands: string;
            expansion: string;
            unlooped?: string;
          };
          rest: number;
        }
      | {
          tour: {
            step: Binders;
          };
        }
      | {
          trail: {
            corners?: string;
          };
        }
      | {
          turned: {
            walls: string;
            quick: string[];
          };
        }
      | {
          walk: {
            value: number;
            ends: string;
            spread?: string;
          };
          rest: number;
        }
      | {
          paths: {
            value: number;
            number: string;
            single?: {
              on: string;
              walls?: {
                kind: string;
                every: number;
              };
            };
          };
          rest: number;
        }
      | {
          pinned: {
            value: number;
            from: string;
            to: string;
          };
          rest: number;
        }
      | {
          lines: {
            value: number;
            count: number | string;
            apart: "adj4" | "adj8";
          };
          rest: number;
        }
      | {
          scatter: {
            value: number;
            share: number;
            apart?: "adj4" | "adj8";
            /**
             * Each cell takes the value at `share`'s chance, so how many do varies from answer to answer; with no `apart` and no `partner`.
             */
            each?: true;
            /**
             * The share is of the cells tried, in a random order, each taken where it may be: how many are taken varies, and a draw never fails for want of room.
             */
            tried?: true;
            /**
             * A cell is taken only where the cells not taken stay one group, side by side.
             */
            joinedRest?: true;
          };
          partner?: {
            value: number;
            along: "adj4" | "adj8";
          };
          rest: number;
          /**
           * Where a rule breaks at a cell of the sample, its clues derived from it, the first such cell takes the other of `scatter`'s value and `rest`, until none breaks (upstream's clusters.c). With `each`.
           */
          mend?: true;
          /**
           * Each draw after one the deal refused keeps the cells the ladder decided on it and samples the rest, one draw in a hundred sampling every cell; a board the tier below finishes has one cell turned to the other value. A hill climb toward a board of the tier (upstream's clusters.c). With `each`, and no `hide`.
           */
          climb?: true;
          /**
           * A value dealt first, the scatter of `each` drawing every other cell (Sticks' blocks).
           */
          first?: FirstCells;
          /**
           * Draw again an answer with a row or column holding nothing but `rest`: such a line's clue gives it away, and it reads as an empty strip of the board (upstream's Tents).
           */
          noBareLine?: boolean;
        };
  } & {
    [k: string]:
      | string
      | {
          [k: string]:
            | RelationSource
            | {
                by: string;
                from: {
                  [k: string]: RelationSource;
                };
              };
        }
      | {
          [k: string]: number;
        }
      | {
          times: string;
          unset?: Formula;
          only?: {
            [k: string]: Formula;
          };
        }
      | {
          barriers: string;
        }
      | Carve
      | {
          out: string;
          longest: number;
        }
      | {
          by: string;
          from: {
            [k: string]:
              | {
                  carve: Carve;
                }
              | {
                  scatter: Scatter;
                };
          };
        }
      | {
          move: string;
          budget: number;
        }
      | {
          by: string;
          layer: string;
          piece: number;
          hole: number;
          off: number;
          from: {
            [k: string]:
              | {
                  squares: Formula;
                  /**
                   * @minItems 1
                   */
                  holes: Formula[];
                }
              | {
                  reverse: string;
                  seed: Formula;
                  spans?: boolean;
                };
          };
        }
      | {
          size: string;
          extra: string;
        }
      | {
          layer: string;
          /**
           * @minItems 1
           */
          decks: {
            /**
             * @minItems 1
             */
            values: number[];
            copies?: number;
            count?: string;
          }[];
        }
      | {
          relation: string;
          degree: number;
        }
      | {
          size: string;
          /**
           * @minItems 2
           * @maxItems 2
           */
          within: number[];
          /**
           * @minItems 1
           */
          fewest: number[];
        }
      | {
          /**
           * A table `of: [cell, num], to: cell`: the tile the solid on a tile lands on, rolled across its side to the left (0), right (1), up (2) or down (3), a triangle's sloping side read as left or right; none off the tiling.
           */
          lands: string;
          /**
           * A table `of: [cell, num, face], to: face`: after that roll, the face whose paint each face's place carries, the solid sitting on every tile in one pose.
           */
          carries: string;
          /**
           * A table `of: [], to: face`: the face resting on the tiling.
           */
          down: string;
        }
      | {
          layer: string;
          /**
           * On a board of `space.tiles`, each count is spread evenly over the classes of tile the solid's faces rest on (the tetrahedron's four, the octahedron's two, one for the others), each class's share shuffled over its own tiles. States `room`.
           */
          spread?: "classes";
          /**
           * The deal's room, which the params refuse a board short of, naming what it is too small to place, as they refuse the tiling's bounds.
           */
          room?: {
            /**
             * What a board with too few cells, or too few of a class, for the counts is too small to place, said as `The grid is too small to place <counts>.`
             */
            counts: string;
            /**
             * What a board with no cell left over for `once.layer` is too small to place, said as `The grid is too small to place <once>.`
             */
            once: string;
            /**
             * What the Custom form says of the room, a sentence after the tiling's second side's bounds.
             */
            doc: string;
          };
          counts: {
            [k: string]: Formula;
          };
          once: {
            layer: string;
            /**
             * A view of a cell.
             */
            on: string;
          };
          fill?: {
            value: number;
            count: Formula;
            /**
             * A view of a cell.
             */
            where: string;
          };
          keep?: {
            near: number;
            patience: number;
          };
        }
      | {
          layer: string;
          mend: string;
          swap: Formula;
        }
      | (
          | string
          | string[]
          | {
              [k: string]: "all" | number[];
            }
        )
      | {
          kind: string;
          under: number;
        }
      | {
          /**
           * @minItems 1
           */
          by: string[];
          places: Formula;
        }
      | ByTier
      | {
          /**
           * The clue kind at a cell that is moved, one `hide` names.
           */
          from: string;
          /**
           * The clue kind at a cell it becomes, keeping its value.
           */
          to: string;
          /**
           * The set of squares the clue at `at` may be moved onto.
           */
          onto: Formula;
          /**
           * The variation or ruleset under which clues are moved.
           */
          when: string;
        }
      | (
          | string
          | string[]
          | {
              [k: string]: null | {
                /**
                 * Its clues are each tried, at each tier, before those of a kind without, each side in one random order (upstream towers.c's and mathrax.c's givens, then their clues).
                 */
                first?: true;
                /**
                 * A number, a formula of `at` read on the clues as dealt: a clue with a higher one is hidden first, so the board keeps those with the lowest; alike, in a random order, and within each side of `first` (Adjacent's givens, those with fewest bars beside them kept, as upstream unequal.c's `gg_best_clue` adds a given where its cell has fewest clues). One formula, or one by the tier of the board asked for, each tier named, where the order is a tier's own (upstream slant.c takes the numbers that give most away first above Easy, and in a random order at Easy).
                 */
                by?: ByTier;
                /**
                 * A set of squares, a formula of `at` read on the clues as dealt, the same set from each of its squares: before any clue of the kind is tried by itself, each such set's clues are tried together, in the order of their first clue (upstream filling.c's `minimize_clue_set` takes a whole region of numbers off first, which leaves a region with none). With no shortest run.
                 */
                together?: Formula;
                /**
                 * Added rather than hidden: the board starts with only the clues `keep` keeps, and clues are added in a random order while each takes the ladder further, until it finishes the board at the tier and not below, then each added one is taken off where it still does (upstream tracks.c's `add_clues`). Where the kind is `play.lifted`, no square without its clue shows two lines from the squares beside it. The one hidden kind, at cells, saying nothing but its `keep`, on a board of no search tier.
                 */
                added?: true;
                /**
                 * A truth, a formula of `at` read on the clues as dealt: a clue where it holds is never hidden (Group's givens on the identity's row and column, where the identity is shown).
                 */
                keep?: Formula;
                /**
                 * The tier from which the deal hides it: a board below that tier shows every clue of the kind (Towers' clues at Easy).
                 */
                from?: string;
                /**
                 * A flag of the settings under which alone it is hidden, where a board with the flag on that hides none of it is drawn again (Boats' `S`, Remove numbers); or a ruleset or a variation, on whose boards alone it is hidden (Patches' sizes and shapes).
                 */
                when?: string;
                /**
                 * A clue of it hidden is turned to this value of its kind's, rather than taken off, which the deal then never derives (Patches' size turned to 0, its `?`). A kind of clues at cells, its clues each still there.
                 */
                to?: number;
                /**
                 * Another hidden kind at the same places whose clue goes first: this kind's clue at a place is tried straight after that one's goes, and kept while that one is shown, so a clue is weakened before it is taken off (Salad's number given to the bare ball that says only its square is not empty, then the ball, as upstream salad.c's).
                 */
                after?: string;
                /**
                 * Its last clue of a value is never hidden: a clue goes only while another of its value stays shown, as the board stands, so every value the answer gives it keeps a clue (upstream map.c's colors, a region of each left for the player to drag from).
                 */
                last?: true;
                /**
                 * A board on which the deal hides every clue of it: one below the tier `below`, with the variation `with` on or of the ruleset `with`, and within the size bounds given beside them, as `play.bounds` states them, each where given. The answer is drawn again until the board finishes without the kind (upstream towers.c's Easy boards up to 5x5, which show no given; solo.c's Killer boards, which show none; salad.c's Letters boards below 8x8, which show none).
                 */
                whole?: {
                  below?: string;
                  with?: string;
                  sum?: SizeBound;
                  area?: SizeBound;
                  shorter?: SizeBound;
                  longer?: SizeBound;
                };
              };
            }
        )
      | {
          [k: string]: Formula;
        }
      | {
          [k: string]: string;
        }
      | {
          [k: string]: {
            /**
             * The clue kind at cells holding a square's letter, 1 for a to 26 for z, and none on a dark square.
             */
            letters: string;
            /**
             * The clue kind at the board whose field `len` holds the lengths.
             */
            lengths: string;
          };
        }
      | {
          [k: string]: {
            for: Binders;
            [k: string]: Formula | Binders;
          };
        }
      | (Divide | Divide[])
      | {
          /**
           * @minItems 1
           */
          kinds: string[];
          pick?: "turn" | "first";
          poor?: {
            [k: string]:
              | Formula
              | {
                  when: Formula;
                  from: string;
                };
          };
          never?: {
            [k: string]: Formula;
          };
          /**
           * Some of `kinds` dealt alone where the flag `when` of the settings is on (Keen's multiplication only).
           */
          alone?: {
            when: string;
            /**
             * @minItems 1
             */
            kinds: string[];
          };
        }
      | {
          partition: string;
          holds: CountOrFormula;
          smallest: CountOrFormula;
          /**
           * How many parts a board has, where the rules fix it: a desc with another count is refused.
           */
          parts?: CountOrFormula;
          closed?: {
            oneIn: number[];
            atMostOneIn: number;
          };
        }
      | {
          partition: string;
        }
      | "askedTier"
      | "everyClue"
      | {
          /**
           * @minItems 1
           */
          tiers: string[];
          /**
           * A truth of the sizes and of the deal's number settings and flags (1 on, 0 off), by their names.
           */
          when: Formula;
          /**
           * A variation that must be on for it to hold.
           */
          with?: string;
          /**
           * A variation that must be off for it to hold.
           */
          without?: string;
          /**
           * What the refusal says has no board of the tier: `puzzle of 3 islands` reads "No puzzle of 3 islands is Normal." Left out, the board's size and ruleset say it ("No 2x3 Orthogonal puzzle is Hard.").
           */
          of?: string;
        }[]
      | (
          | {
              thinned: {
                value: number;
              };
              rest: number;
            }
          | {
              build:
                | true
                | {
                    value: number;
                    /**
                     * The cells taken in turn, and not at random: the rows from the bottom, each from the left (Bricks' wall, laid on what is below it).
                     */
                    order?: "upward";
                    /**
                     * The chance a cell that may still hold `value` takes it; otherwise it takes another value it may hold, and every cell is decided in turn.
                     */
                    share?: number;
                    /**
                     * The least share of the cells no clue fixes that the answer gives `value`: a sample short of it is drawn again.
                     */
                    least?: number;
                    /**
                     * How many cells, the first in the build's order, take `value`, a formula of the sizes; the rest take any value, or by `prefer` (upstream Magnets' neutral squares, a tenth of the board and no more than 5). A first cell that may not hold `value` draws the answer again.
                     */
                    count?: Formula;
                    /**
                     * With `count`, the values a later cell takes in order of preference: the first it may still hold (upstream Magnets' +, then −, then neutral).
                     *
                     * @minItems 1
                     */
                    prefer?: number[];
                  };
              /**
               * Where a placement leaves a cell no value, the build gives it `value`, which its domain need not hold there, and goes on: no more than `most` cells, a number or a formula of the board's sizes, or the draw is thrown away (upstream rome.c's goals, laid where no arrow fits).
               */
              fallback?: {
                value: number;
                most: CountOrFormula;
              };
              first?: FirstCells;
              /**
               * Before the build, each sightline through the cells of the kind `through` that a clue of the kind `ends` sees from both of its slots, the fewest squares first: its undecided cells given, at random, a filling whose two clues no other filling of them derives, until no more than `open` cells are undecided, a formula of the sizes and of `n`, the cells the first cells leave undecided, or one a tier by name (upstream undead.c's `get_unique` and its `filling`). The build decides the rest.
               */
              sightlines?: {
                through: string;
                ends: string;
                open: ByTier;
              };
            }
          | {
              picture: {
                value: number;
                rest: number;
              };
            }
          | {
              latin: true;
            }
          | {
              word: "answers";
            }
          | {
              uniform: true;
              first?: FirstCells;
            }
          | {
              once: true;
            }
          | {
              group: {
                tables: {
                  /**
                   * @minItems 1
                   *
                   * This interface was referenced by `undefined`'s JSON-Schema definition
                   * via the `patternProperty` "^[1-9][0-9]*$".
                   */
                  [k: string]: string[][];
                };
                hidden?: string;
              };
            }
          | {
              walls: Division;
              mend?: true;
            }
          | {
              areas: true;
            }
          | {
              search: true;
            }
          | {
              pieces: {
                value: number;
                rest: number;
              };
            }
          | {
              dominoes: {
                value: number;
              };
              rest: number;
            }
          | {
              loop: {
                value: number;
                toward?: {
                  [k: string]: number | number[];
                };
              };
              rest: number;
            }
          | {
              words: {
                forth: number;
                back: number;
                letters: string;
                lengths: string;
                count: string;
                /**
                 * @minItems 2
                 * @maxItems 2
                 */
                cover: number[];
              };
              rest: number;
            }
          | {
              spans: {
                number: string;
                islands: string;
                expansion: string;
                unlooped?: string;
              };
              rest: number;
            }
          | {
              tour: {
                step: Binders;
              };
            }
          | {
              trail: {
                corners?: string;
              };
            }
          | {
              turned: {
                walls: string;
                quick: string[];
              };
            }
          | {
              walk: {
                value: number;
                ends: string;
                spread?: string;
              };
              rest: number;
            }
          | {
              paths: {
                value: number;
                number: string;
                single?: {
                  on: string;
                  walls?: {
                    kind: string;
                    every: number;
                  };
                };
              };
              rest: number;
            }
          | {
              pinned: {
                value: number;
                from: string;
                to: string;
              };
              rest: number;
            }
          | {
              lines: {
                value: number;
                count: number | string;
                apart: "adj4" | "adj8";
              };
              rest: number;
            }
          | {
              scatter: {
                value: number;
                share: number;
                apart?: "adj4" | "adj8";
                /**
                 * Each cell takes the value at `share`'s chance, so how many do varies from answer to answer; with no `apart` and no `partner`.
                 */
                each?: true;
                /**
                 * The share is of the cells tried, in a random order, each taken where it may be: how many are taken varies, and a draw never fails for want of room.
                 */
                tried?: true;
                /**
                 * A cell is taken only where the cells not taken stay one group, side by side.
                 */
                joinedRest?: true;
              };
              partner?: {
                value: number;
                along: "adj4" | "adj8";
              };
              rest: number;
              /**
               * Where a rule breaks at a cell of the sample, its clues derived from it, the first such cell takes the other of `scatter`'s value and `rest`, until none breaks (upstream's clusters.c). With `each`.
               */
              mend?: true;
              /**
               * Each draw after one the deal refused keeps the cells the ladder decided on it and samples the rest, one draw in a hundred sampling every cell; a board the tier below finishes has one cell turned to the other value. A hill climb toward a board of the tier (upstream's clusters.c). With `each`, and no `hide`.
               */
              climb?: true;
              /**
               * A value dealt first, the scatter of `each` drawing every other cell (Sticks' blocks).
               */
              first?: FirstCells;
              /**
               * Draw again an answer with a row or column holding nothing but `rest`: such a line's clue gives it away, and it reads as an empty strip of the board (upstream's Tents).
               */
              noBareLine?: boolean;
            }
        );
  };
  /**
   * What the game says that is not the lexicon's, compiled into the module as `WORDS`: the engine's hint words read it, so a game's code declares none.
   */
  words?: {
    /**
     * What the game calls a board position, where its genre says "cell" and not the default "square".
     */
    cell?: string;
    /**
     * What the game calls a value, `{valueNoun}` in a hint's words, where it is not the default "number" (Towers' heights).
     */
    value?: string;
    /**
     * How a deduction's cells share a unit with the one it decides, in the game's units; default "in line with".
     */
    alongside?: string;
    /**
     * The verb a square takes a value by, `{be}` in a hint's words and the walk's "must be", where it is not "be" (Rome's arrows "point"): a value is then said bare, a way and not a thing, with no article.
     */
    be?: string;
    /**
     * What a struck value is called where its word alone would not say it is a note, a value that is a word and no numeral (Rome's "mark": "this square's up mark must go").
     */
    note?: string;
  };
  /**
   * What a kind of rule's parameters (`src/describe/kinds.ts`) are in this game, said once: the value a count leaves the rest, the words for what is held. Each placement's `with` adds to these or overrides them, and a name a kind does not take is ignored for it.
   */
  kindWords?: {
    [k: string]: unknown;
  };
  /**
   * What a player calls each technique, keyed by its id or by a rung it is recorded under (a library's technique by its rung): Check & save names the deduction a move followed from by it. Every technique on the ladder needs one; a short noun phrase, lowercase, that reads after "follows from".
   */
  names?: {
    [k: string]: string;
  };
  /**
   * Clause source a step's or a technique's clause says by name, `{name}`, written once: the loader puts it in place before the clause is checked, so a phrase holds what a clause may and names the terms of the clause that says it. A phrase may say another; a term named like a phrase is refused.
   */
  phrases?: {
    [k: string]: string;
  };
  /**
   * The ladder, lowest first; the last is the search where the game has one, named Unreasonable: its deal strips clues while the search proves one answer and the ladder stops short (`engine/fill/search.ts`).
   */
  tiers?: string[];
  /**
   * What a placement rules out at a glance, which the app's auto-cross preference makes for the player: the preference's words, the value a placement gives a square, and the techniques whose conclusions a placement brings. The engine runs the techniques on the board after the move, and the move brings the conclusions of the firings that read a square it placed, on the squares the move left alone. Each technique says what it reads (`marks.reads`).
   */
  rulesOut?: {
    /**
     * The preference's label, an imperative.
     */
    name: string;
    /**
     * The value a placement gives a square, as the answer's domain reads it.
     */
    placing: number;
    /**
     * Ids of the game's own techniques, or `<id>.<arm>` for the firings of one of a technique's `says.arms`: how a technique that also places is named for the arm that only rules out (Tents' `lineCount.countMet`).
     *
     * @minItems 1
     */
    techniques: string[];
  };
  /**
   * Grading scales besides `tiers`, each graded and capped on its own, by name: each its tiers, lowest first. A technique on one names one of its tiers.
   */
  scales?: {
    [k: string]: string[];
  };
  techniques?: Techniques;
  /**
   * A planning game's hint: the engine's planner that plans its moves, and the step each move is said as.
   */
  hint?: {
    /**
     * The planner, by the key that names its move. `toggles`, `homing`, `slides` and `stages` read the finished board, so with them each formula of `finish` is `forall c in cells: L(c) = t`, one for each layer a move assigns, whose `t` reads no layer.
     */
    planner:
      | {
          toggles: string;
          layer: string;
          relation: string;
        }
      | {
          homing: string;
          layer: string;
          hole: string;
          to: string;
        }
      | {
          untangles: string;
        }
      | {
          journeys: string;
          budget: number;
        }
      | {
          follows: string;
        }
      | {
          slides: string;
          layer: string;
          /**
           * How far a board is from finished, which steers the search that is not exact: the pieces' travel round the edges (`travel`), like pieces matched to their places so that it is least, and, where every piece is another, `tangles` more for each cycle of misplaced pieces beyond the first `past`. Price only the tangles the exact searches cannot unwind.
           */
          distance:
            | "travel"
            | {
                tangles: number;
                past: number;
              };
          /**
           * What each search may spend: `states`, the boards the steered one opens; `exact`, the depth and boards of the shortest-line search, which runs on every position; and `deep`, the slides walked forward and the slides back from the finish that are kept, which together reach one slide further than `exact`.
           */
          budget: {
            states: number;
            exact: {
              depth: number;
              states: number;
            };
            deep?: {
              forward: number;
              back: number;
            };
          };
        }
      | {
          stages: string;
          layer: string;
        }
      | {
          looks: string;
          layer: string;
          from: Formula;
          depth: number;
        }
      | {
          clears: string;
          layer: string;
          fewest: string;
          budget: {
            states: number;
            restart: number;
            tries: number;
          };
          rivals: {
            allowance: number;
            proof: number;
          };
        }
      | {
          finishes: string;
          from: string;
          over: string;
          to: string;
          frozen: string;
          alone: string;
          rivals: {
            allowance: number;
            proof: number;
          };
          budget: {
            proof: number;
            /**
             * @minItems 1
             */
            beams: number[];
          };
        }
      | {
          reaches: string;
          from: string;
          to: string;
          budget: number;
        }
      | {
          tours: string;
          collects: number;
          strands?: string;
          budget: number;
        }
      | {
          pushes: string;
          pieces: string;
          goals: string;
          ground: {
            layer: string;
            walls: number[];
            fills: number[];
            sinks: number[];
          };
          budget: number;
          rivals: {
            allowance: number;
            proof: number;
          };
        }
      | {
          folds: string;
        }
      | {
          gathers: string;
          budget: number;
        };
    /**
     * What the hint says, by a dead-end claim's id, where that claim holds: why to undo, the engine adding "Undo.". Its words are literal and at most one `{outline name: words}` reference, which outlines every cell the claim's `exists` names; `{outline name: one | several}` says the first of one cell and the second of more. A claim it says nothing of refuses the hint as having no solution from here, with nothing marked.
     */
    undo?: {
      [k: string]: Clause;
    };
    /**
     * What the hint says where the planner proves that nothing finishes from the board, and no dead-end claim holds: why to undo, in literal words, the engine adding "Undo." (Numgame's "The numbers left can no longer make the target"). Only a planner that searches every line proves it: the game is refused on load where its planner does not. With none, the hint refuses as having no solution from here.
     */
    lost?: string;
    /**
     * The step a planned move is said as: the first entry whose `when` (and `part`) holds. Every entry but the last has one, so every move has a step. Its formulas read the position the step is shown on, the move's binders (but as the planner says) and the planner's facts. The step's name is its rung.
     *
     * @minItems 1
     */
    say: {
      /**
       * One of `steps`, which says the words.
       */
      step: string;
      when?: Formula;
      /**
       * Where the planner's facts have `part`, one of its words: the entry is said only of a move whose part it is, and where it has a `when` too, only where that holds as well. Every entry but the last has a `when` or a `part`.
       */
      part?: string;
      /**
       * The set of cells the step decides, or on a board of `tiles`, where its step's `ring` lists several sorts, the set of each: the tiles' `sort` is the tile on the cell, and any other sort is the square, which stays as tiles move. Its step's `ring` sort, and that of each mark, is what the board draws: `cell`, or on a board of `tiles` their `sort`, the mark then being on the tile that stands on the cell and moving with it. A tile carries no stripes. On a board whose blocks turn, the mark stays on the cell, a tile may carry stripes, the ring is the block whose first cell it is, and a sort names a set of cells, as a callout's does, and need not be the tiles'.
       */
      ring:
        | Formula
        | {
            [k: string]: Formula;
          };
      marks?: Marks;
      terms?: Terms;
      /**
       * `oneOf`: the move is one of several as good (`Relation` in `engine/contract/hint-words.ts`). `judged`, of a planner that judges rivals: the relation its rival judging gives, which says "so" only where every rival was judged lost, and none where it claimed nothing. `planned`, of the planner `untangles`: the move's place in a journey.
       */
      relation?: "oneOf" | "judged" | "planned";
    }[];
  };
  steps?: Steps;
  /**
   * Blocks added to the description, or replacing its blocks of the same name, under the name the game offers it by: a modifier's words, or a ruleset's name. A variation that only adds is a modifier, and one that replaces is a ruleset. The compiler reads the description with every variation applied, so a technique may read what one deals, and finds it empty on a board without it.
   */
  variations?: {
    [k: string]: {
      add?: {
        /**
         * Partitions of new names, units after the description's, and the diagonals.
         */
        space?: {
          diagonals?: true;
          regions?: {
            [k: string]: Formula;
          };
          units?: string[];
        };
        define?: Define;
        rules?: Rules;
        clues?: Clues;
        shape?: Shape;
        techniques?: Techniques;
        /**
         * A planning game's layers of new names, each all zeros on a board without the variation.
         */
        position?: {
          [k: string]: Layer;
        };
        /**
         * A planning game's finish formulas, true of a finished position where the variation is on.
         */
        finish?: Formula[];
        deadEnds?: DeadEnds;
        /**
         * Assignments added to a planning game's moves, by the move's name, made where the variation is on.
         */
        moves?: {
          [k: string]: {
            set: Assignments;
          };
        };
      };
      replace?: {
        space?: Space;
        /**
         * Clue kinds of the same names, each replaced whole: Rect's Patches widens its number to a question mark.
         */
        clues?: Clues;
        /**
         * A planning game's layers of the same names, replaced.
         */
        position?: {
          [k: string]: Layer;
        };
      };
    };
  };
}
/**
 * The game's help page, which `src/describe/help-page.ts` renders in this order: the title is the catalog's name, and every `#` and `##` heading and `{{parameters}}` are the renderer's.
 */
export interface Help {
  /**
   * How to play, unheaded.
   */
  rules: Prose;
  /**
   * Under `## Controls`.
   */
  controls: Prose;
  /**
   * The game's own sections, each under its heading.
   */
  sections?: {
    heading: string;
    body: Prose;
  }[];
  /**
   * Who invented the puzzle, its other names, where more of it is: under `## Where the puzzle comes from`, or `puzzles come` for a game with rulesets.
   */
  origins?: Prose;
  /**
   * Under `## Hints`: what the hint's marks mean here, and its words for them. Present exactly when the game has a hint.
   */
  hints?: Prose;
  /**
   * The parts of a solved board, each pointed at on the example a game's first open offers and named on the help page.
   *
   * @minItems 1
   */
  callouts?: Callout[];
  /**
   * Under `## <Name> parameters`, either side of the list generated from `paramConfig`.
   */
  parameters?: {
    before?: Prose;
    after?: Prose;
  };
}
/**
 * One part of a solved board: where it is, the marks on it, and the words that name them.
 */
export interface Callout {
  /**
   * Binders, as a technique's: the first binding that holds on the solved board is the one shown.
   */
  for: Binders;
  /**
   * The variation whose boards alone have the part. The other boards do not show the callout.
   */
  on?: string;
  /**
   * The elements marked, by role and then by the name the words call them by. No ring, which is what a step decides.
   */
  marks: {
    outline?: CalloutMarks;
    stripes?: CalloutMarks;
  };
  /**
   * Literal words and `{role name: words}` references, with no full stop. The help page shows the same words with no board beside them, so a reference's words read without its mark.
   */
  says: Clause;
}
/**
 * A set of elements by name.
 */
export interface CalloutMarks {
  [k: string]: Formula;
}
export interface Space {
  grid?: {
    w: Formula;
    h: Formula;
    /**
     * Which cells of the stored grid the board is played on. `w` and `h` of the params give the store: `square` is every cell of `w` by `h`; `sheared` a hexagon `w` cells wide and `h` high, each row half a cell right of the one below, stored as upstream's unreleased bricks.c does in a grid half its height wider, its two corners off the board; `hexagonal` a large hexagon whose middle row is `w` long, stored `w` by `h`, two corners trimmed. A board whose outline is `sheared` whatever its settings is drawn sheared, the pointer and the arrows read it so, and the numpad's 7, 9, 1 and 3 step along its diagonals.
     */
    outline?: {
      /**
       * The one-valued clue kind at a cell that each cell of the store off the board holds: dealt there and nowhere else, and written in the desc only where `id` names it.
       */
      off: string;
      shape:
        | OutlineShape
        | {
            /**
             * A setting that gives a size, each of whose choices states its `outline`.
             */
            by: string;
          };
      /**
       * The variation that rings the board, whatever its shape, with cells off it.
       */
      rim?: string;
    };
  };
  /**
   * One slot beyond each end of every row and column, seeing along it: `slots`, `sight(s)`, `opposite(s)`.
   */
  slots?: boolean;
  /**
   * The orthogonal pairs: `edges`, `ends(e)`, `end1(e)`, `end2(e)`, `other(e, c)`, `edge(a, b)`. `king` adds the diagonal pairs, and `crossedBy(e)`, the other diagonal of the four squares a diagonal edge crosses (none for an orthogonal one).
   */
  edges?: true | false | "king";
  /**
   * Every point inside the grid where four cells meet: `corners`, `cells(k)`, `corners(c)`, `across(k, c)`.
   */
  corners?: boolean;
  /**
   * Every point where cells meet, the border's included: `points`, `cells(k)`, `points(c)`, `slash(c, k)` (the value, 1 or 2, of `c`'s diagonal through `k`), `linked(k)` (the points the cells' diagonals join to `k`).
   */
  points?: boolean;
  /**
   * Every center inside the grid a square can be turned about, a square's middle, a side's or a point where four meet: `centers`, `cells(p)` (the squares round it), `opp(c, p)` (the square `c` turns to about `p`, half a turn, or none off the grid).
   */
  centers?: boolean;
  /**
   * The two diagonals of a square grid: `diagonals`.
   */
  diagonals?: boolean;
  /**
   * Named partitions of the cells: `dealt`, from the board, or a library partition such as `blocks(rw, rh)`.
   */
  regions?: {
    [k: string]: Formula;
  };
  /**
   * Relations each a set of cells for each cell, read `name(c)`: `dealt`, a planning game's the board deals; or on a board of `parts`, `sides`, the parts sharing a side with the cell's.
   */
  relations?: {
    [k: string]: "dealt" | "sides";
  };
  /**
   * The board's cells are the parts of a partition the board deals of a grid `w` squares wide and `h` high (Map's regions): the rules, the notes and the hint read the parts, numbered in reading order of their first squares, and the board is drawn and pressed on the squares. In place of `grid`: the parts have no geometry, so `x`, `y`, the rows and the neighbors by direction are refused.
   */
  parts?: {
    w: Formula;
    h: Formula;
    /**
     * The partition of the squares the board deals, which the deal divides and the ID writes; numbered in reading order of the parts' first squares.
     */
    of: string;
    /**
     * How many parts: a size the params give.
     */
    count: string;
  };
  /**
   * A board that is a tiling the deal decides (Loopy's), in place of `grid`: its cells are the dots, `edges` join them (`edges(c)` a dot's, in its turn), and two sorts of element more, `faces` (`cells(f)` and `edges(f)` round a face, `faces(e)` either side of an edge) and `angles`, two edges side by side round a dot (`angles(c)` a dot's in its turn, `angles(f)` a face's, `edges(a)`, `apex(a)` its dot). Rows, columns, neighbors by direction and coordinates are refused on it. `square` where the tiling is always the grid of squares, the dots its squares (Pearl's): the techniques are checked on square tilings alone.
   */
  tiling?:
    | (true | "square")
    | {
        /**
         * A choice setting that gives a size, each of whose choices states its grid `tiling`: the params say which, and the game ID carries the grid's own description before the clues.
         */
        by: string;
      };
  /**
   * A planning game's board that is not a rectangle: this many cells and no geometry, so `x`, `y`, `cell`, the neighbors, rays and lines are refused on it. In place of `grid`. With `play`, a list board: a size, fixed where its least and most are one (Numgame's six places), else given by a number setting; the params write no width or height, a menu's board names its settings alone or leads with the length bare, and its painter lays it out. It is never turned on its side.
   */
  cells?: string;
  /**
   * With `cells` and `play`, a list board laid out as a tiling (`engine/position/tiling.ts`, Cube's arena): a grid of squares, or a patch of triangles, six-sided, or one large triangle where a side is 0. The tiles are listed in upstream's order, and the tiling gives `cells` its length, held to that size's range. The params write the choice's code, then `wxh` (`c4x4`, a bare `4x4` the default's), and a menu's board is written so. A grid of squares is at least 2 each way and turns on its side; a patch of triangles has a side not 0 and never turns. `w` and `h` are sizes no rule reads.
   */
  tiles?: {
    /**
     * A choice setting that gives a size, each choice a regular solid by its name (Tetrahedron, Cube, Octahedron or Icosahedron), written by codes and first in the params: the board's tiles are the tiling the solid's faces make.
     */
    by: string;
    /**
     * The size that is the tiling's first side, a grid of squares' width or a patch of triangles' top edge.
     */
    w: string;
    /**
     * The size that is its second side, a grid of squares' height or a patch of triangles' bottom edge.
     */
    h: string;
  };
  /**
   * A planning game's second sort of element: a size the board deals, how many faces. `faces` names them, and a layer `over: faces` holds a value a face. With `tiles`, the faces are the solid's and it gives the size their count, which no setting gives and the ID does not write.
   */
  faces?: string;
  /**
   * A planning game's tables the board deals, each a function of elements and numbers to an element, `none` where it has no value: read `name(a, ...)`, or `name` where it takes nothing.
   */
  tables?: {
    [k: string]: {
      of: ("cell" | "face" | "num")[];
      to: "cell" | "face";
    };
  };
  /**
   * The named sets of lines and regions in which no value repeats: `units`, `units_of(c)` and `peers(c)` read them.
   */
  units?: string[];
}
/**
 * Named terms and predicates, `name(params)` to a formula.
 */
export interface Define {
  [k: string]: Formula;
}
/**
 * Goal predicates, by name.
 */
export interface Rules {
  [k: string]: Formula;
}
/**
 * Statements the rules imply, by name, said so a breach shows on a board still being filled: read by the live error check alone.
 */
export interface Implied {
  [k: string]: Formula;
}
/**
 * A rule's or an implied statement's breach labeled at its squares, by the statement's name: each binding that breaks it is drawn as its labels, in red, in place of its squares in error (Group's `(ab)c` and `a(bc)`). An empty list draws it nowhere, for a statement whose breach would paint elements another statement rightly leaves alone (Tracks' `path`).
 */
export interface Breaches {
  [k: string]: {
    /**
     * The square the label is drawn on, read in the binding of the statement's leading `forall`s that breaks it.
     */
    at: Formula;
    /**
     * The label's text: each `{term}` a number of that binding, drawn as the board draws that value, each `{numeral term}` written as a numeral, the rest as written (Group's `({a}{b}){c}`).
     */
    says: string;
    /**
     * Where on its square the label is drawn; a square shows the first label of each place.
     */
    place: "above" | "below";
  }[];
}
/**
 * Clue kinds: where one sits, its values, and what it means, reading `at` and `v`.
 */
export interface Clues {
  [k: string]: {
    /**
     * The element sort a clue sits at, or `board` for a whole-board clue, which has `fields` in place of a `value`. On a fill board a clue at a `center` (Galaxies' dot) is drawn as a disc there, white at its least value and black at any other.
     */
    at: string;
    /**
     * A clue at the element for each value of the answer's domain, or with a list for each of those values alone (Magnets' + and −, its neutral squares' count following from them), read `clue(kind, x, d)`; its meaning reads the value as `per`.
     */
    per?: "value" | number[];
    /**
     * The clue at an element is a list of numbers, each one of `value`, in order: a line's run lengths. `clue(kind, x)` is the list, and its meaning reads it as `v`. Lists compare only whole, by `=` and `!=`.
     */
    list?: true;
    value?: Formula;
    /**
     * A whole-board clue's parts, each read as a function of the clue, and of an element where it has an `at`: one a cell is `peg(k, s)`.
     */
    fields?: {
      [k: string]: {
        at?: string;
        /**
         * The field of a clue is a list of numbers, each one of `value`, in order: a number's digits. Read whole as `f(k)`, its length `|f(k)|`, and a member `nth(f(k), i)`, counted from 0.
         */
        list?: true;
        value: Formula;
      };
    };
    means?: Formula;
    /**
     * Every place carries one, so an absent clue is a fact.
     */
    complete?: boolean;
    /**
     * Its number is one of the answer's values, drawn and printed as that value's glyph on a board of numbers (`play.numbers`): Salad's border letters. A clue at a slot.
     */
    glyph?: true;
    /**
     * Its values, from 0, are capitals from A: drawn on its cell, printed, said by a hint and written by the ID's `cells` as the letter (Separate's, upstream's `'A' + v`). A number on its cell of `range(0, n)`, n at most 25, on a board with no other number and not of numbers (`play.numbers`), since a hint says every number term as a letter.
     */
    letters?: true;
    /**
     * By value, what a hint calls a clue of it where not its numeral: a word (Patches' shapes, `square`, `tall`, `wide`) or a sign (its `?`, size 0). A sign is also what the board draws and prints in place of the numeral; a word is drawn only as a frame, so a kind said in words is play's `frames`. A step names a square, by `{shown}` or `{each}`, by its clues of the kinds written as a number on their cell: the words, then the numerals; a sign beside a word is left out, and a name ending in a word or a sign is followed by `clue` (`tall 4`, `tall clue`, `? clue`). A number on its cell.
     */
    said?: {
      [k: string]: string;
    };
    /**
     * A kind the player uncovers a clue at a time, on a fill board whose ID holds the answer (`id`'s `held`, `freedom` `query`), and no ID writes: a press on an element of its sort is a move that reveals the clue the answer gives there, which undo takes back. A kind at a slot: the keyboard's cursor walks the slots round the board, and pressing a revealed one again lights it while held, as the cursor on it does. A kind at a cell states `opens`: the primary button on an empty square reveals its clue and the square takes that value for good, a square whose answer is another value kills the player until the move is undone, and the board is won, the rest marked for the player, once every square whose answer is `opens` is open. One kind a board.
     */
    probed?: {
      /**
       * Of a kind at the board, which must state it: the field, at cells, that the player writes. A move gives it one value a cell, and appends a record to the kind, each other field scored against the held answer by the formula `means` states of it (`f(k) = E`, joined by `and`). The board is won by a row that is the answer, and no `values` move writes the answer.
       */
      row?: string;
      /**
       * Of a kind at the board, which must state it: the size that says how many rows the board takes. It is lost once they are used and none is the answer.
       */
      limit?: string;
      /**
       * Of a kind at the board, which must state it: what one row is called, and several (`[guess, guesses]`), as the status line counts them.
       *
       * @minItems 2
       */
      called?: never[];
      /**
       * Of a kind at the board: by each rule a row may break (`<variation>.<rule>` for a variation's), why the row cannot be submitted, as the status line says it after the row's number.
       */
      refused?: {
        [k: string]: string;
      };
      /**
       * Of a kind at the board: the variation under which a row may leave squares blank, as long as it holds one value (Guess's `Allow blanks`). The answer never has a blank.
       */
      blank?: string;
      /**
       * Of a kind at the board: the field at cells that a row's score is, marked a place at a time: 2 where the answer has the row's value there, 1 where it has it elsewhere and not every copy is already marked, earlier places first, and 0 otherwise (Wordguess's letters). It is the field's meaning, so the kind states no `means`, and the board draws each written square by its mark.
       */
      places?: string;
      /**
       * Of a kind at the board: each scored field is a count over the squares, so filling one more raises it by one at most and never lowers it. The hint's listing of the rows that still fit leaves a row part written that can no longer reach a score.
       */
      tallies?: true;
      /**
       * Of a kind at the board, which must state them: the hint's words in suggesting the next row, the last step of every plan. `{ring: these}` is the values of the row, ringed in the squares' notes; `fitting` counts the rows that fit every score and `worst` the most this one can leave. `opening` is said before any row is scored, `best` after, `only` where one row fits, and `fits` where the rows are too many to count. Rows of words scored by place are always counted, so take no `fits` and state `split`, a word that cannot win yet leaves fewer than any that can; their steps also fill `word`, and `common`, a flag for the words counted being answers.
       */
      suggests?: {
        opening: ProbedStep;
        best: ProbedStep;
        only: ProbedStep;
        fits?: ProbedStep;
        split?: ProbedStep;
      };
      /**
       * What the press does. Of a kind at a slot, it completes the Controls paragraph's sentence `on a square round the edge, ...`: `fire a laser into the box from it`; of a kind at a cell, `play.values`'s `does` of `opens` is the paragraph's word for it.
       */
      does: string;
      /**
       * Of a kind at a slot, which must state them: the hint's words beyond the ladder's steps, each a step's clauses, about the board. `probe` asks for a slot to be probed (`{ring: this slot}`, `any` a flag for a clue revealed already); `rules`, where every revealed clue is settled, for one square the rules alone decide (`more`, how many remain); `search`, for the squares found by trying, a run of moves whose first leg says `look` and outlines the rest (`others` a flag for there being any) and whose last says `effect`; `check`, on a checked board, for the button.
       */
      says?: {
        probe: ProbedStep;
        rules: ProbedStep;
        search: ProbedStep;
        check?: ProbedStep;
      };
      /**
       * Of a kind at a cell, which must state them: the hint's words beyond the ladder's steps, about the board. A square the ladder proves safe is asked for as an opening, and a firing that both marks and opens is a step each, said by one technique's clauses: `{has 1: {ring 1: these} hold one}` says a clause of the step that makes that value.
       */
      dug?: {
        /**
         * The step on a board with no answer yet (`held: bitmap`), ringing the square to open first.
         */
        first: ProbedStep;
        /**
         * Why there is no hint on a board that opened a square it could not, as `hint.lost` words a lost board: no capital and no closing period, the engine adding "Undo.". A reference (`{outline mine: the mine}`) outlines the squares died on.
         */
        dead: string;
      };
      /**
       * Of a kind at a cell, which must name one: the painter (`paint:`) of a square opened that could not be, drawn on the error's fill (Mines' `mine`).
       */
      trap?: string;
      /**
       * Of a kind at a cell: the value a revealed square takes, which `means` must hold of it. It is `play.primary`, and `play.blank` is the other value.
       */
      opens?: number;
      /**
       * Of a kind at a cell: a revealed clue of this value reveals the squares touching its square, by side or corner, as well.
       */
      floods?: number;
      /**
       * Of a kind at a cell whose value counts the touching squares holding the other value: a primary press on an opened square reveals every empty square touching it, once the squares touching it that hold `play.secondary` number its clue. A wrong mark among them is a death on each square so opened that could not be, and nothing is revealed. The words complete the Controls paragraph's sentence after `play.values`'s of `opens`: `on a number with as many stakes around it, dig every other square around it`.
       */
      chords?: string;
      /**
       * The values are slots, one more than the slots' count saying none (`beam`): revealing one that names another slot reveals that slot's clue too, both drawn with one number, counted in the order they were revealed. `back` is the letter of a clue naming its own slot and `none` of one naming none.
       */
      twins?: {
        back: string;
        none: string;
      };
    };
  };
}
export interface ProbedStep {
  look?: Clause;
  follows?: Clause;
  move: Clause;
  effect?: Clause;
}
export interface Layer {
  /**
   * The values the layer may hold, read by the dead-end checker; `integers` for a domain that is not finite, which holds any integer a double holds exactly and is computed exactly.
   */
  domain: Formula;
  /**
   * Of a layer whose domain is `integers`, the values the dead-end checker searches it over: a line of moves that leaves them ends there.
   */
  checked?: Formula;
  /**
   * The layer is an arrangement: each value of its domain on this many cells. Read by the dead-end checker, and, where it is `1`, by `play.gestures`.
   */
  arranged?: Formula;
  /**
   * The arranged layer whose pieces this one says how far each is turned: `range(0, k - 1)`, `k` the ways a piece may face, with `freedom` `permute`. A move assigns both layers or neither, and moves a piece with its turn. A game has one such layer at most, and a variation may add it. Read by `id` and `deal.shuffle`.
   */
  turns?: string;
  /**
   * Exactly one cell holds this value, and every other another of the domain: a token, such as a ball. Read by the dead-end checker, by `play.gestures`, and by the game ID's reader, which refuses a board that does not.
   */
  once?: Formula;
  /**
   * Where this formula of the cell `c`, which reads only layers at `c`, is false, the layer holds 0: a value stands only there. Read by the dead-end checker.
   */
  on?: Formula;
  /**
   * A value a move copies and no rule reads, such as a barrel's letter: the compiler refuses a read of it but in an assignment to itself, and the dead-end checker holds it at 0.
   */
  carried?: true;
  /**
   * The layer holds a value a face of `space.faces`, or one value for the whole board, read by its name alone, in place of a value a cell.
   */
  over?: "faces" | "board";
}
/**
 * Claims by id, each a formula over the position true only where no line of moves finishes: `NoSolutionProof.noSolution`. Each is checked sound on small boards.
 */
export interface DeadEnds {
  [k: string]: Formula;
}
export interface SizeBound {
  min?: number;
  max?: number;
}
export interface MenuBoard {
  board: string;
  with?: string[];
  tier: string;
}
/**
 * By another setting's name, the choices it is left, by name, or the one value a flag has (`engine/game-id/only.ts`): the Custom dialog offers no others, a full ID asking one is refused, and the help says so.
 */
export interface SettingOnly {
  [k: string]: boolean | string[];
}
/**
 * A planning game's start, of pieces that the planner `journeys` plans (`engine/position/carve.ts`). The main piece stands on `main`, and each of `singles` is under a piece of one cell. Those are taken away, from the last cell of the last column up, until the planner finishes the board; then neighbors but the main piece are merged, in a random order of the edges between cells, each pair only where the planner still finishes it. `limit` is a number setting that only the deal reads, the most journeys a board may take. `layers` is each other layer, of 0 and 1 a cell, as the set of cells where it is 1. Each set reads the grid's geometry alone. The fewest journeys of the board dealt is its `par`, where `id` has one.
 */
export interface Carve {
  main: Formula;
  singles: Formula;
  layers: {
    [k: string]: Formula;
  };
  limit?: string;
}
/**
 * A planning game's start under a ruleset, of pieces that the planner `journeys` plans (`engine/position/scatter.ts`), whose every journey can be taken back. The main piece stands on `main`, and pieces of `shapes` are put down at random on `open`, turned and reflected every way, until `fill` of it is covered or none fits. No piece put down covers two cells of `crossed`. The start is then, of the positions they reach, one furthest from finishing within `limit`, as `carve` reads it. Dealt again unless it takes at least `least` journeys, or `limit` where that is lower, and strictly fewer under the ruleset `harder`, by its name: so each board needs its rule. A shape is its rows with `/` between them, `#` a cell of it and `.` none. `layers` and the sets are as `carve` has them.
 */
export interface Scatter {
  main: Formula;
  open: Formula;
  crossed: Formula;
  /**
   * @minItems 1
   */
  shapes: string[];
  fill: number;
  least: number;
  harder: string;
  layers: {
    [k: string]: Formula;
  };
  limit?: string;
}
/**
 * A value dealt first on the share of the cells option `share` gives, as a percentage, as symmetric as option `symmetry` asks (upstream's set_blacks, the choices none, 2-way mirror, 2-way rotational, 4-way mirror and 4-way rotational); or with `chance`, on each cell alone at that chance (upstream undead.c's mirrors); or with `opened`, on every cell the opening leaves (upstream crossing.c's walls). A list of values lays each cell one of them at random.
 */
export interface FirstCells {
  /**
   * Cells opened one at a time in a random order, and the value laid on every cell left, from the moment no two by two block lacks an open cell and the open cells are joined; a cell opened whose two by two block is then open on its other three sides is laid at once, so no such block is open whole (upstream crossing.c's crossing_gen_walls). With `symmetry`, each cell opened opens its orbit, where flag `when` is on or with no `when` always.
   */
  opened?: {
    symmetry?: "halfTurn" | "mirrorLeftRight" | "mirrorTopBottom" | "mirrorBothWays";
    when?: string;
  };
  value: number | number[];
  share?: string;
  symmetry?: string;
  /**
   * For a build or a uniform sample: first cells drawn again unless this holds of the clues they deal and the sizes, one formula or one by tier, each tier named, before the rest is drawn (upstream undead.c's sightlines no longer than the tier allows). It reads only the kinds the answer's domain reads.
   */
  keep?: ByTier;
  /**
   * The chance each cell is laid a value, the cells drawn again together until the share laid is `within`'s.
   */
  chance?: number;
  /**
   * The least and the most share of the cells `chance` lays (upstream undead.c's monsters at 0.48 to 0.78 of the squares, its mirrors the rest).
   */
  within?: {
    min: number;
    max: number;
  };
  /**
   * After each `every` draws the share goes up `step`, and past `top` starts over from the params' own: a layout few boards of the tier come from is left behind (upstream lightup.c's ramp of walls).
   */
  ramp?: {
    every: number;
    step: number;
    top: number;
  };
}
/**
 * What a technique says, wherever it is stated.
 */
export interface Statement {
  /**
   * The engine runs it as each value is placed (`place`), or as a fact strikes a value from a cell (`strike`), with its first binder bound to that cell, and not as a rung of the ladder. One run on striking only strikes.
   */
  on?: "place" | "strike";
  /**
   * The binders, as after `forall`: `x in S where P, y = t, ...`.
   */
  for: Binders;
  /**
   * Over the marks; absent is true.
   */
  premise?: Formula;
  /**
   * `strike(c, d)` and `place(c, d)` facts, joined by `and`, under `forall` where it ranges.
   */
  conclude: Formula;
  /**
   * What a hint step for a firing of this speaks of, each a formula over the technique's binding, read on the marks before the firing's facts are made (under the technique's own `with`).
   */
  says?: {
    /**
     * `each`: a step for every square the firing decides, each its own argument (its evidence is the outline less that square alone). `legs`: the same, the steps after the first continuing it. `value`: on a board of notes, a step for every value the firing strikes, from all the squares it strikes it in (Towers' heights). `whole`: on a board of notes, the values the firing places are one step, its move placing them all (Crossing's number written along its run), where the walk would make a step a square; a placed value may rule itself out of no other square. Absent, one step for the firing, but on a board of notes, which makes a placement's squares a step each.
     */
    shown?: "each" | "legs" | "value" | "whole";
    /**
     * Report, with the firing, what held in its `for ... where` and `premise`: the arm of an `or` that held, the member an `exists` held for, the supposition a `with` made, and each definition read. Read on a hint's path only.
     */
    witness?: boolean;
    /**
     * Report, with the firing, the elements whose marks its `for ... where` and `premise` read (`reads.cells`, `reads.edges`), for the engine to find what the firing rests on. Read on a hint's path only.
     */
    reads?: boolean;
    look?: Clause;
    follows?: Clause;
    move?: Clause;
    /**
     * A later leg of a journey (`shown: legs`): said after its move in place of `look` and `follows`, the reasoning the first leg gave as this square adds to it.
     */
    again?: Clause;
    /**
     * What a later leg says as its move, in place of `move`, where it differs; said with the `again` relation.
     */
    later?: Clause;
    terms?: SaidTerms;
    marks?: SaidMarks;
    /**
     * What a square the firing decides has of its own, read where the conclusion's `place` or `strike` makes it, in the conclusion's scope (a `forall` binder is live, and a `with` may be written): the step for that square takes these in place of the firing's, and a step for the firing takes the union of its squares' marks.
     */
    fact?: {
      terms?: {
        [k: string]: Formula;
      };
      marks?: {
        outline?: Formula;
        stripes?: Formula;
        strike?: Formula;
        strand?: Formula;
        reads?: Formula;
      };
      look?: Clause;
      follows?: Clause;
      move?: Clause;
      again?: Clause;
      later?: Clause;
      long?: Long;
      /**
       * Where a square's step reads differently by what holds where its fact is made, each `when` read in the conclusion's scope.
       */
      wordings?: Wordings;
    };
    wordings?: Wordings;
    long?: Long;
    /**
     * Where a step reads differently by what holds of the binding: each arm is a name and a condition, tried in order, the first true one winning, and adds its own `terms` and `marks` to the shared ones above. The step's kind is `<id>.<arm>`.
     */
    arms?: {
      [k: string]: {
        when: Formula;
        look?: Clause;
        follows?: Clause;
        move?: Clause;
        later?: Clause;
        wordings?: Wordings;
        long?: Long;
        terms?: SaidTerms;
        marks?: SaidMarks;
      };
    };
  };
}
/**
 * Named values the step's sentence reads, by name.
 */
export interface SaidTerms {
  [k: string]: SaidTerm;
}
/**
 * The elements a step marks, by the role they are marked in. The firing's own facts are ringed without being said; evidence is the outline's set less them.
 */
export interface SaidMarks {
  outline?: SaidMark;
  stripes?: SaidMark;
  strike?: SaidMark;
  /**
   * A set drawn apart from the outline (Singles' corner kept from being boxed in).
   */
  strand?: SaidMark;
  /**
   * Drawn in no role: the cells the premise reads that no other mark shows, which the hint's walk counts as read (a line a firing fills whole, as against one it only hatches).
   */
  reads?: SaidMark;
}
/**
 * The set marked in each of the step's roles, by sort, every one it declares.
 */
export interface Marks {
  outline?: {
    [k: string]: Formula;
  };
  stripes?: {
    [k: string]: Formula;
  };
  strand?: {
    [k: string]: Formula;
  };
}
/**
 * Each of the step's terms, every one it declares: a `number` or a `flag` by its formula, and a list of words by a formula for each word, or by the name of a fact of the planner that is one of the same words. The first word whose formula holds is said, and the last one's is `"true"`, so one always is.
 */
export interface Terms {
  [k: string]:
    | Formula
    | {
        [k: string]: Formula;
      }
    | {
        step: string;
        marks?: Marks;
        terms: Terms;
      };
}
/**
 * Kinds of hint step the game's own planner emits, which no technique's firing is: a note placed, a move chosen. Each declares what its sentence reads, the terms and marks the planner supplies, and its clauses, which the compiler checks as a technique's are. The planner names the kind and the wording is the first whose `when` holds.
 */
export interface Steps {
  [k: string]: {
    /**
     * The sort of the elements the step decides, which `{ring}` marks; or the sorts, where it decides elements of several (Numgame's two numbers and sign), each named by a reference (`{ring sign: …}`).
     */
    ring: string | string[];
    /**
     * Named values the planner supplies: `number`, said by the game's value words; `flag`, which an `{if flag: yes | no}` and a wording's `when` read; `unit`, a row, column, block or diagonal, said as its name by `{term}`; `values`, several numbers `{term}` says as a list by the game's value words, and whose count form `{term: one | several}` reads how many; a list of words, one of which the planner supplies and `{term}` says as it is (Netslide's tile shapes); or `{ clause: [steps] }`, the move of one of the steps named, which the planner names with what that step is told by and `{term}` says in place, its references with it (Slant's reasons a pair can't both slant one way); or `{ clauses: [steps] }`, several such moves `{term}` says as a list, "a, b and c" (Ascent's numbers a square must be near).
     */
    terms?: {
      [k: string]:
        | ("number" | "flag" | "unit" | "values")
        | string[]
        | {
            /**
             * @minItems 1
             */
            clause: string[];
          }
        | {
            /**
             * @minItems 1
             */
            clauses: string[];
          };
    };
    /**
     * The sorts of the elements the planner marks in each role, which a reference names (`{outline cell: ...}`); a mark's size is read in a `when` as `|outlineCell|`. `strike` marks the notes a step rules out (Wordguess's letters).
     */
    marks?: {
      outline?: string[];
      stripes?: string[];
      strand?: string[];
      strike?: string[];
    };
    /**
     * What the move works toward, said first as "Working on …:" (Fifteen's "tile 3"); with no `look` and no `effect`, the move serves it.
     */
    aim?: Clause;
    /**
     * How the move answers a danger the `look` names, said before it: "L. One way to avoid it: M." (Same Game's).
     */
    answers?: Clause;
    look?: Clause;
    follows?: Clause;
    move?: Clause;
    /**
     * What the move does, where no rule forces it: said after the move as an `effect` relation (Slide's "that makes room for the outlined block").
     */
    effect?: Clause;
    /**
     * A later leg's reasoning, said after its move where the planner says the step is one (`later`): an `again` relation (ABCD's "the same striped row").
     */
    again?: Clause;
    later?: Clause;
    wordings?: Wordings;
    long?: Long;
  };
}
/**
 * Techniques stated once, for every game that places them with `use`.
 */
export interface Library {
  library: string;
  steps?: Steps;
  techniques: {
    [k: string]: Statement;
  };
}
