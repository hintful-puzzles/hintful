## Next

Task 1.1. No open questions.

## 1. The count

- [ ] 1.1 Write the check by the method in the route's design.md: needless,
      hidden `!`, narrowing, through `unknown`. It prints what it looked at and
      has a floor under it. Weigh its time against the gate's: the scan took
      about 5 seconds on 2026-12-31.
- [ ] 1.2 See it fail on a planted cast of each kind.

## 2. The noise

- [ ] 2.1 Remove the needless casts, and put back those the compiler refuses to
      lose. Where one is needed only for inference, prefer a type argument.
- [ ] 2.2 Remove the vain optional chains, **by hand and not in bulk**. The
      DOM's types call some things present that a browser may lack
      (`navigator.clipboard`, `navigator.serviceWorker`), and an array pattern's
      element may be absent though its type says otherwise
      (`fill/sequence/words.ts`). Those stay. Test doubles that leave out a
      required member are `midend-doubles-are-typed`'s.
- [ ] 2.3 Set the ceilings to what is left.

## 3. Close

- [ ] 3.1 `docs/testing.md` names the check. Read the diff by its shape: only
      casts and `?.` go.
