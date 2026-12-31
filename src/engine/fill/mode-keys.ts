/**
 * The keys of `play:` by the mode that reads them. A mode claims a board by
 * the key of its own (`modes.ts`, `states.ts`), and the compiler refuses a
 * description with two such keys, or with a key its mode does not take. A
 * leaf, so that the compiler reads it with nothing of the engine's behind it.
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

type KeyOf<N extends keyof typeof MODE_KEYS> = (typeof MODE_KEYS)[N];

/** `M` with the key of the mode `N`: a module of a board the mode claims. */
export type Claimed<M, N extends keyof typeof MODE_KEYS> = N extends unknown
  ? M & {
      readonly [Part in KeyOf<N>["in"] & keyof M]-?: NonNullable<M[Part]> & {
        readonly [Key in KeyOf<N>["key"] & keyof NonNullable<M[Part]>]-?: NonNullable<
          NonNullable<M[Part]>[Key]
        >;
      };
    }
  : never;

/** Whether `of` has the key of the mode `name`. */
export function hasModeKey<N extends keyof typeof MODE_KEYS, M extends Keyed>(
  name: N,
  of: M,
): of is Claimed<M, N> {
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

/** What any mode takes: the menu, the words beside the board, and what the
 * compiler alone reads. */
export const EVERY = [
  "boardNames",
  "boardSkips",
  "boardTiers",
  "boards",
  "bounds",
  "default",
  "defaultTier",
  "hintMarks",
  "more",
  "plain",
  "status",
  "toPlace",
  "uncounted",
  "variants",
] as const;

/** What the grid's renderer (`render.ts`) draws, or a panel beside it reads,
 * whatever the board's input: taken by each mode drawn on it. */
const GRID = [
  "closed",
  "colored",
  "cornerCrosses",
  "countStyle",
  "counts",
  "dealt",
  "dictionary",
  "ends",
  "finished",
  "frames",
  "gaps",
  "given",
  "heads",
  "highlights",
  "labels",
  "leadingDiagonal",
  "list",
  "signs",
  "stones",
  "walls",
  "wash",
] as const;

/** What a board of buttons (`buttons/`) reads beside the grid's. */
const BUTTONS = [
  "alone",
  "askBefore",
  "blank",
  "buttonOrder",
  "check",
  "claims",
  "click",
  "covers",
  "erase",
  "glance",
  "lifted",
  "lines",
  "links",
  "mirrored",
  "picks",
  "primary",
  "rings",
  "secondary",
  "sets",
  "shape",
  "squares",
  "straight",
  "sweepWith",
  "tie",
  "values",
  "wrap",
] as const;

/** The keys each mode takes, as a description writes them: any other is one
 * the mode would ignore. A mode that comes to read another names it here,
 * with a fixture of the mode that states it (`mode-keys.test.ts`). */
export const MODE_TAKES = {
  turning: [...EVERY, "turns"],
  sequence: [...EVERY, "sequence"],
  tiling: [
    ...EVERY,
    "autoFollow",
    "autoRuleOut",
    "blank",
    "faces",
    "lines",
    "noted",
    "pictures",
    "primary",
    "reasoning",
    "ruledOut",
    "secondary",
    "values",
  ],
  follow: [...EVERY, "follow"],
  hubs: [...EVERY, "hubs", "blank", "lines", "primary", "secondary", "values"],
  spans: [...EVERY, "spans", "blank", "done"],
  bands: [...EVERY, "bands"],
  lamps: [...EVERY, "lamps"],
  trace: [
    ...EVERY,
    ...GRID,
    "blank",
    "boxes",
    "carries",
    "lattice",
    "lines",
    "primary",
    "secondary",
    "squares",
    "trace",
    "values",
  ],
  // Both are boards of buttons with shapes laid over them.
  shaping: [...EVERY, ...GRID, ...BUTTONS, "shapes"],
  pieces: [...EVERY, ...GRID, ...BUTTONS, "pieces"],
  // Drawn and aimed at over its squares, so it takes none of the grid's.
  parts: [...EVERY, "carry", "dealt", "hintNotes", "numbers"],
  numbers: [
    ...EVERY,
    ...GRID,
    "along",
    "band",
    "carry",
    "click",
    "dividers",
    "done",
    "erase",
    "hintNotes",
    "numbers",
    "order",
    "pegs",
    "select",
    "whole",
  ],
  buttons: [...EVERY, ...GRID, ...BUTTONS],
} as const satisfies Readonly<
  Record<keyof typeof MODE_KEYS | "parts" | "numbers" | "buttons", readonly string[]>
>;

/** A fill mode's name. */
export type ModeName = keyof typeof MODE_TAKES;
