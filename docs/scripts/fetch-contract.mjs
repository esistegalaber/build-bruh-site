// Downloads the released API contract and checks it against the release's SHA256SUMS.
// The build runs this before astro build: the docs render docs/.contract/build-bruh-api.yaml.
import { createHash } from 'node:crypto';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The only place the contract version is set (a release of build-bruh-releases, tag contract-<version>).
export const CONTRACT_VERSION = 'v1.0.0';

const FILE_NAME = 'build-bruh-api.yaml';
const SUMS_NAME = 'SHA256SUMS';
const RELEASES = 'https://github.com/esistegalaber/build-bruh-releases/releases/download';

const here = dirname(fileURLToPath(import.meta.url));

export const defaultBaseUrl = `${RELEASES}/contract-${CONTRACT_VERSION}`;
export const defaultDest = join(here, '..', '.contract');

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`download of ${url} failed: HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** The hash SHA256SUMS lists for the file ("<hash>  <name>" per line, name optionally prefixed with * or ./). */
function expectedHash(sums, name) {
  for (const line of sums.split(/\r?\n/)) {
    const match = /^([0-9a-fA-F]{64})\s+[*]?(?:\.\/)?(.+?)\s*$/.exec(line);
    if (match && match[2] === name) return match[1].toLowerCase();
  }
  return undefined;
}

/**
 * Downloads build-bruh-api.yaml and SHA256SUMS from baseUrl, checks the SHA-256 and writes the file to dest.
 * Rejects on an HTTP error, a missing SHA256SUMS entry or a mismatch; then dest has no build-bruh-api.yaml.
 */
export async function fetchContract({ baseUrl = defaultBaseUrl, dest = defaultDest } = {}) {
  const base = baseUrl.replace(/\/+$/, '');
  const target = join(dest, FILE_NAME);
  rmSync(target, { force: true });

  const [bytes, sums] = await Promise.all([download(`${base}/${FILE_NAME}`), download(`${base}/${SUMS_NAME}`)]);

  const expected = expectedHash(sums.toString('utf8'), FILE_NAME);
  if (expected === undefined) {
    throw new Error(`${SUMS_NAME} has no entry for ${FILE_NAME}`);
  }
  const actual = createHash('sha256').update(bytes).digest('hex');
  if (actual !== expected) {
    throw new Error(`${FILE_NAME} does not match ${SUMS_NAME}: expected ${expected}, got ${actual}`);
  }

  mkdirSync(dest, { recursive: true });
  const partial = `${target}.partial`;
  writeFileSync(partial, bytes);
  renameSync(partial, target);
}

// CLI entry: not run when the module is imported.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fetchContract().then(
    () => console.log(`Downloaded ${FILE_NAME} ${CONTRACT_VERSION} to ${defaultDest}`),
    (error) => {
      console.error(`fetch-contract: ${error.message}`);
      process.exit(1);
    },
  );
}
