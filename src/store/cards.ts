/**
 * What a player has of the games under one card (`puzzle/catalog-lookups.ts`).
 * Everything is stored by the game's own id, so a game listed as a ruleset of
 * another, or no longer listed as one, keeps what it had; the card shows what
 * any of its games has.
 */

import type { PuzzleId } from "../engine/contract/types.ts";
import { cardIds, cardOf, groupOf, newestCardIds } from "../puzzle/main/catalog.ts";
import type { CatalogOrder } from "./db.ts";
import { savedGames } from "./saved-games.ts";
import { settings } from "./settings.ts";

/** Whether the card is a favorite: any of its games is. */
export const isFavoriteCard = (cardId: PuzzleId): boolean =>
  groupOf(cardId).some((id) => settings.isFavoritePuzzle(id));

export function setFavoriteCard(cardId: PuzzleId, isFavorite: boolean): void {
  if (isFavorite) settings.setFavoritePuzzle(cardId, true);
  else for (const id of groupOf(cardId)) settings.setFavoritePuzzle(id, false);
}

/** Whether a board of any of the card's games is in progress. */
export const isCardInProgress = (cardId: PuzzleId): boolean =>
  groupOf(cardId).some((id) => savedGames.autoSavedPuzzles.has(id));

/** The game the card opens: the one of its games last open or played here,
 * else its own. */
export function openedFrom(cardId: PuzzleId): PuzzleId {
  const seen = (id: PuzzleId): number => settings.lastSeen.get(id) ?? 0;
  return groupOf(cardId).reduce((best, id) => (seen(id) > seen(best) ? id : best));
}

/** Every card, in `order`, or `null` while what decides it is still being
 * read. By when they were last played, those never played here follow by
 * name. */
export function cardsBy(order: CatalogOrder): readonly PuzzleId[] | null {
  switch (order) {
    case "name":
      return cardIds;
    case "newest":
      return newestCardIds;
    case "played": {
      if (settings.playedOrder === null) return null;
      const played = settings.playedOrder
        .map(cardOf)
        .filter((id) => cardIds.includes(id));
      return [...new Set([...played, ...cardIds])];
    }
  }
}

/** The cards played here, the most recently played first. */
export async function recentCards(): Promise<PuzzleId[]> {
  return [...new Set((await settings.recentlyPlayed()).map(cardOf))];
}
