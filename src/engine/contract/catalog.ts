/**
 * What a game declares about itself for the catalog, in its description's
 * `catalog:`: the shape of the entry, and the families it names one of. The
 * compiler writes the entries into one module (`src/generated/catalog.ts`),
 * which the app asks through lookups (`src/puzzle/catalog-lookups.ts`); the engine imports
 * nothing of the app, so this is where the shape is declared.
 *
 * The upstream games' entries came from upstream's `puzzle()` calls in its
 * CMake files, verified field for field against the last catalog generated
 * from them.
 */

/**
 * The families, in the order the home screen offers them: every game is in
 * exactly one (owner, 2026-09-19). The order runs from pure pencil-and-paper
 * logic toward games of moving pieces and hidden information.
 *
 * A family's `label` is the player's word for it, so it is also a search term:
 * typing "shading" finds the shading puzzles whether or not their objectives
 * say so.
 */
export const puzzleFamilies = [
  { id: "latin", label: "Latin squares" },
  { id: "numbers", label: "Numbers & letters" },
  { id: "objects", label: "Placing objects" },
  { id: "shading", label: "Shading" },
  { id: "lines", label: "Lines & paths" },
  { id: "regions", label: "Regions" },
  { id: "rearranging", label: "Rearranging" },
  { id: "moves", label: "Moves & planning" },
  { id: "hidden", label: "Hidden information" },
] as const;

export type PuzzleFamily = (typeof puzzleFamilies)[number]["id"];

/** One puzzle of a game that is several: what a player picks it by, and the
 * rule that sets it apart, as a phrase that ends in a full stop. */
export interface CatalogRuleset {
  readonly name: string;
  readonly rule: string;
}

/** What every entry carries, listed as a game or as a ruleset. */
interface AnyEntry {
  /**
   * Other names this puzzle is widely known by, for search to match on.
   *
   * A player hunts for the word they know a puzzle by, and this collection
   * renames most of them: Sudoku is Solo, Nonogram is Pattern, Minesweeper is
   * Mines. Without this the home screen's search box answers "no puzzle
   * matches" to the single most likely first query anyone types.
   *
   * **A declaration a mechanism consumes, not a manifest** — search reads it,
   * nothing asserts a game's membership from it, and a game with no other name
   * simply has none. Where a game's own help page states one ("known as
   * *Hakyuu*"), `catalog-aliases.test.ts` requires it to appear here, so the
   * two cannot disagree; the rest are the standard names the puzzle is
   * documented under everywhere. A name nobody could verify is left out, since
   * a wrong alias sends a player to the wrong game.
   */
  aliases?: readonly string[];
  /** Where the puzzle comes from: Simon Tatham's collection, the unreleased
   * puzzles ported with it, or this app's own, which has no upstream. */
  collection: "original" | "unreleased" | "own";
  /**
   * The puzzles a reader may know this one as elsewhere, as the "All the
   * puzzles" help page shows them (`game-lists.ts`): markdown,
   * with a trademark marked ® and a name in its own script beside it.
   *
   * Not `aliases`, which are what a player types into search: plain
   * spellings, and names of the puzzle itself only. This names related
   * puzzles too (Killer Sudoku beside Solo), and a search for one should not
   * find the other.
   */
  similar?: string;
}

/** The entry of a game with a card of its own. */
export interface PuzzleData extends AnyEntry {
  name: string;
  description: string;
  objective: string;
  /**
   * The one family this puzzle belongs to — what a player browses the
   * collection by ("what else is like this one?"), and what maintenance work
   * names a corpus by ("the Latin squares").
   *
   * **A declaration a mechanism consumes, not a manifest**: the home screen's
   * family chips, the search box and the quick-switch all read it, and nothing
   * enrolls a game in a guard from it. Where code can vouch for a family,
   * `catalog-families.test.ts` holds the tag to the code, so the two cannot
   * disagree. `description` looks like this field and is not one: it is a
   * per-game subtitle, nearly unique per game.
   */
  family: PuzzleFamily;
  /** What its own puzzle is called beside the games listed as its rulesets,
   * where any is. */
  ruleset?: CatalogRuleset;
  /** The rulesets its description states, which the compiler reads there. */
  rulesets?: readonly CatalogRuleset[];
  // Whether a game is a draft is not here: the home screen reads it from the
  // game's own contract sections, computed at build time
  // (`vite-plugins/draft-puzzles.ts`).
}

/**
 * The entry of a whole game listed as a ruleset of another: the app shows the
 * two as one, under the other's card. Its id stays its own, and with it a
 * player's saves, links and preferences, so listing a game either way is an
 * edit to this block alone.
 */
export interface ListedRuleset extends AnyEntry {
  ruleset: CatalogRuleset & {
    /** The id of the game it is listed under, which is listed under none. */
    readonly of: string;
  };
}

export type CatalogEntry = PuzzleData | ListedRuleset;

/** The generated catalog: every game's entry, by id, in id order. */
export type Catalog = Readonly<Record<string, CatalogEntry>>;
