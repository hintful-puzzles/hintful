## MODIFIED Requirements

### Requirement: Params: Mines never asks for a board that may need a guess

Decoding params SHALL read past an earlier build's `a`, which asked for a board
that may need a guess, and encoding SHALL never write it. A preliminary description SHALL
be read whether it says `u` or `a`.

#### Scenario: Upstream's may-need-a-guess letter

- **WHEN** `16x16n40a` is decoded
- **THEN** the params are those of `16x16n40`
