import { api } from '../api.js';
import { openTaskModal } from '../components/taskModal.js';
import { showToast } from '../components/toast.js';
import { store } from '../state.js';
import { esc } from '../utils/dom.js';
import { openNewTaskModal } from './board.js';

const SPRINT_BADGE = {
  active: 'pill-success',
  planned: 'pill-accent',
  completed: ''
};

function renderTaskRow(task, sprints, ctx) {
  const sprintOpts = [
    `<option value="" ${task.sprintId === null ? 'selected' : ''}>Backlog</option>`,
    ...sprints.map(
      (s) => `<option value="${esc(s.id)}" ${task.sprintId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`
    )
  ].join('');

  return `
    <tr>
      <td><span class="task-code">${esc(task.code)}</span></td>
      <td>
        <button type="button" class="btn btn-sm open-sprint-task" data-task-id="${esc(task.id)}" style="border:none;background:none;padding:0;text-align:left;font-weight:600;">
          ${esc(task.title)}
        </button>
      </td>
      <td><span class="pill">${esc(task.status.replace('_', ' '))}</span></td>
      <td>${esc(task.priority)}</td>
      <td>${esc(task.storyPoints)} pts</td>
      <td>
        <select class="select move-task-sprint" data-task-id="${esc(task.id)}" style="padding:4px 8px;font-size:12px;">
          ${sprintOpts}
        </select>
      </td>
    </tr>
  `;
}

export function renderSprintsView(root, ctx) {
  const sprints = store.sprints;
  const backlogTasks = store.tasks.filter((t) => !t.sprintId);

  root.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;gap:12px;flex-wrap:wrap;">
      <div>
        <h3 style="margin:0;">Backlog &amp; Sprint Planning</h3>
        <p style="margin:4px 0 0;color:var(--text-muted);font-size:13px;">Plan iterations, balance story points, and activate sprints.</p>
      </div>
      <button id="toggle-new-sprint" class="btn btn-primary btn-sm" type="button">+ New Sprint</button>
    </div>

    <form id="new-sprint-form" class="card" style="display:none;margin-bottom:18px;">
      <h4 style="margin:0 0 12px;">Create Sprint</h4>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;">
        <div class="field">
          <label for="sp-name">Sprint Name</label>
          <input id="sp-name" class="input" required placeholder="Sprint 4 — Search & Exports" />
        </div>
        <div class="field">
          <label for="sp-start">Start Date</label>
          <input id="sp-start" class="input" type="date" />
        </div>
        <div class="field">
          <label for="sp-end">End Date</label>
          <input id="sp-end" class="input" type="date" />
        </div>
      </div>
      <div class="field">
        <label for="sp-goal">Sprint Goal</label>
        <input id="sp-goal" class="input" placeholder="What does done look like?" />
      </div>
      <button type="submit" class="btn btn-primary btn-sm">Create Sprint</button>
    </form>

    <div style="display:flex;flex-direction:column;gap:16px;">
      ${sprints
        .slice()
        .reverse()
        .map((sprint) => {
          const sprintTasks = store.tasks.filter((t) => t.sprintId === sprint.id);
          return `
            <section class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <h4 style="margin:0;">${esc(sprint.name)}</h4>
                    <span class="pill ${SPRINT_BADGE[sprint.status] || ''}">${esc(sprint.status)}</span>
                    <span style="font-size:12px;color:var(--text-muted);">
                      ${sprint.metrics?.completedPoints ?? 0}/${sprint.metrics?.totalPoints ?? 0} pts
                    </span>
                  </div>
                  ${sprint.goal ? `<p style="margin:4px 0 0;font-size:12px;color:var(--text-muted);">${esc(sprint.goal)}</p>` : ''}
                </div>
                <div style="display:flex;gap:8px;">
                  ${sprint.status === 'planned' ? `<button type="button" class="btn btn-primary btn-sm start-sprint-btn" data-sprint-id="${esc(sprint.id)}">Start Sprint</button>` : ''}
                  ${sprint.status === 'active' ? `<button type="button" class="btn btn-sm complete-sprint-btn" data-sprint-id="${esc(sprint.id)}">Complete Sprint</button>` : ''}
                </div>
              </div>
              <table class="table">
                <thead>
                  <tr><th>Code</th><th>Title</th><th>Status</th><th>Priority</th><th>Points</th><th>Iteration</th></tr>
                </thead>
                <tbody>
                  ${sprintTasks.map((t) => renderTaskRow(t, sprints, ctx)).join('') || '<tr><td colspan="6" style="color:var(--text-subtle);">No tasks assigned to this sprint.</td></tr>'}
                </tbody>
              </table>
            </section>
          `;
        })
        .join('')}

      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h4 style="margin:0;">Product Backlog <span class="pill">${backlogTasks.length}</span></h4>
          <button id="backlog-add-task" class="btn btn-sm" type="button">+ Add Backlog Task</button>
        </div>
        <table class="table">
          <thead>
            <tr><th>Code</th><th>Title</th><th>Status</th><th>Priority</th><th>Points</th><th>Iteration</th></tr>
          </thead>
          <tbody>
            ${backlogTasks.map((t) => renderTaskRow(t, sprints, ctx)).join('') || '<tr><td colspan="6" style="color:var(--text-subtle);">Backlog is empty.</td></tr>'}
          </tbody>
        </table>
      </section>
    </div>
  `;

  document.getElementById('topbar-new-task')?.addEventListener('click', () => openNewTaskModal(ctx, 'todo'));
  root.querySelector('#backlog-add-task')?.addEventListener('click', () => openNewTaskModal(ctx, 'backlog'));

  const form = root.querySelector('#new-sprint-form');
  root.querySelector('#toggle-new-sprint')?.addEventListener('click', () => {
    form.style.display = form.style.display === 'none' ? 'block' : 'none';
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.createSprint(ctx.project.id, {
        name: root.querySelector('#sp-name').value.trim(),
        goal: root.querySelector('#sp-goal').value.trim(),
        startDate: root.querySelector('#sp-start').value,
        endDate: root.querySelector('#sp-end').value
      });
      await ctx.refresh();
      showToast('Sprint created', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  root.querySelectorAll('.start-sprint-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.startSprint(btn.dataset.sprintId);
        await ctx.refresh();
        showToast('Sprint started', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  root.querySelectorAll('.complete-sprint-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.completeSprint(btn.dataset.sprintId, { moveIncompleteToBacklog: true });
        await ctx.refresh();
        showToast('Sprint completed', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  root.querySelectorAll('.move-task-sprint').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await api.updateTask(sel.dataset.taskId, { sprintId: sel.value || null });
        await ctx.refresh();
        showToast('Task moved', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  root.querySelectorAll('.open-sprint-task').forEach((btn) => {
    btn.addEventListener('click', () => openTaskModal(btn.dataset.taskId, ctx));
  });
}
