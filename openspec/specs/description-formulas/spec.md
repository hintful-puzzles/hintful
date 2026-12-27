# description-formulas Specification

## Purpose
The formula language a puzzle's description states its rules and techniques in: the tree a formula is, the notation that writes it, what each form and library function means, and that the compiled code and the soundness checker read it alike.

## Requirements

### Requirement: A formula is a tree, and the notation is one way to write it

A formula SHALL be a tree (`Expr`): a number, a name, a call, a set literal, a size, `not`, negation, a binary operator, a quantifier, `with place`, or an aggregate. Meaning SHALL be given to the tree. The notation SHALL parse to it, and `{x in S}` SHALL be the same tree as `set(x over x in S)`.

#### Scenario: A formula not written as text

- **WHEN** a tree is read as data and compiled
- **THEN** it is sort-checked and means what the same tree parsed from the
  notation means

### Requirement: The notation reads with one precedence

The notation SHALL read, loosest first: `forall`, `exists` and `with place`; `iff`; `implies`, right-associative; `or`; `and`; `not`; comparison, `in`, `not in` and `subset`, which do not chain; `+` and `-`; `*`, `/` and `mod`; unary `-`. `|S|` is a size, `{a, b}` a set and `f(a, b)` a call.

#### Scenario: A quantifier inside an implication

- **WHEN** `P implies exists x in S: Q or R` is read
- **THEN** the quantifier takes `Q or R`, to the end of the formula

### Requirement: A formula is sorted

Every term SHALL have one sort: a number, a truth, an element of one of the board's kinds, a set of numbers or of elements of one kind, a list, or `none`. An operator or function given a sort it does not take SHALL be refused when the description compiles, never read as another sort. An empty set literal, which has no sort, SHALL be refused.

#### Scenario: An element where a number is read

- **WHEN** a formula adds 1 to a cell
- **THEN** the description does not compile

### Requirement: The connectives short-circuit

`and`, `or` and `implies` SHALL read their right side only where the left leaves the answer open, so a premise guards what it reads. `not` negates, and `iff` is equality of truths.

#### Scenario: A premise guards a read

- **WHEN** a formula reads `known(c) and value(c) = 3` on a cell with no value
- **THEN** it is false, and `value(c)` is never read

### Requirement: Equality, order and membership

`=` and `!=` SHALL compare two terms of one sort: numbers, truths, elements, sets by their members and lists in order. `<`, `<=`, `>` and `>=` SHALL compare numbers. `x in S` and `x not in S` SHALL ask whether `x` is a member of the set `S`, and `S subset T` whether every member of `S` is one of `T`.

#### Scenario: A range past a set's bound

- **WHEN** a formula asks `x in range(lo, hi)` with numbers past 31
- **THEN** it is true where `lo <= x` and `x <= hi`

### Requirement: Arithmetic is on integers

`+`, `-`, `*`, `/`, `mod` and unary `-` SHALL give integers. `/` SHALL truncate toward zero and `mod` SHALL take the sign of the dividend. Arithmetic on a number with no bound SHALL stay exact past what a double holds. A value that repeats in a unit is counted by `times(d)`, 1 for every other value.

#### Scenario: A negative quotient

- **WHEN** a formula reads `(0 - 7) / 2` and `(0 - 7) mod 2`
- **THEN** they are -3 and -1

### Requirement: Sets and their operators

A set SHALL hold each member once. `+` and `-` on two sets of one sort are union and difference, `|S|` is the number of members, and the length of a list. A set of numbers SHALL hold 0 to 31 alone; a domain that passes 31 is stated `wide`, and then only a cell's candidates and constants under 32 make a set of numbers.

#### Scenario: A count along a long line

- **WHEN** a binder is over `range(1, 40)`
- **THEN** it binds all forty numbers, since a binder counts them and makes no
  set

### Requirement: There is one absent value

`none` SHALL be the one absent value of an element and of a number: a step off the grid, the value of a cell that has none, a member past a list's end. It SHALL equal only `none`, and SHALL compare below every number.

#### Scenario: The least of nothing

- **WHEN** `min` or `max` is taken over no binding
- **THEN** it is `none`

