// What the browser tests share: opening the landing page at a size, waiting
// for the wall to come to rest, and asking the page what is clipped.
'use strict';

// Everything wrong with what the page asked for, so a test can say nothing
// was: an answer of 400 or over, a request that failed, a script error, and
// any request to another host. The page asks nothing of another company.
function watch(page) {
  const failed = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (/^https?:$/.test(url.protocol) && url.hostname !== '127.0.0.1') failed.push(`another host: ${r.url()}`);
  });
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
  page.on('requestfailed', (r) => failed.push(`failed ${r.url()}`));
  page.on('pageerror', (e) => failed.push(`error ${e.message}`));
  return failed;
}

// The wall is at rest when wall.js has laid it out and no transition runs.
// What follows the scroll and not the clock (site.css, page-end) is always there.
async function settle(page) {
  await page.waitForFunction(() => {
    const wall = document.getElementById('wall');
    return wall.dataset.ready === 'true'
      && !wall.classList.contains('wall--still')
      && document.getAnimations().every((a) => a.timeline !== document.timeline);
  });
}

// Opens the landing page in a window of `size`. `motion` is 'reduce' unless a
// test is about the motion itself: the end states are the same and nothing
// has to be waited for.
async function openWall(page, size, motion = 'reduce') {
  await page.emulateMedia({ reducedMotion: motion });
  await page.setViewportSize(size);
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
}

// Runs in the page. Every sign whose content is taller or wider than itself,
// as a list of sentences; empty when nothing is clipped. An opened sign's
// details must also start below its question.
function clipped() {
  const out = [];
  const near = 0.5;   // px: a browser rounds a box's edge
  const name = (sign) => `"${sign.querySelector('.q').textContent}"`;
  for (const sign of document.querySelectorAll('.sign')) {
    if (!sign.getClientRects().length) continue;   // not shown at this size
    const box = sign.getBoundingClientRect();
    const style = getComputedStyle(sign);
    const inner = {
      left: box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
      right: box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight),
      bottom: box.bottom - parseFloat(style.borderBottomWidth) - parseFloat(style.paddingBottom),
    };
    if (sign.scrollWidth > sign.clientWidth) out.push(`${name(sign)} is wider than its sign`);
    if (sign.scrollHeight > sign.clientHeight) out.push(`${name(sign)} is taller than its sign`);
    const q = sign.querySelector('.q');
    const qBox = q.getBoundingClientRect();
    if (q.scrollWidth > q.clientWidth) out.push(`${name(sign)} has a word wider than its sign`);
    if (qBox.right > inner.right + near) out.push(`${name(sign)}: the question passes the right edge`);
    if (qBox.bottom > inner.bottom + near) out.push(`${name(sign)}: the question passes the bottom edge`);
    const shown = [...sign.querySelectorAll('.d, .line')].filter((d) => getComputedStyle(d).visibility === 'visible');
    for (const d of shown) {
      const dBox = d.getBoundingClientRect();
      if (dBox.top < qBox.bottom - near) out.push(`${name(sign)}: the details cover the question by ${(qBox.bottom - dBox.top).toFixed(1)} px`);
      if (dBox.bottom > inner.bottom + near) out.push(`${name(sign)}: the details pass the bottom edge`);
      for (const part of d.querySelectorAll('*')) {
        const pBox = part.getBoundingClientRect();
        if (part.scrollWidth > part.clientWidth + 1 && getComputedStyle(part).display !== 'inline') {
          out.push(`${name(sign)}: "${part.textContent}" is wider than its box`);
        }
        if (pBox.right > inner.right + near || pBox.left < inner.left - near) {
          out.push(`${name(sign)}: "${part.textContent}" passes the sign's edge`);
        }
      }
    }
  }
  const main = document.querySelector('.main-box');
  for (const part of main.children) {
    if (part.scrollWidth > part.clientWidth) out.push(`the main box: "${part.textContent}" is wider than its box`);
  }
  return out;
}

// Runs in the page. How far the page scrolls sideways, in px.
function sideways() {
  return document.documentElement.scrollWidth - document.documentElement.clientWidth;
}

// Runs in the page. A box as four numbers.
const rectOf = (selector) => `(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`;

module.exports = { watch, settle, openWall, clipped, sideways, rectOf };
