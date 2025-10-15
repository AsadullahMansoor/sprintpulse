import { api } from './api.js';
import { renderSidebar } from './components/sidebar.js';
import { showToast } from './components/toast.js';
import { getActiveProject, setState, store } from './state.js';
import { esc } from './utils/dom.js';
import { renderAnalyticsView } from './views/analytics.js';
import { renderAuthView } from './views/auth.js';
import { renderBoardView } from './views/board.js';
import { renderSettingsView } from './views/settings.js';
import { renderSprintsView } from './views/sprints.js';

const appRoot = document.getElementById('app');
let eventSource = null;
let syncTimer = null;

function disconnectEvents() {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
  setState({ liveConnected: false });
}

function connectEvents(projectId) {
  disconnectEvents();
  if (!projectId || !store.user) return;

  const es = new EventSource(`/api/projects/${encodeURIComponent(projectId)}/events`);
  eventSource = es;

  es.addEventListener('connected', () => {
    setState({ liveConnected: true });
    render();
  });

  const scheduleRefresh = () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
      if (store.activeProjectId === projectId) {
        await refreshProjectData(projectId);
        render();
      }
    }, 250);
  };

  for (const evt of [
    'task.created',
    'task.updated',
    'task.deleted',
    'sprint.updated',
    'project.updated',
    'comment.created',
    'timelog.created'
  ]) {
    es.addEventListener(evt, scheduleRefresh);
  }

  es.onerror = () => {
    if (store.liveConnected) {
      setState({ liveConnected: false });
      render();
    }
  };
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('sp_theme', theme);
}

async function loadWorkspace() {
  const { projects } = await api.listProjects();
  const activeId = projects.some((p) => p.id === store.activeProjectId)
    ? store.activeProjectId
    : projects[0]?.id ?? null;

  if (activeId) {
    localStorage.setItem('sp_project', activeId);
  }
  setState({ projects, activeProjectId: activeId });

  if (activeId) {
    await refreshProjectData(activeId);
    connectEvents(activeId);
  } else {
    disconnectEvents();
    setState({ sprints: [], tasks: [], analytics: null });
  }
}

export async function refreshProjectData(projectId = store.activeProjectId) {
  if (!projectId) return;
  const [{ sprints }, { tasks }, { analytics }] = await Promise.all([
    api.listSprints(projectId),
    api.listTasks(projectId),
    api.getAnalytics(projectId)
  ]);
  setState({ sprints, tasks, analytics });
}

