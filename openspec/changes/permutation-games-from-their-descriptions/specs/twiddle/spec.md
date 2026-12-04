## MODIFIED Requirements

### Requirement: Params: Twiddle params are written WxHnN with trailing flags

Twiddle's params SHALL be the grid's width and height, the side `n` of the
block a move turns, the game mode, whether orientation matters, and the
shuffle target. They SHALL be encoded as `WxHnN` followed by `r` for Rows
only, `o` when orientation matters, and `mK` when a shuffle target `K` is set.
A bare `W` SHALL decode as a square `W×W` board, and a missing `nN` as a block
of 2.

#### Scenario: Params round-trip and lenient decode

- **WHEN** a 4×4 Standard board with a block of 3, orientation not mattering
  and no shuffle target, is encoded
- **THEN** the result is `4x4n3`
- **AND** decoding `4x4n3`, `4n3` (square shorthand), and `4x4n3o` all
  round-trip to the corresponding boards, with `o` making orientation matter

### Requirement: Params: Twiddle refuses a board smaller than its block

A block wider than the board's shorter side SHALL be refused, in the words its
setting gives every such number.

#### Scenario: A board narrower than its block is rejected

- **WHEN** the engine's params check receives a board 2 wide and 3 high whose
  block is 3
- **THEN** it is refused as more than the shorter side, 2

### Requirement: Params: Twiddle's short params are its full ones

Params SHALL be written the same with and without `full`, the shuffle target
included, because the status bar reports progress against it. After the size,
`nN`, `r`, `o` and `mK` SHALL be read in any order, one given again as its
last, and `n0`, `n` with no number and no `n` SHALL each be a block of 2.

#### Scenario: A shuffle target survives the short form

- **WHEN** `3x3n3m20` is decoded and encoded again with `full` false
- **THEN** the result is `3x3n3m20`: a 3×3 board turned as one block, shuffled
  by 20 turns

#### Scenario: Both flags

- **WHEN** `4x4n2ro` is decoded
- **THEN** the board is 4×4 with a 2×2 block, one number to a row, and tiles
  that show their turns
