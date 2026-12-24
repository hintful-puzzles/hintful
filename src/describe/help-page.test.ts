import { describe, expect, it } from "vitest";
import { PARAMETERS_PLACEHOLDER } from "../engine/game-id/param-help.ts";
import { TOUCH_PLACEHOLDER } from "../engine/input/touch-help.ts";
import { parseClause } from "../language/clause-notation.ts";
import type { HelpJson } from "./description.ts";
import { parse, parseBinders } from "./expr.ts";
import { groupMarkdown, renderHelpPage } from "./help-page.ts";

const facts = {
  name: "Test",
  title: "Test",
  group: null,
  rulesets: false,
  parameters: PARAMETERS_PLACEHOLDER,
  touch: TOUCH_PLACEHOLDER,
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
        "Hint words.",
        "## Test parameters",
        "Before.",
        PARAMETERS_PLACEHOLDER,
        "After.",
      ].join("\n\n")}\n`,
    );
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

  it("refuses the touch sentence's placeholder in a prose field", () => {
    const bad = { ...help, controls: `${TOUCH_PLACEHOLDER}\n\nClick.` };
    expect(() => renderHelpPage(bad, facts, "t.yaml")).toThrow(
      /^t\.yaml: help\.controls writes \{\{touch\}\}/,
    );
  });
});
