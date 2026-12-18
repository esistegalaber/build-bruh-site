import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { builtPages, headings, links, linksTo, readBuilt, root, sidebarLinks, textOf } from './html.mjs';

const GUIDES = [
  '/getting-started/',
  '/concepts/',
  '/bruh/install/',
  '/bruh/commands/',
  '/bruh/exit-codes/',
  '/ci/github-actions/',
  '/ci/gitlab-ci/',
  '/ci/bitbucket-pipelines/',
  '/ai-assistants/',
];

const EXAMPLES = {
  'github-actions.yml': '/ci/github-actions/',
  'gitlab-ci.yml': '/ci/gitlab-ci/',
  'bitbucket-pipelines.yml': '/ci/bitbucket-pipelines/',
};

const RELEASE_URL =
  /github\.com\/esistegalaber\/build-bruh-cli\/releases\/download\/v(\d+\.\d+\.\d+)/g;

/** The built page of a guide, e.g. '/bruh/install/' -> docs/dist/bruh/install/index.html. */
function guide(path) {
  return readBuilt('docs', path.slice(1) + 'index.html');
}

function example(name) {
  const path = join(root, 'docs', 'src', 'examples', name);
  assert.ok(existsSync(path), `missing example file: docs/src/examples/${name}`);
  return readFileSync(path, 'utf8');
}

/** The text without whitespace, to compare code that a page may lay out differently. */
const squash = (text) => text.replace(/\s+/g, '');

/** The first physical line of the example's `bruh build register` command, without its trailing backslash. */
function registerLine(text) {
  const line = text.split('\n').find((l) => l.includes('bruh build register'));
  assert.ok(line, 'the example has no "bruh build register" line');
  return line.trim().replace(/\s*\\$/, '');
}

