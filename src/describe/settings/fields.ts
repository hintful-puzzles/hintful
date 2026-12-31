/** What a setting of any kind states beside its kind: its Custom field and
 * the letter it is written by. */

import { CompileError } from "../compile-sorts.ts";
import type { SettingJson } from "../description.ts";
import type { Letters } from "./letters.ts";

/** The Custom field `s` states, refused where it states none. */
export function fieldOf(id: string, s: SettingJson) {
  if (s.kw === undefined || s.name === undefined || s.doc === undefined)
    throw new CompileError(`settings ${id}: no kw, name and doc`);
  return { kw: s.kw, name: s.name, doc: s.doc };
}

/** The letter `s` is written by, held for it. */
export function letterOf(id: string, s: SettingJson, letters: Letters): string {
  if (s.letter === undefined) throw new CompileError(`settings ${id}: no letter`);
  letters.claim(s.letter, `settings ${id}`);
  return s.letter;
}
