# iknowaplace-landing

The landing site of **I know a place**, served at <https://iknowaplace.app/>. Plain HTML, CSS
and a little JavaScript, with no build step: what is in this repo is what a visitor is sent.

## Files

| File | What it is |
|---|---|
| `index.html` | The landing page. Its `<meta name="source">` names this repo, which is how a check tells this site from the one it replaced |
| `questions.js` | The landing page's words that are data: the ranked questions, the beats with their answers, the one unanswered question, and the address every button leads to. See "The wall" |
| `picker.js` | One pure function, `pickWall`: for a window's width and height, which signs the wall shows, in which column and row, and in which fill |
| `wall.js` | Builds the wall the picker chose, sizes each sign's type by measuring it so nothing clips, and opens a sign under the pointer or on keyboard focus. Also fills the list of beats and the one opened example in the second section |
| `wall.css` | The landing page's own styles: the wall, the signs, the second section |
| `privacy.html`, `terms-of-service.html` | The privacy policy and the terms, at the two addresses the app opens. Their text is the legacy site's, unchanged, and `tests/legal.test.js` holds it to that. The sign's question and the list _On this page_ are added around it, each marked `data-added`, which is how the test leaves them out. See "Text pages" |
| `terms.html` | `/terms`, the legacy address of the terms. It leads to `/terms-of-service` and is not indexed |
| `contact.html` | Contact: the address to write to, on the sign and under it |
| `404.html` | Shown for any address with no page. It is served at any depth, so its script names the site's root and writes the page's links itself; it also retries an address that ends in a slash without the slash, because the legacy site's addresses did (`/privacy/`) |
| `site.css` | Styles shared by every page: the fonts, the mark, the top bar on black, the parts of an opened sign, the text pages, the footer |
| `fonts/` | Inter Medium and Extra Bold, cut down to Latin (22 KB each), with their licence. See "Fonts" |
| `icons/` | Favicons, copied from `frontend/web/` of the app's repo, and `og.png`, the 1200 × 630 link-preview image, exported from the logo kit in the design file |
| `robots.txt`, `sitemap.xml` | For search engines: every page may be crawled, and the list of pages. Add a line to `sitemap.xml` and to `PAGES` in `tests/support/site.js` when a page is added |
| `llms.txt` | The site described for a language model, with its pages. A worker on the domain serves it to a request for `/` that asks for Markdown |
| `google1edec72870d84649.html` | The file Google reads to verify the domain. Never edit or remove it |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |
| `tools/serve.py` | The local preview: it answers addresses as GitHub Pages does |
| `tools/check.sh` | Every check, in one script |
| `.githooks/pre-push`, `.github/workflows/check.yml` | The two places that run `tools/check.sh`: before a push, and on every pull request and on `main` |
| `tests/*.test.js` | Unit tests, run by Node.js alone |
| `tests/*.spec.js`, `playwright.config.js` | Browser tests, run by Playwright in Chromium and WebKit |
| `tests/support/site.js` | What the unit tests share: the list of pages, and how to read an HTML file without a browser |
| `tests/support/sizes.js`, `tests/support/browser.js` | What the wall's tests share: the window sizes tested, and how a browser test opens the page, waits for the wall to come to rest and asks what is clipped |
| `tests/fixtures/legacy/` | The legacy privacy policy and terms as they stood at commit `b4e97185` of `know-a-place/know-a-place.github.io`, for the comparison |
| `package.json`, `package-lock.json` | The test tools (Playwright) and nothing else. The site has no dependency |
| `README.md` | This file: what each file is, how to preview, how the site is published |
| `CLAUDE.md` | The rules a Claude Code session works by here |
| `grooming.md` | What a ticket for this repo adds to the shared ticket shape |

Every page repeats the same `<head>` lines, top bar and footer, because there is no build step
to share them. A change to one is made to all; `tests/links.test.js` fails when the footers
differ and `tests/data.test.js` when the top bars do, or when a button leads anywhere but the
address in `questions.js`.

Add a row when a file is added.

## The wall

