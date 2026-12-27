import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/server/app.js';
import { loadConfig } from '../src/server/config.js';

async function startTestServer() {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sp-api-'));
  const config = loadConfig({
    NODE_ENV: 'test',
    DATA_DIR: tmpDir,
    DB_PATH: path.join(tmpDir, 'db.json'),
    SESSION_SECRET: 'integration-test-secret'
  });
  const app = await createApp({ config });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const address = app.server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    cleanup: async () => {
      await new Promise((resolve) => app.server.close(resolve));
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  };
}

async function api(baseUrl, route, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('full project -> sprint -> task -> comment -> timelog lifecycle', async () => {
  const srv = await startTestServer();
  try {
    // Register primary user
    const reg = await api(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Alice Dev', email: 'alice@example.com', password: 'password123' }
    });
    assert.equal(reg.status, 201);
    const token = reg.data.token;

    // Create project
    const prjRes = await api(srv.baseUrl, '/api/projects', {
      method: 'POST',
      token,
      body: { name: 'Alpha App', key: 'ALP', description: 'Core product' }
    });
    assert.equal(prjRes.status, 201);
    const projectId = prjRes.data.project.id;

    const invalidDateSprint = await api(
      srv.baseUrl,
      `/api/projects/${projectId}/sprints`,
      {
        method: 'POST',
        token,
        body: { name: 'Invalid date', startDate: '2025-02-30' }
      }
    );
    assert.equal(invalidDateSprint.status, 400);

    const reversedDateSprint = await api(
      srv.baseUrl,
      `/api/projects/${projectId}/sprints`,
      {
        method: 'POST',
        token,
        body: {
          name: 'Reversed dates',
          startDate: '2025-09-10',
          endDate: '2025-09-01'
        }
      }
    );
    assert.equal(reversedDateSprint.status, 400);

    // Create sprint and start it
    const sprRes = await api(srv.baseUrl, `/api/projects/${projectId}/sprints`, {
      method: 'POST',
      token,
      body: { name: 'Sprint 1', goal: 'MVP delivery' }
    });
    assert.equal(sprRes.status, 201);
    const sprintId = sprRes.data.sprint.id;

    const startRes = await api(srv.baseUrl, `/api/sprints/${sprintId}/start`, {
      method: 'POST',
      token
    });
    assert.equal(startRes.status, 200);
    assert.equal(startRes.data.sprint.status, 'active');

    // Create task and add subtask + comment + timelog
    const taskRes = await api(srv.baseUrl, `/api/projects/${projectId}/tasks`, {
      method: 'POST',
      token,
      body: {
        title: 'Build login page',
        priority: 'high',
        storyPoints: 5,
        sprintId
      }
    });
    assert.equal(taskRes.status, 201);
    const taskId = taskRes.data.task.id;
    assert.equal(taskRes.data.task.code, 'ALP-1');

    const subRes = await api(srv.baseUrl, `/api/tasks/${taskId}/subtasks`, {
      method: 'POST',
      token,
      body: { title: 'Add form validation' }
    });
    assert.equal(subRes.status, 201);
    assert.equal(subRes.data.task.subtasks.length, 1);

    const cmtRes = await api(srv.baseUrl, `/api/tasks/${taskId}/comments`, {
      method: 'POST',
      token,
      body: { body: 'Looking good!' }
    });
    assert.equal(cmtRes.status, 201);

    const logRes = await api(srv.baseUrl, `/api/tasks/${taskId}/timelogs`, {
      method: 'POST',
      token,
      body: { durationSeconds: 1800, note: 'Initial UI work' }
    });
    assert.equal(logRes.status, 201);

    // Move task to done and complete sprint
    const patchRes = await api(srv.baseUrl, `/api/tasks/${taskId}`, {
      method: 'PATCH',
      token,
      body: { status: 'done' }
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.data.task.loggedSeconds, 1800);

    const doneSprint = await api(srv.baseUrl, `/api/sprints/${sprintId}/complete`, {
      method: 'POST',
      token,
      body: { moveIncompleteToBacklog: true }
    });
    assert.equal(doneSprint.status, 200);
    assert.equal(doneSprint.data.sprint.metrics.completedPoints, 5);
  } finally {
    await srv.cleanup();
  }
});
