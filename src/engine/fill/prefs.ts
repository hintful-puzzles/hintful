/**
 * The preferences a born fill game offers, each from what its `play`
 * declares: a board of parts' numbers and dot size, a wash, a cover,
 * highlights, the note-taking cell's, pictures against glyphs, typing along
 * a list, the counts' style and the raised look.
 */

import type { GamePref } from "../contract/game.ts";
import {
  autoPencilPref,
  candidateReadingPref,
  pencilKeepHighlightPref,
  stickyPencilPref,
} from "../hint/pencil-prefs.ts";
import { notesDealtFull, writesRows } from "./board.ts";
import { COUNT_STYLES, countStyleOf } from "./counts.ts";
import type { FillPlay, FillUi } from "./play.ts";
import { sequenceUiOf } from "./sequence/selection.ts";
import { turnedView } from "./turning/turning.ts";

/** A boolean preference on the Ui, by its field. */
const flag = (
  { kw, name }: { readonly kw: string; readonly name: string },
  field: "washedMarks" | "hiddenShown",
): GamePref<FillUi> => ({
  kw,
  name,
  type: "boolean",
  get: (ui) => ui[field],
  set: (ui, v) => {
    ui[field] = v;
  },
});

// A board that keeps notes has these fields on its Ui (`typedUi`).
const noted = <U>(pref: GamePref<U>): GamePref<FillUi> =>
  pref as unknown as GamePref<FillUi>;

/** The module fields the preferences read. */
interface PrefsModule {
  readonly units: readonly unknown[];
  readonly placing: readonly unknown[];
  readonly deal?: { readonly parts?: unknown };
  readonly probed?: { readonly row?: string };
}

/** The preferences of a board played as `play` says, whose module has the
 * `units` and the techniques run as a value is placed (`placing`) given,
 * and a deal that says whether its cells are parts. */
export function fillPrefs(module: PrefsModule, play: FillPlay): GamePref<FillUi>[] {
  return [
    ...sequencePrefs(play),
    ...assistPrefs(play),
    ...partsPrefs(module),
    ...markPrefs(play),
    ...notesPrefs(module, play),
    ...glyphPrefs(play),
  ];
}

/** Typing along a board numbered along one path. */
function sequencePrefs(play: FillPlay): GamePref<FillUi>[] {
  const sequence = play.sequence !== undefined;
  return [
    // Upstream ascent.c's, by its keys, on any board numbered along one path.
    ...(!sequence
      ? []
      : [
          {
            kw: "numpad",
            name: "Numpad inputs",
            type: "choices",
            choices: ["Enter numbers", "Move cursor"],
            get: (ui: FillUi) => (sequenceUiOf(ui).padMoves ? 1 : 0),
            set: (ui: FillUi, v: number) => {
              sequenceUiOf(ui).padMoves = v === 1;
            },
          } satisfies GamePref<FillUi>,
          {
            kw: "auto-advance-runs",
            name: "Skip past already-placed numbers when advancing",
            type: "boolean",
            get: (ui: FillUi) => sequenceUiOf(ui).skipRuns,
            set: (ui: FillUi, v: boolean) => {
              sequenceUiOf(ui).skipRuns = v;
            },
          } satisfies GamePref<FillUi>,
        ]),
  ];
}

/** What the board shows or does for the player as they play: loops, satisfied
 * clues, possible spans, the lattice, ruled-out marks and the automatic
 * follow and rule-out. */
