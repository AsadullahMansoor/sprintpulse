export function renderAnalyticsView(root, ctx) {
  root.innerHTML = `<p style="color:var(--text-muted);">Analytics loading for ${ctx.project.key}...</p>`;
}
