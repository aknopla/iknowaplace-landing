# CLAUDE.md

Guidance for Claude Code in this repository: the landing site of **I know a place**, served by
GitHub Pages at <https://iknowaplace.app/>. What each file is, how to preview and how to run
the checks are in [`README.md`](README.md). Read it first.

## What kind of repo this is

- **No build step.** Plain HTML, CSS and JavaScript. The site ships as written; only the tests
  install anything (`npm ci` brings Playwright, and nothing in `node_modules` is served).
- **Public.** GitHub Pages on the free plan serves public repos only. Nothing private goes in a
  file, a commit message or a PR: no token, no account id, no address of an internal system.
- **A merge is a release.** Pages serves the root of `main`.
- **The page asks nothing of another company.** Fonts are served from this repo, and there is
  no analytics and no cookie. A change that adds a request to another host is a decision for
  Ivan, not a detail.
- **Every link is relative**, because the site is served at `/` on the domain and under
  `/iknowaplace-landing/` on the preview address. The one exception is `404.html`, which is
  served at any depth: its script names the site's root, and without scripts it can only
  name `/`.

## Where the rules come from

The shape of a ticket, how a review settles and the two hand-off kinds are shared with every
repo that works this way. They live in `aknopla/engineering-management`, cloned at
`~/Documents/aknopla/engineering-management` (`grooming.md`, `repos.md`, `code-review.md`).
Fetch its `origin/main` before reading it. What is particular to this repo is in
[`grooming.md`](grooming.md).

The product, its vocabulary and its brand are documented in the app's monorepo,
`aknopla/iknowaplace` (private), cloned at `~/Documents/iknowaplace/code/iknowaplace`:

- `docs/design-system/foundations/logo-brand-kit.md`: the mark, its construction and its rules.
- `docs/design-system/foundations/colour.md`: the colours.
- `docs/introduction/pitch-user.md`: how the product is described to the people who use it.
- `frontend/lib/core/legal/legal_links.dart`: the two addresses the app opens on this site,
  `/privacy` and `/terms-of-service`. They must keep answering.

## Work tracking

Work is tracked in the Jira project **AP** (Development), on its board 2, the same project as
the app. A landing-site ticket sits under the epic the engineer names; ask before creating a
ticket or an epic. The site's address and ids for Jira are in the engineer's own global
instructions, not here.

- **The key is the thread.** The branch is the key plus two or three words from the ticket's
  summary (`AP-477-landing-site`); the commit subject and the PR title start with the key.
- **A ticket moves** To Do → In Progress → Review → Done. Claude never moves a ticket to Done.

## Working conventions

- **`main` is the only long-lived branch.** Work happens in a worktree of a branch
  (`wt -C ~/Documents/aknopla/iknowaplace-landing start <branch>`), never by committing to
  `main`. The first commit of the repo was the one exception.
- **The hand-off is "merge, then live".** Claude merges a ticket's own PR, with a merge commit,
  once the `check` workflow is green on it and the review is written. Then it reads the live
  address back and moves the ticket to Review. `grooming.md` has the conditions.
- **`tools/check.sh` is the one gate.** The hook, the workflow and a session all run that and
  nothing else, so a test added to it runs everywhere. With the Mac's screen locked it
  fails before the browser tests, and so does a push: headless browsers can stall there. Ask
  for the screen to be unlocked, then run it again. Do not push with `--no-verify`, and do not
  run `npx playwright test` by hand instead.

## What a session does without asking

In a session on a ticket: bring it into the active sprint; tick its own C boxes and write their
Done notes; comment on it; create the worktree; run `tools/check.sh` and the preview server;
push its branch; open its PR; merge that PR once the conditions hold; read the live address;
move the ticket to Review.

It asks before: creating or deleting a ticket; changing the repo's Pages settings, its custom
domain or its visibility; any change to DNS (that is the monorepo's `infra/`, and Ivan applies
it); adding a request to another host; merging any PR but its own ticket's.

## Tests come with the code

- **Logic that needs no browser is a pure function with a unit test** (`tests/*.test.js`, run
  by `node --test`).
- **What a visitor sees is a browser test** (`tests/*.spec.js`, Playwright) at the window sizes
  the ticket names. A sign that clips its text, or a box that moves when it should not, only
  shows at a real size in a real browser.
- **What is served is read live**, with `curl`, after the merge.
- Never `waitForTimeout` to wait for something that has an event or a state to wait on.
