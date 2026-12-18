/**
 * No source file contains a control character git would call binary.
 *
 * Found the hard way while writing a test that fed `decodeSave` some
 * deliberate garbage: a literal NUL landed inside a string in the source. tsc
 * compiled it, biome formatted it, the test itself went green, and the only
 * signal was `git diff --stat` reporting `Bin 6264 -> 9595 bytes`, because git
 * treats a file containing NUL as binary and stops showing its diff. A file
 * whose changes cannot be reviewed is a much bigger problem than the byte that
 * caused it.
 *
 * NUL is the one git actually keys on; the other C0 controls are here because
 * they are equally invisible in an editor and equally never intended. TAB (09),
 * LF (0a) and CR (0d) are excluded — biome owns whitespace.
 *
 * Written as a codepoint scan rather than a character class, because **a check
 * cannot contain a literal instance of what it forbids**: the regex form fails
 * its own file unless escaped, and biome's `noControlCharactersInRegex` then
 * objects to the escapes.
 */
import { type Reading, read, srcFiles } from "./tree.ts";

const isForbidden = (c: number) =>
  c <= 0x08 || c === 0x0b || c === 0x0c || (c >= 0x0e && c <= 0x1f);

/** The first forbidden character of `text`, as `U+…` and its offset. */
function firstForbidden(text: string): string | null {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (isForbidden(c)) return `U+${c.toString(16).padStart(4, "0")} at offset ${i}`;
  }
  return null;
}

export function controlCharacters(): Reading {
  const files = srcFiles();
  const problems = files.flatMap((f) => {
    const found = firstForbidden(read(f));
    return found === null
      ? []
      : [`${f}: ${found}: write it as an escape (\\x00) or a byte array instead`];
  });
  return { files: files.length, matches: problems.length, problems };
}
