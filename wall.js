// The wall of signs, in the page. picker.js says which signs a window shows
// and where; this file builds them, sizes their type so that nothing clips,
// and opens a sign under the pointer or on keyboard focus. It also fills the
// second section and draws the two dots a phone shows.
//
// Sizes are measured, not guessed: a sign's text is set in a hidden copy of the
// sign (the "measurer") at a candidate size and its box is read back. From
// that come, for each sign:
//
//   --fq   the question's type size: the largest, between a floor and a
//          ceiling, at which the question still fits when the sign is at its
//          smallest (a neighbour is open);
//   --fd   the details' type size: the largest at which the opened sign fits
//          in the room its column can give it;
//   open   how wide and tall the sign is when open: as far as its content
//          needs and no further.
//
// A row's height and a sign's width are set as flex-grow, in px, so a column
// always fills exactly and a change of state is one transition.
(function () {
  'use strict';

  const picker = window.ikapPicker;
  const data = window.ikapData;
  const wall = document.getElementById('wall');
  if (!picker || !data || !wall) return;

  const mainBox = wall.querySelector('.main-box');
  const wide = window.matchMedia(`(min-width: ${picker.STACK_BELOW}px)`);
  const fills = new Map(picker.FILLS.map((fill) => [fill.name, fill]));

  // Type sizes, in px. The ceilings follow the window's width.
  const QUESTION_FLOOR = 15;
  const DETAILS_FLOOR = 14;
  const questionCeiling = (vw) => clamp(24, 0.026 * vw, 80);
  const detailsCeiling = (vw) => clamp(15, 0.0122 * vw, 26);
  // In the one-column wall: a sign as wide as the wall, and one of two in a row.
  const stackCeiling = (vw) => clamp(22, 0.098 * vw, 44);
  const stackPairCeiling = (vw) => clamp(17, 0.058 * vw, 26);

  // When a sign opens, the other rows of its column shrink to this share of
  // their height at rest: 0.6 in a column of three rows, 0.5 in one of two.
  const squeeze = (rows) => (rows >= 3 ? 0.6 : 0.5);
  // When a sign opens beside another in a row, the other narrows to no less
  // than NARROW_LEAST of the row and is never asked for more than NARROW_MOST.
  const NARROW_LEAST = 0.3;
  const NARROW_MOST = 0.44;
  // Space between the question and the details of an open sign, in ems of the
  // details' type.
  const DETAILS_GAP = 0.75;
  // A sign measured to fit keeps this much to spare, so that a browser that
  // rounds a line differently does not clip it.
  const SPARE = 1;

  function clamp(lo, x, hi) { return Math.min(hi, Math.max(lo, x)); }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // ── Building ────────────────────────────────────────────────────────────────

  // What an opened sign shows under its question.
  function detailsFor(slot, withButton) {
    const d = el('div', 'd');
    if (slot.kind === 'unanswered') {
      d.append(
        el('p', 'k', 'Nobody has mapped this yet.'),
        el('p', 't', 'Start it and choose what every place must answer.'),
      );
    } else {
      const item = data.ANSWERED[slot.rank];
      const beat = data.BEATS[item.beat];
      const answers = el('dl', 'answers');
      for (const [asked, answer] of beat.rows) {
        const row = el('div', 'answer');
        row.append(el('dt', '', asked), el('dd', '', answer));
        answers.append(row);
      }
      d.append(
        el('p', 'k', `b. ${item.beat}`),
        el('p', 'w', beat.place === null ? 'Example answers' : beat.place),
        answers,
      );
    }
    if (withButton) {
      const go = el('a', 'go', slot.kind === 'unanswered' ? 'Start this beat' : 'See the places');
      go.href = data.APP_URL;
      d.append(go);
    }
    return d;
  }

  function paint(node, slot) {
    if (slot.kind !== 'answered') return;
    const fill = fills.get(slot.fill);
    node.style.setProperty('--bg', fill.bg);
    node.style.setProperty('--ink', fill.ink);
    node.dataset.fill = fill.name;
  }

  // A sign. `opens` is false in the one-column wall, where a sign is a
  // question and nothing else: no details, and not in the tab order.
  function signFor(slot, opens) {
    const node = el('div', `sign sign--${slot.kind}`);
    const text = slot.kind === 'unanswered' ? data.UNANSWERED.q : data.ANSWERED[slot.rank].q;
    const q = el('h2', 'q', text);
    node.append(q);
    paint(node, slot);
    const sign = { el: node, q, d: null, line: null, slot, partner: null };
    if (opens) {
      q.id = `q-${slot.kind === 'unanswered' ? 'unanswered' : slot.rank + 1}`;
      node.tabIndex = 0;
      node.setAttribute('role', 'group');
      node.setAttribute('aria-labelledby', q.id);
      sign.d = detailsFor(slot, true);
      node.append(sign.d);
    } else if (slot.kind === 'unanswered') {
      sign.line = el('p', 'line', 'Nobody has mapped this yet.');
      node.append(sign.line);
    }
    return sign;
  }

  let state = null;      // what is built: { pick, key, columns, signs }
  let measurer = null;   // the hidden copy of a sign that text is measured in

  function build(pick) {
    const key = JSON.stringify(pick.columns);
    if (state && state.key === key) return;
    const opens = pick.mode === 'columns';
    const columns = [];
    const signs = [];
    const fragment = document.createDocumentFragment();
    pick.columns.forEach((rows, c) => {
      const column = { el: el('div', `col col--${c}`), rows: [] };
      for (const slots of rows) {
        const isMain = slots[0].kind === 'main';
        const row = { el: el('div', 'wall-row'), signs: [], isMain };
        if (isMain) {
          row.el.classList.add('wall-row--main');
          row.el.append(mainBox);
        } else {
          if (slots.length === 2) row.el.classList.add('wall-row--two');
          for (const slot of slots) {
            const sign = signFor(slot, opens);
            sign.row = row;
            sign.column = column;
            row.signs.push(sign);
            signs.push(sign);
            row.el.append(sign.el);
          }
          if (row.signs.length === 2) {
            row.signs[0].partner = row.signs[1];
            row.signs[1].partner = row.signs[0];
          }
        }
        column.rows.push(row);
        column.el.append(row.el);
      }
      columns.push(column);
      fragment.append(column.el);
    });
    measurer = el('div', 'measure');
    measurer.setAttribute('aria-hidden', 'true');
    measurer.append(el('div', 'q'), el('div', 'd'));
    fragment.append(measurer);
    wall.replaceChildren(fragment);
    state = { pick, key, columns, signs };
    opened = null;
    by = null;
    loaded = null;
  }

  // ── Measuring ───────────────────────────────────────────────────────────────

  let loaded = null;     // the sign whose text the measurer holds
  function load(sign) {
    if (loaded === sign) return;
    loaded = sign;
    measurer.classList.toggle('measure--unanswered', sign.slot.kind === 'unanswered');
    measurer.firstChild.textContent = sign.q.textContent;
    measurer.lastChild.innerHTML = sign.d ? sign.d.innerHTML : '';
  }

  // The width of the question's longest word at a type size.
  function longestWord(sign, size) {
    load(sign);
    const q = measurer.firstChild;
    q.style.fontSize = `${size}px`;
    q.style.width = 'min-content';
    return q.getBoundingClientRect().width;
  }
  // The question's height at a type size and a width, and whether a word is
  // wider than that width.
  function question(sign, size, width) {
    const tooWide = longestWord(sign, size) > width - SPARE;
    const q = measurer.firstChild;
    q.style.width = `${width}px`;
    return { height: q.getBoundingClientRect().height, tooWide };
  }
  function detailsHeight(sign, size, width) {
    load(sign);
    const d = measurer.lastChild;
    d.style.fontSize = `${size}px`;
    d.style.width = `${width}px`;
    return d.getBoundingClientRect().height;
  }
  // The width at which no row of the details wraps.
  function detailsWidth(sign, size) {
    load(sign);
    const d = measurer.lastChild;
    d.style.fontSize = `${size}px`;
    d.style.width = 'max-content';
    return d.getBoundingClientRect().width;
  }

  function fits(sign, size, width, height) {
    if (width <= 0 || height <= 0) return false;
    const m = question(sign, size, width);
    return !m.tooWide && m.height <= height - SPARE;
  }

  // The largest size from `lo` to `hi`, in half px, that `ok` accepts, or null.
  function largest(lo, hi, ok) {
    if (hi < lo || !ok(lo)) return null;
    let a = Math.round(lo * 2);
    let b = Math.floor(hi * 2);
    while (a < b) {
      const mid = Math.ceil((a + b) / 2);
      if (ok(mid / 2)) a = mid; else b = mid - 1;
    }
    return a / 2;
  }

  // ── Fitting: three columns ──────────────────────────────────────────────────

  let gap = 0;     // px between signs
  let inset = 0;   // px from a sign's edge to its text: padding and outline

  // Sets every sign's sizes. False when a sign cannot fit even at the floor:
  // the wall then needs fewer signs. With `force` it never fails: a sign that
  // cannot fit takes the floor sizes and may clip. That is the last resort,
  // for a wall already down to one answered sign (a visitor whose browser
  // enlarges all text, in a narrow window), so that every sign still opens.
  function fitColumns(force) {
    const vw = window.innerWidth;
    gap = parseFloat(getComputedStyle(wall).columnGap);
    const first = state.signs[0].el;
    inset = parseFloat(getComputedStyle(first).paddingLeft) + parseFloat(getComputedStyle(first).borderLeftWidth);
    const qCeiling = questionCeiling(vw);
    const dCeiling = detailsCeiling(vw);

    for (const column of state.columns) {
      const box = column.el.getBoundingClientRect();
      const rows = column.rows.filter((row) => !row.isMain);
      const main = column.rows.find((row) => row.isMain);
      const taken = main ? main.el.getBoundingClientRect().height + gap : 0;
      const room = box.height - taken - gap * (rows.length - 1);
      const rest = room / rows.length;
      const tight = rows.length === 1 ? rest : rest * squeeze(rows.length);
      // The most a sign of this column can be given: what is left when every
      // other row is at its tightest.
      column.geo = { rows, room, rest, tight, most: room - (rows.length - 1) * tight };
      for (const row of rows) {
        const width = (box.width - gap * (row.signs.length - 1)) / row.signs.length;
        for (const sign of row.signs) {
          sign.rest = { width, height: rest };
          sign.rowWidth = box.width;
        }
      }
    }

    // How narrow a sign gets while the sign beside it is open, at a type size:
    // its longest word, and no less than NARROW_LEAST of the row. Null when
    // that is more than NARROW_MOST.
    const narrow = (sign, size) => {
      const inner = sign.rowWidth - gap;
      const least = longestWord(sign, size) + 2 * inset + SPARE;
      if (least > NARROW_MOST * inner) return force ? NARROW_MOST * inner : null;
      return Math.max(least, NARROW_LEAST * inner);
    };
    // A question fits when it fits its sign at its tightest, and, beside
    // another sign, at its narrowest.
    const questionFits = (sign, size) => {
      const geo = sign.column.geo;
      if (!fits(sign, size, sign.rest.width - 2 * inset, geo.tight - 2 * inset)) return false;
      if (!sign.partner) return true;
      const width = narrow(sign, size);
      return width !== null && fits(sign, size, width - 2 * inset, geo.rest - 2 * inset);
    };

    for (const sign of state.signs) {
      sign.fq = largest(QUESTION_FLOOR, qCeiling, (size) => questionFits(sign, size));
      if (sign.fq === null && !force) return false;
      if (sign.fq === null) sign.fq = QUESTION_FLOOR;
      sign.narrow = sign.partner ? narrow(sign, sign.fq) : null;
    }

    // The height an open sign needs at a width: its question, a gap, its details.
    const needs = (sign, fq, fd, width) => 2 * inset
      + question(sign, fq, width - 2 * inset).height
      + DETAILS_GAP * fd
      + detailsHeight(sign, fd, width - 2 * inset);

    // The details are set in one size across the wall: the largest at which
    // every sign, opened, fits the room its column can give it.
    let fd = dCeiling;
    for (const sign of state.signs) {
      const room = sign.column.geo.most - SPARE;
      sign.widest = sign.partner ? sign.rowWidth - gap - sign.partner.narrow : sign.rest.width;
      let own = largest(DETAILS_FLOOR, fd, (size) => needs(sign, sign.fq, size, sign.widest) <= room);
      if (own === null) {
        // Not even at the floor: a smaller question leaves the details more room.
        own = DETAILS_FLOOR;
        const fq = largest(QUESTION_FLOOR, sign.fq,
          (size) => questionFits(sign, size) && needs(sign, size, own, sign.widest) <= room);
        if (fq === null && !force) return false;
        if (fq !== null) {
          sign.fq = fq;
          if (sign.partner) sign.narrow = narrow(sign, fq);
        }
      }
      fd = own;
    }

    for (const sign of state.signs) {
      const geo = sign.column.geo;
      // Beside another sign, open only as wide as the details need.
      let width = sign.widest;
      if (sign.partner) {
        const enough = clamp(sign.rest.width, detailsWidth(sign, fd) + 2 * inset + SPARE, width);
        if (enough < width && needs(sign, sign.fq, fd, enough) <= geo.most - SPARE) width = enough;
      }
      sign.fd = fd;
      // No taller than the column can give, whatever the content needs.
      const height = Math.min(Math.ceil(needs(sign, sign.fq, fd, width)) + SPARE, geo.most);
      sign.open = { width, height: Math.max(geo.rest, height) };
    }

    for (const sign of state.signs) {
      sign.el.style.setProperty('--fq', `${sign.fq}px`);
      sign.el.style.setProperty('--fd', `${sign.fd}px`);
    }
    return true;
  }

  // Gives every row its height and every sign its width, for the sign that is
  // open (or none).
  function arrange(open) {
    if (open && !open.open) open = null;   // a sign that was never sized cannot open
    for (const column of state.columns) {
      const geo = column.geo;
      const openRow = open && open.column === column ? open.row : null;
      for (const row of geo.rows) {
        let height = geo.rest;
        if (openRow) height = row === openRow ? open.open.height : (geo.room - open.open.height) / (geo.rows.length - 1);
        row.el.style.flexGrow = height.toFixed(2);
        for (const sign of row.signs) {
          let width = sign.rest.width;
          if (row === openRow && sign.partner) {
            width = sign === open ? open.open.width : sign.rowWidth - gap - open.open.width;
          }
          // A sign's padding is not shared out by flex-grow, so the share is
          // its width less its padding: the widths then come out exact.
          sign.el.style.flexGrow = (width - 2 * inset).toFixed(2);
        }
      }
    }
    for (const sign of state.signs) sign.el.classList.toggle('is-open', sign === open);
  }

  // ── Fitting: one column ─────────────────────────────────────────────────────

  // Each sign has a least height from the stylesheet; the question takes the
  // largest type that fits it. A question that cannot fit even at the floor
  // keeps the floor and the sign grows, so nothing clips.
  function fitStack() {
    const vw = window.innerWidth;
    for (const sign of state.signs) {
      const ceiling = sign.partner ? stackPairCeiling(vw) : stackCeiling(vw);
      const style = getComputedStyle(sign.el);
      const inset = parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth);
      const width = sign.el.getBoundingClientRect().width - 2 * inset;
      let height = parseFloat(style.minHeight) - 2 * inset;
      if (sign.line) height -= sign.line.getBoundingClientRect().height + parseFloat(style.rowGap || 0);
      const noWider = (size) => !question(sign, size, width).tooWide;
      sign.fq = largest(QUESTION_FLOOR, ceiling, (size) => fits(sign, size, width, height))
        || largest(8, QUESTION_FLOOR, noWider)
        || QUESTION_FLOOR;
      sign.el.style.setProperty('--fq', `${sign.fq}px`);
      sign.el.style.flexGrow = '';
    }
  }

  // ── Laying out ──────────────────────────────────────────────────────────────

  let queued = false;   // a layout is due on the next frame

  function layout() {
    // The stylesheet and this script must agree on which wall it is, so the
    // media query decides and the width is held to its side of the line.
    const width = wide.matches
      ? Math.max(window.innerWidth, picker.STACK_BELOW)
      : Math.min(window.innerWidth, picker.STACK_BELOW - 1);
    const height = window.innerHeight;
    let most;
    let fewer = 0;   // times the wall was rebuilt with one sign fewer
    let forced = false;
    wall.classList.add('wall--still');
    for (;;) {
      const pick = picker.pickWall(width, height, data.ANSWERED.length, most);
      build(pick);
      if (pick.mode === 'stack') { fitStack(); break; }
      if (fitColumns(false)) break;
      if (pick.answered <= 1) { fitColumns(true); forced = true; break; }
      most = pick.answered - 1;
      fewer += 1;
    }
    if (state.pick.mode === 'columns') arrange(opened);
    wall.dataset.mode = state.pick.mode;
    wall.dataset.answered = String(state.pick.answered);
    wall.dataset.fewer = String(fewer);
    wall.dataset.fit = forced ? 'forced' : 'measured';
    wall.dataset.ready = 'true';
    // Let the sizes land before anything may animate again. The class is also
    // how a test knows the wall has come to rest.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!queued) wall.classList.remove('wall--still');
    }));
  }

  function relayout() {
    if (queued) return;
    queued = true;
    wall.classList.add('wall--still');
    requestAnimationFrame(() => { queued = false; layout(); });
  }

  // ── Opening ─────────────────────────────────────────────────────────────────
  // One sign is open at a time, and the latest input says which: the sign a
  // mouse moves onto, the sign a finger or a pen taps, the sign keyboard focus
  // lands on.

  let opened = null;          // the open sign, or null
  let by = null;              // what opened it: 'pointer', 'tap' or 'focus'
  let pressedWith = 'mouse';  // the kind of pointer last pressed
  let down = null;            // where a finger or a pen went down, until it lifts
  let at = null;              // where the mouse last was on the page's window, as "x,y"
  let moved = false;          // whether the mouse's last event was a move to a new place

  const signOf = (node) => {
    const found = node && node.closest ? node.closest('.sign') : null;
    return found && state ? state.signs.find((sign) => sign.el === found) || null : null;
  };
  // The sign that holds keyboard focus: itself, or the button inside it.
  function focused() {
    const active = document.activeElement;
    if (!active || !wall.contains(active)) return null;
    let shown = true;   // a browser too old to know :focus-visible shows every focus
    try { shown = active.matches(':focus-visible'); } catch (error) { /* keep true */ }
    return shown ? signOf(active) : null;
  }
  function open(sign, how) {
    const columns = state && state.pick.mode === 'columns';
    opened = columns ? sign : null;
    by = opened ? how : null;
    if (columns) arrange(opened);
  }

  // A mouse opens the sign it moves onto. Only a real move counts: when a sign
  // opens or the page scrolls, the signs shift, and a pointer at rest then
  // finds itself over another sign without having chosen it. Its place is
  // followed over the whole page, so that it is known when the wall comes to it.
  document.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const here = `${event.clientX},${event.clientY}`;
    moved = here !== at;
    at = here;
  }, true);
  wall.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !moved) return;
    const sign = signOf(event.target);
    if (sign) {
      if (sign !== opened || by !== 'pointer') open(sign, 'pointer');
    } else if (by === 'pointer' && event.target.closest('.main-box')) {
      // Over the gap between two signs the open one stays open, so crossing a
      // gap does not close and reopen it. Over the main box it closes, back to
      // the sign the keyboard is on, if it is on one.
      open(focused(), 'focus');
    }
  });
  wall.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    if (by === 'pointer') open(focused(), 'focus');
  });

  wall.addEventListener('focusin', () => {
    const sign = focused();
    if (sign) open(sign, 'focus');
  });
  wall.addEventListener('focusout', () => requestAnimationFrame(() => {
    if (by === 'focus') open(focused(), 'focus');
  }));

  // A finger or a pen has no hover, so a tap opens a sign: the finished tap,
  // not the press, so that a scroll which starts on a sign opens nothing and
  // the press cannot land on a button that the same press made appear. A
  // click with no press behind it (detail 0) is the keyboard's, not a tap.
  wall.addEventListener('click', (event) => {
    if (pressedWith !== 'mouse' && event.detail !== 0) open(signOf(event.target), 'tap');
  });
  // A finished tap outside the wall closes the sign. It is read from the
  // pointer and not from a click, which a phone or a tablet does not send for
  // a tap on plain text; a scroll ends in pointercancel and closes nothing.
  const TAP_SLOP = 10;   // px a finger may wander and still have tapped
  document.addEventListener('pointerdown', (event) => {
    pressedWith = event.pointerType || 'mouse';
    down = pressedWith === 'mouse' ? null
      : { x: event.clientX, y: event.clientY, outside: !wall.contains(event.target) };
  }, true);
  document.addEventListener('pointercancel', () => { down = null; }, true);
  document.addEventListener('pointerup', (event) => {
    const was = down;
    down = null;
    if (!was || !was.outside || by !== 'tap') return;
    if (Math.hypot(event.clientX - was.x, event.clientY - was.y) <= TAP_SLOP) open(null);
  }, true);

  // ── The second section ──────────────────────────────────────────────────────

  function renderMore() {
    const list = document.getElementById('beats');
    if (list) {
      const yours = list.querySelector('.beat--yours');
      // One row a beat, in the order the questions first name them.
      for (const { beat: name, fill: fillName } of picker.beatFills(data.ANSWERED)) {
        const fill = fills.get(fillName);
        const row = el('li', 'beat');
        row.dataset.beat = name;
        const tile = el('span', 'beat-tile', 'b.');
        tile.setAttribute('aria-hidden', 'true');
        tile.style.setProperty('--bg', fill.bg);
        tile.style.setProperty('--ink', fill.ink);
        const text = el('span', 'beat-text');
        text.append(el('span', 'beat-name', name), el('span', 'beat-asks', data.BEATS[name].asks.join(' \u00b7 ')));
        row.append(tile, text);
        list.insertBefore(row, yours);
      }
    }
    // The first question, drawn already open. Shown under 700 px only.
    const example = document.getElementById('example');
    if (example) {
      const slot = { kind: 'answered', rank: 0, fill: picker.FILLS[0].name };
      const node = el('div', 'sign sign--answered sign--example');
      paint(node, slot);
      node.append(el('h3', 'q', data.ANSWERED[0].q), detailsFor(slot, false));
      example.append(node);
    }
    for (const link of document.querySelectorAll('a[data-app]')) link.href = data.APP_URL;
  }

  // ── The two dots ────────────────────────────────────────────────────────────

  // On a phone, two dots in the margin: there are two sections, and the lit one
  // is in view. The first section is in view while it crosses the middle of the
  // window, which is where the dots are. wall.css says at which sizes they show.
  function renderDots() {
    const first = document.querySelector('.first');
    if (!first || !window.IntersectionObserver) return;
    const dots = el('div', 'dots');
    dots.setAttribute('aria-hidden', 'true');
    const pair = [el('span', 'dot is-on'), el('span', 'dot')];
    dots.append(...pair);
    document.body.append(dots);
    new IntersectionObserver((entries) => {
      const inFirst = entries[entries.length - 1].isIntersecting;
      pair[0].classList.toggle('is-on', inFirst);
      pair[1].classList.toggle('is-on', !inFirst);
    }, { rootMargin: '-50% 0px -50% 0px' }).observe(first);
  }

  renderMore();
  renderDots();
  layout();
  window.addEventListener('resize', relayout);
  wide.addEventListener('change', relayout);
  // The main box changes height when the font arrives, and with it the room
  // under it.
  if (window.ResizeObserver) new ResizeObserver(relayout).observe(mainBox);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
})();
