# A hint says which piece a square is in, not that an edge is no wall

## Why

The owner, playing Pentominoes on a phone (2027-01-02, Rectangle 10x10), was told
of an L with one way out: "This square has just one way left to grow, so this edge
can't be a wall." They wrote: "it's generally useless to say that something can't
be a wall - we can just deduce directly that it's the same piece, in this case
an L".

The edge is how the engine keeps the fact. What a player learns is the square:
it is an L. Of about 1,100 such steps over six boards of each of six presets
(2027-01-02), 68% are about a region whose letter is known, 32% about one with no
letter yet, and one step mixed the two.

The owner then sent a Z with one way left to lie (2027-01-02, Rectangle 10x10). The
hint opened the three edges inside it and left the walls round it to another step, and
Check said of the Z laid whole that "it takes more than one step to force". They wrote
that it "should have just recognized as a single deduction that this is the only possible
placement".

## What Changes

- Where a shape has one way left to lie, one step lays it whole, its squares and the
  walls round it, and Check calls that move forced.

- Where the region has a letter, the step rings the squares that join it, says
  they are that letter, and pencils it on them in place of a cross on the edge:
  "This L has just one way left to grow, so this square must be an L too."
- Where it has none, the step says the squares are in the same region, and its
  move stays the cross, the only mark the player has for it.
- A square joined by the player's own "no wall" mark to a letter is read as
  holding that letter.

## Impact

- Player-visible: what applying such a hint marks in Pentominoes, and its words.
  No save, ID or control changes: a penciled letter is already saved.
- `src/engine/fill/shaping/`, the fill hint's step targets, Pentominoes' wordings
  and help. Deals, tiers and soundness verdicts do not move: techniques go on
  concluding edges.
- Palisade and Separate have no mark that names a region, so their step stays the
  cross. Of a region with one way left to grow they say what Pentominoes says of one
  with no letter, from the one kind the three share (`region.grow`).
