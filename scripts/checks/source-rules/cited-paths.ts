/**
 * Every path from the repository's root that a comment cites names a file
 * that is there: in a script's comments, and anywhere in a stylesheet, a
 * shell script, a description or an ignore file. A file deleted or moved
 * leaves its citations pointing nowhere, and nothing else reads them: four
 * stood dead after the hand-written games went (`.gitignore`, two
 * stylesheets, the Vite config), each sending the next reader to a file that
 * was gone.
 *
 * **The key is a shape**: a path under one of the tree's top directories,
 * ending in a file's extension. In a script only its comments are read, since
 * a string there is a test's planted tree as often as a reference. A path
 * that is an example rather than a citation is written with a placeholder
 * segment (`src/<dir>/x.ts`), which this does not read as a path. The guides
 * are `guide-paths.mjs`'s, and an open change's prose names what it retires.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { parsed } from "../../../src/engine/testing/syntax.ts";
import { listedFiles } from "../listed-files.mjs";
import { type Reading, ROOT, read } from "./tree.ts";

const TOP =
  "(?:src|scripts|docs|vite-plugins|research|lint|public|licenses|openspec/specs)";
const SEGMENT = "[A-Za-z0-9_.-]+";
const EXT = "(?:ts|mts|mjs|js|json|yaml|md|css|sh|html|svg|png|txt)";
/** A path from the root, not the tail of another path or a template's. */
const CITED = new RegExp(
  `(?<![\\w./$<{-])(${TOP}(?:/${SEGMENT})+\\.${EXT})(?![\\w/<{*-])`,
  "g",
);
const SCRIPT = /\.[mc]?[jt]s$/;

/** The comments of a script, each with its offset: those around every token
 * of its syntax tree. A bare scanner takes a regular expression or a
 * template for something else, and then reads comments as code. */
function comments(file: string, text: string): { text: string; at: number }[] {
  const starts = new Set<number>();
  const out: { text: string; at: number }[] = [];
  const take = (ranges?: readonly ts.CommentRange[]) => {
    for (const r of ranges ?? [])
      if (!starts.has(r.pos)) {
        starts.add(r.pos);
        out.push({ text: text.slice(r.pos, r.end), at: r.pos });
      }
  };
  const visit = (node: ts.Node): void => {
    take(ts.getLeadingCommentRanges(text, node.pos));
    take(ts.getTrailingCommentRanges(text, node.end));
    // A token's own comments: `forEachChild` skips the tokens between nodes.
    for (const child of node.getChildren(sf)) visit(child);
  };
  const sf = parsed(file, text);
  visit(sf);
  return out;
}

/** Each path `text` cites, with its line, read as `file` is. */
function citedPaths(file: string, text: string): { cited: string; line: number }[] {
  const parts = SCRIPT.test(file) ? comments(file, text) : [{ text, at: 0 }];
  return parts.flatMap((part) =>
    [...part.text.matchAll(CITED)].map((m) => ({
      cited: m[1] ?? "",
      line: text.slice(0, part.at + (m.index ?? 0)).split("\n").length,
    })),
  );
}

/** Whether `cited` is there; a generated module is there once `describe` ran,
 * which the gate does first. */
const there = (cited: string): boolean => existsSync(path.join(ROOT, cited));

/** Citations the rule must refuse and pass, through the same code. */
function misjudged(): string[] {
  const cases: [string, string, number][] = [
    ["a.ts", "// see src/puzzle/gone-for-good.ts\n", 1],
    ["a.ts", "/** (`scripts/checks/no-such-check.ts`) */\n", 1],
    ["a.css", "/* src/css/no-such.css */\n", 1],
    ["a.ts", 'const plant = { "src/games/a/index.ts": "" };\n', 0],
    ["a.ts", "// src/<dir>/x.ts, and src/games/*/x.ts\n", 0],
    ["a.ts", "// scripts/checks/source-rules/cited-paths.ts\n", 0],
  ];
  return cases.flatMap(([file, text, want]) => {
    const got = citedPaths(file, text).filter(({ cited }) => !there(cited)).length;
    return got === want
      ? []
      : [`planted ${JSON.stringify(text)}: ${got} refused, not ${want}`];
  });
}

export function citedPathsRule(): Reading {
  const files = listedFiles([
    "src",
    "scripts",
    "vite-plugins",
    "lint",
    "research",
    ".husky",
    ".gitignore",
    "*.ts",
    "*.mts",
  ]).filter((f) =>
    /\.(?:[mc]?[jt]s|css|sh|yaml|html)$|^\.gitignore$|^\.husky\//.test(f),
  );
  let matches = 0;
  const problems = [...misjudged()];
  for (const f of files)
    for (const { cited, line } of citedPaths(f, read(f))) {
      matches++;
      if (!there(cited))
        problems.push(`${f}:${line}: cites ${cited}, which is not there`);
    }
  return { files: files.length, matches, problems };
}
