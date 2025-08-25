/**
 * Lightweight fetch wrapper for SprintPulse REST API.
 */
async function request(method, path, body) {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = payload?.error?.message ?? `Request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return payload;
}

export const api = {
  me: () => request('GET', '/api/auth/me'),
  login: (body) => request('POST', '/api/auth/login', body),
  register: (body) => request('POST', '/api/auth/register', body),
  logout: () => request('POST', '/api/auth/logout'),

  listProjects: () => request('GET', '/api/projects'),
  createProject: (body) => request('POST', '/api/projects', body),
  updateProject: (id, body) => request('PATCH', `/api/projects/${id}`, body),
  inviteMember: (id, body) => request('POST', `/api/projects/${id}/members`, body),
  removeMember: (id, userId) => request('DELETE', `/api/projects/${id}/members/${userId}`),
  projectActivity: (id) => request('GET', `/api/projects/${id}/activity`),

  listSprints: (projectId) => request('GET', `/api/projects/${projectId}/sprints`),
  createSprint: (projectId, body) => request('POST', `/api/projects/${projectId}/sprints`, body),
  startSprint: (id) => request('POST', `/api/sprints/${id}/start`),
  completeSprint: (id, body) => request('POST', `/api/sprints/${id}/complete`, body),

  listTasks: (projectId, query = '') => request('GET', `/api/projects/${projectId}/tasks${query}`),
  createTask: (projectId, body) => request('POST', `/api/projects/${projectId}/tasks`, body),
  getTask: (id) => request('GET', `/api/tasks/${id}`),
  updateTask: (id, body) => request('PATCH', `/api/tasks/${id}`, body),
  deleteTask: (id) => request('DELETE', `/api/tasks/${id}`),

  addSubtask: (taskId, title) => request('POST', `/api/tasks/${taskId}/subtasks`, { title }),
  updateSubtask: (taskId, subId, body) => request('PATCH', `/api/tasks/${taskId}/subtasks/${subId}`, body),
  deleteSubtask: (taskId, subId) => request('DELETE', `/api/tasks/${taskId}/subtasks/${subId}`),

  addComment: (taskId, body) => request('POST', `/api/tasks/${taskId}/comments`, { body }),
  addTimeLog: (taskId, body) => request('POST', `/api/tasks/${taskId}/timelogs`, body),

  getAnalytics: (projectId) => request('GET', `/api/projects/${projectId}/analytics`)
};
