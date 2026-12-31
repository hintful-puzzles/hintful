// @vitest-environment happy-dom
/** What a card shows of its games, on the collection's own first group and the
 * real settings store: each is stored by the game's own id. */

import { effect } from "signal-utils/subtle/microtask-effect";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cardIds, cardOf, puzzleIds } from "../puzzle/main/catalog.ts";
import {
  cardsBy,
  isFavoriteCard,
  openedFrom,
  recentCards,
  setFavoriteCard,
} from "./cards.ts";
import { settings } from "./settings.ts";

const listed = puzzleIds.find((id) => cardOf(id) !== id) ?? "";
const card = cardOf(listed);
let stop = () => {};

beforeEach(async () => {
  expect(cardIds).toContain(card);
  expect(listed).not.toBe("");
  await settings.loaded;
  await settings.clearAllSettings();
  // A live query answers only while it is watched, as a screen does.
  stop = effect(() => void [settings.lastSeen, settings.playedOrder]);
});
afterEach(() => stop());

it("is a favorite where any of its games was, and none is once it is not", () => {
  settings.setFavoritePuzzle(listed, true);
  expect(isFavoriteCard(card)).toBe(true);
  setFavoriteCard(card, false);
  expect(isFavoriteCard(card)).toBe(false);
  expect(settings.isFavoritePuzzle(listed)).toBe(false);
  setFavoriteCard(card, true);
  expect(isFavoriteCard(card)).toBe(true);
});

it("opens the game last open or played, and at first its own", async () => {
  expect(openedFrom(card)).toBe(card);
  await settings.setLastPlayed(listed, 1000);
  await vi.waitFor(() => expect(openedFrom(card)).toBe(listed));
  await settings.setLastOpened(card, 2000);
  await vi.waitFor(() => expect(openedFrom(card)).toBe(card));
});

it("is listed once in every order, and first when a game of it was played last", async () => {
  await settings.setLastPlayed("net", 1000);
  await settings.setLastPlayed(listed, 2000);
  await vi.waitFor(() => expect(cardsBy("played")?.slice(0, 2)).toEqual([card, "net"]));
  for (const order of ["name", "newest", "played"] as const)
    expect(cardsBy(order)?.toSorted()).toEqual(cardIds.toSorted());
  const unplayed = cardIds.filter((id) => id !== card && id !== "net");
  expect(cardsBy("played")?.slice(2)).toEqual(unplayed);
});

it("is listed once among the recent, whichever of its games were", async () => {
  await settings.setLastPlayed(card, 1000);
  await settings.setLastPlayed("net", 2000);
  await settings.setLastPlayed(listed, 3000);
  expect(await recentCards()).toEqual([card, "net"]);
});
