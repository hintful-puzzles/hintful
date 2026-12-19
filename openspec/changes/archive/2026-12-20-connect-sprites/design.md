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
- **The gap is `ts / 24`**, at least a pixel: on Ascent's 0.3-tile discs it
  still leaves a shaft longer than it is thick. A room shorter than a head is
  all head, narrowed in proportion, rather than nothing.
- **A stitched thread's outline is its thread under the cloth**, not the
  stitch over it. A mark's arrow most often meets a thread at a cell's
  middle, where only the thin thread shows; the stitch's width left the tip
  14 px short of it on a 84 px tile in Chrome.
- **The hint's move arrows take the path arrow's shape.** Two arrow shapes
  were one too many; the move arrow's thicker shaft and squat head went with
  `drawMoveArrow`.
- **Wordtrail's first-letter ring goes under the arrow out of it.** The
  edge-value painter draws each side from one tile's own sides, and cannot
  tell that the square beside it starts a word, so it joins the letter's disc
  and not the ring. Drawn over the arrow, the ring hid the whole shaft; drawn
  under it, the shaft runs out of the ring in its color. The sequence games
  know their first square, and join the ring itself.

## Decided

- **The hint's move arrows use the connector too** (owner, 2026-12-20: "if it
  would allow us to simplify things and reduce unnecessary code, then yes").
  An empty cell's outline is its middle, so their tips land where they do now;
  check each game's hint screenshots.
