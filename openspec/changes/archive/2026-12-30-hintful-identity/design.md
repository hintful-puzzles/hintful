# Design

## Context

`resolvePalette` shifts the page's background off white and hands it to
`Game.colors()`. In the dark scheme the page hands white and the app inverts the
result, except where a token authors its dark value.

## Goals / Non-Goals

**Goals:** one place holds the board's color for both schemes; no game changes;
every contrast the guards hold still holds, and the player's entry clears 4.5:1
on a plain cell.

**Non-Goals:** new color in the line and Latin square games, whose boards stay
mostly paper and ink; dark versions of the catalog icons; violet in the app's
controls. Each is a design of its own.

## Decisions

- **The board is a token, `BOARD`, with an authored value a scheme**, and
  `resolvePalette` hands it to every game. The page's color stops being an
  input: it was one so that a host could choose the board, and this app has one
  page a scheme. Tinting the page's white and leaving the pipeline alone was
  the alternative; the shift off white would have darkened it to a mid tone
  again.
- **`mkhighlight` no longer moves its background.** The highlight saturates at
  white, so on the near-white paper a bevel is carried by its lowlight. A
  sliding tile's face is the paper's own color over a deeper well, and `bevelOn`
  states its edges, at rest and half turned, for both schemes, so those games name no dark swap.
- **The surfaces stay functions of the board**, with a factor a channel, so
  they deepen toward blue and not toward gray.
- **`INK` authors both values** and stays apart from `BLACK`.
- **The player's entry is `PURPLE_BOLD`**, a new step of the pair's first hue:
  the plain purple is a fill, and too light for a digit on a dark cell and too
  close to the fills. It is absolute because the board is.
- **Lines the player draws stay ink.** A violet line beside the hint's line of
  one width is a pair a color-blind player cannot tell.
- **The logo's amber is a softened step of the theme's**, as every judge of the
  drawings called the first one loud.

- **The catalog icons are recolored, not captured again.** Each is a composed
  close-up. Every pixel is a mix of two of the old tokens, and is mixed again
  from the new ones.

## Risks / Trade-offs

- [A hint mark, cursor or error is lost on the new paper] -> the palette,
  neighbor-contrast, mark-collision and hint guards, then a look at the app in
  both schemes.
- [Recorded snapshots move in bulk] -> the diff is checked to change color
  values and nothing else.
- [The logo resembles another] -> 740 app icons and 133 brand marks were looked
  at on 2026-12-30 and none shares the grid, the H and the bubble. No trademark
  search was made.
