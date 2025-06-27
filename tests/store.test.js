import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { JsonStore } from '../src/server/db/store.js';

test('JsonStore initializes cleanly and serializes concurrent transactions', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sp-store-'));
  const dbPath = path.join(tmpDir, 'db.json');

  try {
    const store = new JsonStore(dbPath);
    await store.init();

    await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        store.transaction((draft) => {
          draft.users.push({ id: `usr_${idx}`, name: `User ${idx}` });
        })
      )
    );

    const state = await store.getState();
    assert.equal(state.users.length, 10);

    const reloaded = new JsonStore(dbPath);
    const persisted = await reloaded.init();
    assert.equal(persisted.users.length, 10);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
