/**
 * **Nothing re-derives the pixel-to-cell conversion.** `fromCoord`
 * (`geometry.ts`) is the collection's one spelling of it, and a game or a
 * shared helper that writes the floor out again is a second copy that can
 * come to differ in the border, which is the one place the spellings can
 * differ and a place a player presses.
 *
 * ON THE INSTRUMENT. This keys on the conversion's shape in the syntax tree:
 * a `Math.floor` or `Math.trunc` (or a `| 0`) whose argument's last operation
 * is a division by the tile size. **The tile size is recognized by the names it goes by**
 * ({@link TILE_SIZE}), which is the bound of what this sees: a draw state's
 * `tileSize` is the engine contract's own word, and `ts` and `tile` are the
 * locals the collection reads it into. A conversion dividing by a tile size
 * under another name is not seen here.
 *
 * A division that is not floored is not this conversion: a position that
 * keeps its fraction of a tile, or one rounded to the nearest tile.
 *
 * {@link OWN_CONVERSIONS} is a ledger held exact: a conversion with no entry
 * fails, and so does an entry whose line is gone.
 */
import ts from "typescript";
import { nodesOf, parsed } from "../../../src/engine/testing/syntax.ts";
import { isTest, type Reading, read, srcFiles, tree } from "./tree.ts";

/** The names a tile size goes by, as a local or as the member of a `ds.` or
 * `m.` it is read off. */
const TILE_SIZE = new Set(["ts", "tile", "tileSize"]);

/** `e` without the parentheses around it. */
function bare(e: ts.Expression): ts.Expression {
  return ts.isParenthesizedExpression(e) ? bare(e.expression) : e;
}

/** Whether `e`'s last operation is a division by the tile size. */
function endsInTileDivision(e: ts.Expression): boolean {
  const b = bare(e);
  if (!ts.isBinaryExpression(b) || b.operatorToken.kind !== ts.SyntaxKind.SlashToken)
    return false;
  const r = bare(b.right);
  const name = ts.isIdentifier(r)
    ? r.text
    : ts.isPropertyAccessExpression(r)
      ? r.name.text
      : null;
  return name !== null && TILE_SIZE.has(name);
}

/** `Math.floor(… / ts)` or `Math.trunc(… / ts)`. */
function isFlooringCall(n: ts.Node): boolean {
  if (!ts.isCallExpression(n)) return false;
  const callee = n.expression;
  const [arg] = n.arguments;
  return (
    ts.isPropertyAccessExpression(callee) &&
    ts.isIdentifier(callee.expression) &&
    callee.expression.text === "Math" &&
    (callee.name.text === "floor" || callee.name.text === "trunc") &&
    arg !== undefined &&
    endsInTileDivision(arg)
  );
}

/** `(… / ts) | 0`. */
const isOrZero = (n: ts.Node): boolean =>
  ts.isBinaryExpression(n) &&
  n.operatorToken.kind === ts.SyntaxKind.BarToken &&
  ts.isNumericLiteral(n.right) &&
  n.right.text === "0" &&
  endsInTileDivision(n.left);

/** Each floored division by the tile size in `sf`. */
const flooredDivisions = (sf: ts.SourceFile): ts.Node[] =>
  [...nodesOf(sf)].filter((n) => isFlooringCall(n) || isOrZero(n));

/**
 * A conversion written out, by the text of its line. `SCALE` is not a cell
 * index at all: a length changed between pixels and a tiling's own units.
 */
const SCALE = "a change of scale to or from a tiling's units";
const OWN_CONVERSIONS: Record<string, Record<string, typeof SCALE>> = {
  "src/engine/fill/tiling/geometry.ts": {
    "x: Math.trunc(((p.x - border) * g.tileSize) / ts) + g.lowestX,": SCALE,
    "y: Math.trunc(((p.y - border) * g.tileSize) / ts) + g.lowestY,": SCALE,
  },
  "src/engine/fill/tiling/draw.ts": {
    "w: Math.floor((extent.xExtent * ts) / extent.tileSize) + 2 * border + 1,": SCALE,
    "h: Math.floor((extent.yExtent * ts) / extent.tileSize) + 2 * border + 1,": SCALE,
  },
};

/** Every game's sources, and the engine's own, where a helper several games
 * share can hold the same second copy. `geometry.ts` is the conversion. A
 * game born from its description has its sources written by the compiler. */
const scanned = (file: string): boolean =>
  /^src\/(?:games|generated\/games|engine)\//.test(file) &&
  !file.startsWith("src/engine/testing/") &&
  file !== "src/engine/board/geometry.ts" &&
  !isTest(file);

interface Conversion {
  /** `<game>/<file>` for a game's source, `src/engine/<file>` for the
   * engine's. */
  file: string;
  line: number;
  /** The line the conversion starts on, trimmed: the ledger's key. */
  text: string;
}

function conversionsIn(path: string): Conversion[] {
  const sf = tree(path);
  const lines = read(path).split("\n");
  return flooredDivisions(sf).map((n) => {
    const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
    const file = path.replace(/^src\/games\//, "");
    return { file, line, text: (lines[line - 1] ?? "").trim() };
  });
}

/** The shapes, on lines written here: an unmatched shape finds nothing and
 * every game passes. */
function proveShapes(): string[] {
  const planted = parsed(
    "src/games/plant/coord.ts",
    [
      "Math.floor((p.x - b) / ds.tileSize);",
      "Math.trunc(\n  (px - m.border) / // across lines\n  m.tile,\n);",
      "Math.floor(tileSize / 2);",
      "// Math.floor(x / ts)",
      "(py / ts) | 0;",
    ].join("\n"),
  );
  const found = flooredDivisions(planted).length;
  return found === 3 ? [] : [`found ${found} of the 3 planted conversions`];
}

export function coordConversion(): Reading {
  const files = srcFiles().filter(scanned);
  const all = files.flatMap(conversionsIn);
  const unexplained = all
    .filter((c) => !(c.text in (OWN_CONVERSIONS[c.file] ?? {})))
    .map(
      (c) =>
        `${c.file}:${c.line}  ${c.text}\n      call fromCoord (engine/board/geometry.ts) ` +
        "where the conversion is exactly it; where it is not, say why at the site, " +
        "naming fromCoord as declined, and enter the line in OWN_CONVERSIONS",
    );
  const stale = Object.entries(OWN_CONVERSIONS).flatMap(([file, entries]) =>
    Object.keys(entries)
      .filter((text) => !all.some((c) => c.file === file && c.text === text))
      .map((text) => `${file}: the ledger's line is gone: ${text}`),
  );
  return {
    files: files.length,
    matches: all.length,
    problems: [...proveShapes(), ...unexplained, ...stale],
  };
}