function openCreateProjectPrompt() {
  const modalRoot = document.getElementById('modal-root');
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="prj-modal-bg">
      <div class="modal-card" style="max-width:440px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;">Create New Project</h3>
          <button type="button" class="btn btn-sm" id="close-prj-modal">Close</button>
        </div>
        <form id="create-project-form">
          <div class="field">
            <label for="prj-name">Project Name</label>
            <input id="prj-name" class="input" required placeholder="Mobile Checkout Redesign" />
          </div>
          <div class="field">
            <label for="prj-key">Project Key (2-8 chars)</label>
            <input id="prj-key" class="input" required minlength="2" maxlength="8" placeholder="MCR" />
          </div>
          <div class="field">
            <label for="prj-desc">Description</label>
            <textarea id="prj-desc" class="textarea" rows="3" placeholder="Scope and team objectives..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Create Project</button>
        </form>
      </div>
    </div>
  `;

  const close = () => {
    modalRoot.innerHTML = '';
  };

  modalRoot.querySelector('#close-prj-modal')?.addEventListener('click', close);
  modalRoot.querySelector('#prj-modal-bg')?.addEventListener('click', (e) => {
    if (e.target.id === 'prj-modal-bg') close();
  });

  modalRoot.querySelector('#create-project-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = modalRoot.querySelector('#prj-name').value.trim();
    const key = modalRoot.querySelector('#prj-key').value.trim().toUpperCase();
    const description = modalRoot.querySelector('#prj-desc').value.trim();

    try {
      const { project } = await api.createProject({ name, key, description });
      close();
      localStorage.setItem('sp_project', project.id);
      setState({ activeProjectId: project.id, view: 'board' });
      await loadWorkspace();
      render();
      showToast(`Created ${project.key}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

export function render() {
  if (!store.user) {
    renderAuthView(appRoot, async () => {
      const { user } = await api.me();
      setState({ user });
      await loadWorkspace();
      render();
    });
    return;
  }

  const activeProject = getActiveProject();
  const activeSprint = store.sprints.find((s) => s.status === 'active');

  appRoot.innerHTML = `
    <div class="shell">
      ${renderSidebar(store, activeProject)}
      <div class="main-area">
        <header class="topbar">
          <div style="display:flex;align-items:center;gap:12px;min-width:0;">
            <h2 style="margin:0;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${activeProject ? esc(activeProject.name) : 'Welcome to SprintPulse'}
            </h2>
            ${activeSprint ? `<span class="pill pill-accent">${esc(activeSprint.name)}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            ${store.liveConnected ? '<span class="pill pill-success">Live Sync</span>' : ''}
            ${activeProject ? '<button id="topbar-new-task" class="btn btn-primary btn-sm" type="button">+ New Task</button>' : ''}
          </div>
        </header>
        <main id="view-root" class="content"></main>
      </div>
    </div>
  `;

  appRoot.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setState({ view: btn.dataset.view });
      render();
    });
  });

  appRoot.querySelector('#project-select')?.addEventListener('change', async (e) => {
    const projectId = e.target.value;
    if (!projectId) return;
    localStorage.setItem('sp_project', projectId);
    setState({ activeProjectId: projectId });
    await refreshProjectData(projectId);
    connectEvents(projectId);
    render();
  });

  appRoot.querySelector('#new-project-btn')?.addEventListener('click', openCreateProjectPrompt);

  appRoot.querySelector('#theme-toggle-btn')?.addEventListener('click', () => {
    const next = store.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setState({ theme: next });
    render();
  });

  appRoot.querySelector('#logout-btn')?.addEventListener('click', async () => {
    disconnectEvents();
    await api.logout();
    setState({ user: null, projects: [], tasks: [], sprints: [], analytics: null });
    render();
  });

  const viewRoot = appRoot.querySelector('#view-root');
  if (!activeProject) {
    viewRoot.innerHTML = `
      <div class="empty-card">
        <h3>No projects yet</h3>
        <p style="color:var(--text-muted);">Create your first project workspace to start planning sprints and tracking tasks.</p>
        <button id="empty-create-prj" class="btn btn-primary" type="button">Create Project</button>
      </div>
    `;
    viewRoot.querySelector('#empty-create-prj')?.addEventListener('click', openCreateProjectPrompt);
    return;
  }

  const ctx = {
    project: activeProject,
    refresh: async () => {
      await loadWorkspace();
      render();
    },
    render
  };

  if (store.view === 'board') renderBoardView(viewRoot, ctx);
  else if (store.view === 'sprints') renderSprintsView(viewRoot, ctx);
  else if (store.view === 'analytics') renderAnalyticsView(viewRoot, ctx);
  else if (store.view === 'settings') renderSettingsView(viewRoot, ctx);
}

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

  if (e.key === 'Escape') {
    const modalRoot = document.getElementById('modal-root');
    if (modalRoot && modalRoot.innerHTML) {
      modalRoot.innerHTML = '';
    }
    return;
  }

  if (typing || !store.user) return;

  if (e.key === '/') {
    const search = document.getElementById('board-search');
    if (search) {
      e.preventDefault();
      search.focus();
    }
  } else if (e.key === 'n') {
    const newBtn = document.getElementById('topbar-new-task');
    if (newBtn) {
      e.preventDefault();
      newBtn.click();
    }
  }
});

async function bootstrap() {
  applyTheme(store.theme);
  try {
    const { user } = await api.me();
    setState({ user });
    await loadWorkspace();
  } catch {
    setState({ user: null });
  }
  render();
}

bootstrap();
