export function renderBoardView(root, ctx) {
  root.innerHTML = `<p style="color:var(--text-muted);">Board view loading for ${ctx.project.key}...</p>`;
}