function assistPrefs(play: FillPlay): GamePref<FillUi>[] {
  const lattice = play.lattice;
  const satisfied = play.hubs?.satisfied ?? play.spans?.satisfied;
  const possible = play.spans?.possible;
  return [
    // Whether a loop through squares not yet locked shows.
    ...(play.turns === undefined
      ? []
      : [
          {
            kw: play.turns.loops.kw,
            name: play.turns.loops.name,
            type: "boolean",
            get: (ui: FillUi) => turnedView(ui).loops,
            set: (ui: FillUi, v: boolean) => {
              ui.turns = { ...turnedView(ui), loops: v };
            },
          } satisfies GamePref<FillUi>,
        ]),
    ...(satisfied === undefined
      ? []
      : [
          {
            kw: satisfied.kw,
            name: satisfied.name,
            type: "boolean",
            get: (ui: FillUi) => ui.satisfied !== false,
            set: (ui: FillUi, v: boolean) => {
              ui.satisfied = v;
            },
          } satisfies GamePref<FillUi>,
        ]),
    ...(possible === undefined
      ? []
      : [
          {
            ...possible,
            type: "boolean",
            get: (ui: FillUi) => ui.possible === true,
            set: (ui: FillUi, v: boolean) => {
              ui.possible = v;
            },
          } satisfies GamePref<FillUi>,
        ]),
    ...(lattice === undefined
      ? []
      : [
          {
            kw: lattice.kw,
            name: lattice.name,
            type: "choices",
            choices: [...lattice.choices],
            get: (ui: FillUi) => (ui.lattice === true ? 1 : 0),
            set: (ui: FillUi, v: number) => {
              ui.lattice = v === 1;
            },
          } satisfies GamePref<FillUi>,
        ]),
    ...(play.ruledOut === undefined
      ? []
      : [
          {
            ...play.ruledOut,
            type: "boolean",
            get: (ui: FillUi) => ui.ruledOutShown !== false,
            set: (ui: FillUi, v: boolean) => {
              ui.ruledOutShown = v;
            },
          } satisfies GamePref<FillUi>,
        ]),
    ...(play.autoFollow === undefined
      ? []
      : [
          {
            kw: play.autoFollow.kw,
            name: play.autoFollow.name,
            type: "choices",
            choices: [...play.autoFollow.choices],
            get: (ui: FillUi) => ui.autoFollow ?? 0,
            set: (ui: FillUi, v: number) => {
              ui.autoFollow = v;
            },
          } satisfies GamePref<FillUi>,
        ]),
    ...(play.autoRuleOut === undefined
      ? []
      : [
          {
            kw: play.autoRuleOut.kw,
            name: play.autoRuleOut.name,
            type: "boolean",
            get: (ui: FillUi) => ui.autoRuleOut !== false,
            set: (ui: FillUi, v: boolean) => {
              ui.autoRuleOut = v;
            },
          } satisfies GamePref<FillUi>,
        ]),
  ];
}

/** A board whose cells are parts. */
function partsPrefs(module: PrefsModule): GamePref<FillUi>[] {
  return [
    // Upstream map.c's, by its keys, on any board whose cells are parts.
    ...(module.deal?.parts === undefined
      ? []
      : [
          {
            kw: "show-numbers",
            name: "Number regions",
            type: "boolean",
            get: (ui: FillUi) => ui.partNumbers === true,
            set: (ui: FillUi, v: boolean) => {
              ui.partNumbers = v;
            },
          } satisfies GamePref<FillUi>,
          {
            kw: "stipple-style",
            name: "Display style for stipple marks",
            type: "choices",
            choices: ["Small", "Large"],
            get: (ui: FillUi) => (ui.largeNotes === true ? 1 : 0),
            set: (ui: FillUi, v: number) => {
              ui.largeNotes = v === 1;
            },
          } satisfies GamePref<FillUi>,
        ]),
  ];
}

