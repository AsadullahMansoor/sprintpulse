import test from 'node:test';
import assert from 'node:assert/strict';
import { computeProjectAnalytics } from '../src/server/services/analytics.js';
import { createEmptyState } from '../src/server/db/store.js';

test('computeProjectAnalytics aggregates burndown, velocity, and workload', () => {
  const state = createEmptyState();
  state.users.push(
    { id: 'u1', name: 'Asad', email: 'asad@x.dev', avatarColor: '#2563eb', passwordHash: 'x' },
    { id: 'u2', name: 'Sara', email: 'sara@x.dev', avatarColor: '#0d9488', passwordHash: 'x' }
  );
  const project = {
    id: 'p1',
    key: 'SP',
    name: 'Test Project',
    members: [
      { userId: 'u1', role: 'admin' },
      { userId: 'u2', role: 'member' }
    ]
  };
  state.projects.push(project);
  state.sprints.push({
    id: 's1',
    projectId: 'p1',
    name: 'Sprint 1',
    status: 'active',
    startDate: '2025-09-01',
    endDate: '2025-09-10',
    createdAt: '2025-09-01T00:00:00.000Z'
  });
  state.tasks.push(
    {
      id: 't1',
      projectId: 'p1',
      sprintId: 's1',
      status: 'done',
      priority: 'high',
      storyPoints: 5,
      assigneeId: 'u1',
      completedAt: '2025-09-05T12:00:00.000Z'
    },
    {
      id: 't2',
      projectId: 'p1',
      sprintId: 's1',
      status: 'in_progress',
      priority: 'medium',
      storyPoints: 3,
      assigneeId: 'u2',
      completedAt: null
    }
  );
  state.timeLogs.push({
    id: 'l1',
    taskId: 't1',
    projectId: 'p1',
    userId: 'u1',
    durationSeconds: 3600
  });

  const result = computeProjectAnalytics(state, project);
  assert.equal(result.summary.totalTasks, 2);
  assert.equal(result.summary.completedTasks, 1);
  assert.equal(result.summary.totalPoints, 8);
  assert.equal(result.summary.completedPoints, 5);
  assert.equal(result.summary.totalLoggedHours, 1);
  assert.equal(result.byStatus.done, 1);
  assert.equal(result.byStatus.in_progress, 1);
  assert.equal(result.velocity[0].completedPoints, 5);
  assert.ok(result.burndown.series.length > 0);
  assert.equal(result.burndown.series[result.burndown.series.length - 1].actual, 3);
});
