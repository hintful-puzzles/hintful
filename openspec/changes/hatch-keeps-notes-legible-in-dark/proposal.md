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

- **A glyph over the hatch is haloed in the ground the hatch covers**, by the
  canvas, so a note, a digit or a clue keeps its bare contrast at its edge in
  both schemes, on the cell surface and on every region fill. The stripes keep
  their colors and coverage.
- **The guard holds every hatching game to drawing its glyphs after the
  hatch under them**, which is what the halo needs.

Retuning the stripes instead was measured and set aside (design.md): within
every bar it fades the stripes to the floor in both schemes and turns two
dark stripes colors to pastels.

## Capabilities

### Modified Capabilities

- `engine-hints`: "A hatch lies over the square's ground and under what it
  holds" gains that what it holds stays legible in both schemes, by a halo.

## Impact

`puzzle/drawing.ts` (the halo), `engine/render/hatch.ts` (its width),
`puzzle/hatch-contrast.test.ts`, `puzzle/drawing.test.ts`,
`docs/hints-marks.md`. Player-visible: a glyph over hint stripes sits in a
pocket of its square's own ground.
