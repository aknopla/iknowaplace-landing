// The window sizes the tests use, in one place. A new size is added here, not
// to one test.
'use strict';

// Three columns, where signs open (S5 to S8, S10, S17).
const WIDE = [
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
];

// One still column (S9).
const NARROW = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
];

const name = (size) => `${size.width}x${size.height}`;

module.exports = { WIDE, NARROW, ALL: [...WIDE, ...NARROW], name };
