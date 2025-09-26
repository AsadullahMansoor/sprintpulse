import { api } from '../api.js';
import { store } from '../state.js';
import { esc, formatDate, formatDuration, initials } from '../utils/dom.js';
import { showToast } from './toast.js';

const STATUS_LABELS = [
  ['backlog', 'Backlog'],
  ['todo', 'To Do'],
  ['in_progress', 'In Progress'],
  ['review', 'In Review'],
  ['done', 'Done']
];

/**
 * Open the rich task detail modal with field editing, subtasks, comments, and activity history.
 * @param {string} taskId
 * @param {object} ctx
 */
export async function openTaskModal(taskId, ctx) {
  const modalRoot = document.getElementById('modal-root');

  async function loadAndDraw() {
    const data = await api.getTask(taskId);
    const { task, comments, timeLogs, activities } = data;

    const memberOptions = [
      '<option value="">Unassigned</option>',
      ...ctx.project.members.map(
        (m) => `<option value="${esc(m.id)}" ${m.id === task.assigneeId ? 'selected' : ''}>${esc(m.name)}</option>`
      )
    ].join('');

    const sprintOptions = [
      '<option value="">Backlog</option>',
      ...store.sprints.map(
        (s) => `<option value="${esc(s.id)}" ${s.id === task.sprintId ? 'selected' : ''}>${esc(s.name)}</option>`
      )
    ].join('');

    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="task-modal-bg">
        <div class="modal-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="pill pill-accent">${esc(task.code)}</span>
              <span style="font-size:12px;color:var(--text-muted);">Logged: <strong>${esc(formatDuration(task.loggedSeconds))}</strong></span>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-danger btn-sm" id="delete-task-btn">Delete</button>
              <button type="button" class="btn btn-sm" id="close-task-modal">Close</button>
            </div>
          </div>

          <form id="edit-task-form" style="margin-bottom:18px;">
            <div class="field">
              <label for="et-title">Title</label>
              <input id="et-title" class="input" value="${esc(task.title)}" required />
            </div>
            <div class="field">
              <label for="et-desc">Description</label>
              <textarea id="et-desc" class="textarea" rows="3">${esc(task.description)}</textarea>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;">
              <div class="field">
                <label for="et-status">Status</label>
                <select id="et-status" class="select">
                  ${STATUS_LABELS.map(([id, lbl]) => `<option value="${id}" ${task.status === id ? 'selected' : ''}>${lbl}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="et-priority">Priority</label>
                <select id="et-priority" class="select">
                  ${['low', 'medium', 'high', 'urgent'].map((p) => `<option value="${p}" ${task.priority === p ? 'selected' : ''}>${p}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="et-assignee">Assignee</label>
                <select id="et-assignee" class="select">${memberOptions}</select>
              </div>
              <div class="field">
                <label for="et-sprint">Sprint</label>
                <select id="et-sprint" class="select">${sprintOptions}</select>
              </div>
              <div class="field">
                <label for="et-points">Points</label>
                <input id="et-points" class="input" type="number" min="0" max="100" value="${esc(task.storyPoints)}" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Save Changes</button>
          </form>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
            <section class="card" style="padding:14px;">
              <h4 style="margin:0 0 10px;">Checklist (${(task.subtasks || []).filter((s) => s.done).length}/${(task.subtasks || []).length})</h4>
              <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;">
                ${(task.subtasks || []).map((sub) => `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;">
                      <input type="checkbox" class="subtask-toggle" data-sub-id="${esc(sub.id)}" ${sub.done ? 'checked' : ''} />
                      <span style="${sub.done ? 'text-decoration:line-through;color:var(--text-subtle);' : ''}">${esc(sub.title)}</span>
                    </label>
                    <button type="button" class="btn btn-sm subtask-del" data-sub-id="${esc(sub.id)}" style="padding:2px 6px;">×</button>
                  </div>
                `).join('') || '<p style="margin:0;color:var(--text-subtle);font-size:12px;">No checklist items.</p>'}
              </div>
              <form id="subtask-form" style="display:flex;gap:6px;">
                <input id="subtask-input" class="input" placeholder="Add checklist item..." required />
                <button type="submit" class="btn btn-sm">Add</button>
              </form>
            </section>

            <section class="card" style="padding:14px;" id="timelog-panel">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <h4 style="margin:0;">Time Tracking</h4>
                <button type="button" class="btn btn-sm" id="timer-toggle-btn"></button>
              </div>
              <form id="timelog-form" style="display:flex;gap:6px;margin-bottom:10px;">
                <input id="tl-minutes" class="input" type="number" min="1" max="1440" placeholder="Mins" style="width:76px;" required />
                <input id="tl-note" class="input" placeholder="Work note..." />
                <button type="submit" class="btn btn-sm">Log</button>
              </form>
              <div style="display:flex;flex-direction:column;gap:6px;max-height:110px;overflow-y:auto;">
                ${timeLogs.map((l) => `
                  <div style="font-size:12px;border-bottom:1px solid var(--border);padding-bottom:4px;">
                    <strong>${esc(formatDuration(l.durationSeconds))}</strong> by ${esc(l.userName)}
                    ${l.note ? `<div style="color:var(--text-muted);">${esc(l.note)}</div>` : ''}
                  </div>
                `).join('') || '<p style="margin:0;color:var(--text-subtle);font-size:12px;">No time logged yet.</p>'}
              </div>
            </section>
          </div>

          <section style="margin-top:16px;">
            <h4 style="margin:0 0 10px;">Comments (${comments.length})</h4>
            <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;max-height:180px;overflow-y:auto;">
              ${comments.map((c) => `
                <div style="background:var(--bg);border:1px solid var(--border);border-radius:var(--radius-sm);padding:10px;">
                  <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                    <span class="avatar-sm" style="background:${esc(c.authorColor)};">${esc(initials(c.authorName))}</span>
                    <strong style="font-size:12px;">${esc(c.authorName)}</strong>
                    <span style="font-size:11px;color:var(--text-subtle);">${esc(formatDate(c.createdAt))}</span>
                  </div>
                  <div style="font-size:13px;">${esc(c.body)}</div>
                </div>
              `).join('') || '<p style="margin:0;color:var(--text-subtle);font-size:12px;">No comments yet.</p>'}
            </div>
            <form id="comment-form" style="display:flex;gap:8px;">
              <input id="comment-input" class="input" placeholder="Write a comment..." required />
              <button type="submit" class="btn btn-primary btn-sm">Post</button>
            </form>
          </section>

          <section style="margin-top:16px;">
            <h4 style="margin:0 0 8px;font-size:12px;color:var(--text-muted);">Activity History</h4>
            <div style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--text-subtle);">
              ${activities.slice(0, 6).map((a) => `<div>• ${esc(a.summary)} (${esc(formatDate(a.createdAt))})</div>`).join('')}
            </div>
          </section>
        </div>
      </div>
    `;

    const close = () => {
      modalRoot.innerHTML = '';
    };

    modalRoot.querySelector('#close-task-modal')?.addEventListener('click', close);
    modalRoot.querySelector('#task-modal-bg')?.addEventListener('click', (e) => {
      if (e.target.id === 'task-modal-bg') close();
    });

    modalRoot.querySelector('#delete-task-btn')?.addEventListener('click', async () => {
      try {
        await api.deleteTask(taskId);
        close();
        await ctx.refresh();
        showToast(`Deleted ${task.code}`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    modalRoot.querySelector('#edit-task-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.updateTask(taskId, {
          title: modalRoot.querySelector('#et-title').value.trim(),
          description: modalRoot.querySelector('#et-desc').value.trim(),
          status: modalRoot.querySelector('#et-status').value,
          priority: modalRoot.querySelector('#et-priority').value,
          assigneeId: modalRoot.querySelector('#et-assignee').value || null,
          sprintId: modalRoot.querySelector('#et-sprint').value || null,
          storyPoints: Number(modalRoot.querySelector('#et-points').value || 0)
        });
        await ctx.refresh();
        await loadAndDraw();
        showToast('Task saved', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    modalRoot.querySelector('#subtask-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = modalRoot.querySelector('#subtask-input');
      try {
        await api.addSubtask(taskId, input.value.trim());
        await ctx.refresh();
        await loadAndDraw();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    modalRoot.querySelectorAll('.subtask-toggle').forEach((cb) => {
      cb.addEventListener('change', async () => {
        try {
          await api.updateSubtask(taskId, cb.dataset.subId, { done: cb.checked });
          await ctx.refresh();
          await loadAndDraw();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    modalRoot.querySelectorAll('.subtask-del').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api.deleteSubtask(taskId, btn.dataset.subId);
          await ctx.refresh();
          await loadAndDraw();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    modalRoot.querySelector('#comment-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = modalRoot.querySelector('#comment-input');
      try {
        await api.addComment(taskId, input.value.trim());
        await ctx.refresh();
        await loadAndDraw();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    wireTimeTracker(modalRoot, taskId, ctx, loadAndDraw);
  }

  try {
    await loadAndDraw();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function wireTimeTracker(modalRoot, taskId, ctx, reload) {
  const storageKey = `sp_timer_${taskId}`;
  const btn = modalRoot.querySelector('#timer-toggle-btn');

  function syncLabel() {
    const started = Number(localStorage.getItem(storageKey) || 0);
    if (!btn) return;
    if (started > 0) {
      const elapsedSec = Math.max(1, Math.floor((Date.now() - started) / 1000));
      const m = Math.floor(elapsedSec / 60);
      const s = elapsedSec % 60;
      btn.textContent = `Stop (${m}m ${String(s).padStart(2, '0')}s)`;
      btn.classList.add('btn-danger');
    } else {
      btn.textContent = 'Start Timer';
      btn.classList.remove('btn-danger');
    }
  }

  syncLabel();
  const interval = setInterval(() => {
    if (!document.body.contains(btn)) {
      clearInterval(interval);
      return;
    }
    syncLabel();
  }, 1000);

  btn?.addEventListener('click', async () => {
    const started = Number(localStorage.getItem(storageKey) || 0);
    if (!started) {
      localStorage.setItem(storageKey, String(Date.now()));
      syncLabel();
      return;
    }
    localStorage.removeItem(storageKey);
    const elapsed = Math.max(60, Math.round((Date.now() - started) / 1000));
    try {
      await api.addTimeLog(taskId, {
        durationSeconds: elapsed,
        note: 'Tracked via live timer',
        startedAt: new Date(started).toISOString()
      });
      await ctx.refresh();
      await reload();
      showToast('Timer entry logged', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  modalRoot.querySelector('#timelog-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const mins = Number(modalRoot.querySelector('#tl-minutes').value || 0);
    const note = modalRoot.querySelector('#tl-note').value.trim();
    try {
      await api.addTimeLog(taskId, {
        durationSeconds: Math.max(60, Math.round(mins * 60)),
        note
      });
      await ctx.refresh();
      await reload();
      showToast(`Logged ${mins}m`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
