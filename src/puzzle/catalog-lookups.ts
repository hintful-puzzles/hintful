/**
 * What the app asks of the catalog. A game may be listed as a ruleset of
 * another (`engine/contract/catalog.ts`): the two keep their own ids, pages,
 * saves and links, and are shown as one **group**, under the card of the game
 * they are listed under. So there are two populations here, and each reader
 * wants one of them: the `puzzleIds` a page, a save or a game's code is kept
 * by, and the `cardIds` a player chooses among.
 *
 * It is given the catalog and imports only types, so the Vite config may
 * import it; the app's own answers are `main/catalog.ts`'s.
 */

import type {
  Catalog,
  CatalogEntry,
  CatalogRuleset,
  ListedRuleset,
  PuzzleData,
  PuzzleFamily,
} from "../engine/contract/catalog.ts";

/** One ruleset of a group, and the game that plays it. */
interface GroupRuleset extends CatalogRuleset {
  readonly puzzleId: string;
}

const isListed = (entry: CatalogEntry): entry is ListedRuleset =>
  entry.ruleset !== undefined && "of" in entry.ruleset;

/** Each lookup is a field, so that `main/catalog.ts` may name them apart. */
export class CatalogLookups {
  constructor(private readonly catalog: Catalog) {}

  private readonly entryOf = (id: string): CatalogEntry | null =>
    Object.hasOwn(this.catalog, id) ? this.catalog[id] : null;

  readonly isPuzzle = (id: string): boolean => this.entryOf(id) !== null;

  /** The game whose card `id` is under: itself, or the one it is a ruleset
   * of. An id the catalog does not know is its own. */
  readonly cardOf = (id: string): string => {
    const entry = this.entryOf(id);
    return entry !== null && isListed(entry) ? entry.ruleset.of : id;
  };

  /** Every game's id, sorted. */
  get puzzleIds(): readonly string[] {
    return Object.keys(this.catalog);
  }

  /** The games with a card of their own, sorted by name: the order the home screen
   * and the menus use. */
  get cardIds(): readonly string[] {
    return this.puzzleIds
      .filter((id) => this.cardOf(id) === id)
      .sort((a, b) => this.nameOf(a).localeCompare(this.nameOf(b), "en"));
  }

  /** The cards, the one added last first, and those of one day by name. A
   * ruleset listed under a card later does not move it: the card is not new. */
  get newestCardIds(): readonly string[] {
    const added = (id: string): string => this.cardData(id)?.added ?? "";
    return this.cardIds.toSorted((a, b) =>
      added(a) === added(b) ? 0 : added(a) < added(b) ? 1 : -1,
    );
  }

  /** What the card game `id` is under says of it, or `null` for an id the
   * catalog does not know. */
  readonly cardData = (id: string): PuzzleData | null => {
    const entry = this.entryOf(this.cardOf(id));
    return entry === null || isListed(entry) ? null : entry;
  };

  /** Every game under `id`'s card, that card's own first. */
  readonly groupOf = (id: string): readonly string[] => {
    const card = this.cardOf(id);
    const others = this.puzzleIds.filter((p) => p !== card && this.cardOf(p) === card);
    return [card, ...others];
  };

  /** The rulesets of `id`'s group, in the one order they are shown in, or
   * none where nothing is listed beside it: a game whose description states
   * its rulesets offers those itself. */
  readonly rulesetsOf = (id: string): readonly GroupRuleset[] => {
    const group = this.groupOf(id);
    if (group.length < 2) return [];
    return group.flatMap((puzzleId) => {
      const entry = this.entryOf(puzzleId);
      if (entry === null) return [];
      const own = (isListed(entry) ? undefined : entry.rulesets) ?? [];
      const stated = entry.ruleset === undefined ? own : [entry.ruleset];
      return stated.map(({ name, rule }) => ({ puzzleId, name, rule }));
    });
  };

  /** What sets game `id` apart in its group: the ruleset its entry names, or
   * `null` where it has none beside it, or names several itself. */
  readonly rulesetOf = (id: string): GroupRuleset | null => {
    const own = this.rulesetsOf(id).filter((r) => r.puzzleId === id);
    return own.length === 1 ? own[0] : null;
  };

  /** What game `id` is called: its card's name, which its page is headed by.
   * An unknown id is its own name. */
  readonly nameOf = (id: string): string => this.cardData(id)?.name ?? id;

  /** `nameOf`, with its ruleset where it is one of a group, for a place that
   * tells the games of one apart. */
  readonly titleOf = (id: string): string => {
    const ruleset = this.rulesetOf(id);
    return ruleset === null ? this.nameOf(id) : `${this.nameOf(id)}: ${ruleset.name}`;
  };

  /** The path game `id` is at, its page and its help page alike: its name, in
   * plain lowercase letters and digits. A game listed as a ruleset shares its
   * card's name, so it is at its id. */
  readonly addressOf = (id: string): string =>
    this.cardOf(id) === id
      ? this.nameOf(id)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "")
      : id;

  /** The game at `address`, or `null`. A game is at its id as well, where a
   * link made before it had its name still points. */
  readonly gameAt = (address: string): string | null =>
    this.isPuzzle(address)
      ? address
      : (this.puzzleIds.find((id) => this.addressOf(id) === address) ?? null);

  /** The other names game `id` is known by. */
  readonly aliasesOf = (id: string): readonly string[] =>
    this.entryOf(id)?.aliases ?? [];

  /** The other names the games of `id`'s group are known by, and their
   * rulesets' names. */
  readonly otherNames = (id: string): readonly string[] => [
    ...this.groupOf(id).flatMap(this.aliasesOf),
    ...this.rulesetsOf(id).map((r) => r.name),
  ];

  /** The puzzles a reader may know `id`'s group as elsewhere, as markdown. */
  readonly similarTo = (id: string): string =>
    this.groupOf(id)
      .flatMap((p) => this.entryOf(p)?.similar ?? [])
      .join(", ");

  /** Where game `id` comes from. */
  readonly collectionOf = (id: string): CatalogEntry["collection"] | null =>
    this.entryOf(id)?.collection ?? null;

  /** The cards in `family`, in catalog order. This is the query to write
   * wherever a family is the population, so that it stays true as games join,
   * where a list typed out would not. */
  readonly puzzlesInFamily = (family: PuzzleFamily): readonly string[] =>
    this.cardIds.filter((id) => this.cardData(id)?.family === family);
}
