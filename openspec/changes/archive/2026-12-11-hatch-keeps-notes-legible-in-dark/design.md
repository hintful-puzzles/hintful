## What the bound is

`hatch-contrast.test.ts` asks a symbol under a stripe to keep 0.72 of its
bare contrast, or to stay at 4.5:1. Both terms of that share carry the
symbol's luminance, which cancels, so outside the 4.5 escape it is a bound on
the stripe alone: its contrast against the ground it lies on,
`(Y_mix + 0.05) / (Y_ground + 0.05)`, must stay at or under 1/0.72 = 1.389.
The same files hold that contrast at 1.25 or over, so the stripe can be seen.
**Each stripes color, on every ground a note sits on, has to land in
[1.25, 1.389]**: a window a ninth wide. A note sits on the cell surface and,
in Keen and Solo, on the four region fills (`layers/surface.ts`: a walled
partition not played whole fills its cells).

## Measured, 2026-12-11

The test's own mix, on Keen's palettes from `schemePalettes`, over the cell
surface and the four region surfaces; the floor over the token fills
`palette.test.ts` uses too.

**Today (coverage 0.3) fails in both schemes**, not only in dark as the
proposal said: light stays in the bound on the cell surface but not on the
region fills, where the stripes read 1.45 to 1.50 (the pencil on the violet
fill 4.03 under stripes 1, against 4.34; the player's ink 2.59 against 2.79).
Dark fails everywhere, stripes 0 worst (1.77 to 2.04: the pencil 2.68
against 3.92 on the cell).

**The coverage each color as designed needs** (the one with most margin):

| | stripes 0 | stripes 1 | stripes 2 |
|---|---|---|---|
| light | 0.255, margin 0.014 | 0.235, margin 0.015 | 0.240, margin 0.022 |
| dark | 0.135, margin 0.026 | none (best −0.041) | none (best −0.014) |

Light passes with one coverage of about 0.24 for all three. Dark stripes 1
and 2 have no coverage at all: they sit close in luminance to the dark
region fills (L 0.35 against the cell's 0.27), so the stripe shows on the
cell and not on the fill, and the spread over the grounds is wider than the
window.

**One coverage for the dark scheme cannot work.** At any coverage from 0.10
to 0.18 the window holds only colors at L 0.76 to 0.92 with chroma 0.04 to
0.14 (every hue), and at one coverage all three land at the same lightness,
where the three hues are 0.03 to 0.06 apart, under the 0.07 floor
`palette.test.ts` holds two references to.

**What does fit every bar** (`palette.test.ts`: over 2.8 on every dark fill,
0.07 from every other reference, 30° off the two-state pair; this window on
every ground): a coverage per stripes color in dark, with stripes 1 and 2
relit as pastels. For example stripes 0 as it is at 0.135; stripes 1 at
OKLCH (0.75, 0.05, 0) at 0.16; stripes 2 at (0.80, 0.14, 68) at 0.15. Margins
0.02 to 0.03 each; stripes 0 and 2 are 0.074 apart. In light, one coverage
of 0.24.

The pencil candidate does not help: the 4.5 escape would need the dark pencil
at 9:1 on the cell, near white and no longer told from the ink.

## The cost of the fix that fits

- Every stripe sits just above the floor in both schemes: in dark from 2.04
  down to about 1.3. The bands are fainter wherever a hint names a line, in
  every hinting game.
- Dark stripes 1 and 2 lose their saturation: a vivid pink and a bronze
  become a grayed pink and a light amber.
- A coverage per color means the canvas, the SVG view and the repaint
  overlay (`mark-flash.ts`, which recolors a later reference from the
  measured coverage of the first color) all carry it, where today one
  constant serves.

## The alternative that changes the bound's premise

Draw a glyph that lies over a hatch with a halo of its own ground (a stroke
under the fill, a quarter of the font size wide), as maps do for labels over
hatching. The note's edge then meets its bare ground, so it keeps its bare
contrast whatever the stripe is. The stripes keep today's colors and
coverage. The cost: the bands break around each glyph, which in a cell full
of notes hides much of the hatch there, and every renderer that draws text
over a hatch needs the ground color at the glyph.

## Decision

The halo (the owner, 2026-12-11, from a mock of today, the retune and the
halo in both schemes). The canvas does it and no game: `drawHatch` keeps the
ground under its rect for the frame, and `drawText` inside a kept rect stamps
that ground through the glyph's stroked outline before filling it. So every
game that draws its text after its hatch is haloed without a line of its own,
and the guard holds every hatching game to that order. The SVG view and the
recorder draw no halo; they show what a game draws, and the halo is the
canvas's rendering of it.
