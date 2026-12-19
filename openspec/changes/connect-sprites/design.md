## Context

`path-arrow.ts` already owns the arrow's shape (head, shaft, sizes by the
tile). What it does not own is where the arrow stops: `drawPathArrow` takes
one `inset` for both ends, and `drawMoveArrow` none, so every caller pads
the centers it passes to fit the shapes it knows are there.

## Decisions

- **An outline is data, beside the art that draws it.** `{ disc: { at, r } }`,
  `{ rect }` or `{ stroke: { points, width } }`. The connector asks each
  outline for the point where the line between the two anchors leaves it.
  For a stroke the anchor is the stroke's point nearest the other end, which
  is how Thrums' "the thread it waits for" reads.
- **One gap, the engine's.** The tip stops a fixed fraction of the tile from
  the target's edge, and the tail leaves the source's edge, so every game's
  arrows meet their sprites alike.
- **The tile clip stays the caller's.** A game that paints tile by tile still
  asks which tiles an arrow crosses; the connector returns the segment, so
  `path-draw.ts`'s `crosses` reads the same ends it draws.

## Decided

- **The hint's move arrows use the connector too** (owner, 2026-12-20: "if it
  would allow us to simplify things and reduce unnecessary code, then yes").
  An empty cell's outline is its middle, so their tips land where they do now;
  check each game's hint screenshots.
