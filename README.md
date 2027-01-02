# iknowaplace-landing

The landing site of **I know a place**, served at <https://iknowaplace.app/>. Plain HTML, CSS
and a little JavaScript, with no build step: what is in this repo is what a visitor is sent.

## Files

| File | What it is |
|---|---|
| `index.html` | The landing page. Its `<meta name="source">` names this repo, which is how a check tells this site from the one it replaced |
| `questions.js` | The landing page's words that are data: the ranked questions, the beats with their answers, the one unanswered question, and the address every button leads to. See "The wall" |
| `picker.js` | One pure function, `pickWall`: for a window's width and height, which signs the wall shows, in which column and row, and in which fill |
| `wall.js` | Builds the wall the picker chose, sizes each sign's type by measuring it so nothing clips, and opens a sign under the pointer or on keyboard focus. Also fills the list of beats and the one opened example in the second section, and draws the two dots a phone shows |
| `wall.css` | The landing page's own styles: the wall, the signs, the second section, and how the first lies on the second on a phone. See "On a phone" |
| `privacy.html`, `terms-of-service.html` | The privacy policy and the terms, at the two addresses the app opens. Their text is the legacy site's, unchanged, and `tests/legal.test.js` holds it to that. The sign's question and the list _On this page_ are added around it, each marked `data-added`, which is how the test leaves them out. See "Text pages" |
| `terms.html` | `/terms`, the legacy address of the terms. It leads to `/terms-of-service`, and its `rel="canonical"` names that address, so a search engine folds the old one into the new. Where a browser does not follow the refresh it is a page of its own, with one sign and a link |
| `contact.html` | Contact: the address to write to, on the sign and under it |
| `404.html` | Shown for any address with no page. It is served at any depth, so its script names the site's root and writes the page's links itself; it also leads the legacy site's four addresses, which ended in a slash (`/privacy/`), to their pages. See "Known gaps" |
| `site.css` | Styles shared by every page: the fonts, the logo, the top bar on black, the parts of an opened sign, the text pages, the footer |
| `fonts/` | Inter Medium and Extra Bold, cut down to Latin (22 KB each), with their licence. See "Fonts" |
| `icons/` | The logo (`logo.svg`, `logo-compact.svg`), the favicons, the larger app-style icons, copied from `frontend/web/` of the app's repo, and `og.png`, the 1200 × 630 link-preview image, exported from the logo kit in the design file. See "The logo" |
| `robots.txt`, `sitemap.xml` | For search engines: every page may be crawled, and the list of pages. Add a line to `sitemap.xml` and to `PAGES` in `tests/support/site.js` when a page is added |
| `llms.txt` | The site described for a language model, with its pages. A worker on the domain serves it to a request for `/` that asks for Markdown |
| `google1edec72870d84649.html` | The file Google reads to verify the domain. Never edit or remove it |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |
| `tools/serve.py` | The local preview: it answers addresses as GitHub Pages does (a page without `.html`, the 404 page for an address with no page and for a folder) |
| `tools/check.sh` | Every check, in one script |
| `.githooks/pre-push`, `.github/workflows/check.yml` | The two places that run `tools/check.sh`: before a push, and on every pull request and on `main` |
| `tests/*.test.js` | Unit tests, run by Node.js alone |
| `tests/*.spec.js`, `playwright.config.js` | Browser tests, run by Playwright in Chromium and WebKit |
| `tests/support/site.js` | What the unit tests share: the list of pages, and how to read an HTML file without a browser |
| `tests/support/sizes.js`, `tests/support/browser.js` | What the browser tests share: the window sizes tested, and how a test opens the page, waits for the wall to come to rest, asks what is clipped and lists what the page asked for that it should not have |
| `tests/support/servers.js` | The two preview servers the browser tests start: the site under `/iknowaplace-landing/`, as on the preview address, and at `/`, as on the domain |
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
below 700 px it is one still column and nothing opens. On a touch screen 700 px or wider (a
tablet) a tap opens a sign and a tap elsewhere closes it. One sign is open at a time, and the
latest input says which.

- **To change a question, its place in the order or a beat's answers,** edit `questions.js`
  and nothing else. Then run `tools/check.sh`: it opens every sign at every tested window size
  and fails if any text is clipped. The places on the signs are made up, with their answers,
  and the page names no city: search for a new name first and drop one that is somebody's
  business, and write a price with a bare `$`.
- **To change the address the buttons lead to,** change `APP_URL` in `questions.js` and the
  `data-app` link in every page's top bar (and the one at the foot of `index.html`), which
  repeat it because the text pages load no script. `tests/data.test.js` fails until they agree.
- **How many signs show** is the picker's answer (`picker.js`). It takes the questions from
  the top of the list, so a smaller window shows the first few and skips none. Its thresholds
  are in px at the top of the file.
- **How large the type is** is measured in the browser (`wall.js`): each question gets the
  largest size, between a floor and a ceiling, at which it still fits when its sign is at its
  smallest. If a sign cannot fit even at the floor, the wall is rebuilt with one sign fewer;
  `data-fewer` on `#wall` counts how often, and the tests hold it at 0 for the tested sizes.
  A wall down to one answered sign that still does not fit is drawn at the floor sizes and
  may clip (`data-fit="forced"`): it takes a word of over 11 letters, which a unit test
  refuses, or a browser set to enlarge all text.
- **`DRAFT` in `questions.js`** is true while any value in it is a stand-in. The checks refuse
  a draft on `main` and on a pull request marked ready (`RELEASE=1 tools/check.sh` does the
  same by hand); a draft pull request may carry one.

