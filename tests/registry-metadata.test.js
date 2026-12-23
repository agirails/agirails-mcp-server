/**
 * Tests for the metadata the MCP registry and MCP clients read.
 * Run after build: node --test tests/
 *
 * The registry accepts an npm package only when its mcpName matches the server
 * name, and a published version cannot be changed, so a mismatch has to fail here.
 */

import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const pkg = readJson('../package.json');
const lock = readJson('../package-lock.json');
const manifest = readJson('../server.json');

describe('registry metadata', () => {
  test('server.json and package.json carry the same registry name', () => {
    assert.equal(manifest.name, 'io.github.agirails/agirails-mcp-server');
    assert.equal(pkg.mcpName, manifest.name);
  });

  test('server.json points at this npm package and version', () => {
    assert.equal(manifest.version, pkg.version);
    assert.equal(manifest.packages.length, 1);
    const [npmPackage] = manifest.packages;
    assert.equal(npmPackage.registryType, 'npm');
    assert.equal(npmPackage.identifier, pkg.name);
    assert.equal(npmPackage.version, pkg.version);
  });

  test('the lockfile carries the package version', () => {
    assert.equal(lock.version, pkg.version);
    assert.equal(lock.packages[''].version, pkg.version);
  });
});

describe('server identity over stdio', () => {
  const client = new Client({ name: 'registry-metadata-test', version: '1.0.0' });
  after(() => client.close());

  test('reports the package name and version to clients', { timeout: 10_000 }, async () => {
    const serverPath = fileURLToPath(new URL('../dist/index.js', import.meta.url));
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [serverPath] }));
    const info = client.getServerVersion();
    assert.equal(info?.name, pkg.name);
    assert.equal(info?.version, pkg.version);
  });
});
