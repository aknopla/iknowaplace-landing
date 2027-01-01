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

// Three columns at their edges, beyond the five the ticket names: the narrowest
// window that has them, a tablet upright, a short wide laptop, and a window
// far wider than it is tall, where the main box has stopped growing.
const WIDE_EDGES = [
  { width: 700, height: 900 },
  { width: 820, height: 1180 },
  { width: 1366, height: 600 },
  { width: 3840, height: 1080 },
];
const TABLET = WIDE_EDGES[1];

// One column in a window wider than a phone: where a resized window lands.
const STACK_WIDE = { width: 600, height: 800 };

// The narrowest phone screen there is: every page still fits it.
const NARROWEST = { width: 280, height: 653 };

// Phones, where the first section is a sheet lying on the second: the two
// above, a phone with its browser's bars showing, the narrowest, and the widest
// window that has one column.
const PHONES = [...NARROW, { width: 390, height: 664 }, NARROWEST, STACK_WIDE, { width: 699, height: 900 }];

// The widths of the phones people hold, where how a browser rounds a length to
// whole px decides whether a drawing fits its box.
const PHONE_WIDTHS = [320, 360, 375, 390, 393, 402, 412, 430, 440];

// Widths the text pages are checked at, between and beyond the two drawn.
const TEXT_WIDTHS = [280, 320, 768, 1024, 1920];
// The two sizes the text pages are drawn at (S19).
const TEXT_DRAWN = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];

const name = (size) => `${size.width}x${size.height}`;

module.exports = {
  WIDE, NARROW, WIDE_EDGES, TABLET, STACK_WIDE, NARROWEST, PHONES, PHONE_WIDTHS, TEXT_WIDTHS, TEXT_DRAWN, ALL: [...WIDE, ...NARROW], name,
};
