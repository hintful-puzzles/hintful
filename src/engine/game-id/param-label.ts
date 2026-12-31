/**
 * The one way a set of params is named for a player: the preset menu's
 * titles, the type header of a custom game, and anywhere else a board's
 * params are shown as words.
 *
 * A label is composed from the `paramConfig` items, each of which says which
 * slot its words fill (`ParamLabel`), behind the name of the game's ruleset if
 * it has them (`ruleset.ts`):
 *
 * ```
 *   [ruleset: ]size[ kind…][ tier][, tail…]
 *   Seismic: 7x7        Easy
 *            10x10 Squares Normal
 *            6x6          Normal, identity hidden
 * ```
 *
 * The order of the slots is a convention every game shares: a player reading
 * the Type menu of one game has learned where the tier is in all of them. The
 * words are each game's, and a field whose words are `null` is left out, which
 * is how a default goes unsaid, and so is a checkbox the ruleset sets.
 *
 * The preset menu gives each ruleset a section headed by its name, and a line
 * inside one leaves that name off: "7x7 Easy" under "Seismic".
 */

import type {
  ParamConfigItem,
  ParamLabel,
  PresetBoards,
  PresetMenu,
} from "../contract/game.ts";
import { need } from "../contract/need.ts";
import { setByRuleset } from "./only.ts";
import { presetGrid } from "./preset-grid.ts";
import { rulesetField } from "./ruleset.ts";

type Slot = ParamLabel<unknown>["slot"];

/** The words `item` contributes to a label of `p`, if any. */
function wordsOf<P>(item: ParamConfigItem<P>, p: P): string | null {
  const label = item.label;
  if (!label) return null;
  if (label.words) return label.words(p);
  if (item.type === "choices") return item.choices[item.get(p)] ?? null;
  if (item.type === "string") return item.get(p);
  return null;
}

/**
 * What choice `index` of the choices field `kw` is called: the one name a menu
 * section's title and a help page's `{{choice:kw:index}}` both say, so neither
 * is a typed copy of the dialog's.
 */
export function choiceName<P>(
  config: readonly ParamConfigItem<P>[],
  kw: string,
  index: number,
): string {
  const item = config.find((i) => i.kw === kw);
  if (item?.type !== "choices") throw new Error(`no choices field "${kw}"`);
  const name = item.choices[index] ?? null;
  if (name === null) throw new Error(`"${kw}" has no choice ${index}`);
  return name;
}

/** The label of `p` after its ruleset's name: every slot's words. */
function describeSlots<P>(
  game: { paramConfig: readonly ParamConfigItem<P>[] },
  p: P,
): string {
  const slots: Record<Slot, string[]> = {
    size: [],
    kind: [],
    tier: [],
    tail: [],
  };
  for (const item of game.paramConfig) {
    const words =
      setByRuleset(game.paramConfig, item, p) !== null ? null : wordsOf(item, p);
    if (item.label && words) slots[item.label.slot].push(words);
  }
  const body = [...slots.size, ...slots.kind, ...slots.tier].join(" ");
  const tails = slots.tail.join(", ");
  return body && tails ? `${body}, ${tails}` : body || tails;
}

/** The label of params `p`, composed from the game's `paramConfig`. */
export function describeParams<P>(
  game: { paramConfig: readonly ParamConfigItem<P>[] },
  p: P,
): string {
  const slots = describeSlots(game, p);
  const ruleset = rulesetField(game);
  return ruleset ? `${ruleset.choices[ruleset.get(p)]}: ${slots}` : slots;
}

/** A preset menu with every leaf titled. */
export interface TitledPresetMenu<P> {
  /** What the menu shows on this line. */
  title: string;
  /** A leaf's name wherever no section stands around it: the type header, a
   * test's case name. It differs from `title` only under a ruleset's section,
   * whose heading has already said the label's first word. */
  label?: string;
  params?: P;
  submenu?: TitledPresetMenu<P>[];
}

/**
 * The game's preset menu, built from its boards, with each leaf titled and
 * labeled: its own name where upstream gave it one, and its params' label
 * otherwise. What the app's Type menu shows.
 */
export function presetMenu<P>(game: {
  paramConfig: readonly ParamConfigItem<P>[];
  menu: PresetBoards<P>;
}): TitledPresetMenu<P> {
  const leaf = (menu: PresetMenu<P>, sectioned: boolean): TitledPresetMenu<P> => {
    const params = need(menu.params, "the params of a menu's board");
    const label = menu.title ?? describeParams(game, params);
    const title = sectioned ? (menu.title ?? describeSlots(game, params)) : label;
    return { title, label, params };
  };
  const walk = (menu: PresetMenu<P>): TitledPresetMenu<P> =>
    menu.submenu
      ? { title: menu.title ?? "", submenu: menu.submenu.map(walk) }
      : leaf(menu, false);

  const root = presetGrid(game.paramConfig, game.menu);
  const item = rulesetField(game);
  if (item === null) return walk(root);
  // The rulesets are the sections: a section of the game's own could mix them.
  if (game.menu.more !== undefined)
    throw new Error("a game with a ruleset has no section of its own");
  const leaves = root.submenu ?? [];
  const sections = item.choices
    .map((title, i) => ({
      title,
      members: leaves.filter(
        (m) => item.get(need(m.params, "the params of a menu's board")) === i,
      ),
    }))
    .filter((s) => s.members.length > 0);
  if (sections.length < 2) return walk(root);
  return {
    title: "",
    submenu: sections.map((s) => ({
      title: s.title,
      submenu: s.members.map((m) => leaf(m, true)),
    })),
  };
}
