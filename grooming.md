# Grooming: what is particular to this repo

The shape of a ticket, the checklist it passes, the Human input grade and the grooming session
are shared with every repo that works this way. They live in `aknopla/engineering-management`,
cloned at `~/Documents/aknopla/engineering-management`:

- `grooming.md` there is the convention. Read it first.
- `repos.md` there lists what a repo defines for itself. This file is that list for the landing
  site, and repeats nothing from the common file.

"The engineer" there is Ivan. Which Jira project a ticket belongs to, and what a session may do
without asking, are in [`CLAUDE.md`](CLAUDE.md).

## Goal: what "Done means" may name

What a visitor or a command can read from outside: an address's status code or a string in its
body, read with `curl`; a Pages setting, read with `gh api repos/aknopla/iknowaplace-landing/pages`.
Never "the page is written".

## Needs from Ivan: the kinds of I box

- copy: a headline, a list, a name that appears on the page;
- a fact about the world only he can vouch for: a real place and its answers, a store address;
- a product decision, with the options;
- a hand step on an account: the custom domain, DNS, another repo's settings.

## Grants

The common ones:

| Need | Entry or rule |
|---|---|
| The checks | `Bash(tools/check.sh)`, `Bash(node --test *)`, `Bash(npm ci)`, `Bash(npx playwright *)` |
| The preview | `Bash(python3 tools/serve.py*)` |
| This repo on GitHub | `Bash(git push *)`, `Bash(gh pr *)`, `Bash(gh run *)`, the merge of the ticket's own PR included |
| Reading what is served | `Bash(curl -s* https://aknopla.github.io/iknowaplace-landing/*)`, `Bash(curl -s* https://iknowaplace.app/*)` |
| Reading the Pages settings | `Bash(gh api repos/aknopla/iknowaplace-landing/pages*)` |
| Changing the Pages settings, the custom domain | not granted; Ivan's, as a step under Review |
| DNS | not granted; a PR in the monorepo's `infra/cloudflare`, which Ivan applies |
| Another repo | named, with what the session may do there |

Nothing here is metered.

## Test tiers

| Tier | Proves | Where | Runs |
|---|---|---|---|
| unit | Logic that needs no browser: which signs show, that links name files, that carried text is unchanged | `tests/*.test.js` | `node --test`, in `tools/check.sh` |
| browser | What a visitor sees at a real window size: nothing clipped, nothing moved, the right text behind the right control | `tests/*.spec.js` | Playwright, in `tools/check.sh` |
| live | What the address serves after the merge | a `curl` command in the ticket | by hand, the result in the Done note |

Rules for the scenario table:

- A scenario runs at the lowest tier that proves it.
- A scenario about layout names its window sizes. A new size is added to the shared list in the
  tests, not to one test.
- A page ships with a row in the link test's list of pages, so a link to a file that does not
  exist fails.
- A doc ticket has a reader test: the question a new session can now answer, and the file that
  answers it.

## Review and the hand-off: merge, then live

This repo's hand-off is the common file's "merge, then live" kind, because a merge into `main`
is the deploy and the result is judged by looking at the site. The close-out boxes, in order:

1. **C-review**, on tickets that change what is served or the checks (not on a docs-only
   ticket): `/code-review high --max-findings all`, `max` in place of `high` above about 1,500
   changed lines; findings classed as `code-review.md` sets out, fixed, and the fixes reviewed
   the same way. The PR body has the level that ran, the rounds and the surviving findings.
   `ultra` is billed and runs only when Ivan approves it.
2. **C-promote**: the README sentence a finding changed is rewritten, with no dated note. A gap
   left open is a line under "Known gaps" in the README, and the PR that closes it deletes the
   line.
3. **The hand-off**: Claude merges the ticket's own PR, with a merge commit, when all of these
   hold: the `check` workflow is green on the PR's head; the PR has no conflict; the review is
   written in the PR body. Then it waits for Pages to build
   (`gh api repos/aknopla/iknowaplace-landing/pages/builds/latest --jq '.status, .commit'`
   gives `built` and the merge commit), reads the ticket's live scenarios back, moves the
   ticket to **Review** and writes the Review note: the plain line, where to look, the checks
   that ran, the numbers the ticket asked for, the decisions it took.
4. **I-review**: Ivan follows the ticket's Review section and moves the ticket to Done.

**A change that waits for Ivan before the merge:** one that changes the custom domain, the
Pages settings or the two addresses the app opens (`/privacy`, `/terms-of-service`).

**When it goes wrong:** the merge is reverted (`git revert -m 1 <merge>` in a PR, merged the
same way). A revert is verified like a release: the latest Pages build is `built` at the
revert's commit, and the live scenario the change added now fails while the ones before it
still pass.

## Model

The **Model** line names the model and effort, with the reason: Fable at high effort where the
work is judgement the tests bound but do not decide (how type and layout adapt across windows,
how motion feels, copy); Opus at default effort where the boxes specify the work and the tests
hold it (a carried page, a check, a workflow).

## Checklist line this repo adds

- **The design source is named.** A ticket that changes what a visitor sees links the drawing
  it builds from (a canvas board or a Figma frame) and says which of its sizes are the spec and
  which only show the idea.

## Estimating

The method is the common file's. The rows were set from the first ticket and have not been
calibrated.

| Box | Hours |
|---|---|
| A page section with its browser tests | 1 |
| The same, where it resizes or moves across several window sizes | 2.5 |
| A pure function with its unit tests | 1 |
| A small page, or text carried from elsewhere, with its link-test row | 0.25 |
| A script, a hook or a workflow | 0.25 |
| A repo or Pages setting, read back | 0.25 |
| A doc section written or rewritten | 0.25 |
| A PR in another repo | 0.5 |
| The review box | 0.25 per 1,000 changed lines |
| Reading the Start list and asking the I batch | 0.25 |
