/**
 * Minimal reactive client state container.
 */
const listeners = new Set();

export const store = {
  user: null,
  projects: [],
  activeProjectId: localStorage.getItem('sp_project') || null,
  sprints: [],
  tasks: [],
  analytics: null,
  view: 'board', // 'board' | 'sprints' | 'analytics' | 'settings'
  theme: localStorage.getItem('sp_theme') || 'dark',
  filters: {
    q: '',
    priority: '',
    assigneeId: '',
    sprintId: 'active'
  },
  liveConnected: false
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setState(patch) {
  Object.assign(store, patch);
  for (const fn of listeners) {
    fn(store);
  }
}

export function getActiveProject() {
  return store.projects.find((p) => p.id === store.activeProjectId) ?? store.projects[0] ?? null;
}
