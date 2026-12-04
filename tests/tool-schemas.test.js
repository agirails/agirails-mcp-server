/**
 * Tests for the tool list the server sends to clients.
 * Run after build: node --test tests/
 *
 * The input schemas are compared with a recorded fixture, so a dependency
 * upgrade that changes what clients receive fails here.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const serverPath = fileURLToPath(new URL('../dist/index.js', import.meta.url));
const expected = JSON.parse(
  readFileSync(new URL('./fixtures/tool-input-schemas.json', import.meta.url), 'utf8')
);

describe('tools/list over stdio', () => {
  let child;
  let tools;

  before(async () => {
    child = spawn(process.execPath, [serverPath], { stdio: ['pipe', 'pipe', 'inherit'] });
    const replies = new Map();
    const exited = new Promise((_, reject) => {
      child.once('exit', (code) => reject(new Error(`server exited with code ${code}`)));
    });
    let buffer = '';
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let end = buffer.indexOf('\n');
      while (end >= 0) {
        const line = buffer.slice(0, end).trim();
        buffer = buffer.slice(end + 1);
        if (line) {
          const message = JSON.parse(line);
          replies.get(message.id)?.(message);
        }
        end = buffer.indexOf('\n');
      }
    });
    const request = (id, method, params) =>
      Promise.race([
        exited,
        new Promise((resolve) => {
          replies.set(id, resolve);
          child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
        }),
      ]);
    await request(1, 'initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'tool-schemas-test', version: '0.0.0' },
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    tools = (await request(2, 'tools/list', {})).result.tools;
  }, { timeout: 10_000 });

  after(() => {
    child?.kill();
  });

  test('lists the recorded tools', () => {
    assert.deepEqual(tools.map((tool) => tool.name).sort(), Object.keys(expected).sort());
  });

  test('every input schema matches the recorded fixture', () => {
    for (const tool of tools) {
      assert.deepEqual(tool.inputSchema, expected[tool.name], `input schema of ${tool.name}`);
    }
  });

  test('every input schema is an object schema with properties', () => {
    for (const tool of tools) {
      assert.equal(tool.inputSchema.type, 'object', `${tool.name} has no object type`);
      assert.equal(typeof tool.inputSchema.properties, 'object', `${tool.name} has no properties`);
    }
  });
});
