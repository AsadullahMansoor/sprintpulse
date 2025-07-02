import { forbidden, notFound } from '../utils/errors.js';

/**
 * Look up a project and verify that the requesting user is a member.
 * @param {ReturnType<import('../db/store.js').createEmptyState>} state
 * @param {string} projectId
 * @param {string} userId
 * @param {{ requireAdmin?: boolean }} [opts]
 */
export function assertProjectMember(state, projectId, userId, opts = {}) {
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) {
    throw notFound('Project not found');
  }
  const membership = project.members.find((m) => m.userId === userId);
  if (!membership) {
    throw forbidden('You do not have access to this project');
  }
  if (opts.requireAdmin && membership.role !== 'admin') {
    throw forbidden('Project admin role required for this action');
  }
  return { project, membership };
}
