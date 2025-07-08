import { sanitizeUser } from '../auth/session.js';

export const TASK_STATUSES = ['backlog', 'todo', 'in_progress', 'review', 'done'];
export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

/**
 * Hydrate a task with assignee profile, comment count, and total logged seconds.
 * @param {object} task
 * @param {ReturnType<import('../db/store.js').createEmptyState>} state
 */
export function hydrateTask(task, state) {
  const assignee = task.assigneeId
    ? state.users.find((u) => u.id === task.assigneeId)
    : null;
  const commentCount = state.comments.filter((c) => c.taskId === task.id).length;
  const loggedSeconds = state.timeLogs
    .filter((l) => l.taskId === task.id)
    .reduce((sum, l) => sum + (l.durationSeconds || 0), 0);

  return {
    ...task,
    assignee: assignee ? sanitizeUser(assignee) : null,
    commentCount,
    loggedSeconds
  };
}

/**
 * Filter project tasks using query string criteria.
 * @param {object[]} tasks
 * @param {URLSearchParams} query
 */
export function filterTasks(tasks, query) {
  const status = query.get('status');
  const priority = query.get('priority');
  const assigneeId = query.get('assigneeId');
  const sprintId = query.get('sprintId');
  const label = query.get('label');
  const q = query.get('q')?.trim().toLowerCase();

  return tasks.filter((t) => {
    if (status && t.status !== status) return false;
    if (priority && t.priority !== priority) return false;
    if (assigneeId === 'unassigned' && t.assigneeId !== null) return false;
    if (assigneeId && assigneeId !== 'unassigned' && t.assigneeId !== assigneeId) return false;
    if (sprintId === 'backlog' && t.sprintId !== null) return false;
    if (sprintId && sprintId !== 'backlog' && t.sprintId !== sprintId) return false;
    if (label && !t.labels.includes(label)) return false;
    if (q) {
      const hay = `${t.code} ${t.title} ${t.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
