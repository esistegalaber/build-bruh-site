import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';
import { builtPages, links, readBuilt, root, sidebarLinks, textOf } from './html.mjs';
import { defaultBaseUrl, fetchContract } from '../docs/scripts/fetch-contract.mjs';

const YAML_NAME = 'build-bruh-api.yaml';
const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

// A contract with non-ASCII text, CRLF and no trailing newline: any rewrite of the bytes shows.
const CONTRACT_BYTES = Buffer.from('openapi: 3.0.3\r\ninfo:\r\n  title: Bäu Bruh ✓\r\n  version: 1.0.0', 'utf8');

/**
 * Serves the given files under /contract-v1.0.0/ on a local port, as the release download does.
 * files: name -> Buffer | string; a missing name answers 404.
 * Records the file names that were requested.
 */
async function serve(files) {
  const requested = [];
  const server = createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).split('/').filter(Boolean).pop();
    requested.push(name);
    const entry = files[name];
    if (entry === undefined) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': 'application/octet-stream' });
    res.end(entry);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/contract-v1.0.0`;
  return { base, requested, close: () => new Promise((resolve) => server.close(resolve)) };
}

/** Runs the body with a fresh dest directory (not created yet, as docs/.contract is on a fresh checkout) and removes it. */
async function withDest(body) {
  const parent = mkdtempSync(join(tmpdir(), 'fetch-contract-'));
  try {
    return await body(join(parent, '.contract'));
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
}

/** The operations of the downloaded contract: { method, path, summary }. */
function operations() {
  const file = join(root, 'docs', '.contract', YAML_NAME);
  if (!existsSync(file)) {
    throw new Error('missing docs/.contract/build-bruh-api.yaml (run npm run build first: it downloads the contract)');
  }
  const spec = parse(readFileSync(file, 'utf8'));
  const ops = [];
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      if (item[method]) ops.push({ method: method.toUpperCase(), path, summary: item[method].summary });
    }
  }
  assert.ok(ops.length > 0, 'the contract has no operations');
  for (const op of ops) assert.ok(op.summary, `${op.method} ${op.path} has no summary`);
  return ops;
}

/** The built pages under /api/, as { url, h1s }. */
function apiPages() {
  return builtPages('docs')
    .filter((page) => page.startsWith('api/'))
    .map((page) => {
      const html = readBuilt('docs', page);
      const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => textOf(m[1]));
      return { url: '/' + page.replace(/index\.html$/, ''), h1s };
    });
}

/** For every operation, the URLs of the built /api/ pages whose h1 is its summary. */
function operationPages() {
  const pages = apiPages();
  return operations().map((op) => ({
    ...op,
    urls: pages.filter((p) => p.h1s.includes(op.summary)).map((p) => p.url),
  }));
}

// TC1
test('TC1: every operation of the contract has a page under /api/ with its summary as h1', () => {
  const missing = operationPages()
    .filter((op) => op.urls.length === 0)
    .map((op) => `${op.method} ${op.path} (${op.summary})`);
  assert.deepEqual(missing, [], 'operations without a page under /api/ whose h1 is the summary');
});

// TC2
test('TC2: fetchContract rejects and leaves no file when the SHA256SUMS hash differs or has no entry', async () => {
  const scenarios = {
    'a different hash': `${sha256('something else')}  ${YAML_NAME}\n`,
    'no entry for the file': `${sha256(CONTRACT_BYTES)}  other-file.yaml\n`,
    'an empty SHA256SUMS': '',
  };
  for (const [what, sums] of Object.entries(scenarios)) {
    const server = await serve({ [YAML_NAME]: CONTRACT_BYTES, SHA256SUMS: sums });
    try {
      await withDest(async (dest) => {
        await assert.rejects(fetchContract({ baseUrl: server.base, dest }), undefined, `resolved with ${what}`);
        assert.ok(server.requested.includes(YAML_NAME), `with ${what}: ${YAML_NAME} was never requested`);
        assert.ok(server.requested.includes('SHA256SUMS'), `with ${what}: SHA256SUMS was never requested`);
        assert.ok(!existsSync(join(dest, YAML_NAME)), `with ${what}: ${YAML_NAME} was left in dest`);
      });
    } finally {
      await server.close();
    }
  }
});

// TC3
test('TC3: fetchContract rejects and leaves no file when the YAML answers 404', async () => {
  const server = await serve({ SHA256SUMS: `${sha256(CONTRACT_BYTES)}  ${YAML_NAME}\n` });
  try {
    await withDest(async (dest) => {
      await assert.rejects(fetchContract({ baseUrl: server.base, dest }));
      assert.ok(server.requested.includes(YAML_NAME), `${YAML_NAME} was never requested`);
      assert.ok(!existsSync(join(dest, YAML_NAME)), `${YAML_NAME} was left in dest`);
    });
  } finally {
    await server.close();
  }
});

// TC4
test('TC4: fetchContract resolves and writes exactly the served bytes when the hash matches', async () => {
  const sums = `${sha256(CONTRACT_BYTES)}  ${YAML_NAME}\n`;
  const server = await serve({ [YAML_NAME]: CONTRACT_BYTES, SHA256SUMS: sums });
  try {
    // baseUrl with and without a trailing slash
    for (const baseUrl of [server.base, server.base + '/']) {
      await withDest(async (dest) => {
        await fetchContract({ baseUrl, dest });
        const written = join(dest, YAML_NAME);
        assert.ok(existsSync(written), `${YAML_NAME} was not written to dest (baseUrl ${baseUrl})`);
        assert.ok(readFileSync(written).equals(CONTRACT_BYTES), 'the file differs from the served bytes');
      });
    }
  } finally {
    await server.close();
  }
});

// TC5
test('TC5: /api/ names the API URL and the bearer token and links to the contract download', () => {
  const html = readBuilt('docs', 'api/index.html');
  const text = textOf(html);
  assert.ok(text.includes('https://api.build-bruh.org'), 'no https://api.build-bruh.org');
  assert.match(text, /Authorization:\s*Bearer/, 'no "Authorization: Bearer"');
  assert.ok(
    links(html).some((href) => /build-bruh-contract\/releases\/download\/v\d+\.\d+\.\d+/.test(href)),
    `no link to build-bruh-contract/releases/download/vX.Y.Z, found: ${JSON.stringify(links(html))}`,
  );
  assert.deepEqual(
    links(html).filter((href) => href.includes('build-bruh-releases')),
    [],
    'the page still links to build-bruh-releases',
  );
});

// task public-site TC5
test('public-site TC5: the default contract download is build-bruh-contract release v1.0.1', () => {
  assert.equal(
    defaultBaseUrl,
    'https://github.com/esistegalaber/build-bruh-contract/releases/download/v1.0.1',
  );
});

// TC6
test('TC6: the start page sidebar links to /api/ and to every operation page', () => {
  const sidebar = new Set(sidebarLinks(readBuilt('docs', 'index.html')).map((href) => href.replace(/\/$/, '')));
  assert.ok(sidebar.has('/api'), 'the sidebar does not link to /api/');
  const missing = [];
  for (const op of operationPages()) {
    if (op.urls.length === 0) missing.push(`${op.method} ${op.path}: no page`);
    for (const url of op.urls) {
      if (!sidebar.has(url.replace(/\/$/, ''))) missing.push(`${op.method} ${op.path}: ${url} is not in the sidebar`);
    }
  }
  assert.deepEqual(missing, [], 'operations missing from the sidebar');
});
