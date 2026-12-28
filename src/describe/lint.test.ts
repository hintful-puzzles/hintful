/**
 * Each check `npm run describe` makes of a description, seen to fire on a
 * planted wording or formula and to pass the same one put right. That every
 * description passes them is `compile.test.ts`'s.
 */
import { describe, expect, it } from "vitest";
import type { LibraryJson, StatedSays } from "./description.ts";
import { lintDescription } from "./lint.ts";
import { loadDescriptionFile, treesOf, type Written } from "./load.ts";

/** A library of one technique that says `says`, read from `forClause`. */
const library = (says: Written<StatedSays>, forClause = "c in cells"): LibraryJson =>
  treesOf<LibraryJson>({
    library: "t",
    techniques: { x: { for: forClause, conclude: "strike(c, 1)", says } },
  });

const messages = (says: Written<StatedSays>, forClause?: string): string[] =>
  lintDescription(library(says, forClause)).map(
    (f) => `${f.error ? "E" : "W"} ${f.message}`,
  );

describe("npm run describe holds a wording to the render's rules", () => {
  it("passes a wording that keeps them", () => {
    expect(
      messages({
        look: "{outline: the outlined square} sees 2",
        move: "{ring} must go",
      }),
    ).toEqual([]);
  });

  it.each([
    ["a place word outside a reference", "a 2 there would see {outline}", /"there"/],
    ["a role's word outside a reference", "the outlined square sees 2", /"outlined"/],
    ["a retired verb", "{outline} would rule out 2", /"rule out", a retired phrase/],
    ["a retired closing", "{outline} is out", /"is out", a retired phrase/],
    [
      "a bare pro-form as a reference",
      "{outline: the rest} sees 2",
      /a bare "the rest"/,
    ],
    ["a clause as a reference", "{outline: the square must be 2} holds", /is a clause/],
    [
      "another role's word in a reference",
      "{outline: the ringed square} sees 2",
      /says "ringed"/,
    ],
    [
      "one deictic noun in two roles",
      "{outline: this square} sees {ring: this square}",
      /beside another reference/,
    ],
    [
      "a fault in one form of an if only",
      "{outline} sees {if f: 2 | 2 there}",
      /"there"/,
    ],
  ])("refuses %s", (_, look, why) => {
    const found = messages({ look, move: "{ring} must go" });
    expect(found.length).toBeGreaterThan(0);
    expect(found.join("\n")).toMatch(why);
  });
});

describe("npm run describe reads the steps a board words outside its techniques", () => {
  const texts = import.meta.glob<string>(
    "../engine/testing/fixtures/*/*.description.yaml",
    { query: "?raw", import: "default", eager: true },
  );
  /** What is found of a fixture whose text is changed from `was` to `now`. */
  const found = (fixture: string, was: string, now: string): string[] => {
    const file = `../engine/testing/fixtures/${fixture}/${fixture}.description.yaml`;
    const text = texts[file];
    expect(text).toContain(was);
    return lintDescription(loadDescriptionFile(text.replace(was, now), file)).map(
      (f) => `${f.where}: ${f.message}`,
    );
  };

  it.each([
    [
      "a board of cards",
      "supposing",
      "move: combine them",
      "move: combine those there",
    ],
    [
      "a kind probed by rows",
      "guessing",
      "look: nothing is scored yet",
      "look: nothing there",
    ],
    [
      "a kind probed at a slot",
      "sounding",
      "every beam goes where it went",
      "it goes there",
    ],
  ])("refuses a place word in %s", (_, fixture, was, now) => {
    expect(found(fixture, was, was)).toEqual([]);
    expect(found(fixture, was, now)).toEqual([expect.stringMatching(/"th(ere|ose)"/)]);
  });

  it("refuses evidence marked only after the move", () => {
    const look = "look: nothing is scored yet\n          ";
    const effect = 'effect: "whatever they score';
    const marked =
      'effect: "{outline: the outlined row} scores, and whatever they score';
    const step = `${look}move: "guess {ring: the ringed numbers}"\n          ${effect}`;
    const late = step.replace(effect, marked);
    expect(found("guessing", step, late), "beside a look").toEqual([]);
    expect(found("guessing", step, late.replace(look, ""))).toEqual([
      expect.stringMatching(/after its move/),
    ]);
  });
});

describe("npm run describe bounds a wording's length", () => {
  const long = `{outline} ${"sees a long way ".repeat(7)}`;

  it("refuses a wording past the limit on every board", () => {
    expect(messages({ look: long, move: "{ring} must go" }).join("\n")).toMatch(
      /runs to \d+ characters at its shortest/,
    );
  });

  it("passes one that only its longest fit runs past", () => {
    expect(
      messages({
        look: `{outline} sees {fit: ${"far ".repeat(30)}| near}`,
        move: "{ring} must go",
      }),
    ).toEqual([]);
  });
});

describe("npm run describe reads a spelled word at the word list's lengths", () => {
  const terms = { w: { spells: "T" } } as const;

  it("passes one that only the list's longest words run past", () => {
    expect(
      messages({
        terms,
        look: `{outline} spells {w}, ${"so ".repeat(25)}`,
        move: "{ring} must go",
      }),
    ).toEqual([]);
  });

  it("measures the shortest sentence with a word of the list's shortest length", () => {
    const found = messages({
      terms,
      // 151 characters with a word of three letters, 149 with one of one.
      look: `{outline} spells {w}, ${"so ".repeat(33)}s`,
      move: "{ring} must go",
    });
    expect(found.join("\n")).toMatch(
      /runs to 151 characters at its shortest.*spells www,/,
    );
  });
});

describe("npm run describe reads a clause term at the length of the steps it speaks", () => {
  /** A step whose look says another step's move, `reason`, in place. */
  const findings = (reason: string) =>
    lintDescription(
      treesOf({
        library: "t",
        techniques: {},
        steps: {
          reason: { ring: "cell", move: reason },
          main: {
            ring: "cell",
            terms: { why: { clause: ["reason"] } },
            look: "{ring} must hold a line, as {why}",
            move: "it must go",
          },
        },
      } as never),
    ).map((f) => `${f.where}: ${f.message}`);

  it("finds the sentence long where the clause makes it so", () => {
    const found = findings(`no other line ${"reaches far ".repeat(9)}away`);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/step main.*runs to \d+ characters at its shortest/);
  });

  it("and not where the clause is short", () => {
    expect(findings("no other line fits")).toEqual([]);
  });
});

describe("npm run describe names a whole-board read a local one would do", () => {
  it.each([
    [
      "a binder kept near another",
      "c in cells, D = {e in cells where not known(e) and e in adj4(c)}",
    ],
    [
      "a binder kept near a set's elements",
      "c in cells, D = {e in cells where exists d in adj4(c): e in adj4(d)}",
    ],
  ])("warns of %s", (_, forClause) => {
    const found = messages(
      { look: "{outline} sees 2", move: "{ring} must go" },
      forClause,
    );
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/^W .*reads the whole board each time: bind e in /);
  });

  it("says nothing of the local form", () => {
    expect(
      messages(
        { look: "{outline} sees 2", move: "{ring} must go" },
        "c in cells, D = {e in set(q over d in adj4(c), q in adj4(d)) where not known(e)}",
      ),
    ).toEqual([]);
  });
});
