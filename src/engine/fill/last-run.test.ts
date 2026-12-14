/**
 * A run-letter stream whose last run is left off (`lastRun: false`), as
 * upstream's Palisade and Boats write it: the stream comes last, so it ends
 * with the desc, and a character no code begins is refused as itself, not
 * read as the end of the board.
 */

import { describe, expect, it } from "vitest";
import * as palisade from "../../generated/games/palisade/palisade.compiled.ts";
import { DESC_TOO_LONG, descBadCharacter } from "../contract/desc-error.ts";
import { paramSpaceOf } from "./board.ts";
import { decodeDesc } from "./desc.ts";

const sp = paramSpaceOf(palisade, { w: 5, h: 5 });
const read = (desc: string) =>
  decodeDesc<palisade.Dealt>(palisade.deal, sp, palisade.clueMax, desc);

describe("a stream whose last run is left off", () => {
  it("reads a desc that stops short as the rest open", () => {
    const got = read("a1b2");
    if (!got.ok) throw new Error(got.error);
    expect([...got.value.clues.number.at]).toEqual([1, 4]);
  });

  it("refuses a stray character as itself, wherever it stands", () => {
    expect(read("?")).toEqual({ ok: false, error: descBadCharacter("?") });
    expect(read("a1b?")).toEqual({ ok: false, error: descBadCharacter("?") });
    expect(read("zz")).toEqual({ ok: false, error: DESC_TOO_LONG });
  });
});
