import { api } from '../api.js';
import { showToast } from '../components/toast.js';
import { store } from '../state.js';
import { esc, formatDuration, initials } from '../utils/dom.js';

const COLUMNS = [
  { id: 'backlog', label: 'Backlog' },
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'review', label: 'In Review' },
  { id: 'done', label: 'Done' }
];

const PRIORITY_CLASS = {
  urgent: 'pill-danger',
  high: 'pill-warning',
  medium: 'pill-accent',
  low: ''
};

export function openNewTaskModal(ctx, defaultStatus = 'todo') {
  const modalRoot = document.getElementById('modal-root');
  const activeSprint = store.sprints.find((s) => s.status === 'active');

  const sprintOptions = [
    '<option value="">Backlog (No Sprint)</option>',
    ...store.sprints.map(
      (s) =>
        `<option value="${esc(s.id)}" ${s.id === activeSprint?.id ? 'selected' : ''}>${esc(s.name)} (${esc(s.status)})</option>`
    )
  ].join('');

  const memberOptions = [
    '<option value="">Unassigned</option>',
    ...ctx.project.members.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`)
  ].join('');

  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="new-task-bg">
      <div class="modal-card" style="max-width:520px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;">New Task (${esc(ctx.project.key)})</h3>
          <button type="button" class="btn btn-sm" id="close-new-task">Close</button>
        </div>
        <form id="new-task-form">
          <div class="field">
            <label for="nt-title">Title</label>
            <input id="nt-title" class="input" required placeholder="Implement OAuth callback handler" />
          </div>
          <div class="field">
            <label for="nt-desc">Description</label>
            <textarea id="nt-desc" class="textarea" rows="3" placeholder="Acceptance criteria and notes..."></textarea>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="field">
              <label for="nt-status">Status</label>
              <select id="nt-status" class="select">
                ${COLUMNS.map((c) => `<option value="${c.id}" ${c.id === defaultStatus ? 'selected' : ''}>${c.label}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="nt-priority">Priority</label>
              <select id="nt-priority" class="select">
                <option value="low">Low</option>
                <option value="medium" selected>Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div class="field">
              <label for="nt-assignee">Assignee</label>
              <select id="nt-assignee" class="select">${memberOptions}</select>
            </div>
            <div class="field">
              <label for="nt-points">Story Points</label>
              <input id="nt-points" class="input" type="number" min="0" max="100" value="3" />
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="field">
              <label for="nt-sprint">Sprint</label>
              <select id="nt-sprint" class="select">${sprintOptions}</select>
            </div>
            <div class="field">
              <label for="nt-labels">Labels (comma separated)</label>
              <input id="nt-labels" class="input" placeholder="backend, api" />
            </div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Create Task</button>
        </form>
      </div>
    </div>
  `;

  const close = () => {
    modalRoot.innerHTML = '';
  };

  modalRoot.querySelector('#close-new-task')?.addEventListener('click', close);
  modalRoot.querySelector('#new-task-bg')?.addEventListener('click', (e) => {
    if (e.target.id === 'new-task-bg') close();
  });

  modalRoot.querySelector('#new-task-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const labelsRaw = modalRoot.querySelector('#nt-labels').value;
    const labels = labelsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await api.createTask(ctx.project.id, {
        title: modalRoot.querySelector('#nt-title').value.trim(),
        description: modalRoot.querySelector('#nt-desc').value.trim(),
        status: modalRoot.querySelector('#nt-status').value,
        priority: modalRoot.querySelector('#nt-priority').value,
        assigneeId: modalRoot.querySelector('#nt-assignee').value || null,
        storyPoints: Number(modalRoot.querySelector('#nt-points').value || 0),
        sprintId: modalRoot.querySelector('#nt-sprint').value || null,
        labels
      });
      close();
      await ctx.refresh();
      showToast('Task created', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function renderTaskCard(task) {
  const doneSub = (task.subtasks || []).filter((s) => s.done).length;
  const totalSub = (task.subtasks || []).length;

  return `
    <article class="task-card" draggable="true" data-task-id="${esc(task.id)}">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
        <span class="task-code">${esc(task.code)}</span>
        <span class="pill ${PRIORITY_CLASS[task.priority] || ''}">${esc(task.priority)}</span>
      </div>
      <div class="task-title">${esc(task.title)}</div>
      ${task.labels?.length ? `
        <div style="display:flex;flex-wrap:wrap;gap:4px;">
          ${task.labels.map((l) => `<span class="pill">${esc(l)}</span>`).join('')}
        </div>
      ` : ''}
      <div class="task-meta">
        <div style="display:flex;align-items:center;gap:8px;">
          <span>${esc(task.storyPoints)} pts</span>
          ${totalSub > 0 ? `<span>${doneSub}/${totalSub} sub</span>` : ''}
          ${task.loggedSeconds > 0 ? `<span>${esc(formatDuration(task.loggedSeconds))}</span>` : ''}
        </div>
        ${task.assignee ? `
          <span
            class="avatar-sm"
            title="${esc(task.assignee.name)}"
            style="background:${esc(task.assignee.avatarColor)};"
          >${esc(initials(task.assignee.name))}</span>
        ` : '<span style="color:var(--text-subtle);">Unassigned</span>'}
      </div>
    </article>
  `;
}

export function renderBoardView(root, ctx) {
  const activeSprint = store.sprints.find((s) => s.status === 'active');

  const visibleTasks = store.tasks.filter((t) => {
    if (store.filters.sprintId === 'active' && activeSprint && t.sprintId !== activeSprint.id) {
      return false;
    }
    return true;
  });

  root.innerHTML = `
    <div class="toolbar">
      <span style="color:var(--text-muted);font-size:13px;">
        Showing <strong>${visibleTasks.length}</strong> tasks
        ${activeSprint ? `in <strong>${esc(activeSprint.name)}</strong>` : 'across workspace'}
      </span>
    </div>

    <div class="kanban-grid">
      ${COLUMNS.map((col) => {
        const colTasks = visibleTasks.filter((t) => t.status === col.id);
        return `
          <section class="kanban-col" data-status="${col.id}">
            <div class="kanban-col-head">
              <span>${col.label} <span class="pill" style="margin-left:4px;">${colTasks.length}</span></span>
              <button class="btn btn-sm col-add-btn" data-add-status="${col.id}" type="button" title="Add task">+</button>
            </div>
            <div class="kanban-col-body">
              ${colTasks.map(renderTaskCard).join('') || '<div style="color:var(--text-subtle);font-size:12px;padding:8px;">No tasks</div>'}
            </div>
          </section>
        `;
      }).join('')}
    </div>
  `;

  document.getElementById('topbar-new-task')?.addEventListener('click', () => openNewTaskModal(ctx, 'todo'));
  root.querySelectorAll('.col-add-btn').forEach((btn) => {
    btn.addEventListener('click', () => openNewTaskModal(ctx, btn.dataset.addStatus));
  });

  wireDragAndDrop(root, ctx);
}

function wireDragAndDrop(root, ctx) {
  let draggedTaskId = null;

  root.querySelectorAll('.task-card').forEach((card) => {
    card.addEventListener('dragstart', (e) => {
      draggedTaskId = card.dataset.taskId;
      card.classList.add('dragging');
      e.dataTransfer?.setData('text/plain', draggedTaskId);
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      root.querySelectorAll('.kanban-col').forEach((c) => c.classList.remove('drag-over'));
    });
  });

  root.querySelectorAll('.kanban-col').forEach((col) => {
    col.addEventListener('dragover', (e) => {
      e.preventDefault();
      col.classList.add('drag-over');
    });
    col.addEventListener('dragleave', () => {
      col.classList.remove('drag-over');
    });
    col.addEventListener('drop', async (e) => {
      e.preventDefault();
      col.classList.remove('drag-over');
      const taskId = draggedTaskId || e.dataTransfer?.getData('text/plain');
      const targetStatus = col.dataset.status;
      if (!taskId || !targetStatus) return;

      const task = store.tasks.find((t) => t.id === taskId);
      if (!task || task.status === targetStatus) return;

      const prevStatus = task.status;
      task.status = targetStatus;
      ctx.render();

      try {
        await api.updateTask(taskId, { status: targetStatus });
        await ctx.refresh();
        showToast(`Moved ${task.code} to ${targetStatus.replace('_', ' ')}`, 'success');
      } catch (err) {
        task.status = prevStatus;
        ctx.render();
        showToast(err.message, 'error');
      }
    });
  });
}
