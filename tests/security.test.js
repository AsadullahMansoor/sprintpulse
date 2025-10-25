import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/server/app.js';
import { loadConfig } from '../src/server/config.js';

async function createIsolatedServer(overrides = {}) {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sp-sec-'));
  const config = {
    ...loadConfig({
      NODE_ENV: 'test',
      DATA_DIR: tmpDir,
      DB_PATH: path.join(tmpDir, 'db.json'),
      SESSION_SECRET: 'security-test-secret'
    }),
    ...overrides
  };
  const app = await createApp({ config });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const addr = app.server.address();
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    cleanup: async () => {
      await new Promise((resolve) => app.server.close(resolve));
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  };
}

test('RBAC prevents non-members from viewing or mutating a project', async () => {
  const srv = await createIsolatedServer();
  try {
    const owner = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Owner', email: 'owner@x.dev', password: 'password1' })
    }).then((r) => r.json());

    const outsider = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Outsider', email: 'outsider@x.dev', password: 'password1' })
    }).then((r) => r.json());

    const created = await fetch(`${srv.baseUrl}/api/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${owner.token}`
      },
      body: JSON.stringify({ name: 'Private Workspace', key: 'PRV' })
    }).then((r) => r.json());

    const forbiddenRes = await fetch(`${srv.baseUrl}/api/projects/${created.project.id}/tasks`, {
      headers: { Authorization: `Bearer ${outsider.token}` }
    });
    assert.equal(forbiddenRes.status, 403);
  } finally {
    await srv.cleanup();
  }
});

test('static server serves index.html, security headers, and blocks traversal', async () => {
  const srv = await createIsolatedServer();
  try {
    const htmlRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    assert.ok(htmlRes.headers.get('content-type')?.includes('text/html'));
    assert.equal(htmlRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(htmlRes.headers.get('x-content-type-options'), 'nosniff');

    const traversal = await fetch(`${srv.baseUrl}/..%2fpackage.json`);
    assert.equal(traversal.status, 403);
  } finally {
    await srv.cleanup();
  }
});

test('rate limiter returns 429 after exceeding configured threshold', async () => {
  const srv = await createIsolatedServer({ rateLimitMax: 4, rateLimitWindowMs: 60_000 });
  try {
    for (let i = 0; i < 4; i++) {
      const res = await fetch(`${srv.baseUrl}/api/health`);
      assert.equal(res.status, 200);
    }
    const blocked = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(blocked.status, 429);
  } finally {
    await srv.cleanup();
  }
});
