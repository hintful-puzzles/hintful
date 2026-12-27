/**
 * A game's help page, rendered from its description's `help`: the markdown
 * the help build's transforms take, and what the tests that read a page read.
 * The order of the sections and every heading are written here, once, so a
 * description cannot lack one or misplace it.
 *
 * It imports nothing of the engine, so the help build's configuration can
 * import it: what it needs of the game arrives as `PageFacts`.
 */

import { type Clause, printClause } from "../language/narration.ts";
import { type HelpJson, isLibrary } from "./description.ts";
import { DescriptionError } from "./errors.ts";
import { loadDescriptionFile } from "./load.ts";
import { descriptionPath } from "./paths.ts";
import { DEAD_END_HELP, speaksOfDeadEnds } from "./rival-verdicts.ts";

/** What a page needs of its game. */
export interface PageFacts {
  /** The catalog's name. */
  name: string;
  /** The page's title: the name, with the ruleset where the game is one of a
   * group. */
  title: string;
  /** The rulesets of the game's group (`groupMarkdown`), or `null` where the
   * catalog lists no other game beside it. */
  group: string | null;
  /** Whether the game declares rulesets, which makes it several puzzles. */
  rulesets: boolean;
  /** The placeholder the build replaces with the parameter list. */
  parameters: string;
  /** The placeholder the build replaces with the touch sentence. */
  touch: string;
}

/** The list of a group's rulesets, the same on each of its games' pages but
 * for which it is on: each by its rule, and the others by a link to theirs.
 * `null` for no rulesets. */
export function groupMarkdown(
  name: string,
  rulesets: readonly { puzzleId: string; name: string; rule: string }[],
  id: string,
): string | null {
  if (rulesets.length === 0) return null;
  const lines = rulesets.map((r) =>
    r.puzzleId === id
      ? `* ${r.name} (this page): ${r.rule}`
      : `* [${r.name}](${r.puzzleId}): ${r.rule}`,
  );
  return `The Type menu offers ${name} in more than one mode:\n\n${lines.join("\n")}`;
}

/** What every page's Hints open with: that a hint teaches, whatever the game.
 * What the hint reads and how it chooses are the game's to say after it. */
export const HINT_HELP =
  "**Hint** explains the next step rather than simply making it.";

/** The same said by a page itself, which the renderer refuses. */
const OWN_HINT_HELP = /rather\s+than\s+(?:simply\s+)?(?:making|drawing|moving)\s+it\b/;

const groupSection = ({ group }: PageFacts): string[] =>
  group === null ? [] : ["## Game modes", group];

/** A callout's words as the page says them, each reference its words alone:
 * the sentence the example view says (`play-out.test.ts` compares them). */
export function calloutText(says: Clause): string {
  const words = printClause(says).replace(/\{\w+ \w+:\s*([^{}]*?)\s*\}/g, "$1");
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
}

function hintsSection(
  { hints }: HelpJson,
  where: string,
  prose: (text: string, field: string) => string,
): string[] {
  if (hints === undefined) return [];
  if (OWN_HINT_HELP.test(hints))
    throw new DescriptionError(
      `${where}: help.hints says a hint explains rather than makes the step, which opens every page's Hints`,
    );
  return ["## Hints", `${HINT_HELP} ${prose(hints, "hints")}`];
}

function parametersSection(
  { parameters: { before, after } = {} }: HelpJson,
  facts: PageFacts,
  prose: (text: string, field: string) => string,
): string[] {
  return [
    `## ${facts.name} parameters`,
    ...(before === undefined ? [] : [prose(before, "parameters.before")]),
    facts.parameters,
    ...(after === undefined ? [] : [prose(after, "parameters.after")]),
  ];
}

/**
 * The page `help` renders to. A heading or the parameter list is the
 * renderer's, so a prose field that writes one is refused; a `###`
 * subheading is the section's own.
 */
export function renderHelpPage(
  help: HelpJson,
  facts: PageFacts,
  where: string,
): string {
  const prose = (text: string, field: string): string => {
    const heading = /^#{1,2}\s/m.exec(text);
    if (heading)
      throw new DescriptionError(
        `${where}: help.${field} writes a heading ("${text.slice(heading.index).split("\n")[0]}"); give it a section of its own`,
      );
    for (const [placeholder, home] of [
      [facts.parameters, "in its parameters section"],
      [facts.touch, "at the start of its Controls"],
    ])
      if (text.includes(placeholder))
        throw new DescriptionError(
          `${where}: help.${field} writes ${placeholder}, which the page puts ${home}`,
        );
    return text.trimEnd();
  };
  // Nothing but the rules comes between the title and the first `##`: the
  // first-open card shows that span.
  const parts = [
    `# ${facts.title}`,
    prose(help.rules, "rules"),
    ...groupSection(facts),
    "## Controls",
    facts.touch,
    prose(help.controls, "controls"),
  ];
  if (help.callouts !== undefined)
    parts.push(
      "## On a solved board",
      help.callouts.map((c) => `* ${calloutText(c.says)}`).join("\n"),
    );
  for (const [i, s] of (help.sections ?? []).entries())
    parts.push(`## ${s.heading}`, prose(s.body, `sections[${i}]`));
  if (help.origins !== undefined)
    parts.push(
      facts.rulesets
        ? "## Where the puzzles come from"
        : "## Where the puzzle comes from",
      prose(help.origins, "origins"),
    );
  parts.push(...hintsSection(help, where, prose));
  parts.push(...parametersSection(help, facts, prose));
  return `${parts.join("\n\n")}\n`;
}

/** The help page of cataloged game `id`, whose description reads `text`. */
export function gameHelpPage(id: string, text: string, facts: PageFacts): string {
  const where = descriptionPath(id);
  const file = loadDescriptionFile(text, where);
  if (isLibrary(file) || file.help === undefined)
    throw new DescriptionError(`${where}: a cataloged game's description carries help`);
  if (file.game !== id) throw new DescriptionError(`${where}: game is "${file.game}"`);
  const { help } = file;
  const says = "steps" in file && file.produces === "position";
  if (help.hints === undefined || !says || !speaksOfDeadEnds(file.steps))
    return renderHelpPage(help, facts, where);
  const hints = `${help.hints.trimEnd()}\n\n${DEAD_END_HELP}`;
  return renderHelpPage({ ...help, hints }, facts, where);
}
