/*
 * Copyright (C) 2026 Domestone S.r.l.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */
// build.py: the same commit makes the same files, on every computer and at every hour. So the web app that is online, the page
// inside the apps and the page of the MCP server can be compared with the one that was tested.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const run = (exe, code) => spawnSync(exe, ['-I', '-c', code], { encoding: 'utf8', windowsHide: true });
const PYTHON = [process.env.PYTHON, process.env.VALESTA_PYTHON, 'python3', 'python'].filter(Boolean).find((exe) => run(exe, 'print(1)').stdout?.trim() === '1');

test('the same commit makes the same page at every hour; with changes that are not committed, the time is that of the build', { skip: PYTHON ? false : 'Python not found' }, (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-build-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const when = '2026-12-01T10:00:00Z';
  const git = (...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args],
    { env: { ...process.env, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when }, stdio: 'pipe', windowsHide: true });
  const info = () => {
    const r = run(PYTHON, `import sys, json; sys.path.insert(0, ${JSON.stringify(ROOT)}); sys.dont_write_bytecode = True; import build; build.ROOT = ${JSON.stringify(dir)}; print(json.dumps(build.build_info()))`);
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
  };
  const now = (x) => Math.abs(x.time - Date.now()) < 60000;
  const outside = info();
  assert.deepEqual([outside.commit, outside.dirty, now(outside)], ['', false, true], 'a source without git: only the time of the build is known');
  git('init', '-q');
  fs.writeFileSync(path.join(dir, 'a.txt'), 'one');
  git('add', '.');
  git('commit', '-q', '-m', 'one');
  const clean = info();
  assert.deepEqual([clean.time, clean.dirty], [Date.parse(when), false]);
  assert.match(clean.commit, /^[0-9a-f]{7}$/);
  fs.writeFileSync(path.join(dir, 'a.txt'), 'two');
  const changed = info();
  assert.deepEqual([changed.commit, changed.dirty, now(changed)], [clean.commit, true, true]);
});
