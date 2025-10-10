import { api } from '../api.js';
import { showToast } from '../components/toast.js';
import { store } from '../state.js';
import { esc, formatDate, initials } from '../utils/dom.js';
import { openNewTaskModal } from './board.js';

export function renderSettingsView(root, ctx) {
  const { project } = ctx;
  const currentMember = project.members.find((m) => m.id === store.user?.id);
  const isAdmin = currentMember?.role === 'admin';

  root.innerHTML = `
    <div style="margin-bottom:18px;">
      <h3 style="margin:0;">Project Settings</h3>
      <p style="margin:4px 0 0;color:var(--text-muted);font-size:13px;">Manage workspace metadata, team access, and recent audit activity.</p>
    </div>

    <div class="chart-grid">
      <section class="card">
        <h4 style="margin:0 0 12px;">General Details</h4>
        <form id="project-settings-form">
          <div class="field">
            <label for="ps-key">Project Key</label>
            <input id="ps-key" class="input" value="${esc(project.key)}" disabled />
          </div>
          <div class="field">
            <label for="ps-name">Project Name</label>
            <input id="ps-name" class="input" value="${esc(project.name)}" ${isAdmin ? '' : 'disabled'} required />
          </div>
          <div class="field">
            <label for="ps-desc">Description</label>
            <textarea id="ps-desc" class="textarea" rows="3" ${isAdmin ? '' : 'disabled'}>${esc(project.description)}</textarea>
          </div>
          ${isAdmin
            ? '<button type="submit" class="btn btn-primary btn-sm">Save Project</button>'
            : '<p style="font-size:12px;color:var(--text-subtle);margin:0;">Only project admins can modify settings.</p>'}
        </form>
      </section>

      <section class="card">
        <h4 style="margin:0 0 12px;">Team Members (${project.members.length})</h4>
        ${isAdmin ? `
          <form id="invite-member-form" style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
            <input id="inv-email" class="input" type="email" placeholder="teammate@sprintpulse.dev" required style="flex:1;min-width:160px;" />
            <select id="inv-role" class="select" style="width:110px;">
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button type="submit" class="btn btn-primary btn-sm">Add</button>
          </form>
        ` : ''}

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${project.members
            .map(
              (m) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--border);">
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="avatar-sm" style="background:${esc(m.avatarColor || '#2563eb')};width:28px;height:28px;">${esc(initials(m.name))}</span>
                <div>
                  <div style="font-weight:600;font-size:13px;">${esc(m.name)}</div>
                  <div style="font-size:11px;color:var(--text-muted);">${esc(m.email)}</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="pill ${m.role === 'admin' ? 'pill-accent' : ''}">${esc(m.role)}</span>
                ${isAdmin && m.id !== store.user?.id
                  ? `<button type="button" class="btn btn-sm btn-danger remove-member-btn" data-user-id="${esc(m.id)}">Remove</button>`
                  : ''}
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    </div>

    <section class="card">
      <h4 style="margin:0 0 10px;">Recent Project Activity</h4>
      <div id="project-activity-list" style="color:var(--text-muted);font-size:13px;">Loading activity...</div>
    </section>
  `;

  document.getElementById('topbar-new-task')?.addEventListener('click', () => openNewTaskModal(ctx, 'todo'));

  root.querySelector('#project-settings-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.updateProject(project.id, {
        name: root.querySelector('#ps-name').value.trim(),
        description: root.querySelector('#ps-desc').value.trim()
      });
      await ctx.refresh();
      showToast('Project updated', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  root.querySelector('#invite-member-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.inviteMember(project.id, {
        email: root.querySelector('#inv-email').value.trim(),
        role: root.querySelector('#inv-role').value
      });
      await ctx.refresh();
      showToast('Member added', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  root.querySelectorAll('.remove-member-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.removeMember(project.id, btn.dataset.userId);
        await ctx.refresh();
        showToast('Member removed', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  api.projectActivity(project.id).then(({ activities }) => {
    const list = root.querySelector('#project-activity-list');
    if (!list) return;
    list.innerHTML = activities.length
      ? activities
          .slice(0, 15)
          .map((a) => `<div style="padding:5px 0;border-bottom:1px solid var(--border);">${esc(a.summary)} <span style="color:var(--text-subtle);font-size:11px;">(${esc(formatDate(a.createdAt))})</span></div>`)
          .join('')
      : '<p style="margin:0;">No activity recorded yet.</p>';
  }).catch(() => {});
}
