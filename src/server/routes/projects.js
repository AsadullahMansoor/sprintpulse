import { requireAuth, sanitizeUser } from '../auth/session.js';
import { assertProjectMember } from '../services/access.js';
import { recordActivity } from '../services/activity.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { sendJson } from '../utils/http.js';
import { createId, nowIso } from '../utils/id.js';
import { optionalString, requireEmail, requireEnum, requireString } from '../utils/validate.js';

/**
 * Enrich a project record with hydrated member profiles and aggregate counts.
 * @param {object} project
 * @param {ReturnType<import('../db/store.js').createEmptyState>} state
 */
function hydrateProject(project, state) {
  const members = project.members
    .map((m) => {
      const user = state.users.find((u) => u.id === m.userId);
      return user ? { ...sanitizeUser(user), role: m.role, joinedAt: m.joinedAt } : null;
    })
    .filter(Boolean);

  const projectTasks = state.tasks.filter((t) => t.projectId === project.id);
  const activeSprint = state.sprints.find((s) => s.projectId === project.id && s.status === 'active') ?? null;

  return {
    ...project,
    members,
    stats: {
      taskCount: projectTasks.length,
      doneCount: projectTasks.filter((t) => t.status === 'done').length,
      activeSprintName: activeSprint?.name ?? null
    }
  };
}

/**
 * Register project CRUD and membership routes.
 * @param {import('../router.js').Router} router
 * @param {{ store: import('../db/store.js').JsonStore, events?: { publish: Function } }} deps
 */
export function registerProjectRoutes(router, { store, events }) {
  router.get('/api/projects', requireAuth, async (ctx) => {
    const state = await store.getState();
    const projects = state.projects
      .filter((p) => p.members.some((m) => m.userId === ctx.user.id))
      .map((p) => hydrateProject(p, state));
    sendJson(ctx.res, 200, { projects });
  });

  router.post('/api/projects', requireAuth, async (ctx) => {
    const name = requireString(ctx.body.name, 'name', { min: 2, max: 80 });
    const key = requireString(ctx.body.key, 'key', { min: 2, max: 8 }).toUpperCase();
    if (!/^[A-Z0-9]+$/.test(key)) {
      throw badRequest('Project key must contain only uppercase letters and digits');
    }
    const description = optionalString(ctx.body.description, 'description', 500);

    const project = await store.transaction((draft) => {
      if (draft.projects.some((p) => p.key === key)) {
        throw conflict(`Project key ${key} is already in use`);
      }
      const created = {
        id: createId('prj'),
        key,
        name,
        description,
        nextIssueNumber: 1,
        members: [{ userId: ctx.user.id, role: 'admin', joinedAt: nowIso() }],
        createdAt: nowIso(),
        updatedAt: nowIso()
      };
      draft.projects.push(created);
      recordActivity(draft, {
        projectId: created.id,
        actorId: ctx.user.id,
        action: 'project.created',
        summary: `${ctx.user.name} created project ${created.name}`
      });
      return hydrateProject(created, draft);
    });

    events?.publish(project.id, 'project.updated', { projectId: project.id });
    sendJson(ctx.res, 201, { project });
  });

  router.get('/api/projects/:id', requireAuth, async (ctx) => {
    const state = await store.getState();
    const { project } = assertProjectMember(state, ctx.params.id, ctx.user.id);
    sendJson(ctx.res, 200, { project: hydrateProject(project, state) });
  });

  router.patch('/api/projects/:id', requireAuth, async (ctx) => {
    const name = ctx.body.name !== undefined
      ? requireString(ctx.body.name, 'name', { min: 2, max: 80 })
      : null;
    const description = ctx.body.description !== undefined
      ? optionalString(ctx.body.description, 'description', 500)
      : null;

    const project = await store.transaction((draft) => {
      const { project: target } = assertProjectMember(draft, ctx.params.id, ctx.user.id, { requireAdmin: true });
      if (name !== null) {
        target.name = name;
      }
      if (description !== null) {
        target.description = description;
      }
      target.updatedAt = nowIso();
      return hydrateProject(target, draft);
    });

    events?.publish(project.id, 'project.updated', { projectId: project.id });
    sendJson(ctx.res, 200, { project });
  });

  router.post('/api/projects/:id/members', requireAuth, async (ctx) => {
    const email = requireEmail(ctx.body.email);
    const role = ctx.body.role ? requireEnum(ctx.body.role, 'role', ['admin', 'member']) : 'member';

    const project = await store.transaction((draft) => {
      const { project: target } = assertProjectMember(draft, ctx.params.id, ctx.user.id, { requireAdmin: true });
      const invited = draft.users.find((u) => u.email === email);
      if (!invited) {
        throw notFound('No user found with that email');
      }
      if (target.members.some((m) => m.userId === invited.id)) {
        throw conflict('User is already a member of this project');
      }
      target.members.push({ userId: invited.id, role, joinedAt: nowIso() });
      target.updatedAt = nowIso();
      recordActivity(draft, {
        projectId: target.id,
        actorId: ctx.user.id,
        action: 'member.added',
        summary: `${ctx.user.name} added ${invited.name} (${role})`
      });
      return hydrateProject(target, draft);
    });

    events?.publish(project.id, 'project.updated', { projectId: project.id });
    sendJson(ctx.res, 201, { project });
  });

  router.delete('/api/projects/:id/members/:userId', requireAuth, async (ctx) => {
    const project = await store.transaction((draft) => {
      const { project: target } = assertProjectMember(draft, ctx.params.id, ctx.user.id, { requireAdmin: true });
      const idx = target.members.findIndex((m) => m.userId === ctx.params.userId);
      if (idx === -1) {
        throw notFound('Member not found in project');
      }
      const removing = target.members[idx];
      const adminCount = target.members.filter((m) => m.role === 'admin').length;
      if (removing.role === 'admin' && adminCount <= 1) {
        throw badRequest('Cannot remove the last project admin');
      }
      target.members.splice(idx, 1);
      target.updatedAt = nowIso();
      return hydrateProject(target, draft);
    });

    events?.publish(project.id, 'project.updated', { projectId: project.id });
    sendJson(ctx.res, 200, { project });
  });

  router.get('/api/projects/:id/activity', requireAuth, async (ctx) => {
    const state = await store.getState();
    assertProjectMember(state, ctx.params.id, ctx.user.id);
    const items = state.activities
      .filter((a) => a.projectId === ctx.params.id)
      .slice(-50)
      .reverse();
    sendJson(ctx.res, 200, { activities: items });
  });
}
