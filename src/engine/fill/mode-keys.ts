/**
 * The modes that read a key of their own, which no board has two of: a mode
 * claims a board by its key (`modes.ts`, `states.ts`), and the compiler
 * refuses a description with two. A leaf, so that the compiler reads it with
 * nothing of the engine's behind it.
 */

export const MODE_KEYS = {
  turning: { in: "play", key: "turns" },
  sequence: { in: "play", key: "sequence" },
  tiling: { in: "deal", key: "tiling" },
  follow: { in: "play", key: "follow" },
  hubs: { in: "play", key: "hubs" },
  spans: { in: "play", key: "spans" },
  bands: { in: "play", key: "bands" },
  lamps: { in: "play", key: "lamps" },
  trace: { in: "play", key: "trace" },
  shaping: { in: "play", key: "shapes" },
  pieces: { in: "play", key: "pieces" },
} as const;

/** The parts of a compiled module or a description a mode's key is in. */
interface Keyed {
  readonly play?: object;
  readonly deal?: object;
}

/** Whether `of` has the key of the mode `name`. */
export function hasModeKey(name: keyof typeof MODE_KEYS, of: Keyed): boolean {
  const { in: part, key } = MODE_KEYS[name];
  return (
    (of[part] as Readonly<Record<string, unknown>> | undefined)?.[key] !== undefined
  );
}

/** The modes `of` has the keys of. */
export const modesKeyed = (of: Keyed): readonly (keyof typeof MODE_KEYS)[] =>
  (Object.keys(MODE_KEYS) as (keyof typeof MODE_KEYS)[]).filter((name) =>
    hasModeKey(name, of),
  );
