// tools/check.sh skips the browser tests on a Mac with its screen locked, and
// only then. Every command it calls is a stand-in, so no browser opens here.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ROOT } = require('./support/site.js');

/** Runs the script with `uname` and `ioreg` answering as given. */
function check(t, { system, ioreg }) {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'check-'));
  t.after(() => fs.rmSync(bin, { recursive: true }));
  const stand = (name, body) => fs.writeFileSync(path.join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  stand('uname', `echo ${system}`);
  stand('ioreg', ioreg);
  for (const name of ['node', 'npm', 'npx']) stand(name, `echo "ran: ${name} $*"`);
  const run = spawnSync('/bin/sh', [path.join(ROOT, 'tools/check.sh')], {
    encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
  });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /ran: node --test/, 'the unit tests always run');
  return { browsers: run.stdout.includes('ran: npx playwright test'), said: run.stderr };
}

const LOCKED = `echo '  "IOConsoleLocked" = Yes'`;

test('a locked Mac skips the browser tests and says so', (t) => {
  const { browsers, said } = check(t, { system: 'Darwin', ioreg: LOCKED });
  assert.equal(browsers, false);
  assert.match(said, /browser tests SKIPPED, the screen is locked/);
});

test('an unlocked Mac runs the browser tests', (t) => {
  const { browsers, said } = check(t, { system: 'Darwin', ioreg: `echo '  "IOConsoleLocked" = No'` });
  assert.equal(browsers, true);
  assert.equal(said, '');
});

test('a Mac whose lock cannot be read runs the browser tests', (t) => {
  assert.equal(check(t, { system: 'Darwin', ioreg: 'exit 1' }).browsers, true);
});

test('Linux, where the workflow runs, never skips', (t) => {
  assert.equal(check(t, { system: 'Linux', ioreg: LOCKED }).browsers, true);
});
