# Design

## Context

The capture mode (`/<id>?screenshot`) takes a centered square of whatever board
is on screen. The present icons are mostly composed close-ups, part played.

## Goals / Non-Goals

**Goals:** a restyle redraws every icon with one command; an icon that is out of
date is refused; a new game's icon takes no more work than it does now.

**Non-Goals:** dark icons. Drawing them becomes one more run of the command, but
whether the catalog should show them is the owner's to say, with a picture, once
the command exists.

## Decisions

- **The position is stored as a save**, not as a game ID with a count of hint
  steps. Hints change often, and each change would move the pictures.
- **The square is stored in tiles**, so it holds when a game's tile size
  changes.
- **The pictures are drawn by the app in Chrome**, driven as
  `scripts/play-smoke.ts` drives it. The SVG view of a recorded frame
  (`engine/testing/svg-drawing.ts`) needs no browser, but its text is not the
  canvas's, and text is most of what an icon shows.
- **The check needs no browser.** The command records a digest of the position's
  draw record, with its colors, beside the position. The guard draws the record
  again and compares. It does not compare pixels, which differ by machine.
- **The population is the catalog**, so a new game without a position fails.

## Risks / Trade-offs

- [The digest moves on a change too small to see in an icon] -> the mend is one
  command. How often it would have fired is measured over recent commits before
  the guard joins the gate, and it runs on push and not on commit if that is
  often.
- [A save stops loading after a format change] -> the guard fails on it by name,
  and the board is composed again on the capture page.
- [Composing every icon takes long] -> a first position for each game is
  proposed by script, from a deal played part way, and only the poor ones are
  composed by hand.
