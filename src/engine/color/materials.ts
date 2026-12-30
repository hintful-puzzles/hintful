/**
 * **The materials of a board of blocks** (`render/blocks.ts`), each given as
 * the *base* its bevel trio is built from, and each a function of the host
 * background.
 *
 * Deriving them from the board rather than authoring four colors is what makes
 * them read as *the same board, in different materials* rather than as four
 * objects placed on it, and it lets the ladder below survive the scheme flip
 * without a single authored dark value: one inversion rule maps all four, so
 * their *ordering* is preserved by construction.
 *
 * ## The ladder, and why it exists at all
 *
 * Upstream's slide.c derives the floor, the walls **and** the ordinary blocks
 * from one `game_mkhighlight` trio, so all three are the same fill told apart
 * only by their bevels. Its own author recorded the result: *"All the colors
 * are a bit wishy-washy. Some dark colors would surely not be excessive?
 * Probably darken the tiles, the walls and the main block, and leave the target
 * marker pale."* On the light scheme that whole board sat inside a **0.10
 * OKLCH lightness band**. The instruction is a *pair*: the target keeps its
 * pale green (an owner decision) and becomes *more* prominent by everything
 * around it stepping back rather than by it stepping forward.
 *
 * - the **target** is the palest thing on the board, because it names the goal;
 * - the **floor** is a cell's surface: it earns no contrast, and empty floor is
 *   the thing a player is hunting for, so it reads as space;
 * - an **ordinary block** is an object resting on that floor;
 * - the **main block** is the object that matters, and carries hue as well as
 *   weight;
 * - the **wall** is the heaviest, because it is the one thing that never moves.
 *
 * Only the main block and the target, which a game's help names to the player,
 * carry a hue, and the others stay neutral so they cannot compete with them.
 */

import type { Color } from "../contract/types.ts";
import { darkValue, mix, scale, token } from "./color-token.ts";
import { GRAY, GRAY_BOLD } from "./colors.ts";
import { cellSurface } from "./palette.ts";

/** The floor: a step below the paper in the light scheme, where the target has
 * to be paler than it and a bevel needs room below white. The dark board
 * itself has that room. */
export const floorMaterial = (board: Color): Color => {
  const dark = darkValue(board);
  const face = cellSurface(board);
  return dark ? token([...face], dark) : [...face];
};

export const wallMaterial = (background: Color): Color => scale(background, 0.58);

/** An ordinary block: clearly an object on the floor, and clearly lighter than
 * the wall it may be pushed against. */
export const blockMaterial = (background: Color): Color => scale(background, 0.79);

/**
 * The main block: the board with its red and green taken **down**, the exact
 * dual of the target below. The block the player has to move is a *weight* on
 * the board, and the place it has to reach is a *light* on it.
 *
 * A blue close to `palette.ts`'s `pencilColor`, and deliberately **not** that
 * role: a pencil mark is a note *subordinate* to a placed digit, and a main
 * block is the one thing on the board that is not subordinate to anything.
 */
export const mainBlockMaterial = (background: Color): Color => [
  background[0] * 0.5,
  background[1] * 0.5,
  background[2],
];

/** The target: the board with its green channel taken to the board's own
 * highlight. Its dark value is authored: a green standing above the floor, so
 * the goal is a light in both schemes. */
export const goalMaterial = (background: Color, highlight: Color): Color =>
  token([background[0], highlight[1], background[2]], [0.12, 0.36, 0.22]);

/** A held block's color, raised as upstream raises it: two parts `src` to one
 * part `limit`, its own highlight. */
export const raisedMaterial = (src: Color, limit: Color): Color => [
  (2 * src[0] + limit[0]) / 3,
  (2 * src[1] + limit[1]) / 3,
  (2 * src[2] + limit[2]) / 3,
];

/**
 * **The monsters' bodies** (`render/pieces/monster.ts`), the other material
 * of the board: a family drawn on it rather than one of its blocks. Upstream
 * undead.c derives all three from the background's **red channel alone**,
 * which is why they are a matched family rather than three independent
 * colors: ghost cyan, zombie green, vampire pink, all at the same brightness
 * so no monster looks more important than another.
 */
export const ghostMaterial = (background: Color): Color => [
  background[0] * 0.5,
  background[0],
  background[0],
];
/** @see ghostMaterial */
export const zombieMaterial = (background: Color): Color => [
  background[0] * 0.5,
  background[0],
  background[0] * 0.5,
];
/** @see ghostMaterial */
export const vampireMaterial = (background: Color): Color => [
  background[0],
  background[0] * 0.9,
  background[0] * 0.9,
];

/** A wolf's fur (`render/pieces/animal.ts`): gray in both schemes, clear of the
 * white of a sheep and of the ground either stands on. */
export const WOLF_FUR: Color = mix(GRAY, GRAY_BOLD, 0.5);
