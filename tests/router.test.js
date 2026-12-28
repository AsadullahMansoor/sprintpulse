import test from 'node:test';
import assert from 'node:assert/strict';
import { Router } from '../src/server/router.js';

test('router rejects malformed percent-encoded route parameters', () => {
  const router = new Router();
  router.get('/api/projects/:id/tasks', async () => {});

  assert.equal(router.match('GET', '/api/projects/%E0%A4%A/tasks'), null);
});
