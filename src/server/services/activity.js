import { createId, nowIso } from '../utils/id.js';

/**
 * Append an immutable activity audit record to the transaction draft.
 * @param {ReturnType<import('../db/store.js').createEmptyState>} draft
 * @param {{ projectId: string, taskId?: string, actorId: string, action: string, summary: string, meta?: object }} event
 */
export function recordActivity(draft, event) {
  draft.activities.push({
    id: createId('act'),
    projectId: event.projectId,
    taskId: event.taskId ?? null,
    actorId: event.actorId,
    action: event.action,
    summary: event.summary,
    meta: event.meta ?? {},
    createdAt: nowIso()
  });
}
