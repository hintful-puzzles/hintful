## Why

41 logic games say nothing of their own in the status bar, while eight others say
`Clues left: 9` (measured 2026-12-31 on each menu's first board). The owner
approved this rule the same day: a game gets a count only where the board does
not already show how far along it is.

## What Changes

- **Pieces left**, in a game where the player places a known set: `Dominoes
  left: 12`. Named to the owner: Boats, Dominosa, Pentominoes, Magnets, Tents.
- **Clues left**, in a game with number clues that lacks it. Named to the owner:
  Range, Light Up, Slant, Towers.
- **Nothing** in a game where the player fills the grid (Solo, Keen, Unequal and
  their like): the empty squares show it.
- The engine counts. A game at most names its pieces and states how many are left.
- A solved board says nothing is left, and a status line on a narrow screen breaks
  between its parts.

The games with no count today: abcd adjacent ascent boats bypass clusters
crossing dominosa filling fourfold galaxies group kakurasu keen lamps lightup
magnets map mathrax norinori path pattern pentominoes range rect rome salad
seismic signpost singles slant solo starbattle subsets tents towers tracks undead
unequal unruly wordtrail. Those the owner was not shown by name are sorted by the
same rule.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `described-fill-game`, and the spec of each game that gains a count (its
  `Status bar:` requirement)

## Impact

Players see one more part in the status bar of the games that gain a count. No
save, ID or preference changes.
