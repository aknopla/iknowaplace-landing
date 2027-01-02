// What a phone adds: the top bar that stays, the first section as a sheet lying
// on the second, and the two dots. S1 to S8 of AP-599.
'use strict';
const { test, expect } = require('@playwright/test');
const { NARROW, PHONES, STACK_WIDE, TABLET, name } = require('./support/sizes.js');
const { openWall, sideways } = require('./support/browser.js');

const PHONE = NARROW[0];
const AIR = 60;   // wall.css, --air

// Scrolls the page and waits for it to be drawn there.
async function scrollTo(page, y) {
  await page.evaluate((to) => new Promise((resolve) => {
    window.scrollTo(0, to);
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }), y);
}

// Runs in the page. Where the sheet's edge is, where the title is, and the
// signs' boxes. The edge is drawn by boxes a script cannot measure, so it is
// found by asking what is at each px going up from the foot: the white under
// the edge answers as .more, and a sign or the wall as itself.
function look() {
  const more = document.querySelector('.more');
  const title = document.querySelector('.more h2');
  const edgeAt = (x) => {
    for (let y = 0; y < innerHeight; y += 1) if (document.elementFromPoint(x, y) === more) return y;
    return null;
  };
  const range = document.createRange();
  range.selectNodeContents(title);
  const box = title.getBoundingClientRect();
  const signs = [...document.querySelectorAll('#wall .sign')].map((s) => s.getBoundingClientRect());
  return {
    left: edgeAt(2),
    right: edgeAt(innerWidth - 2),
    // Level with the end of the last sign, where the rising edge is nearest it.
    atSign: edgeAt(Math.floor(signs[signs.length - 1].right) - 1),
    title: box.top,
    line: parseFloat(getComputedStyle(title).lineHeight),
    lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size,
    titleRight: Math.max(...[...range.getClientRects()].map((r) => r.right)),
    para: document.querySelector('.more-para').getBoundingClientRect().top - box.bottom,
    lastSign: Math.max(...signs.map((s) => s.bottom)),
    height: innerHeight,
    width: innerWidth,
  };
}

// A screenshot's px, each as its brightness from 0 to 255: one column of them
// (x) or one row (y, negative from the foot). Decoded in the page, which can
// read a PNG. `scale` is 'css' for one px a CSS px, or 'device'.
async function line(page, { x, y }, scale = 'css') {
  const shot = (await page.screenshot({ scale })).toString('base64');
  return page.evaluate(async ([data, atX, atY]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const px = (atX === null
      ? context.getImageData(0, canvas.height + atY, canvas.width, 1)
      : context.getImageData(atX, 0, 1, canvas.height)).data;
    return Array.from({ length: px.length / 4 }, (_, i) => Math.round((px[4 * i] + px[4 * i + 1] + px[4 * i + 2]) / 3));
  }, [shot, x ?? null, y ?? null]);
}

// The scroll at which the edge comes free of the foot of the window: where it
// is first seen above its resting place. Found by halving.
async function liftsAt(page) {
  const rest = (await page.evaluate(look)).left;
  let low = 0;
  let high = await page.evaluate(() => Math.ceil(document.querySelector('.first').getBoundingClientRect().bottom + scrollY));
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    await scrollTo(page, mid);
    const now = (await page.evaluate(look)).left;
    if (now === rest) low = mid; else high = mid;
  }
  return high;
}

// ── The bar ───────────────────────────────────────────────────────────────────

