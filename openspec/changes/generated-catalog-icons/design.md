# Design

## Context

The capture mode (`/<id>?screenshot`) takes a centered square of whatever board
is on screen. The present icons are mostly composed close-ups, part played.

## Goals / Non-Goals

**Goals:** a restyle redraws every icon with one command; an icon that is out of
date is refused; a new game's icon takes no more work than it does now.

**Non-Goals:** dark icons on a browser tab, which has no scheme of ours.

## Decisions

- **The position is stored as a shared link holds one**, a game ID and what is
  played on it: no moves to replay, and not a count of hint steps. Hints change often, and each change would move the pictures.
- **The square is stored in tiles**, so it holds when a game's tile size
  changes.
- **The pictures are drawn in Chrome by the app's own canvas code**, on a page
  of the dev server that loads one dev-only module. No screen is driven, so a
  change to the app's layout cannot move an icon. The SVG view of a recorded frame
  (`engine/testing/svg-drawing.ts`) needs no browser, but its text is not the
  canvas's, and text is most of what an icon shows.
- **The check needs no browser.** The command records a digest of the position's
  draw record, with its colors, beside the position. The guard draws the record
  again and compares. It does not compare pixels, which differ by machine.
- **No capture page.** The command makes a position from a game ID and a number
  of hint steps, and a position played by hand comes in as a save the app
  exports. The page would be a second way to do what the app and the command do.
- **The dark pictures are files of their own**, `<puzzleId>-dark-64d8.png` and
  its double, and the light ones keep their names. The card picks by the app's
  scheme and not by a media query, since the player may set the scheme.
- **The tests' example boards are not used** (the owner's question). Drawn as
  icons they are full-size boards, barely played, some with mistakes in red, and
  a test that changed its board would change the menu.
- **The population is the catalog**, so a new game without a position fails.

## Risks / Trade-offs

- [The digest moves on a change too small to see in an icon] -> the mend is one
  command of a minute. Measured 2026-12-30 over the two weeks before: two
  changes to shared drawing moved nearly every icon, and between other days none
  to three games moved. So the guard is an ordinary test.
- [A position stops opening after a format change] -> the guard fails on it by name,
  and the board is composed again.
- [Composing every icon takes long] -> a first position for each game is
  proposed by script, from a deal played part way, and only the poor ones are
  composed by hand.