## On a phone

Under 700 px, two things keep the way on in view.

- **The top bar stays,** on every page (`site.css`, "The top bar"). Once the page has scrolled it
  is 8 px shorter, and a link to a section stops with its heading below it
  (`scroll-padding-top`).
- **The first section lies on the second like a sheet of black paper** (`wall.css`, the last
  part). Its lower edge is cut at 4 degrees and rests at the foot of the window, with the top of
  the second section's title under it, so a visitor sees from the first screen that there is
  more. What shows lies in the sheet's shadow, so its white does not compete with the white main
  box; the shadow leaves with the sheet. The signs leave behind the edge. After the last one the
  edge lifts, and the title waits 60 px longer, which opens the space above it. It is CSS alone:
  three boxes that stick to the foot of the window. Its lengths are named at the top of that
  part: `--show` is how much of the title peeks, `--shade` how far the shadow falls.
- **The page is drawn below the foot of the window too,** under the bar that floats there in
  Safari on iOS 26 and later. `--under` is how far the sheet's white goes on past the foot, so
  that no sign shows through the bar. Playwright has no such bar: a test lifts the page to look
  there, and a change to the sheet is also looked at in Safari in an iOS simulator.
- **Two dots in the right margin** say that there are two sections, and the lit one is in view
  (`renderDots` in `wall.js`). Without scripts there are none.
- **The sheet and the dots need a window 500 px tall.** A phone held sideways has neither, nor
  has a printed page, and the second section follows the wall as it does on a wide window.
- **The title may be three lines long there and no more,** because the sheet shows the top of
  the first and keeps room for the rest below the window. After changing its words, run the checks: `tests/phone.spec.js`
  counts the lines at every phone size.

## Past the page's end

Safari on iOS 26 and later shows what is past the end of a page under its floating bar, in the
colour of `<body>`, and any phone shows it when the page is pulled. So `<body>` turns black for
the last of the scroll, when the footer is in view (`page-end` in `site.css`), and is white
before that. Playwright does not show what is past the end: look at a change to this in Safari
in an iOS simulator.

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
`tools/check.sh unit` runs the unit tests alone. The browser tests start two preview servers,
on ports 8377 and 8378, and refuse to run when either port is held: by another run, or by a
server that a killed run left behind (`pgrep -fl tools/serve.py`). The pre-push hook runs the script before every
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
pages and to a file is relative (`privacy`, `fonts/Inter-Medium.woff2`), never `/privacy`.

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

## The logo

It is drawn from the logo kit in the design file (_Logo — Variations & Media Kit_).

- **The lockup** (the mark with the name) is two SVG files, both the kit's inverse, for black:
  a white front square with a black "a.". `icons/logo.svg`, in the top bar, has all four
  layers, on phones too. `icons/logo-compact.svg`, in the footer, has red and green and no
  orange. Their letters are shapes, so they need no font. `site.css` places and sizes them;
  under 160 px wide the top bar shows the mark alone. When the logo changes, export the
  lockups from the kit again, keep only the squares and the two letter shapes, and run the
  checks: `tests/logo.test.js` holds the files to the kit's numbers.
- **The lockup is sized by its width, in a box with 2 px of room around it.** The drawing
  fills its file to the edge, and WebKit rounds the side it is given to whole px: sized by its
  height, it came out up to 5 px too wide on a phone, and the last "e" was cut.
- **The favicon** is the "a." alone. `icons/favicon.svg` has no background: it is black, and
  white where the browser is dark. The 16 and 32 px PNGs are its light version,
  for a browser that takes no SVG icon. After changing the SVG, draw them again:

  ```
  for n in 16 32; do rsvg-convert -w $n -h $n icons/favicon.svg -o icons/favicon-$n.png; done
  ```

## Search engines and link previews

Every page's `<head>` names its one address (`rel="canonical"`, without `.html`) and carries
the tags that build a link preview (`og:*`), written with the full `https://iknowaplace.app/…`
address. `og:title` and `og:description` repeat the title and the description: change both
together. `404.html` has none of these and is marked `noindex`. `terms.html` has only the
canonical link, to `/terms-of-service`.

## Known gaps

- **The buttons lead to a placeholder.** `APP_URL` is an App Store address that answers 404
  until the app's own address is known. Put that address in `questions.js` and in every
  page's top bar (a unit test holds them equal) before the domain is moved to this site.
- **The legacy addresses that end in a slash answer 404 to anything but a browser.**
  `/privacy/`, `/terms/`, `/terms-of-service/` and `/contact/` have no file, so GitHub Pages
  answers them with the 404 page, whose script then leads a browser to the page. `curl`, a
  link preview or a crawler that runs no script is told the page is gone. The fix is not in
  this repo: a redirect rule for the four addresses at Cloudflare, where the domain's
  settings are.
- **A release can reach a returning visitor in two halves.** On the domain, Cloudflare tells
  browsers to keep a stylesheet or a script for four hours and a page for ten minutes, so a
  release that changes a page together with its `.css` or `.js` can show the new page with
  the old files until they expire. When a release does that, add a version to the files'
  addresses in the same change (`wall.css?v=2`).
- **The favicon is hard to see on some dark tabs.** It has no background, and it turns white
  only where the browser says it is dark. It stays black in a browser that takes the PNGs, and
  on a dark theme or a dark private window while the system is light.
- **Cloudflare can rewrite an email address in a page** and add a script that puts it back.
  The addresses here are wrapped in `<!--email_off-->` so that it leaves them alone and the
  text pages stay without a script. Wrap any address added to a page the same way.
