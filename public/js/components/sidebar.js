import { esc, initials } from '../utils/dom.js';

const NAV_ITEMS = [
  { id: 'board', label: 'Kanban Board' },
  { id: 'sprints', label: 'Backlog & Sprints' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'settings', label: 'Project Settings' }
];

/**
 * Render sidebar markup including project selector, navigation, and user profile.
 * @param {import('../state.js').store} state
 * @param {object | null} activeProject
 */
export function renderSidebar(state, activeProject) {
  const projectOptions = state.projects
    .map(
      (p) =>
        `<option value="${esc(p.id)}" ${p.id === activeProject?.id ? 'selected' : ''}>${esc(p.key)} — ${esc(p.name)}</option>`
    )
    .join('');

  return `
    <aside class="sidebar">
      <div class="brand">
        <span class="brand-mark">SP</span>
        <span>SprintPulse</span>
      </div>

      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <span style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-subtle);letter-spacing:0.06em;">Workspace</span>
          <button id="new-project-btn" class="btn btn-sm" type="button" title="New Project">+ New</button>
        </div>
        <select id="project-select" class="select">
          ${projectOptions || '<option value="">No projects yet</option>'}
        </select>
      </div>

      <nav class="nav-list" aria-label="Primary">
        ${NAV_ITEMS.map(
          (item) => `
          <button
            type="button"
            class="nav-btn ${state.view === item.id ? 'active' : ''}"
            data-view="${item.id}"
          >
            <span>${esc(item.label)}</span>
          </button>
        `
        ).join('')}
      </nav>

      <div class="sidebar-footer">
        <div style="display:flex;align-items:center;gap:10px;">
          <span
            class="avatar"
            style="background:${esc(state.user?.avatarColor || '#2563eb')};width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:12px;font-weight:700;"
          >${esc(initials(state.user?.name || 'U'))}</span>
          <div style="min-width:0;">
            <div style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(state.user?.name)}</div>
            <div style="font-size:11px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(state.user?.title || 'Member')}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="theme-toggle-btn" class="btn btn-sm" style="flex:1;" type="button">
            ${state.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
          <button id="logout-btn" class="btn btn-sm" type="button">Sign Out</button>
        </div>
      </div>
    </aside>
  `;
}
