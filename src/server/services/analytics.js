import { sanitizeUser } from '../auth/session.js';
import { TASK_PRIORITIES, TASK_STATUSES } from './tasks.js';

/**
 * Compute sprint burndown series from sprint start/end dates and task completion timestamps.
 * @param {object} sprint
 * @param {object[]} tasks
 */
export function buildBurndownSeries(sprint, tasks) {
  if (!sprint) {
    return [];
  }
  const sprintTasks = tasks.filter((t) => t.sprintId === sprint.id);
  const totalPoints = sprintTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);

  const start = new Date(sprint.startDate ?? sprint.startedAt ?? sprint.createdAt);
  const end = new Date(sprint.endDate ?? new Date(start.getTime() + 14 * 86_400_000));
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000));
  const steps = Math.min(totalDays, 14);

  const series = [];
  for (let i = 0; i <= steps; i++) {
    const dayDate = new Date(start.getTime() + Math.round((i * totalDays) / steps) * 86_400_000);
    const dayIso = dayDate.toISOString().slice(0, 10);
    const completedByDay = sprintTasks
      .filter((t) => t.status === 'done' && t.completedAt && t.completedAt.slice(0, 10) <= dayIso)
      .reduce((sum, t) => sum + (t.storyPoints || 0), 0);

    const idealRemaining = Math.max(0, Number((totalPoints * (1 - i / steps)).toFixed(1)));
    const actualRemaining = Math.max(0, totalPoints - completedByDay);

    series.push({
      date: dayIso,
      label: dayIso.slice(5),
      ideal: idealRemaining,
      actual: actualRemaining
    });
  }
  return series;
}

/**
 * Compute full project analytics: status breakdown, priority mix, workload, velocity, and burndown.
 * @param {ReturnType<import('../db/store.js').createEmptyState>} state
 * @param {object} project
 */
export function computeProjectAnalytics(state, project) {
  const tasks = state.tasks.filter((t) => t.projectId === project.id);
  const sprints = state.sprints
    .filter((s) => s.projectId === project.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const timeLogs = state.timeLogs.filter((l) => l.projectId === project.id);

  const byStatus = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]));
  const byPriority = Object.fromEntries(TASK_PRIORITIES.map((p) => [p, 0]));

  for (const task of tasks) {
    if (byStatus[task.status] !== undefined) byStatus[task.status] += 1;
    if (byPriority[task.priority] !== undefined) byPriority[task.priority] += 1;
  }

  const workload = project.members.map((member) => {
    const user = state.users.find((u) => u.id === member.userId);
    const assigned = tasks.filter((t) => t.assigneeId === member.userId);
    const completed = assigned.filter((t) => t.status === 'done');
    const loggedSeconds = timeLogs
      .filter((l) => l.userId === member.userId)
      .reduce((sum, l) => sum + (l.durationSeconds || 0), 0);

    return {
      user: user ? sanitizeUser(user) : { id: member.userId, name: 'Member' },
      assignedCount: assigned.length,
      completedCount: completed.length,
      storyPoints: assigned.reduce((sum, t) => sum + (t.storyPoints || 0), 0),
      loggedHours: Number((loggedSeconds / 3600).toFixed(2))
    };
  });

  const velocity = sprints.map((sprint) => {
    const sprintTasks = tasks.filter((t) => t.sprintId === sprint.id);
    const committedPoints = sprintTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
    const completedPoints = sprintTasks
      .filter((t) => t.status === 'done')
      .reduce((sum, t) => sum + (t.storyPoints || 0), 0);
    return {
      sprintId: sprint.id,
      name: sprint.name,
      status: sprint.status,
      committedPoints,
      completedPoints
    };
  });

  const focusSprint =
    sprints.find((s) => s.status === 'active') ??
    sprints[sprints.length - 1] ??
    null;

  const totalLoggedSeconds = timeLogs.reduce((sum, l) => sum + (l.durationSeconds || 0), 0);

  return {
    summary: {
      totalTasks: tasks.length,
      completedTasks: byStatus.done,
      totalPoints: tasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0),
      completedPoints: tasks
        .filter((t) => t.status === 'done')
        .reduce((sum, t) => sum + (t.storyPoints || 0), 0),
      totalLoggedHours: Number((totalLoggedSeconds / 3600).toFixed(2))
    },
    byStatus,
    byPriority,
    workload,
    velocity,
    burndown: {
      sprintName: focusSprint?.name ?? null,
      series: buildBurndownSeries(focusSprint, tasks)
    }
  };
}
