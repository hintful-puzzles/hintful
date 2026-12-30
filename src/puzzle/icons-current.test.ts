/**
 * Every catalog icon shows its game as the game is drawn now: each draws the
 * position its icon was made from (`src/assets/icons/<puzzleId>-icon.json`) as
 * it did when the pictures were made.
 *
 * The digest is of the draw record and not of pixels, which differ by machine,
 * so this says that the drawing changed and never what a picture looks like.
 */
import { describe, expect, it } from "vitest";
import { puzzleIds } from "./main/catalog.ts";
import { digestOf, STORED_ICONS } from "./testing/icon-picture.ts";

describe("every icon shows its game as it is drawn now", () => {
  it.each(puzzleIds)("%s", async (puzzleId) => {
    const icon = STORED_ICONS.get(puzzleId);
    if (icon === undefined)
      throw new Error(
        `${puzzleId} has no icon: npm run icons -- ${puzzleId} --id <game id> --steps <n>, ` +
          "and look at the pictures (scripts/icons.ts)",
      );
    expect(
      await digestOf(puzzleId, icon),
      `${puzzleId} is drawn differently from its icon: npm run icons -- ${puzzleId}, ` +
        "and look at the pictures",
    ).toBe(icon.drawn);
  });

  it("stores no icon of a game that is gone", () => {
    expect([...STORED_ICONS.keys()].filter((id) => !puzzleIds.includes(id))).toEqual(
      [],
    );
  });
});
