## Context

These were noticed while other work was being done, and only counted. A session
taking a change re-measures its own part before designing against it, and may
find that it is not worth doing: a change closed with that finding and its
reason is a finished one.

## The order

1. `modules-carry-their-words`: the most to gain, since a mismatch between the
   compiler and the engine becomes a type error.
2. `line-values-known-to-the-mode`: the same idea for a board's line values.
3. `kinds-looked-up-once`: independent and small.
4. `ropes-in-play-have-a-line`: independent, in one directory.
5. `narrowing-casts-read`: after 1 to 4, which remove some of its sites.
6. `long-functions-split`: last, so that it splits code the others are done with.

## What every change on the route does

- **It re-expresses, and moves nothing.** Saves, game IDs, preference keys,
  wording, drawing and which board a seed deals stay as they are. A snapshot
  that moves is a defect until explained.
- **A type is mended where it is made**, not at the reader: a cast moved into a
  helper that checks nothing is the same cast.
- **It lowers a ceiling** to what it reached, so that the gain is kept.

## When the route ends

After step 6 a session looks once more over what the steps touched and what
they left (tasks.md 2.1). A finding is an obvious improvement, and is filed as
a further step, when it does one of these:

- it makes a mistake that compiles today a type error;
- it takes one shape, written at five sites or more, down to one;
- it splits a function along a part that has a name.

Anything less is done in passing or left. When a look files nothing, the route
closes. A step that only moves a number is not an improvement.

## Known, and not to be filed again

The archived design of `types-carry-what-is-known` § "Looked at and not filed"
gives four with their reasons: the registry's `Game<unknown, …>`, an event's
target and a `catch`, `noUncheckedIndexedAccess`, and `FillPlay` as a union by
mode. Step 2 comes near the last and does not reopen it.
