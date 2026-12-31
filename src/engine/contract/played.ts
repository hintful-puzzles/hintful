/**
 * What a player did to a board, as a save holds it beside the moves: each
 * layer of the board that differs from the board as dealt, a flat list of
 * numbers under the layer's name. Reading one runs no rule of the game and
 * plays no move, so it opens whatever has become of either.
 *
 * **A layer's name and what its numbers mean are held by saves**, as a move's
 * shape is.
 */

import { entryOf } from "./entry-of.ts";

/** The layers that differ, by name; one that does not is left out. */
export type Played = Readonly<Record<string, readonly number[]>>;

/** Why a link's position opens nothing. */
export const POSITION_UNREADABLE =
  "This link’s marks can’t be read. It may be cut short, or from a newer version of the app.";

/** How a kind of board writes and reads what was played on it. `dealt` is the
 * board as its desc opens it. */
export interface PlayedCodec<State> {
  /** The layers that count the moves made and say nothing of the board: a log
   * that leads to the same board with another count has led to it. */
  readonly counts?: readonly string[];
  /** What was played on `now`. It leaves out what only the last move showed (a
   * slide under way), and what another layer gives. */
  write(dealt: State, now: State): Played;
  /** `dealt` with `played` on it. Throws where it is of no such board. */
  read(dealt: State, played: Played): State;
}

type Layer = Uint8Array | Int16Array | Int32Array | Float64Array;

/** Place, value, ...: where `now` differs from `dealt`, and what it holds. */
export function changesOf(dealt: Layer, now: Layer): number[] {
  if (dealt.length !== now.length) throw new Error("played: a layer changed length");
  const out: number[] = [];
  now.forEach((v, i) => {
    if (v !== dealt[i]) out.push(i, v);
  });
  return out;
}

/** A copy of `dealt` with `changes`, as {@link changesOf} writes them, on it. */
export function withChanges<T extends Layer>(dealt: T, changes: readonly number[]): T {
  const now = dealt.slice() as T;
  if (changes.length % 2 !== 0) throw new Error("played: a place with no value");
  for (let i = 0; i < changes.length; i += 2) {
    const [at, v] = [changes[i], changes[i + 1]];
    if (!(at in now)) throw new Error(`played: no place ${at}`);
    now[at] = v;
    // A layer too narrow for the value would hold another.
    if (now[at] !== v) throw new Error(`played: no value ${v}`);
  }
  return now;
}

/** `layers` without the empty ones. */
export const playedOf = (layers: Played): Played =>
  Object.fromEntries(Object.entries(layers).filter(([, v]) => v.length > 0));

/** Read `played` by `read`, which takes each layer by name, one left out being
 * empty. A layer nobody takes is a mark this build would lose without a word,
 * so it throws. */
export function readPlayed<T>(
  played: Played,
  read: (layer: (name: string) => readonly number[]) => T,
): T {
  const left = new Set(Object.keys(played));
  const value = read((name) => {
    left.delete(name);
    return entryOf(played, name) ?? [];
  });
  if (left.size > 0) throw new Error(`played: no layer ${[...left].join(", ")}`);
  return value;
}

export function isPlayed(value: unknown): value is Played {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every(
      (layer: unknown) =>
        Array.isArray(layer) && layer.every((x) => typeof x === "number"),
    )
  );
}
