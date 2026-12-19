## Context

Open on purpose (proposal.md). The discussion is opened by the debrief that
ends `clean-after-the-restructuring` (its design.md § "The order", 7).

## Questions for the owner

- Who reads the archive, and what would they do without it? If git history
  is enough, the archive can be pruned; if specs-in-progress need it, how
  far back.
- Should a spec hold only requirements, with the reasoning in the guides?
  If so, what is a spec's size bound?
- Is a gate a newcomer can predict worth a rewrite of `gate.sh`, or is the
  cost-fit scoping the point and its complexity the price?
- Which prose checks have caught something in the last months? Measure that
  (`git log` of their fixes) before the discussion, so it starts from
  evidence.

## Evidence (2026-12-19)

- Sizes: the archive is 857 changes, 36 MB and about 402k lines of Markdown;
  the specs 99 files and about 59k lines; `docs/*.md` about 18.7k lines;
  `scripts/gate.sh` 818 lines.
- CI's Gate, the failed runs since 2026-11-29: 64, of which 61 had a failing
  test file and 3 did not. So a prose check almost never turns CI red. What
  the local hooks refused leaves no record, so **how often a prose check
  catches something locally is not known**. The session that archived
  `test-support-diet` was refused by `tasks-next`, `engine-catalog`,
  `unused-exports` and Biome.

## Decisions

Owner, 2026-12-19:

- **Measure the prose checks before cutting any.** Log what the local hooks
  refuse for a few weeks, then cut the checks that never fire.
- **Prune the archive now.** Git history keeps it.

Still undecided, and raised with the log's figures in hand: a size bound for
specs, and whether `gate.sh` is worth rewriting as a declared table of steps.

### Reading the log

`.git/gate-refusals.log`, one line a refusal: date, role (`commit`, `push`,
`fast-checks`, `gate`), the check's command. It exists from 2026-12-19, on
this machine only. It takes `fast-checks` as well as the hooks, since a
session that pre-gates meets its refusals there and a hooks-only log would
read those checks as silent. It undercounts two kinds: what `npm run fix`
writes before a check sees it (formatting, import order, a spec's subject
order), and a check a session runs by itself.

### The pruning, 2026-12-19

The whole archive was deleted. Git history keeps it, and
`scripts/checks/change-ids.mjs` reads the ids from there, so CI's jobs that run
the fast checks fetch the whole history, without file contents. What was still
read moved to `research/puzzle-language/`.

How the sessions decide, unless the owner says otherwise: the log is local and
never committed (under the git directory), one line per refusal with its date
and the check's name. Pruning first moves anything an open change, a guide, a
check or a comment still reads out of the archive.