/** The example's commands with line continuations joined and comments removed. */
function commands(text) {
  return text
    .replace(/\\\r?\n\s*/g, ' ')
    .split('\n')
    .map((l) => l.replace(/(^|\s)#.*$/, ''));
}

function versions(text) {
  return [...text.matchAll(RELEASE_URL)].map((m) => m[1]);
}

// TC1
test('TC1: every guide is built and linked from the start page sidebar', () => {
  const sidebar = sidebarLinks(readBuilt('docs', 'index.html')).map((h) => h.replace(/\/$/, ''));
  for (const path of GUIDES) {
    assert.ok(existsSync(join(root, 'docs', 'dist', path.slice(1), 'index.html')), `${path} is not built`);
    assert.ok(sidebar.includes(path.replace(/\/$/, '')), `the sidebar does not link to ${path}`);
  }
});

// TC2
test('TC2: Getting started links to the app, names the Tokens page and shows bruh build register', () => {
  const html = guide('/getting-started/');
  assert.ok(linksTo(html, 'https://app.build-bruh.org'), 'no link to https://app.build-bruh.org');
  const text = textOf(html);
  assert.match(text, /\bTokens\b/, 'the Tokens page is not named');
  assert.ok(text.includes('bruh build register'), 'no "bruh build register"');
});

// TC3
test('TC3: Concepts has a heading for each of the six terms', () => {
  const found = headings(guide('/concepts/'));
  const terms = {
    builds: /\bbuilds?\b(?!\s+sets?\b)/i,
    'build sets': /\bbuild\s+sets?\b/i,
    servers: /\bservers?\b/i,
    deployments: /\bdeployments?\b/i,
    Teams: /\bteams?\b/i,
    tokens: /\btokens?\b/i,
  };
  for (const [term, pattern] of Object.entries(terms)) {
    assert.ok(found.some((h) => pattern.test(h)), `no heading for ${term}, found: ${JSON.stringify(found)}`);
  }
});

// TC4
test('TC4: the install page has the pinned curl, the SHA256SUMS check, BRUH_URL and BRUH_TOKEN', () => {
  const text = textOf(guide('/bruh/install/'));
  assert.match(text, /curl\b/, 'no curl');
  assert.ok(versions(text).length > 0, 'no download from build-bruh-cli/releases/download/vX.Y.Z');
  assert.match(text, /SHA256SUMS/, 'no SHA256SUMS check');
  assert.match(text, /BRUH_URL[\s\S]{0,300}https:\/\/api\.build-bruh\.org/, 'BRUH_URL with https://api.build-bruh.org is missing');
  assert.match(text, /BRUH_TOKEN/, 'no BRUH_TOKEN');
});

// TC5
for (const name of Object.keys(EXAMPLES)) {
  test(`TC5: ${name} is valid YAML with the pinned install and the build commands`, () => {
    const text = example(name);
    assert.doesNotThrow(() => parse(text), `${name} does not parse as YAML`);
    const lines = commands(text);
    assert.ok(versions(text).length > 0, 'no pinned download from build-bruh-cli/releases/download/vX.Y.Z');
    assert.ok(lines.some((l) => l.includes('bruh build-number next')), 'no "bruh build-number next"');
    const register = lines.find((l) => l.includes('bruh build register'));
    assert.ok(register, 'no "bruh build register"');
    assert.ok(register.includes('--data git.sha='), '"bruh build register" has no "--data git.sha="');
    assert.ok(lines.some((l) => l.includes('bruh build merge-data')), 'no "bruh build merge-data"');
    assert.doesNotMatch(text, /bruh_[A-Za-z0-9]{8,}/, 'the file holds a token literal');
    if (name === 'github-actions.yml') {
      assert.ok(text.includes('${{ secrets.BRUH_TOKEN }}'), 'no ${{ secrets.BRUH_TOKEN }}');
    } else {
      const setters = lines.filter((l) => /\bBRUH_TOKEN\s*[:=]/.test(l));
      assert.deepEqual(setters, [], `${name} sets BRUH_TOKEN, it belongs in the CI's variables`);
    }
  });
}

// TC6
for (const [name, path] of Object.entries(EXAMPLES)) {
  test(`TC6: ${path} shows the bruh build register line of ${name}`, () => {
    const line = registerLine(example(name));
    const page = squash(textOf(guide(path)));
    assert.ok(page.includes(squash(line)), `the page does not contain: ${line}`);
  });
}

// TC7
test('TC7: the install page and the three examples name the same bruh version', () => {
  const found = {
    'install page': versions(textOf(guide('/bruh/install/'))),
    ...Object.fromEntries(Object.keys(EXAMPLES).map((name) => [name, versions(example(name))])),
  };
  for (const [where, list] of Object.entries(found)) {
    assert.ok(list.length > 0, `${where} names no build-bruh-cli download vX.Y.Z`);
  }
  const all = new Set(Object.values(found).flat());
  assert.equal(all.size, 1, `different versions: ${JSON.stringify(found)}`);
});

// TC8
test('TC8: AI assistants has the MCP URL, the Bearer header and the setup_pipeline prompt', () => {
  const text = textOf(guide('/ai-assistants/'));
  assert.ok(text.includes('https://mcp.build-bruh.org/mcp'), 'no https://mcp.build-bruh.org/mcp');
  assert.ok(text.includes('Authorization: Bearer'), 'no "Authorization: Bearer"');
  assert.ok(text.includes('setup_pipeline'), 'no setup_pipeline');
});

// TC9 (task public-site TC3)
const PUBLIC_REPOS = ['build-bruh-cli', 'build-bruh-contract', 'build-bruh-site'];

test('TC9: no built page links to an esistegalaber repository other than build-bruh-cli, -contract and -site', () => {
  const pages = builtPages('docs');
  // The scan is only worth something once the guides exist.
  for (const path of GUIDES) {
    assert.ok(pages.includes(path.slice(1) + 'index.html'), `${path} is not built, nothing to scan`);
  }
  for (const page of pages) {
    const offending = links(readBuilt('docs', page)).filter((href) => {
      const m = href.match(/github\.com\/esistegalaber\/([^/?#]+)/i);
      return m !== null && !PUBLIC_REPOS.includes(m[1].toLowerCase());
    });
    assert.deepEqual(offending, [], `${page} links to a repository other than ${PUBLIC_REPOS.join(', ')}`);
  }
});

// task public-site TC1
test('public-site TC1: the install page and the three examples pin one bruh version from build-bruh-cli and none from build-bruh-releases', () => {
  const found = {
    'install page (built)': textOf(guide('/bruh/install/')),
    'install page (links)': links(guide('/bruh/install/')).join('\n'),
    ...Object.fromEntries(Object.keys(EXAMPLES).map((name) => [name, example(name)])),
  };
  for (const [where, text] of Object.entries(found)) {
    assert.doesNotMatch(text, /build-bruh-releases/, `${where} still mentions build-bruh-releases`);
  }
  const perFile = {
    'install page': versions(textOf(guide('/bruh/install/'))),
    ...Object.fromEntries(Object.keys(EXAMPLES).map((name) => [name, versions(example(name))])),
  };
  for (const [where, list] of Object.entries(perFile)) {
    assert.ok(list.length > 0, `${where} has no download from build-bruh-cli/releases/download/vX.Y.Z`);
  }
  assert.equal(new Set(Object.values(perFile).flat()).size, 1, `different versions: ${JSON.stringify(perFile)}`);
});
