import { requireAuth } from '../auth/session.js';
import { assertProjectMember } from '../services/access.js';
import { recordActivity } from '../services/activity.js';
import {
  filterTasks,
  hydrateTask,
  TASK_PRIORITIES,
  TASK_STATUSES
} from '../services/tasks.js';
import { badRequest, notFound } from '../utils/errors.js';
import { sendJson } from '../utils/http.js';
import { createId, nowIso } from '../utils/id.js';
import {
  optionalString,
  requireEnum,
  requireNumber,
  requireString
} from '../utils/validate.js';

function sanitizeLabels(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }
  const clean = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      clean.push(item.trim().toLowerCase().slice(0, 24));
    }
  }
  return [...new Set(clean)].slice(0, 8);
}

/**
 * Register task management endpoints.
 * @param {import('../router.js').Router} router
 * @param {{ store: import('../db/store.js').JsonStore, events?: { publish: Function } }} deps
 */
export function registerTaskRoutes(router, { store, events }) {
  router.get('/api/projects/:projectId/tasks', requireAuth, async (ctx) => {
    const state = await store.getState();
    assertProjectMember(state, ctx.params.projectId, ctx.user.id);
    const projectTasks = state.tasks.filter((t) => t.projectId === ctx.params.projectId);
    const filtered = filterTasks(projectTasks, ctx.query)
      .sort((a, b) => a.order - b.order)
      .map((t) => hydrateTask(t, state));
    sendJson(ctx.res, 200, { tasks: filtered });
  });

  router.post('/api/projects/:projectId/tasks', requireAuth, async (ctx) => {
    const title = requireString(ctx.body.title, 'title', { min: 2, max: 160 });
    const description = optionalString(ctx.body.description, 'description', 4000);
    const status = ctx.body.status
      ? requireEnum(ctx.body.status, 'status', TASK_STATUSES)
      : 'todo';
    const priority = ctx.body.priority
      ? requireEnum(ctx.body.priority, 'priority', TASK_PRIORITIES)
      : 'medium';
    const storyPoints = ctx.body.storyPoints !== undefined
      ? requireNumber(ctx.body.storyPoints, 'storyPoints', { min: 0, max: 100 })
      : 3;
    const labels = sanitizeLabels(ctx.body.labels);
    const dueDate = optionalString(ctx.body.dueDate, 'dueDate', 32) || null;

    const task = await store.transaction((draft) => {
      const { project } = assertProjectMember(draft, ctx.params.projectId, ctx.user.id);

      let assigneeId = null;
      if (ctx.body.assigneeId) {
        if (!project.members.some((m) => m.userId === ctx.body.assigneeId)) {
          throw badRequest('Assignee must be a project member');
        }
        assigneeId = ctx.body.assigneeId;
      }

      let sprintId = null;
      if (ctx.body.sprintId) {
        const sprint = draft.sprints.find(
          (s) => s.id === ctx.body.sprintId && s.projectId === project.id
        );
        if (!sprint) {
          throw badRequest('Invalid sprintId for this project');
        }
        sprintId = sprint.id;
      }

      const issueNum = project.nextIssueNumber++;
      const siblingCount = draft.tasks.filter(
        (t) => t.projectId === project.id && t.status === status
      ).length;

      const created = {
        id: createId('tsk'),
        projectId: project.id,
        sprintId,
        code: `${project.key}-${issueNum}`,
        title,
        description,
        status,
        priority,
        storyPoints,
        labels,
        assigneeId,
        reporterId: ctx.user.id,
        dueDate,
        subtasks: [],
        order: siblingCount,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        completedAt: status === 'done' ? nowIso() : null
      };

      draft.tasks.push(created);
      recordActivity(draft, {
        projectId: project.id,
        taskId: created.id,
        actorId: ctx.user.id,
        action: 'task.created',
        summary: `${ctx.user.name} created ${created.code}: ${created.title}`
      });

      return hydrateTask(created, draft);
    });

    events?.publish(task.projectId, 'task.created', { task });
    sendJson(ctx.res, 201, { task });
  });

  router.get('/api/tasks/:id', requireAuth, async (ctx) => {
    const state = await store.getState();
    const task = state.tasks.find((t) => t.id === ctx.params.id);
    if (!task) {
      throw notFound('Task not found');
    }
    assertProjectMember(state, task.projectId, ctx.user.id);
    const comments = state.comments
      .filter((c) => c.taskId === task.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => {
        const author = state.users.find((u) => u.id === c.authorId);
        return {
          ...c,
          authorName: author?.name ?? 'Unknown',
          authorColor: author?.avatarColor ?? '#64748b'
        };
      });
    const timeLogs = state.timeLogs
      .filter((l) => l.taskId === task.id)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const activities = state.activities
      .filter((a) => a.taskId === task.id)
      .slice(-30)
      .reverse();

    sendJson(ctx.res, 200, {
      task: hydrateTask(task, state),
      comments,
      timeLogs,
      activities
    });
  });

  router.patch('/api/tasks/:id', requireAuth, async (ctx) => {
    const result = await store.transaction((draft) => {
      const task = draft.tasks.find((t) => t.id === ctx.params.id);
      if (!task) {
        throw notFound('Task not found');
      }
      const { project } = assertProjectMember(draft, task.projectId, ctx.user.id);
      const prevStatus = task.status;

      if (ctx.body.title !== undefined) {
        task.title = requireString(ctx.body.title, 'title', { min: 2, max: 160 });
      }
      if (ctx.body.description !== undefined) {
        task.description = optionalString(ctx.body.description, 'description', 4000);
      }
      if (ctx.body.status !== undefined) {
        task.status = requireEnum(ctx.body.status, 'status', TASK_STATUSES);
        task.completedAt = task.status === 'done' ? (task.completedAt ?? nowIso()) : null;
      }
      if (ctx.body.priority !== undefined) {
        task.priority = requireEnum(ctx.body.priority, 'priority', TASK_PRIORITIES);
      }
      if (ctx.body.storyPoints !== undefined) {
        task.storyPoints = requireNumber(ctx.body.storyPoints, 'storyPoints', { min: 0, max: 100 });
      }
      if (ctx.body.labels !== undefined) {
        task.labels = sanitizeLabels(ctx.body.labels);
      }
      if (ctx.body.dueDate !== undefined) {
        task.dueDate = optionalString(ctx.body.dueDate, 'dueDate', 32) || null;
      }
      if (ctx.body.order !== undefined) {
        task.order = requireNumber(ctx.body.order, 'order', { min: 0, max: 10000 });
      }
      if (ctx.body.assigneeId !== undefined) {
        if (ctx.body.assigneeId === null || ctx.body.assigneeId === '') {
          task.assigneeId = null;
        } else {
          if (!project.members.some((m) => m.userId === ctx.body.assigneeId)) {
            throw badRequest('Assignee must be a project member');
          }
          task.assigneeId = ctx.body.assigneeId;
        }
      }
      if (ctx.body.sprintId !== undefined) {
        if (ctx.body.sprintId === null || ctx.body.sprintId === '') {
          task.sprintId = null;
        } else {
          const sprint = draft.sprints.find(
            (s) => s.id === ctx.body.sprintId && s.projectId === project.id
          );
          if (!sprint) {
            throw badRequest('Invalid sprintId for this project');
          }
          task.sprintId = sprint.id;
        }
      }

      task.updatedAt = nowIso();
      if (prevStatus !== task.status) {
        recordActivity(draft, {
          projectId: task.projectId,
          taskId: task.id,
          actorId: ctx.user.id,
          action: 'task.status_changed',
          summary: `${ctx.user.name} moved ${task.code} from ${prevStatus} to ${task.status}`
        });
      }

      return hydrateTask(task, draft);
    });

    events?.publish(result.projectId, 'task.updated', { task: result });
    sendJson(ctx.res, 200, { task: result });
  });

  router.delete('/api/tasks/:id', requireAuth, async (ctx) => {
    const removed = await store.transaction((draft) => {
      const idx = draft.tasks.findIndex((t) => t.id === ctx.params.id);
      if (idx === -1) {
        throw notFound('Task not found');
      }
      const task = draft.tasks[idx];
      assertProjectMember(draft, task.projectId, ctx.user.id);
      draft.tasks.splice(idx, 1);
      draft.comments = draft.comments.filter((c) => c.taskId !== task.id);
      draft.timeLogs = draft.timeLogs.filter((l) => l.taskId !== task.id);
      recordActivity(draft, {
        projectId: task.projectId,
        actorId: ctx.user.id,
        action: 'task.deleted',
        summary: `${ctx.user.name} deleted ${task.code}`
      });
      return task;
    });

    events?.publish(removed.projectId, 'task.deleted', { taskId: removed.id });
    sendJson(ctx.res, 200, { deleted: true, id: removed.id });
  });

  router.post('/api/tasks/:id/subtasks', requireAuth, async (ctx) => {
    const title = requireString(ctx.body.title, 'title', { min: 1, max: 140 });

    const task = await store.transaction((draft) => {
      const target = draft.tasks.find((t) => t.id === ctx.params.id);
      if (!target) {
        throw notFound('Task not found');
      }
      assertProjectMember(draft, target.projectId, ctx.user.id);
      target.subtasks.push({
        id: createId('sub'),
        title,
        done: false,
        createdAt: nowIso()
      });
      target.updatedAt = nowIso();
      recordActivity(draft, {
        projectId: target.projectId,
        taskId: target.id,
        actorId: ctx.user.id,
        action: 'subtask.added',
        summary: `${ctx.user.name} added checklist item "${title}"`
      });
      return hydrateTask(target, draft);
    });

    events?.publish(task.projectId, 'task.updated', { task });
    sendJson(ctx.res, 201, { task });
  });

  router.patch('/api/tasks/:id/subtasks/:subId', requireAuth, async (ctx) => {
    const task = await store.transaction((draft) => {
      const target = draft.tasks.find((t) => t.id === ctx.params.id);
      if (!target) {
        throw notFound('Task not found');
      }
      assertProjectMember(draft, target.projectId, ctx.user.id);
      const sub = target.subtasks.find((s) => s.id === ctx.params.subId);
      if (!sub) {
        throw notFound('Subtask not found');
      }
      if (ctx.body.title !== undefined) {
        sub.title = requireString(ctx.body.title, 'title', { min: 1, max: 140 });
      }
      if (typeof ctx.body.done === 'boolean') {
        sub.done = ctx.body.done;
      }
      target.updatedAt = nowIso();
      return hydrateTask(target, draft);
    });

    events?.publish(task.projectId, 'task.updated', { task });
    sendJson(ctx.res, 200, { task });
  });

  router.delete('/api/tasks/:id/subtasks/:subId', requireAuth, async (ctx) => {
    const task = await store.transaction((draft) => {
      const target = draft.tasks.find((t) => t.id === ctx.params.id);
      if (!target) {
        throw notFound('Task not found');
      }
      assertProjectMember(draft, target.projectId, ctx.user.id);
      const idx = target.subtasks.findIndex((s) => s.id === ctx.params.subId);
      if (idx === -1) {
        throw notFound('Subtask not found');
      }
      target.subtasks.splice(idx, 1);
      target.updatedAt = nowIso();
      return hydrateTask(target, draft);
    });

    events?.publish(task.projectId, 'task.updated', { task });
    sendJson(ctx.res, 200, { task });
  });
}
