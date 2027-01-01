#!/bin/sh
# Every check this repo has, in the order that fails fastest. The pre-push hook
# and the workflow run this and nothing else, so a test added here runs
# everywhere.
#
#   tools/check.sh           all of it
#   tools/check.sh unit      the unit tests alone (Node.js, nothing to install)
#   RELEASE=1 tools/check.sh also refuses stand-in data (questions.js, DRAFT),
#                            as the workflow does on main and on a ready pull request
#
# The browser tests need the packages in package-lock.json (npm ci) and
# Playwright's browsers (npx playwright install chromium webkit). Both are
# fetched here when they are missing; neither is part of the site.
#
# On a Mac with its screen locked the browser tests are skipped, with a line that
# says so: headless browsers can stall there, and a stalled run is the suspected
# cause of a night the Mac ran out of memory. The workflow still runs them.
set -eu
cd "$(dirname "$0")/.."

if ! command -v node >/dev/null 2>&1; then
  echo "check: Node.js 22 or later is needed." >&2
  exit 1
fi

echo "check: unit tests"
node --test "tests/*.test.js"
[ "${1:-all}" = unit ] && exit 0

# "IOConsoleLocked" = Yes while the screen is locked. Anything else, an answer
# that cannot be read included, runs the tests.
if [ "$(uname)" = Darwin ] && ioreg -n Root -d1 2>/dev/null | grep -q '"IOConsoleLocked" = Yes'; then
  echo "check: browser tests SKIPPED, the screen is locked. The workflow runs them on the pull request." >&2
  exit 0
fi

echo "check: browser tests"
[ -d node_modules/@playwright/test ] || npm ci
npx playwright install chromium webkit >/dev/null
npx playwright test
