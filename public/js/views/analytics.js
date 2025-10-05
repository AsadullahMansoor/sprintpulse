import { store } from '../state.js';
import { esc, initials } from '../utils/dom.js';
import { openNewTaskModal } from './board.js';

function renderBurndownSvg(series) {
  if (!series || series.length === 0) {
    return '<p style="color:var(--text-subtle);font-size:13px;">Create or activate a sprint to see burndown trends.</p>';
  }

  const width = 520;
  const height = 220;
  const pad = { top: 18, right: 20, bottom: 32, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxY = Math.max(1, ...series.map((d) => Math.max(d.ideal, d.actual)));
  const xAt = (idx) => pad.left + (idx / Math.max(1, series.length - 1)) * plotW;
  const yAt = (val) => pad.top + plotH - (val / maxY) * plotH;

  const idealPoints = series.map((d, i) => `${xAt(i).toFixed(1)},${yAt(d.ideal).toFixed(1)}`).join(' ');
  const actualPoints = series.map((d, i) => `${xAt(i).toFixed(1)},${yAt(d.actual).toFixed(1)}`).join(' ');

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const y = pad.top + plotH * (1 - ratio);
    const val = Math.round(maxY * ratio);
    return `
      <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="var(--border)" stroke-dasharray="3 3" />
      <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="var(--text-subtle)" font-size="10">${val}</text>
    `;
  }).join('');

  const xLabels = series
    .filter((_, i) => i === 0 || i === series.length - 1 || i % Math.ceil(series.length / 4) === 0)
    .map((d) => {
      const idx = series.indexOf(d);
      return `<text x="${xAt(idx)}" y="${height - 8}" text-anchor="middle" fill="var(--text-subtle)" font-size="10">${esc(d.label)}</text>`;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;display:block;">
      ${gridLines}
      ${xLabels}
      <polyline fill="none" stroke="var(--text-subtle)" stroke-width="2" stroke-dasharray="5 4" points="${idealPoints}" />
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="${actualPoints}" />
      ${series.map((d, i) => `<circle cx="${xAt(i)}" cy="${yAt(d.actual)}" r="3.2" fill="var(--accent)"><title>${esc(d.label)}: ${d.actual} pts remaining</title></circle>`).join('')}
    </svg>
    <div style="display:flex;gap:16px;font-size:12px;color:var(--text-muted);margin-top:6px;">
      <span><span style="display:inline-block;width:12px;height:2px;background:var(--text-subtle);vertical-align:middle;margin-right:5px;"></span>Ideal</span>
      <span><span style="display:inline-block;width:12px;height:2px;background:var(--accent);vertical-align:middle;margin-right:5px;"></span>Actual Remaining</span>
    </div>
  `;
}

function renderVelocitySvg(velocity) {
  if (!velocity || velocity.length === 0) {
    return '<p style="color:var(--text-subtle);font-size:13px;">No sprints recorded yet.</p>';
  }
  const maxPts = Math.max(1, ...velocity.map((v) => Math.max(v.committedPoints, v.completedPoints)));

  return `
    <div style="display:flex;flex-direction:column;gap:12px;">
      ${velocity
        .map((v) => {
          const committedPct = Math.round((v.committedPoints / maxPts) * 100);
          const completedPct = Math.round((v.completedPoints / maxPts) * 100);
          return `
            <div>
              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
                <strong>${esc(v.name)}</strong>
                <span style="color:var(--text-muted);">${v.completedPoints}/${v.committedPoints} pts</span>
              </div>
              <div style="height:10px;background:var(--bg);border-radius:999px;overflow:hidden;position:relative;border:1px solid var(--border);">
                <div style="width:${committedPct}%;height:100%;background:var(--accent-soft);position:absolute;left:0;top:0;"></div>
                <div style="width:${completedPct}%;height:100%;background:var(--success);position:relative;"></div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

export function renderAnalyticsView(root, ctx) {
  const analytics = store.analytics;
  if (!analytics) {
    root.innerHTML = '<p style="color:var(--text-muted);">Loading analytics...</p>';
    return;
  }

  const { summary, byStatus, workload, velocity, burndown } = analytics;
  const completionPct = summary.totalTasks
    ? Math.round((summary.completedTasks / summary.totalTasks) * 100)
    : 0;

  const statusMeta = [
    ['backlog', 'Backlog', 'var(--text-subtle)'],
    ['todo', 'To Do', 'var(--accent)'],
    ['in_progress', 'In Progress', 'var(--warning)'],
    ['review', 'In Review', 'var(--purple)'],
    ['done', 'Done', 'var(--success)']
  ];

  root.innerHTML = `
    <div style="margin-bottom:18px;">
      <h3 style="margin:0;">Project Analytics</h3>
      <p style="margin:4px 0 0;color:var(--text-muted);font-size:13px;">Live sprint burndown, delivery velocity, and team workload metrics.</p>
    </div>

    <div class="stat-grid">
      <div class="stat-card">
        <div style="font-size:12px;color:var(--text-muted);">Total Tasks</div>
        <div class="stat-value">${summary.totalTasks}</div>
      </div>
      <div class="stat-card">
        <div style="font-size:12px;color:var(--text-muted);">Completion Rate</div>
        <div class="stat-value">${completionPct}%</div>
      </div>
      <div class="stat-card">
        <div style="font-size:12px;color:var(--text-muted);">Story Points Done</div>
        <div class="stat-value">${summary.completedPoints} / ${summary.totalPoints}</div>
      </div>
      <div class="stat-card">
        <div style="font-size:12px;color:var(--text-muted);">Time Tracked</div>
        <div class="stat-value">${summary.totalLoggedHours}h</div>
      </div>
    </div>

    <div class="chart-grid">
      <section class="card">
        <h4 style="margin:0 0 12px;">Sprint Burndown ${burndown.sprintName ? `— ${esc(burndown.sprintName)}` : ''}</h4>
        ${renderBurndownSvg(burndown.series)}
      </section>

      <section class="card">
        <h4 style="margin:0 0 12px;">Sprint Velocity</h4>
        ${renderVelocitySvg(velocity)}
        <h4 style="margin:20px 0 10px;">Status Breakdown</h4>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${statusMeta
            .map(([key, label, color]) => {
              const count = byStatus[key] ?? 0;
              const pct = summary.totalTasks ? Math.round((count / summary.totalTasks) * 100) : 0;
              return `
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">
                    <span>${label}</span>
                    <span style="color:var(--text-muted);">${count} (${pct}%)</span>
                  </div>
                  <div style="height:8px;background:var(--bg);border-radius:999px;overflow:hidden;">
                    <div style="width:${pct}%;height:100%;background:${color};"></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    </div>

    <section class="card">
      <h4 style="margin:0 0 12px;">Team Workload</h4>
      <table class="table">
        <thead>
          <tr><th>Member</th><th>Assigned</th><th>Completed</th><th>Story Points</th><th>Logged Hours</th></tr>
        </thead>
        <tbody>
          ${workload
            .map(
              (w) => `
            <tr>
              <td>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="avatar-sm" style="background:${esc(w.user.avatarColor || '#2563eb')};">${esc(initials(w.user.name))}</span>
                  <span>${esc(w.user.name)}</span>
                </div>
              </td>
              <td>${w.assignedCount}</td>
              <td>${w.completedCount}</td>
              <td>${w.storyPoints} pts</td>
              <td>${w.loggedHours}h</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </section>
  `;

  document.getElementById('topbar-new-task')?.addEventListener('click', () => openNewTaskModal(ctx, 'todo'));
}
