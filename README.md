# iknowaplace-landing

The landing site of **I know a place**, served at <https://iknowaplace.app/>. Plain HTML, CSS
and a little JavaScript, with no build step: what is in this repo is what a visitor is sent.

## Files

| File | What it is |
|---|---|
| `index.html` | The landing page. Its `<meta name="source">` names this repo, which is how a check tells this site from the one it replaced |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |
| `README.md` | This file: what each file is, how to preview, how the site is published |
| `CLAUDE.md` | The rules a Claude Code session works by here |
| `grooming.md` | What a ticket for this repo adds to the shared ticket shape |

Add a row when a file is added.

## Preview

```
python3 tools/serve.py
```

Then open <http://localhost:8000/>. Use this and not `python3 -m http.server`: the pages link
to each other without `.html`, and the plain server answers those links with a 404.

## Checks

```
tools/check.sh
```

It runs every test: the unit tests (Node.js alone) and the browser tests (Playwright). The
pre-push hook runs it before every push, and the workflow runs it on every pull request and on
`main`. Turn the hook on once per clone:

```
git config core.hooksPath .githooks
```

## Publishing

GitHub Pages serves the root of `main`, so a merge into `main` is a release.

Until the domain is moved, the site is at <https://aknopla.github.io/iknowaplace-landing/>.
There it lives under `/iknowaplace-landing/`, and on the domain at `/`, so every link between
pages and to a file is relative (`privacy`, `fonts/inter.woff2`), never `/privacy`.

Links between pages leave out `.html` (`privacy`, and `./` for the home page). GitHub Pages
serves `privacy.html` for `/privacy`.