### Requirement: A binder names members, a term or a filling

A binder SHALL be `x in S`, each member of `S` in its order; `x = t`, a name for a term; or `fill f of S`, `from cand` or not. Each may be followed by `where P`, which skips a binding. A later binder's set, term and filter SHALL read the names bound before it.

#### Scenario: A filtered definition

- **WHEN** a binder is `n = |S| where n > 1` and `S` has one member
- **THEN** there is no binding

### Requirement: A quantifier holds over every binding or some binding

`forall B: P` SHALL be true where `P` is true at every binding of the binders `B`, and `exists B: P` where it is true at one. Over no binding, `forall` is true and `exists` false.

#### Scenario: A quantifier over two binders

- **WHEN** `exists x in S, y in before(x, S): P` is read
- **THEN** it asks `P` of each unordered pair of `S` once

### Requirement: A filling assigns each element a value

`fill f of S` SHALL bind each assignment of a domain value to every element of `S`, read as `f(x)`; with `from cand`, each element takes only its candidates. A filling SHALL satisfy only what its `where` says, the rules of the game included: none is applied to it unsaid.

#### Scenario: A filling of a line

- **WHEN** a filling of a line states no `distinct`
- **THEN** it includes assignments that repeat a value

### Requirement: Numeric aggregates

`count(B)` SHALL be the number of bindings, `sum(B of t)` and `prod(B of t)` the sum and product of `t` over them, 0 and 1 over none, and `min(B of t)` and `max(B of t)` its least and greatest. Without `of`, the term is the last binder's name.

#### Scenario: A sum of the members

- **WHEN** `sum(n in S)` is read
- **THEN** it adds the members of `S`

### Requirement: Aggregates that read the values together

`the(B)` SHALL be the term at the one binding, and `none` where there is no binding or a second. `distinct(t over B)` is whether no two bindings give `t` one value, `set(t over B)` the values it takes, and `word(t over B)` whether the numbers in binding order, 1 as `a`, spell a word of the guess list.

#### Scenario: One value twice

- **WHEN** `the` ranges over two bindings that give the same term
- **THEN** it is `none`

### Requirement: The values two terms share

`common(t, u over B)` SHALL count the values the two terms share over the bindings, each as often as both hold it, wherever in the bindings it stands. Its terms are numbers, and one outside 0 to 31 is shared with nothing.

#### Scenario: A value held twice on one side

- **WHEN** `t` takes 2 twice and `u` takes 2 once
- **THEN** 2 counts once

### Requirement: A supposition reads the marks with a value held

`with place(c, d): P` SHALL read `P` on the marks with the cell `c`, or each member of a set `c`, holding `d`. Nothing else is changed and nothing is propagated, and the marks are unchanged after it.

#### Scenario: What follows from the supposition

- **WHEN** a value would follow at once from the supposed one
- **THEN** `P` does not see it unless `P` states it

### Requirement: A name is looked up in one order

A name SHALL mean a binder's where one holds it, else what the board or the description declares: a kind of element, a clue kind, a partition, a table or a mark. A call SHALL mean a declared reading, else a library function the board has, else the description's definition. An unknown name or function SHALL be refused.

#### Scenario: A tiling's function off a tiling

- **WHEN** a description on a grid of squares defines `faces`
- **THEN** the name is its definition

### Requirement: Rules read the answer and techniques read the marks

A rule SHALL read the answer. A technique SHALL read the position: `value(x)` what the marks place there, `none` where they place nothing, `known(x)` whether they do, `cand(x)` the values left, and each declared mark by its name. `clue(kind, x)` SHALL be the clue of that kind at `x` or `none`, `clue(kind, x, d)` of a clue per value, and `clues(kind)` a binder's set.

#### Scenario: A rule reading a mark

- **WHEN** a rule reads `cand(c)` of an edge mark
- **THEN** the description does not compile

### Requirement: Only a conclusion states a fact

`strike(x, d)`, `place(x, d)`, `mark(c, q)` and `relate(e, f, d)` SHALL appear only in a technique's conclusion, where each is a fact: that `d` is struck from `x`, that `x` holds `d`, that cell `c` names clue `q`, that the two edges relate so. A fact that changes no mark SHALL fire nothing.

