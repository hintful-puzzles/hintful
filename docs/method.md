# Method: make the check check the thing

How to trust a check, a measurement or a bulk edit anywhere in this
repository: engine, games, app shell and scripts. Its companion for assessing
tests is [`test-strength.md`](./test-strength.md), whose §7 catalogs
instruments that measured the wrong unit. Do not quote that guide's numbers
without reading it.

## A guard measures the thing it claims to guard

A guard that measures a neighbor of its subject passes, so nobody looks. Ask
what would have to break for the assertion to fail. If the answer names
something other than the behavior you care about, rewrite the guard.

Shapes to search for:

- `x.length` compared with the value that sized `x`.
- A getter compared with its own field.
- A total compared with the sum it was computed from.
- A string match standing in for a resolved reference, such as a dead-link
  check that greps for one spelling of a path.
- A count taken from one list while the loop skips members missing from
  another.
- A hash of output whose order is not stable.
- A round trip through the two halves under test (`get` after `set`, decode
  after encode). It agrees with itself whatever both got wrong: a test whose
  only observer is the thing under test cannot establish ground truth.

## See a guard fail before trusting it

Break the thing deliberately, watch the guard go red, restore. A guard nobody
has seen fail is a guard nobody has seen work.

Plant the defect again before leaning on an old guard. As the code around it
moves, a guard that was once red can stop reaching its case, and it keeps
passing.

## Count what the check looked at

An unmatched `import.meta.glob` yields `{}`, an empty directory yields no
iterations, and a filter can exclude everything. Every assertion downstream
then passes over nothing. Count the inputs and assert the count. The count is
a floor set well below the true value: its job is to tell working from
resolving nothing. It is not one of the ratcheted thresholds of
[`testing.md`](./testing.md) § "Metrics and instruments".

## A sweep that finds zero owes a power argument

Counting inputs answers "did I look at anything?". A sweep that reports none
must also answer "did I look at enough?": say how many inputs it would take
to see one. A rung that fires on one board in sixty is missed by 36 boards
more than half the time.

Widen until a positive appears, or argue the absence from the code. Once a
firing case is found, pin it as the input the code consumes, such as a desc.
Never pin a seed: a seed reaches the case only through a generator that is
free to stop producing it.

## Verify a bulk edit by the shape of its diff

A green suite does not show that a bulk edit did only what was meant. Assert
that every changed line in the whole diff is the one intended kind of change,
then read the exceptions. For a pure move the shape is: every removed line
appears verbatim in the destination, and nothing was added.

## Check the instrument before the finding

Check a measurement against something outside the tool that produced it
before reasoning from it.

A dependency is an instrument too: what the installed version of a tool does
is not what the tool does. When you find yourself building a workaround
layer, overriding generated content, or writing a guard for a guard, check
the version first.

## A scan that keys on a name

A scan that matches a name finds only what was named that way, and reports a
census of the whole collection with the rest silently absent. The error runs
both ways: it can miss members and convict innocent ones.

- **Key on the shape**: `{ ok: false, error: <literal> }` wherever it
  appears, a `?` on an interface member. Accept the superset that gives you
  and classify what it catches. Narrowing the scan is the error.
- **When the population is small enough to read, read it.**
- **The key can be the syntax after the name.** A search for `techniqueRung(`
  misses `techniqueRung<M, H, Reason>(`.
- **A search for a constant's name is blind to a copy that spells out its
  value.** When you change what a constant means, search for what it said.
- **A spec scenario can key on a name too.** "No file contains a duplicate
  `parseLeadingInt`" holds over copies called something else. Write the
  scenario against the shape.
- **Take a symbol's population by reference.**
  `npm run refs -- <file> <Name | Type.member>` builds the whole program
  before answering. It does not see a renamed copy, a typed-out value, or
  source read through a `?raw` glob.
- **Who references a member is not who implements it.** The references to
  `Game.hint` include tests that build hintless games. The population is the
  implementations.

