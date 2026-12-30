import { describe, expect, it } from "vitest";
import { SEARCH_TIER } from "../engine/contract/difficulty.ts";
import { PARAMETERS_PLACEHOLDER } from "../engine/game-id/param-help.ts";
import { TOUCH_PLACEHOLDER } from "../engine/input/touch-help.ts";
import { parseClause } from "../language/clause-notation.ts";
import type { HelpJson } from "./description.ts";
import { parse, parseBinders } from "./expr.ts";
import {
  gameHelpPage,
  groupMarkdown,
  HINT_HELP,
  renderHelpPage,
  searchHelp,
} from "./help-page.ts";
import { gameDescriptions } from "./help-pages.ts";
import { DEAD_END_HELP } from "./rival-verdicts.ts";

const facts = {
  name: "Test",
  title: "Test",
  group: null,
  rulesets: false,
  parameters: PARAMETERS_PLACEHOLDER,
  touch: TOUCH_PLACEHOLDER,
  searchTier: SEARCH_TIER,
};

const help: HelpJson = {
  rules: "Play it.",
  controls: "Click.\n\n### Keyboard\n\nType.",
  callouts: [
    {
      for: parseBinders("c in cells"),
      marks: { outline: { number: parse("{c}") } },
      says: parseClause("{outline number: a number} counts its mines"),
    },
  ],
  sections: [{ heading: "Notes", body: "A note." }],
  origins: "Invented by someone.",
  hints: "Hint words.",
  parameters: { before: "Before.", after: "After." },
};

describe("a help page rendered from its description", () => {
  it("writes the sections in the one order, under the renderer's headings", () => {
    expect(renderHelpPage(help, facts, "t.yaml")).toBe(
      `${[
        "# Test",
        "Play it.",
        "## Controls",
        TOUCH_PLACEHOLDER,
        "Click.\n\n### Keyboard\n\nType.",
        "## On a solved board",
        "* A number counts its mines.",
        "## Notes",
        "A note.",
        "## Where the puzzle comes from",
        "Invented by someone.",
        "## Hints",
        `${HINT_HELP} Hint words.`,
        "## Test parameters",
        "Before.",
        PARAMETERS_PLACEHOLDER,
        "After.",
      ].join("\n\n")}\n`,
    );
  });

  it("says what a dead end is at the end of the Hints that speak of one", () => {
    const page = (id: string) =>
      gameHelpPage(
        id,
        gameDescriptions.get(`src/games/${id}/${id}.description.yaml`) as string,
        facts,
      );
    // Pegs says it by a verdict, Ball Sort by the phrase; Net's are of a wire.
    for (const id of ["pegs", "ballsort"])
      expect(page(id), id).toContain(`\n\n${DEAD_END_HELP}\n\n## Test parameters`);
    for (const id of ["net", "slide"])
      expect(page(id), id).not.toContain(DEAD_END_HELP);
  });

  describe("of a game with an Unreasonable level", () => {
    const textOf = (id: string) =>
      gameDescriptions.get(`src/games/${id}/${id}.description.yaml`) as string;

    it("ends the Hints with what the level means, and the game's advice", () => {
      const page = (id: string) => gameHelpPage(id, textOf(id), facts);
      expect(page("map")).toContain(
        `\n\n${searchHelp(SEARCH_TIER)}\n\n## Test parameters`,
      );
      expect(page("clusters")).toContain(searchHelp(SEARCH_TIER, "a piece"));
      // Lamps' hint finishes every board, so it has no such level.
      expect(page("lamps")).not.toContain("Unreasonable");
    });

    it("refuses a page that speaks of the level itself, or advises without one", () => {
      const hints = textOf("map").replace(
        "  hints: |-\n",
        "$&    On an Unreasonable board, guess.\n\n",
      );
      expect(() => gameHelpPage("map", hints, facts)).toThrow(/speaks of Unreasonable/);
      const advice = textOf("lamps").replace("\nhelp:\n", "$&  tryFirst: a switch\n");
      expect(() => gameHelpPage("lamps", advice, facts)).toThrow(/tryFirst is for/);
    });
  });

  it("lists a group's rulesets between its rules and its Controls", () => {
    const rulesets = [
      { puzzleId: "test", name: "Plain", rule: "As it is." },
      { puzzleId: "other", name: "Bent", rule: "It bends." },
    ];
    const group = groupMarkdown("Test", rulesets, "test");
    const page = renderHelpPage(
      help,
      { ...facts, title: "Test: Plain", group },
      "t.yaml",
    );
    expect(page).toContain(
      "# Test: Plain\n\nPlay it.\n\n## Game modes\n\nThe Type menu offers Test in more " +
        "than one mode:\n\n* Plain (this page): As it is.\n* [Bent](other): It bends.\n\n" +
        "## Controls",
    );
    expect(groupMarkdown("Test", [], "test")).toBeNull();
  });

  it("heads a game with rulesets' origins in the plural", () => {
    expect(renderHelpPage(help, { ...facts, rulesets: true }, "t.yaml")).toContain(
      "\n## Where the puzzles come from\n",
    );
  });

  it("writes the parameter list where a page has no prose for it", () => {
    const page = renderHelpPage({ rules: "r", controls: "c" }, facts, "t.yaml");
    expect(page.endsWith(`## Test parameters\n\n${PARAMETERS_PLACEHOLDER}\n`)).toBe(
      true,
    );
  });

  it("refuses a section heading in a prose field, naming the file and field", () => {
    const bad = { ...help, controls: "Click.\n\n## Keyboard\n\nType." };
    expect(() => renderHelpPage(bad, facts, "t.yaml")).toThrow(
      /^t\.yaml: help\.controls writes a heading \("## Keyboard"\)/,
    );
  });

  it("refuses the parameter list's placeholder in a prose field", () => {
    const bad = { ...help, hints: `Hints. ${PARAMETERS_PLACEHOLDER}` };
    expect(() => renderHelpPage(bad, facts, "t.yaml")).toThrow(
      /^t\.yaml: help\.hints writes \{\{parameters\}\}/,
    );
  });

  it("refuses a page that says for itself that a hint explains its step", () => {
    const own = "**Hint** shows the next slide rather than\nsimply making it.";
    expect(() => renderHelpPage({ ...help, hints: own }, facts, "t.yaml")).toThrow(
      /^t\.yaml: help\.hints says a hint explains/,
    );
  });

  it("refuses the touch sentence's placeholder in a prose field", () => {
    const bad = { ...help, controls: `${TOUCH_PLACEHOLDER}\n\nClick.` };
    expect(() => renderHelpPage(bad, facts, "t.yaml")).toThrow(
      /^t\.yaml: help\.controls writes \{\{touch\}\}/,
    );
  });
});