#### Scenario: A value already struck

- **WHEN** a technique's only conclusion strikes a value the cell no longer
  takes
- **THEN** the technique does not fire on that binding

### Requirement: Functions of numbers and ordered sets

`abs(n)` SHALL be the magnitude; `range(a, b)` the numbers from `a` to `b`; `bits(n)` the positions of `n`'s one bits; `first(S)` and `nth(L, i)` a member of an ordered set or list, `i` from 0; `index(x, L)` where `x` stands in `L`; `before(x, L)` the members ahead of it; `subsets(S)` each subset of `S`, a binder's set.

#### Scenario: Past the end

- **WHEN** `nth(L, i)` is read with `i` the length of `L`
- **THEN** it is `none`

### Requirement: Functions of a cell's place

`x(c)` and `y(c)` SHALL be its column and row and `cell(x, y)` the cell there, which must be on the grid; `on_grid(x, y)` asks whether it is. `row(c)` and `col(c)` are its lines, `units_of(c)` the units holding it, `peers(c)` the cells sharing one, `adj4(c)` and `adj8(c)` its neighbors, and `within(c, r)` the cells at most `r` king's moves away, itself among them.

#### Scenario: A neighbor at the rim

- **WHEN** `adj4` is read of a corner cell
- **THEN** it holds two cells

### Requirement: Functions that walk from a cell

`step(c, d)` SHALL be the cell beside `c`, `d` from 1 to 4 being up, down, left and right; `compass(c, a, k)` the cell `k` squares along compass direction `a`, 1 up and clockwise to 8; `ray(c, n)` the cells from `c`'s neighbor `n` on to the rim. Off the grid there is no cell.

#### Scenario: No direction

- **WHEN** `step(c, 5)` is read
- **THEN** it is `none`

### Requirement: Functions of parts of the board

`cells(x)` SHALL be the cells of a line, a part, a rectangle, a corner, a point or a center. `rects(c, n)` is the rectangles holding `c` of `n` cells, any size where `n` is 0, with `width(r)`, `height(r)`, and the edges `inner(r)` inside and `rim(r)` round one. `across(k, c)` is the cell diagonal to `c` at corner `k`, and `opp(c, p)` the cell `c` turns to about center `p`.

#### Scenario: A turn off the grid

- **WHEN** `opp(c, p)` would fall outside the grid
- **THEN** it is `none`

### Requirement: Functions of slots and sightlines

`sight(s)` SHALL be the cells of slot `s`'s line, nearest first, and `opposite(s)` the slot at its other end. `sight(s, M)` follows the line through the mirrors the clue kind `M` deals; `sight_direct`, `sight_bent` and `sight_twice` are the cells before the first mirror, after one, and passed twice after one, and `sight_exit(s, M)` the slot it leaves by.

#### Scenario: No mirror on the line

- **WHEN** `sight_bent(s, M)` is read of a line with no mirror
- **THEN** it is empty

### Requirement: Functions of a beam

`beam(s)` SHALL be the slot the beam fired in at `s` comes out at: `s` where it is reflected, the number of slots where it is absorbed, and `none` where a cell with no value placed decides it, which `ahead(s)` names. `beam(s, c, v)` is the same as if cell `c` held `v`.

#### Scenario: A reflection

- **WHEN** a beam turns back before entering the grid
- **THEN** `beam(s)` is `s`

### Requirement: Functions of edges

`edge(a, b)` SHALL be the edge between two neighboring cells, `ends(e)`, `end1(e)` and `end2(e)` its cells and `other(e, c)` the one that is not `c`, and `crossedBy(e)` the diagonal it crosses. On a tiling, `edges(x)` and `angles(x)` are those of a face, a dot or an angle, `faces(e)` the faces of an edge and `apex(a)` an angle's dot.

#### Scenario: Cells that do not touch

- **WHEN** `edge(a, b)` is read of two cells that share no edge
- **THEN** it is `none`

### Requirement: Functions of points and diagonals

