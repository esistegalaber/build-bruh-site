import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { root } from './html.mjs';

// Each case runs in tests/deploy.test.sh against a copy of deploy.sh with fake gcloud and npm on PATH.
function shellCase(name) {
  const result = spawnSync('bash', [join(root, 'tests', 'deploy.test.sh'), name], {
    encoding: 'utf8',
    cwd: root,
  });
  assert.equal(result.status, 0, `${name} failed:\n${result.stdout}${result.stderr}`);
}

test('TC7: deploy.sh landing builds the landing and syncs only its bucket', () => shellCase('TC7'));
test('TC8: deploy.sh docs syncs only the docs bucket', () => shellCase('TC8'));
test('TC9: deploy.sh all syncs both buckets', () => shellCase('TC9'));
test('TC10: deploy.sh landing sets Cache-Control after the sync', () => shellCase('TC10'));
test('TC11: deploy.sh without or with a bad argument exits 2 and calls nothing', () => shellCase('TC11'));
test('TC12: a failing rsync fails deploy.sh and sets no headers', () => shellCase('TC12'));