for (const size of NARROW) {
  for (const address of ['./', 'privacy', 'terms-of-service', 'contact', 'no/such/page']) {
    test(`S1: at ${name(size)} the logo and the button stay in view on ${address}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto(address);
      await page.evaluate(() => document.fonts.ready);
      const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      for (const y of [0, Math.round(end / 2), end]) {
        await scrollTo(page, y);
        const found = await page.evaluate(() => ['.top .lockup', '.top .button'].map((selector) => {
          const part = document.querySelector(selector);
          const r = part.getBoundingClientRect();
          const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { inView: r.top >= 0 && r.bottom <= 74, onTop: part.contains(at) };
        }));
        expect(found, `scrolled to ${y}`).toEqual([{ inView: true, onTop: true }, { inView: true, onTop: true }]);
      }
      // Nothing of the page shows above the bar, and it is no taller than it was.
      const bar = await page.evaluate(() => document.querySelector('.top').getBoundingClientRect().toJSON());
      expect(bar.top).toBeLessThanOrEqual(0);
      expect(bar.bottom).toBeLessThanOrEqual(74);
      await expect(page.locator('.top')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    });
  }
}

test('S1: at 700 px and wider the bar scrolls away with the page', async ({ page }) => {
  for (const size of [{ width: 700, height: 900 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size);
    await page.goto('privacy');
    await scrollTo(page, 600);
    expect(await page.evaluate(() => document.querySelector('.top').getBoundingClientRect().bottom)).toBeLessThan(0);
  }
});

for (const address of ['privacy', 'terms-of-service']) {
  test(`S2: a row of the list on ${address} leads to its heading, below the bar`, async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto(address);
    await page.evaluate(() => document.fonts.ready);
    const row = page.locator('.rail a').nth(1);
    const id = (await row.getAttribute('href')).slice(1);
    await row.click();
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    const place = () => page.evaluate((to) => ({
      heading: document.getElementById(to).getBoundingClientRect().top,
      bar: document.querySelector('.top').getBoundingClientRect().bottom,
    }), id);
    await expect.poll(async () => { const p = await place(); return p.heading - p.bar; }).toBeLessThan(40);
    const at = await place();
    expect(at.heading).toBeGreaterThanOrEqual(at.bar);
  });
}

// ── The sheet ─────────────────────────────────────────────────────────────────

for (const size of PHONES) {
  test.describe(`at ${name(size)}`, () => {
    test('S3: before any scroll the edge and the top of the next title are on screen', async ({ page }) => {
      await openWall(page, size);
      expect(await page.evaluate(sideways)).toBe(0);
      const at = await page.evaluate(look);
      // The edge rises to the right, by 4 degrees.
      expect(at.left).not.toBeNull();
      const degrees = Math.atan((at.left - at.right) / (at.width - 4)) * 180 / Math.PI;
      expect(Math.abs(degrees - 4)).toBeLessThan(0.3);
      // Three lines, which wall.css counts on. Enough of the first shows to be
      // read, and it is cut, which says that there is more.
      expect(at.lines).toBe(3);
      expect((at.height - at.title) / at.line).toBeGreaterThan(0.58);
      expect((at.height - at.title) / at.line).toBeLessThan(0.66);
      expect(at.title).toBeGreaterThan(at.left + 5);
      // The dots have the margin to themselves.
      const dots = await page.evaluate(() => document.querySelector('.dots').getBoundingClientRect().left);
      expect(at.titleRight).toBeLessThanOrEqual(dots);
      // The signs keep most of the window.
      expect(at.right).toBeGreaterThan(at.height * 0.85);
      // No sign shows through the second section.
      const through = await page.evaluate(({ left }) => {
        const out = [];
        for (let x = 2; x < innerWidth; x += 12) for (let y = Math.ceil(left) + 1; y < innerHeight; y += 6) {
          const el = document.elementFromPoint(x, y);
          if (el.closest('.first')) out.push([x, y, el.className]);
        }
        return out;
      }, at);
      expect(through).toEqual([]);
    });

    test('S10: what shows of the second section is in the shade, darker than the white main box', async ({ page }) => {
      await openWall(page, size);
      const at = await page.evaluate(look);
      const column = async (x) => (await line(page, { x })).slice(Math.round(await page.evaluate((px) => {
        const more = document.querySelector('.more');
        for (let y = 0; y < innerHeight; y += 1) if (document.elementFromPoint(px, y) === more) return y;
        return innerHeight;
      }, x)) + 12);
      // The margins, where no letter is. The right one is taller, so it ends lighter.
      const left = await column(8);
      const right = await column(at.width - 8);
      expect(left.length).toBeGreaterThan(10);
      expect(Math.max(...left)).toBeLessThan(160);
      expect(Math.max(...right)).toBeLessThan(235);
      expect(left[0]).toBeLessThan(100);
      // The title can still be read: halfway down what shows of it, at its darker
      // end, black on a grey at least three times as light.
      const grey = (left[left.length - Math.round((at.height - at.title) / 2)] / 255) ** 2.2;
      expect((grey + 0.05) / (0.0056 + 0.05)).toBeGreaterThan(3);
      // And none of it is left once the section is in view.
      await scrollTo(page, 99999);
      const open = await line(page, { x: 8 });
      expect(open[Math.round(at.height / 2)]).toBe(255);
    });

    test('S4, S5: the edge holds until the last sign is out, then lifts; the title follows 60 px later', async ({ page }) => {
      await openWall(page, size);
      const rest = await page.evaluate(look);
      const lift = await liftsAt(page);
      for (const y of [1, Math.round(lift / 3), Math.round(lift / 2), lift - 1]) {
        await scrollTo(page, y);
        const now = await page.evaluate(look);
        // A px either way is a browser rounding half a px of scroll.
        expect(Math.abs(now.left - rest.left), `edge at ${y}`).toBeLessThanOrEqual(1);
        expect(Math.abs(now.right - rest.right), `edge at ${y}`).toBeLessThanOrEqual(1);
        expect(Math.abs(now.title - rest.title), `title at ${y}`).toBeLessThanOrEqual(1);
      }
      // The last sign is whole, with black under it, before the edge moves.
      const free = await page.evaluate(look);
      expect(free.lastSign).toBeLessThan(free.atSign);

      // While the edge lifts the title stays, so the space between them opens.
      // Two px: the edge and the scroll it lifts at are each known to one.
      const near = (a, b) => expect(Math.abs(a - b)).toBeLessThanOrEqual(2);
      await scrollTo(page, lift + AIR / 2);
      const half = await page.evaluate(look);
      near(half.title, rest.title);
      near(half.title - half.left, rest.title - rest.left + AIR / 2);
      // Then both move together, and the space stays.
      for (const on of [AIR + 40, AIR + 120, AIR + 200]) {
        await scrollTo(page, lift + on);
        const now = await page.evaluate(look);
        near(now.title, rest.title - (on - AIR));
        near(now.title - now.left, rest.title - rest.left + AIR);
        // The title is whole and the paragraph is where it always is under it.
        near(now.para, 22);
      }
      // Under the lifted edge the shade gets lighter all the way down: the first
      // section's black ends at its rim. In the left margin, where no letter is.
      const open = await page.evaluate(look);
      const under = (await line(page, { x: 8 })).slice(Math.round(open.left) + 12, Math.round(open.title + open.line));
      for (let i = 1; i < under.length; i += 1) expect(under[i], `${i} px under the edge`).toBeGreaterThanOrEqual(under[i - 1] - 2);
      expect(under[under.length - 1]).toBeGreaterThan(230);
      expect(await page.evaluate(sideways)).toBe(0);
    });
  });
}

test('S6: the edge is a black rim with a shadow under it, and no light line above it', async ({ page }) => {
  await openWall(page, PHONE);
  for (const scrolled of [0, 200, (await liftsAt(page)) + 30]) {
    await scrollTo(page, scrolled);
    const at = await page.evaluate(look);
    // In the left margin, where the sheet is black and no title covers the white.
    const column = await line(page, { x: 8 });
    const edge = Math.round(at.left);
    // Black from above the edge through the rim.
    expect(Math.max(...column.slice(edge - 30, edge + 8)), `scrolled to ${scrolled}`).toBeLessThanOrEqual(2);
    // Then the shadow, lighter at every step until it is gone.
    const below = column.slice(edge + 12, edge + 46);
    expect(below[0]).toBeLessThan(100);
    for (let i = 1; i < below.length; i += 1) expect(below[i]).toBeGreaterThanOrEqual(below[i - 1] - 1);
    expect(below[below.length - 1]).toBeGreaterThan(below[0] + 20);
  }
});

// How many of the screen's px a CSS px is. Many Android phones have a ratio that
// is not whole; those are tried at sizes that come to a whole number of px, as a
// real screen's do.
const DENSITIES = [
  ...[PHONE, { width: 390, height: 664 }, { width: 320, height: 568 }, { width: 360, height: 740 }]
    .flatMap((size) => [1, 2, 3].map((ratio) => ({ size, ratio }))),
  { size: { width: 360, height: 744 }, ratio: 2.625 },
  { size: { width: 416, height: 840 }, ratio: 2.625 },
  { size: { width: 280, height: 654 }, ratio: 1.5 },
];
for (const { size, ratio } of DENSITIES) {
  test(`S3: at ${name(size)} and a pixel ratio of ${ratio}, no sign shows along the foot of the window`, async ({ browser, browserName, baseURL }) => {
    // WebKit mixes the page's own black into the last row at such a ratio, signs or
    // no signs. No iPhone has one: they are Android's, whose browsers are Chromium.
    test.skip(browserName === 'webkit' && !Number.isInteger(ratio), 'no WebKit phone has this pixel ratio');
    const context = await browser.newContext({ viewport: size, deviceScaleFactor: ratio, baseURL });
    const page = await context.newPage();
    await openWall(page, size);
    // Without the shade, which would hide a sign's colour in its grey.
    await page.addStyleTag({ content: '.first::after { --shade: 0px; }' });
    const margin = Math.floor(18 * ratio);
    for (const scrolled of [0, 117, 183, 250]) {
      await scrollTo(page, scrolled);
      // The last row, in the two margins: no title is there, only white.
      const row = await line(page, { y: -1 }, 'device');
      expect(Math.min(...row.slice(0, margin), ...row.slice(-margin)), `scrolled to ${scrolled}`).toBeGreaterThan(250);
    }
    await context.close();
  });
}

// Safari's bar floats over the page on iOS 26 and later, and the page is drawn
// under it, below the line that sticky boxes stop at. No browser here has such a
// bar, so the page is drawn higher by UNDER, which shows what lies below the foot.
const UNDER = 120;
for (const size of PHONES) {
  test(`at ${name(size)} no sign shows below the foot of the window, under a floating bar`, async ({ page }) => {
    await openWall(page, size);
    // Without the shade and the title, so that all there should be is white.
    await page.addStyleTag({ content: `
      .first::after { --shade: 0px; }
      .more h2, .dots { visibility: hidden; }
      main { transform: translateY(-${UNDER}px); }` });
    const lift = await liftsAt(page);
    for (const scrolled of [0, Math.round(lift / 3), Math.round(lift / 2), lift - 1]) {
      await scrollTo(page, scrolled);
      for (const x of [0.2, 0.45, 0.8].map((part) => Math.round(size.width * part))) {
        const below = (await line(page, { x })).slice(-UNDER);
        expect(Math.min(...below), `x ${x}, scrolled to ${scrolled}`).toBeGreaterThan(250);
      }
    }
  });

  test(`at ${name(size)} the white under the sheet does not cover the paragraph after the title`, async ({ page }) => {
    await openWall(page, size);
    await scrollTo(page, (await liftsAt(page)) + AIR + 200);
    const covered = await page.evaluate(() => {
      const para = document.querySelector('.more-para');
      const box = para.getBoundingClientRect();
      return !para.contains(document.elementFromPoint(box.left + 4, box.top + 1));
    });
    expect(covered).toBe(false);
  });
}

test('S3: the title is in its place before Inter arrives, in a font that sets it in two lines', async ({ page }) => {
  await openWall(page, PHONE);
  const withInter = await page.evaluate(look);
  await page.route('**/*.woff2', (route) => route.abort());
  await page.goto('about:blank');
  await openWall(page, PHONE);
  const without = await page.evaluate(look);
  expect(without.lines).toBeLessThanOrEqual(3);
  expect(Math.abs(without.title - withInter.title)).toBeLessThanOrEqual(1);
  // Set in two lines on purpose, whatever font this machine falls back to.
  await page.evaluate(() => { document.querySelector('.more h2').textContent = 'Each question, a map.'; });
  const short = await page.evaluate(look);
  expect(short.lines).toBe(2);
  expect(Math.abs(short.title - withInter.title)).toBeLessThanOrEqual(1);
});

test('on paper nothing is stuck: no bar that stays, no sheet, no dots', async ({ page }) => {
  await openWall(page, STACK_WIDE);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.top')).toHaveCSS('position', 'static');
  await expect(page.locator('.more h2')).toHaveCSS('position', 'static');
  await expect(page.locator('.dots')).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.first'), '::after').content)).toBe('none');
});

// ── The dots ──────────────────────────────────────────────────────────────────

test('S7: two dots, the lit one being the section in view', async ({ page }) => {
  await openWall(page, PHONE);
  const dots = page.locator('.dots .dot');
  await expect(dots).toHaveCount(2);
  await expect(page.locator('.dots')).toBeVisible();
  await expect(page.locator('.dots')).toHaveAttribute('aria-hidden', 'true');
  const lit = async (first) => {
    await expect(dots.nth(0)).toHaveClass(first ? 'dot is-on' : 'dot');
    await expect(dots.nth(1)).toHaveClass(first ? 'dot' : 'dot is-on');
  };
  await lit(true);
  const end = await page.evaluate(() => document.querySelector('.first').getBoundingClientRect().bottom);
  await scrollTo(page, end - PHONE.height / 2 - 20);
  await lit(true);
  await scrollTo(page, end - PHONE.height / 2 + 20);
  await lit(false);
  await scrollTo(page, 99999);
  await lit(false);
  await scrollTo(page, 0);
  await lit(true);
  // They take no tap from what is under them.
  await expect(page.locator('.dots')).toHaveCSS('pointer-events', 'none');
});

test('S7: without scripts there are no dots, and both sections are there', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: PHONE, baseURL });
  const page = await context.newPage();
  await page.goto('./');
  await expect(page.locator('.dot')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toBeInViewport();
  await context.close();
});

for (const size of [{ width: 390, height: 480 }, { width: 640, height: 360 }, { width: 700, height: 900 }, TABLET, { width: 1440, height: 900 }]) {
  test(`S8: at ${name(size)} there is no sheet and there are no dots`, async ({ page }) => {
    await openWall(page, size);
    await expect(page.locator('.dots')).toBeHidden();
    await expect(page.locator('.more h2')).toHaveCSS('position', 'static');
    const boxes = await page.evaluate(() => [
      getComputedStyle(document.querySelector('.first'), '::after').content,
      getComputedStyle(document.querySelector('.more'), '::before').content,
      getComputedStyle(document.querySelector('.more')).display,
    ]);
    expect(boxes).toEqual(['none', 'none', 'block']);
    expect(await page.evaluate(sideways)).toBe(0);
  });
}
