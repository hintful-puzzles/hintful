import { describe, expect, it } from "vitest";
import type { GamePref } from "../../contract/game.ts";
import { dealt } from "../../testing/dealt.ts";
import { REGISTERED_GAMES } from "../../testing/enrollment.ts";
import { newNotesMode } from "../note-taking-cell.ts";
import {
  autoPencilPref,
  offersStickyPencil,
  pencilKeepHighlightPref,
  STICKY_PENCIL_HELP,
  stickyPencilPref,
} from "./pencil-prefs.ts";

describe("the shared pencil preferences", () => {
  const label = "When you place a number, remove it from pencil marks in its block";
  const cases = [
    ["sticky-pencil-mode", "sticky", stickyPencilPref()],
    ["pencil-keep-highlight", "keepHighlight", pencilKeepHighlightPref()],
    ["auto-pencil", "autoPencil", autoPencilPref(label)],
  ] as const;

  it.each(cases)(
    "%s drives its own field alone, under upstream's keyword",
    (kw, field, pref) => {
      expect([pref.kw, pref.type]).toEqual([kw, "boolean"]);
      if (pref.type !== "boolean") throw new Error("boolean pref");
      const off = { sticky: false, keepHighlight: false, autoPencil: false };
      const ui = { notes: newNotesMode({ ...off }) };
      expect(pref.get(ui)).toBe(false);
      pref.set(ui, true);
      expect(ui.notes.typing).toEqual({ ...off, [field]: true });
      expect(pref.get(ui)).toBe(true);
    },
  );

  it.each(cases)("%s throws on a board that types no notes", (_kw, _field, pref) => {
    for (const notes of [null, newNotesMode(null)])
      expect(() => pref.get({ notes })).toThrow("types no notes");
  });

  it("takes auto-pencil's label from the game, since it names that game's regions", () => {
    expect(autoPencilPref(label).name).toBe(label);
  });
});

// --- drift guard over every registered game -------------------------------

/** The labels that are the *collection's* wording, not a game's. A game
 * re-hand-rolling one of these would reintroduce exactly the divergence the
 * helpers exist to prevent — and a preference label is player-visible, so the
 * divergence would be too. `auto-pencil` is deliberately absent: its sentence
 * names the regions a placement clears, which genuinely differs per game. */
const SHARED_LABELS: Record<string, string> = {
  "sticky-pencil-mode": stickyPencilPref().name,
  "pencil-keep-highlight": pencilKeepHighlightPref().name,
};

describe("Every game offering a shared pencil preference uses the shared wording", () => {
  it("has no game hand-rolling a divergent label", () => {
    const offenders: string[] = [];
    const seen = new Map<string, number>();
    for (const [id, game] of REGISTERED_GAMES) {
      const prefs = game.prefs ?? [];
      for (const pref of prefs) {
        const shared = SHARED_LABELS[pref.kw];
        if (shared === undefined) continue;
        seen.set(pref.kw, (seen.get(pref.kw) ?? 0) + 1);
        if (pref.name !== shared) offenders.push(`${id}/${pref.kw}: "${pref.name}"`);
      }
    }
    expect(offenders).toEqual([]);
    // A guard that matched nothing would pass silently for ever, so pin that
    // the shared prefs are actually reached.
    expect(seen.get("sticky-pencil-mode") ?? 0).toBeGreaterThanOrEqual(10);
    expect(seen.get("pencil-keep-highlight") ?? 0).toBeGreaterThanOrEqual(5);
  });
});

describe("Every game offering sticky pencil mode starts with it on", () => {
  // `STICKY_PENCIL_HELP` tells the reader of every such game's help page to
  // turn the preference off, so a game starting with it off makes its own
  // page wrong.
  const offering = REGISTERED_GAMES.filter(([, game]) => offersStickyPencil(game));

  it("found the games that offer it", () => {
    expect(offering.length).toBeGreaterThanOrEqual(10);
  });

  it.each(offering)("%s", (_id, game) => {
    const params = game.defaultParams();
    const state = game.newState(params, dealt(game, params).desc);
    const pref = (game.prefs as GamePref<unknown>[]).find(
      (p) => p.kw === "sticky-pencil-mode",
    );
    expect(pref?.get(game.newUi(state))).toBe(true);
    expect(STICKY_PENCIL_HELP).toContain(`turn off **${pref?.name}**`);
  });
});
