## MODIFIED Requirements

### Requirement: A picked shape's letter is penciled on squares

With a shape picked, a left press or drag SHALL pencil its letter on the squares it passes
that have no given letter and are in no closed region of five, or rub it out where the
first had it. Enter SHALL do as a tap at the cursor, which then moves by squares. A
penciled letter SHALL be judged by Check & Save against the shape of its square's region.
No rule SHALL read one, and a hint SHALL read it as a given letter.

#### Scenario: A letter in another shape's region

- **WHEN** L is penciled on a square whose region in the answer is a Y
- **THEN** Check & Save finds that letter wrong

#### Scenario: A letter penciled beside the same letter

- **WHEN** Z is rightly penciled on the square beside a given Z, and a hint is asked for
- **THEN** no step says only that the edge between them is no wall
