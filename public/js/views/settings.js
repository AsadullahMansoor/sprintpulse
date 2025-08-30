export function renderSettingsView(root, ctx) {
  root.innerHTML = `<p style="color:var(--text-muted);">Settings loading for ${ctx.project.key}...</p>`;
}
