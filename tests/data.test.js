// The data file is well formed, and it is not a draft.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../questions.js');
const { read } = require('./support/site.js');

// questions.js sets DRAFT while a question, an answer or the button's address
// is a stand-in that has not been confirmed. A draft may be pushed and shown on
// a draft pull request; it may not be released. The workflow sets RELEASE on
// main and on a pull request marked ready, so a draft cannot be merged green.
const releasing = process.env.RELEASE === '1';
test('the data is not a draft', { skip: releasing ? false : 'checked on main and on a pull request marked ready (RELEASE=1)' }, () => {
  assert.equal(data.DRAFT, false, 'questions.js still holds stand-in values (DRAFT is true)');
});

test('every answered question names a beat that exists, and ends in a question mark', () => {
  assert.ok(data.ANSWERED.length >= 9, 'the one-column wall shows nine');
  for (const item of data.ANSWERED) {
    assert.ok(data.BEATS[item.beat], `"${item.q}" names the beat "${item.beat}"`);
    assert.match(item.q, /\?$/);
  }
  assert.match(data.UNANSWERED.q, /\?$/);
});

test('every beat is asked about by a question, and has a row for each thing it asks', () => {
  const asked = new Set(data.ANSWERED.map((item) => item.beat));
  for (const [name, beat] of Object.entries(data.BEATS)) {
    assert.ok(asked.has(name), `no question belongs to "${name}"`);
    assert.match(name, /^[a-z]+(?:-[a-z]+)*$/, 'a beat name is lower case with hyphens');
    assert.ok(beat.rows.length >= 2 && beat.rows.length <= 4, `"${name}" has ${beat.rows.length} rows`);
    assert.equal(beat.rows.length, beat.asks.length, `"${name}" asks ${beat.asks.length} things`);
    for (const row of beat.rows) assert.equal(row.length, 2);
    assert.ok(beat.place === null || beat.place.length > 0);
  }
});

test('no question is on the wall twice', () => {
  const all = [...data.ANSWERED.map((item) => item.q), data.UNANSWERED.q];
  assert.equal(new Set(all).size, all.length);
});

test('the button leads to one address, the same in the page as in the data', () => {
  assert.match(data.APP_URL, /^https:\/\//);
  const html = read('index.html');
  const links = [...html.matchAll(/<a\b[^>]*data-app[^>]*>/g)].map((m) => m[0]);
  assert.ok(links.length >= 2, 'the top bar and the second section each have the button');
  for (const link of links) assert.ok(link.includes(`href="${data.APP_URL}"`), link);
});
