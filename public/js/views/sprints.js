export function renderSprintsView(root, ctx) {
  root.innerHTML = `<p style="color:var(--text-muted);">Sprint planner loading for ${ctx.project.key}...</p>`;
}
