// The unit half of S13: the privacy policy and the terms say what the legacy
// site said, word for word. tests/fixtures/legacy/ holds the two source files
// as they stood in know-a-place/know-a-place.github.io at commit b4e97185.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, textOf, between } = require('./support/site.js');

// The legacy site was built by Jekyll, which put the address from its config
// where the source says {{ site.email }}.
const LEGACY_EMAIL = 'hi@iknowaplace.app';

function legacyText(file) {
  const source = read(`tests/fixtures/legacy/${file}`);
  const body = source.split('---').slice(2).join('---'); // drop the front matter
  return textOf(body.replaceAll('{{ site.email }}', LEGACY_EMAIL));
}

const carried = [
  ['privacy.html', 'privacy.md'],
  ['terms-of-service.html', 'terms.md'],
];

for (const [page, source] of carried) {
  test(`${page} carries the legacy text of ${source} unchanged`, () => {
    const main = between(read(page), '<main', '</main>');
    assert.ok(main, `${page} has no <main>`);
    const expected = legacyText(source);
    assert.ok(expected.length > 500, 'the fixture is not empty');
    assert.equal(textOf(main), expected);
  });
}
