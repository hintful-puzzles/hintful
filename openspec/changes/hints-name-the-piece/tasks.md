## Next

Nothing is built. The owner is asked whether applying such a hint may pencil the
letter on their board (2027-01-02). With a yes, start at 1.1.

## 1. The step

- [ ] 1.1 On the `shaping` fixture, a failing test: a lettered region with one way out, and a step that pencils the letter on the square
- [ ] 1.2 A letter carried over the player's crosses in what a hint reads
- [ ] 1.3 A step's "no wall" edges in a lettered region turned into letters on the squares that join it
- [ ] 1.4 Judging, refreshing and ordering such a step; the cross made by hand counts as following it

## 2. The words

- [ ] 2.1 Each wording of Pentominoes that says "can't be a wall", for a region with a letter and for one without
- [ ] 2.2 The spec's "An Easy step counts no ways a shape can lie", whose scenario of two regions of one letter that touch goes or changes with `grownTogether`
- [ ] 2.3 The help page and the legend of marks
- [ ] 2.4 Palisade's and Separate's "can't be a wall" read for the same fault

## 3. Verification

- [ ] 3.1 No hint useless or stuck on boards with letters and crosses of the player's own, on every preset
- [ ] 3.2 `npm run hint-read -- pentominoes`, and the board played in the browser by its hints
