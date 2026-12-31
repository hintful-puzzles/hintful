## Next

Done. No open questions.

## 1. The route, in order

- [x] 1.1 `needless-casts-go` archived
- [x] 1.2 `midend-doubles-are-typed` archived
- [x] 1.3 `clues-read-by-kind` archived
- [x] 1.4 `moves-made-and-read-once` archived
- [x] 1.5 `notes-mode-in-its-slot` archived
- [x] 1.6 `absent-values-fail-by-name` archived

## 2. Close

- [x] 2.1 The count of `needless-casts-go`, run again beside the proposal's:

  | A cast in production that | The proposal | By the check, after 1.1 | At the close |
  | --- | --- | --- | --- |
  | claims what the compiler has already | 151 | 17 | 17 |
  | only takes off `null` or `undefined` | 269 | 278 | 12 |
  | narrows to a type it was not given | 417 | 524 | 358 |
  | goes through `unknown` | 83 | 83 | 33 |

The 17 left steer an inference. The 12 read an `unknown` or an open type
parameter. Most of the 33 hold games, gestures or compiled modules of different
types in one table. The 358 were counted by directory and not read one by one:
the clusters the review named are gone, and the ceiling keeps the rest from
growing.