/** The wash, aim rings, button order, cover and highlights. */
function markPrefs(play: FillPlay): GamePref<FillUi>[] {
  return [
    ...(play.wash?.pref === undefined ? [] : [flag(play.wash.pref, "washedMarks")]),
    ...(play.links?.rings === undefined
      ? []
      : [
          {
            ...play.links.rings,
            type: "boolean",
            get: (ui: FillUi) => ui.aimRings !== false,
            set: (ui: FillUi, v: boolean) => {
              ui.aimRings = v;
            },
          } satisfies GamePref<FillUi>,
        ]),
    ...(play.buttonOrder === undefined
      ? []
      : [
          {
            kw: play.buttonOrder.kw,
            name: play.buttonOrder.name,
            type: "choices",
            choices: [...play.buttonOrder.choices],
            get: (ui: FillUi) => (ui.buttonsSwapped === true ? 1 : 0),
            set: (ui: FillUi, v: number) => {
              ui.buttonsSwapped = v === 1;
            },
          } satisfies GamePref<FillUi>,
        ]),
    ...(play.covers === undefined ? [] : [flag(play.covers.pref, "hiddenShown")]),
    ...(play.highlights ?? []).map(
      ({ pref, on }, k): GamePref<FillUi> => ({
        ...pref,
        type: "boolean",
        get: (ui) => ui.highlights?.[k] ?? on,
        set: (ui, v) => {
          ui.highlights ??= (play.highlights ?? []).map((h) => h.on);
          ui.highlights[k] = v;
        },
      }),
    ),
  ];
}

/** The note-taking cell's. */
function notesPrefs(module: PrefsModule, play: FillPlay): GamePref<FillUi>[] {
  const notes = play.notes === true;
  return [
    // A board of features takes notes by its slots, and types nothing a
    // placement or a mode could act on (`features.ts`).
    ...(!notes || play.numbers?.features !== undefined
      ? []
      : [
          // The candidate walk refuses any regions but rows and columns. A
          // board where a placed value rules out none other (no unit, and no
          // technique run as it is placed: Undead's) has nothing to remove.
          ...(module.units.length === 0 && module.placing.length === 0
            ? []
            : [
                noted(
                  autoPencilPref(
                    "When you place a number, remove it from pencil marks in its row and column",
                  ),
                ),
              ]),
          // A board of rows has no right click to latch: there it holds.
          ...(writesRows(module) ? [] : [noted(stickyPencilPref())]),
          noted(pencilKeepHighlightPref()),
          // Full notes leave no square unnoted for the hint to read.
          ...(notesDealtFull({ ...module, play })
            ? []
            : [noted(candidateReadingPref())]),
        ]),
  ];
}

/** Pictures against glyphs, typing along a list, the counts' style and the
 * raised look. */
function glyphPrefs(play: FillPlay): GamePref<FillUi>[] {
  return [
    ...(play.numbers?.pictures?.pref === undefined
      ? []
      : [
          {
            ...play.numbers.pictures.pref,
            type: "choices",
            choices: [
              "Pictures",
              play.numbers.letters === undefined ? "Numbers" : "Letters",
            ],
            get: (ui: FillUi) => (ui.pictures === false ? 1 : 0),
            set: (ui: FillUi, v: number) => {
              ui.pictures = v === 0;
            },
          } satisfies GamePref<FillUi>,
        ]),
    ...(play.along === undefined
      ? []
      : (
          [
            [play.along.wash, "runWash"],
            [play.along.advance, "advance"],
          ] as const
        ).map(
          ([pref, field]): GamePref<FillUi> => ({
            ...pref,
            type: "boolean",
            get: (ui) => ui[field] !== false,
            set: (ui, v) => {
              ui[field] = v;
            },
          }),
        )),
    ...(play.countStyle === undefined
      ? []
      : [
          {
            ...play.countStyle,
            type: "choices",
            choices: [...COUNT_STYLES],
            get: (ui: FillUi) => countStyleOf(play, ui),
            set: (ui: FillUi, v: number) => {
              ui.countStyle = v;
            },
          } satisfies GamePref<FillUi>,
        ]),
    ...(play.numbers?.raised !== true
      ? []
      : [
          {
            kw: "appearance",
            name: "Puzzle appearance",
            type: "choices",
            choices: ["2D", "3D"],
            get: (ui: FillUi) => (ui.raised === false ? 0 : 1),
            set: (ui: FillUi, v: number) => {
              ui.raised = v === 1;
            },
          } satisfies GamePref<FillUi>,
        ]),
  ];
}