## Our own code keys on a reference, a type or an id

A regex over a sentence our own code wrote is a name-keyed scan aimed at our
own output: a rewording empties it without a sound. When a check reads prose
to learn a fact, give the producer a field for the fact, as `HintStep.rung`
does ([`hints.md`](./hints.md) § "Name the rung a step speaks"). A regex
stays right where the wording is the thing under test.

A guard that reads our own TypeScript reads its syntax tree, bound through
the imports, or imports the fact outright; it does not match its text
([`testing.md`](./testing.md) § "A guard that only reads source").

## A count written in prose is a census nobody re-runs

Write the query, not its answer. "The games that call `runCandidatePlan`" cannot
go stale; "the eleven latin-family games" does. Where a number is the point,
assert it in a test so it fails when it drifts. `AGENTS.md` holds no census
of the tree.

A fact about the code goes stale the same way. Date a claim about the code
when you write it into a change. Re-verify a constraint that says "don't
bother looking" before obeying it: that phrasing is the one that stops anyone
noticing it has expired.

## Measure a proposal's number before designing against it

A number a proposal argues from is a claim. Take it yourself, against the
whole population and not the one file that suggested it, and check which side
of the figure is which. Walk a proposal's deliverable list item by item
against what is already on disk.

## Compare a cost in instructions, not in time

Whether a change made a walk or a deal dearer is a count of the instructions
the work retires, `npm run compare-cost -- --base <commit> <game…>`, which
checks the commit out and removes it again. **Every flip runs it with
`--quick`** against the commit before it, a few seconds a game: one board a
menu entry and one round, no spread, read only for a large change, the kind
two flips shipped unseen (a deal three and four times dearer). The full run,
five rounds, gives a family's figures and settles what the quick one shows.
CPU time is the work at the speed of the core it got
and the caches it shared, and on this machine, always busy, it moves with
the load: the same fixed loop took 27% more CPU time beside ten busy
processes and 0.1% more instructions. A difference in CPU time smaller than
a fifth is not a finding.

Read a line by its spread, the largest less the smallest of one tree's
rounds: a difference inside it is none, and the command says so. The JIT
compiles on helper threads whose work is in the count, which is why the
command runs Node with `--predictable`, and what is left of the spread.
Read it with the engine's own counts beside it, steps and technique tries,
which are exact and say whether the work changed or only its price. The
spread is of one set of deals counted again, so it says nothing of other
seeds: a deal that redraws until a rare board turns up moves by luck on the
few boards a run deals. Read such a deal on 100 seeds, tries and draws
(`deal-census.ts`) beside it, before explaining its rise.

Where cycles move and instructions do not, the same work met more cache
misses or a slower core: check it again at a quieter moment before calling
it a cost. A figure in milliseconds, such as whether a deal stays under the
100 ms a player does not notice, is still CPU time, taken as the least of
several runs, as `scripts/checks/cpu-unit.ts` takes its unit.

A count is of each tree bundled as the app bundles it, DEV off, and run by
Node. Under vitest the engine runs behind a module runner that reads every
import through a getter, with DEV checks on, and what that adds is not the
same share of every game's work: it put Light Up's born deal at 2.1 times
the hand-written one, against 1.7 bundled, and left Boats' ratio where it
was (`count-cost-on-the-bundled-engine`, 2026-11-23). So a figure taken
under vitest, `deal-compare`'s and `deal-profile`'s included, is never read
as a player's cost or as one game's against another's.

## Retire a dead instruction

When an instruction has gone stale, fixing the one part you noticed leaves
every other line equally dead, and the result looks maintained. Delete the
recipe and keep the fact that is still true.

Before accepting a generated file as source because its generator is gone,
check what the generator asserted about its output. Those assertions may be
the only statement of an invariant.

## Assert the bounds of an optimized artifact

An objective never complains about what it traded away. Whatever a search was
not told to preserve is what it spends, so assert the bounds on its result.
