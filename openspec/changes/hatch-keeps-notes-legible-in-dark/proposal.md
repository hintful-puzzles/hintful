## Why

In the dark scheme a hint's stripes cost a pencil note under them half its
contrast. On the fill engine's cell surface the notes' pencil (light blue)
reads 5.45:1 bare and 2.68:1 under the brightest stripes color (stripes 0's
dark value, a light peach): 0.49 of its contrast gone, where
`puzzle/hatch-contrast.test.ts` holds a symbol to losing at most 0.28 or
staying at 4.5:1 (it needs 3.92). Measured 2026-12-11 with that test's own
mix, over every stripes color in both schemes, on the cell surface: light's
worst is within the bound (on the region fills it is not: design.md); dark's fails for the pencil (margin 0.68) and for the player's ink
(`COL_ENTRY`, 2.39 against 3.51). Every fill game that keeps notes draws them
so, under every step that stripes a line: Keen, Solo, Towers, ABCD and the
rest. Only Magnets' symbols are measured by that test, so no guard sees it.

Magnets met it at its flip (`born-candidate-note-family-last`): its `?` was
moved off the pencil onto bold blue, upstream's own color for it, which holds
in both schemes (margin 1.01). The notes have no such way out: they are the
pencil.

## What Changes

- **A note stays legible under the hatch in both schemes**, by the bound the
  hatch test states, on the cell surface and on every region fill.
- **The guard measures it for every fill game's notes**, not only Magnets'
  symbols.

What does not work, measured: one coverage per scheme. At dark coverage 0.13
the pencil passes (4.0 against 3.92), but the darker stripes colors stop
showing on the dark cell (stripes 1 at 1.18:1, against the 1.25 floor the
same file holds). The window between the floor and the ceiling is empty for
a single coverage over every stripes color. Candidates to measure: a darker
dark value for the light stripes colors; a coverage by stripes color; a
pencil ink for dark with more luminance.

## Capabilities

### Modified Capabilities

- `engine-hints`: "A hatch lies over the square's ground and under what it
  holds" gains that what it holds stays legible in both schemes.

## Impact

`engine/render/hatch.ts`, `engine/color/` (the stripes colors' dark values,
or the pencil's), `puzzle/hatch-contrast.test.ts`, `puzzle/drawing.ts` where
the coverage is the canvas's. Player-visible: the dark scheme's hint stripes
or its notes change color.
