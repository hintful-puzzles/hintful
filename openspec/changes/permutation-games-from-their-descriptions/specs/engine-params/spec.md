## MODIFIED Requirements

### Requirement: The codec grammar is a prefix, tagged segments, flags and letters

The grammar of a declared codec SHALL be a `dims` prefix (`WxH`, square when
decoding a bare `W`) or a `size` (one untagged integer), then tagged segments,
`num` (`n12`) and `choice` (a tag and a letter from a table), `flag` letters,
`letters`, a choices field as one bare letter per choice, and `unusedLetter`.
Segments SHALL be read in the order declared, but those declared as of any order
SHALL be read last, in any, one given again as its last. A remainder SHALL be
refused.

#### Scenario: A square board's params

- **WHEN** a codec with a `dims` prefix decodes `9`
- **THEN** the width and the height are both 9
- **AND** encoding those params writes `9x9`

#### Scenario: A remainder

- **WHEN** a declared codec has read its last segment and characters are left
- **THEN** the string is refused

#### Scenario: Segments of any order

- **WHEN** a codec declares `a` and `b`, each with a digit, as of any order, and
  decodes `a3b2a1`
- **THEN** `a` is 1 and `b` is 2, and encoding them writes `a1b2`