`points` SHALL be where squares meet, `points(c)` a square's four. `slash(c, k)` is the value of square `c`'s diagonal through point `k`, `linked(k)` is `k` with the points drawn diagonals join it to, `linked(k, c)`, read only by a rule, the same with `c`'s diagonal left out, and `straight(j, k)` the points from `j` through `k` to the rim.

#### Scenario: A point no diagonal touches

- **WHEN** `linked(k)` is read where no diagonal ends at `k`
- **THEN** it holds `k` alone

### Requirement: Functions of groups joined across edges

`through(c, E)` SHALL be `c` and the cells joined to it across the edges `E`, `path(a, b, E)` the edges of a shortest way from `a` to `b` across them, none where there is none, and `cut_edges(E)` the members of `E` whose cells `E` joins only through them.

#### Scenario: A way to itself

- **WHEN** `path(a, a, E)` is read
- **THEN** it is empty

### Requirement: Functions of groups of cells

`connected(S)` SHALL be whether the cells `S` are one group side by side; `cuts(S)` the members without which the rest are not; `reaches(c, S, t)` how many cells of `S` other than `c` stay reachable from `c` with `t` taken out, 0 where `t` is `c` or `c` is not in `S`; and `matched(A, B)`, read only by a rule, whether `A` and `B` pair off one to one side by side.

#### Scenario: A removal outside the group

- **WHEN** `t` is not in `c`'s group of `S`
- **THEN** `reaches(c, S, t)` is the whole group less `c`

### Requirement: Functions of a line's runs

`stretch(L, c, S)` SHALL be the maximal run of the cells `S` along line `L` holding `c`, empty where `S` does not hold `c`; `run_lengths(L, S)` the lengths of the runs of `S` in line order; and `least_start(L, R, k, v)` and `greatest_start` where run `k` of the runs `R` of value `v` can start earliest and latest on the marks, `none` where it cannot.

#### Scenario: A line with no run

- **WHEN** `run_lengths(L, S)` is read with no cell of `L` in `S`
- **THEN** the list is empty

### Requirement: Functions of the walk a value names

Where the answer says which cell a value names (`to`), `to(c)` SHALL be the cell `c`'s value names, `chain(c)` `c` and every cell reached by following them, a set in reading order, `last(c)` the cell where that ends, `none` in a loop, and `onward(c, i)` the cell `i` steps on, `c` for 0.

#### Scenario: A walk that runs short

- **WHEN** fewer than `i` cells follow `c`
- **THEN** `onward(c, i)` is `none`

### Requirement: A repeated value is judged over units

`latin(f, U)`, read only by a rule, SHALL hold where no value of the answer function `f` appears in a unit of `U` more often than `times` allows it.

#### Scenario: A declared repeat

- **WHEN** a domain declares a value that appears twice in a unit
- **THEN** `latin` allows two of it and one of each other

### Requirement: The relation between edges

Where a description keeps a relation over the edges, `name(e, f)` SHALL be the ways the two edges may still relate, alike and opposite, and `related(e)` the edges the relation ties to `e`, itself among them. Only a technique reads them.

#### Scenario: Unrelated edges

- **WHEN** nothing relates `e` and `f`
- **THEN** `name(e, f)` holds both ways

### Requirement: A formula's meaning is stated once and read two ways

Each library function SHALL be named in one table, which gives its arity, its sort checks and the code the compiler generates. The soundness checker's reading SHALL be exhaustive over the table's names: a function with a reading missing SHALL fail to type-check, and one the checker refuses SHALL be refused by name.

#### Scenario: A new function written for the compiler alone

- **WHEN** a function is added with a generated-code reading and no checker
  reading
- **THEN** it does not type-check

### Requirement: The compiled and checked readings of every description agree

For every technique and rule of every description, on dealt boards with partial marks, the compiled code and the checker, its board held to constants, SHALL give the same firings and the same truth values. The check SHALL report how many positions it compared.

#### Scenario: The compiler departs from the checker

- **WHEN** a function's generated code is changed so that it differs from its
  checker reading on some board
- **THEN** the check fails, naming the technique and the position

### Requirement: A pair of the answer's pairing

`paired(a, b)` SHALL be whether the cells `a` and `b` are a pair of the
pairing the description's one `matched` rule asserts. It SHALL be read only
as the whole `means` of a mark naming a clue, and refused anywhere else.

