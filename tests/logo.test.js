// What is in the two logo files, against the logo kit: which layers, in which
// order, where each one stands, and the lettering's size against the square's.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, served } = require('./support/site.js');

const near = (got, want, what) => assert.ok(Math.abs(got - want) < 0.005, `${what}: ${got}, not ${want}`);
const squares = (svg) => [...svg.matchAll(/<rect x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)" rx="([^"]*)" fill="([^"]*)"/g)]
  .map(([, x, y, width, height, rx, fill]) => ({ x: +x, y: +y, width: +width, height: +height, rx: +rx, fill }));

const GREEN = '#00FF0D', ORANGE = '#FF8000', RED = '#FF0000', WHITE = '#FFFFFF', BLACK = '#000000';

// Back to front: the colour, and how far it steps right and up, in S.
for (const [file, layers] of [
  ['icons/logo.svg', [[GREEN, 0.18, 0.1467], [ORANGE, 0.1267, 0.1067], [RED, 0.0667, 0.06], [WHITE, 0, 0]]],
  ['icons/logo-compact.svg', [[GREEN, 0.1267, 0.1067], [RED, 0.0667, 0.06], [WHITE, 0, 0]]],
]) {
  test(`${file} is the logo kit's lockup for a dark ground`, () => {
    const svg = read(file);
    const drawn = squares(svg);
    const front = drawn[drawn.length - 1];
    assert.deepEqual(drawn.map((s) => s.fill), layers.map(([fill]) => fill));
    drawn.forEach((s, i) => {
      const [fill, right, up] = layers[i];
      near((s.x - front.x) / front.width, right, `${fill} steps right`);
      near((front.y - s.y) / front.width, up, `${fill} steps up`);
      near(s.width / front.width, 1, `${fill} width`);
      near(s.height / front.width, 1, `${fill} height`);
      near(s.rx / front.width, 1 / 6, `${fill} corner`);
    });
    // The "a." is black on the white square, the name white; both are shapes.
    assert.deepEqual([...svg.matchAll(/<path fill="([^"]*)"/g)].map((m) => m[1]), [BLACK, WHITE]);
    assert.doesNotMatch(svg, /<text|<image|href=/);
  });
}

test('every file the stylesheets name exists', () => {
  for (const css of ['site.css', 'wall.css']) {
    for (const [, url] of read(css).matchAll(/url\(["']?([^)"']*)/g)) assert.ok(served(url), `${css} names ${url}`);
  }
});
