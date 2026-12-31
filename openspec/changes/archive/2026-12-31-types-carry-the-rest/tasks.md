## Next

Nothing: the last look filed no further step. No open questions.

## 1. The route, in order

- [x] 1.1 `modules-carry-their-words` archived
- [x] 1.2 `line-values-known-to-the-mode` archived
- [x] 1.3 `kinds-looked-up-once` archived
- [x] 1.4 `ropes-in-play-have-a-line` archived
- [x] 1.5 `narrowing-casts-read` archived
- [x] 1.6 `long-functions-split` archived

## 2. Close

- [x] 2.1 Look again, by design.md § "When the route ends". Nothing is filed.
      Looked at (2026-12-31):
      - every cast to `unknown` and every absence cast, and the narrowing
        ones that come in groups. The groups are where a registry holds its
        entries with their types erased (the position engine's drawings,
        gestures and planners), an event's target, and a parsed file; each
        says so, and no mistake there would be caught by one more type;
      - the clones of 60 tokens or more in code: 48, each between two places,
        none at five;
      - the position engine's `redraw` functions, side by side: they paint
        different things and share no body. The corner of a cell from its index
        was written out at seven sites in them, and is now `cellCorner`
        (`src/engine/board/geometry.ts`), done here as it took one helper;
      - the functions over 60 lines, read in step 6.
- [x] 2.2 The casts by kind and the longest functions, set beside what they were
      on 2026-12-31 when the route began:

      | | then | now |
      | --- | --- | --- |
      | needless casts | 17 | 16 |
      | absence casts | 12 | 12 |
      | casts through `unknown` | 33 | 24 |
      | narrowing casts | 358 | 274 |
      | production functions over 40 lines | 369 | 348 |
      | over 60 | 124 | 56 |
      | over 70 | 55 | 0 |

      The functions are counted by one script on both trees, the first at
      `69fa41271`, before step 6.