The first section of the landing page is a wall of question signs. At 700 px and wider it is
three columns that fill the window, and a sign opens under the pointer or on keyboard focus;
below 700 px it is one still column and nothing opens.

- **To change a question, its place in the order, a beat's answers or the button's address,**
  edit `questions.js` and nothing else. Then run `tools/check.sh`: it opens every sign at
  every tested window size and fails if any text is clipped.
- **How many signs show** is the picker's answer (`picker.js`). It takes the questions from
  the top of the list, so a smaller window shows the first few and skips none. Its thresholds
  are in px at the top of the file.
- **How large the type is** is measured in the browser (`wall.js`): each question gets the
  largest size, between a floor and a ceiling, at which it still fits when its sign is at its
  smallest. If a sign cannot fit even at the floor, the wall is rebuilt with one sign fewer;
  `data-fewer` on `#wall` counts how often, and the tests hold it at 0 for the tested sizes.
- **`DRAFT` in `questions.js`** is true while any value in it is a stand-in. The checks refuse
  a draft on `main` and on a pull request marked ready (`RELEASE=1 tools/check.sh` does the
  same by hand); a draft pull request may carry one.

## Text pages

Privacy, Terms, Contact and the 404 page are the wall, turned down: the page asks one question
loudly, on one sign in one fill under the top bar, then answers it quietly, in ink on white.

- **One fill a page,** set on `<body>` (`page--privacy` azure, `page--terms` gold,
  `page--contact` mint). It is on the sign and behind a link under the pointer or on keyboard
  focus, and nowhere else. The 404 page has the outlined sign, black with a white outline.
- **The text is one column, never wider than 680 px.** The two legal pages have a list _On
  this page_, one numbered row a section: above the text, and beside it at 1100 px and wider.
  When a section is added to a legal page, give its `<h2>` an `id` and add its row to the
  list; `tests/legal.test.js` fails when the two differ.
- **Nothing moves,** and these pages load no script (the 404 page has the few lines that find
  the site's root).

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

It runs every test: the unit tests (Node.js 22 or later, nothing to install) and the browser
tests (Playwright, in Chromium and WebKit). The first run fetches Playwright and its browsers;
`tools/check.sh unit` runs the unit tests alone. The pre-push hook runs the script before every
push, and the workflow runs it on every pull request and on `main`. Turn the hook on once per
clone:

```
git config core.hooksPath .githooks
```

The browser tests serve the site under `/iknowaplace-landing/`, as the preview address does, so
a link that only works at the root of a domain fails them. To preview the same way:
`python3 tools/serve.py 8000 /iknowaplace-landing/`.

## Publishing

GitHub Pages serves the root of `main`, so a merge into `main` is a release.

Until the domain is moved, the site is at <https://aknopla.github.io/iknowaplace-landing/>.
There it lives under `/iknowaplace-landing/`, and on the domain at `/`, so every link between
pages and to a file is relative (`privacy`, `fonts/inter.woff2`), never `/privacy`.

Links between pages leave out `.html` (`privacy`, and `./` for the home page). GitHub Pages
serves `privacy.html` for `/privacy`.

## Fonts

The page asks nothing of another company, so Inter is served from `fonts/` and not from Google.
The two files are Inter 4.1's Medium and Extra Bold (<https://github.com/rsms/inter>, SIL Open
Font License, `fonts/LICENSE.txt`), cut down to the characters English needs. To add a weight or
a character, run this on the release's `extras/ttf/` file and commit the result:

```
uvx --from fonttools --with brotli pyftsubset Inter-ExtraBold.ttf --flavor=woff2 \
  --unicodes="U+0020-007E,U+00A0-00FF,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026" \
  --output-file=fonts/Inter-ExtraBold.woff2
```

## Search engines and link previews

Every page's `<head>` names its one address (`rel="canonical"`, without `.html`) and carries
the tags that build a link preview (`og:*`), written with the full `https://iknowaplace.app/…`
address. `og:title` and `og:description` repeat the title and the description: change both
together. `404.html` and `terms.html` have none of these and are marked `noindex`.
