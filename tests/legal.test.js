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
  ['privacy.html', 'privacy.md', 'What do you keep about me?'],
  ['terms-of-service.html', 'terms.md', 'What are the rules?'],
];

// Two things on the page are not the legacy text: the sign's question and the
// list "On this page". Each is marked data-added, and is taken out before the
// comparison. Returns the page's <main> without them, and what was taken out.
function withoutAdded(main) {
  const added = [];
  const rest = main.replace(/<(\w+)\b[^>]*\bdata-added\b[^>]*>[\s\S]*?<\/\1>/g, (whole) => {
    added.push(whole);
    return '';
  });
  return { rest, added };
}

for (const [page, source, question] of carried) {
  test(`${page} carries the legacy text of ${source} unchanged`, () => {
    const main = between(read(page), '<main', '</main>');
    assert.ok(main, `${page} has no <main>`);
    const expected = legacyText(source);
    assert.ok(expected.length > 500, 'the fixture is not empty');
    const { rest } = withoutAdded(main);
    assert.equal(textOf(rest), expected);
  });

  test(`${page} adds the sign's question and the list of sections, and nothing else`, () => {
    const main = between(read(page), '<main', '</main>');
    const { rest, added } = withoutAdded(main);
    assert.equal(added.length, 2);
    assert.equal(textOf(added[0]), question);
    // The list is the page's section headings, numbered, and nothing more: no
    // sentence of the legal text can hide in what the comparison leaves out.
    const headings = [...rest.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map((m) => ({ id: m[1], text: textOf(m[2]) }));
    assert.ok(headings.length >= 3, 'the page has sections');
    const rows = [...added[1].matchAll(/<li><a href="#([^"]+)"><b>(\d+)<\/b><span>([\s\S]*?)<\/span><\/a><\/li>/g)]
      .map((m) => ({ id: m[1], number: Number(m[2]), text: textOf(m[3]) }));
    assert.equal(rows.length, headings.length);
    rows.forEach((row, i) => {
      assert.equal(row.number, i + 1);
      assert.equal(row.id, headings[i].id);
      // A heading that carries its own number ("1. Use of the service") is listed without it.
      assert.equal(row.text, headings[i].text.replace(/^\d+\.\s*/, ''));
    });
    assert.equal(textOf(added[1]), ['On this page', ...rows.map((row) => `${row.number} ${row.text}`)].join(' '));
    assert.equal(new Set(headings.map((h) => h.id)).size, headings.length, 'section ids are unique');
  });
}