#### Scenario: Beside another condition

- **WHEN** a `means` is `paired(at, at(v)) and value(at) = 1`
- **THEN** the description is refused

### Requirement: Functions of a tiling's faces

On a tiling, `way_out(f)` SHALL be the edges crossed on one fixed shortest way
from the face `f` to the outside, so that where every dot has an even number of
the edges `E`, `f` lies inside them exactly where `way_out(f)` holds an odd
number of them. `joined_faces(f, E)` SHALL be `f` and the faces reached from it
across the edges `E`.

#### Scenario: A face at the rim

- **WHEN** `way_out(f)` is read of a face with an edge on the tiling's rim
- **THEN** it holds one edge, on the rim

#### Scenario: A way through no edge

- **WHEN** `joined_faces(f, {})` is read
- **THEN** it holds `f` alone

### Requirement: Lines laid across pegs are read as a graph

On a board of lines laid across pegs (`space.tiling: lines`), a cell SHALL be a
line, an edge SHALL join each two lines that share a peg, and a face SHALL be a
peg. `above(c)` SHALL be the lines that cross over line `c`, and `left(c)` and
`right(c)` those wholly on one side of it, an end on the line counting with the
other end. A tiling's angles SHALL be refused on such a board.

#### Scenario: A line that crosses

- **WHEN** lines `c` and `d` cross, or `d` runs on along `c`
- **THEN** `d` is in neither `left(c)` nor `right(c)`

### Requirement: The lines above a band

On a board of lines, `upward(c, E)` SHALL be every line over `c` or over a line
`E` joins to it, the lines `E` joins to those, every line over one of them, and so
on up.

#### Scenario: Two bands each over the other

- **WHEN** `E` joins the lines of each band, a line of the first lies over the
  second and a line of the second lies over the first
- **THEN** each line of both is in its own `upward(c, E)`

### Requirement: A value is compared only to one the domain has

`value(x) = n` and `value(x) != n`, of a number `n` outside the ends of the answer's
domain where those are written as numbers, SHALL be refused, naming `not known(x)`.

#### Scenario: An open edge asked for as 0

- **WHEN** a description whose domain is `range(1, 2)` says `value(e) = 0`
- **THEN** it does not compile, since an edge not marked holds `none`

### Requirement: Functions of the pentominoes

The twelve pentominoes SHALL be numbered from 0 in the order of their letters,
`FILNPTUVWXYZ`. `pentomino(S)` is the number of the one the cells `S` are, turned or
mirrored, and `none` where they are none. `pentominoes(c, n)` is the places on the
grid pentomino `n` can lie over cell `c`, a sort of their own, with `cells(p)` and the
edges `inner(p)` inside and `rim(p)` round one.

#### Scenario: Four squares

- **WHEN** `pentomino(S)` is read of four squares, or of five that are not joined
- **THEN** it is `none`

#### Scenario: A place at the rim

- **WHEN** a pentomino over a corner cell would run off the grid
- **THEN** that place is not among `pentominoes(c, n)`

### Requirement: A function of the cells that part others

`cut_cells(E, S)` SHALL be the cells without which two others of the cells `S`,
joined across the edges `E`, are not joined, in reading order.

#### Scenario: A cell that cuts off none of the set

- **WHEN** a cell parts the cells `E` joins, and all of `S` but itself lies on one side
- **THEN** it is not among `cut_cells(E, S)`

### Requirement: Functions of the tetrominoes

The five tetrominoes SHALL be numbered from 0 in the order of their letters, `ILOST`, a
shape and its mirror image one. `tetrominoes_in(S)` is the places on the grid one can lie
within the cells `S`, a sort of their own, with `cells(p)`. `tetromino(x)` is the number
of the one a place `x` is of, or the cells `x` are, and `none` where they are none.

#### Scenario: Four squares not joined

- **WHEN** `tetromino(S)` is read of four squares in two pieces, or of five
- **THEN** it is `none`

#### Scenario: Five squares

- **WHEN** `S` is the four squares of a row's start and the square under the third
- **THEN** `tetrominoes_in(S)` is an I and two others, each leaving out one square of `S`
