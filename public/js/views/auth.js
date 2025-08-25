import { api } from '../api.js';
import { showToast } from '../components/toast.js';

/**
 * Render sign-in / registration screen with quick demo fill.
 * @param {HTMLElement} root
 * @param {() => Promise<void>} onAuthenticated
 */
export function renderAuthView(root, onAuthenticated) {
  let mode = 'login';

  function draw() {
    root.innerHTML = `
      <div class="auth-wrap">
        <div class="auth-card">
          <div class="brand" style="padding:0;margin-bottom:18px;">
            <span class="brand-mark">SP</span>
            <span>SprintPulse</span>
          </div>
          <h2 style="margin:0 0 6px;">${mode === 'login' ? 'Welcome back' : 'Create your workspace'}</h2>
          <p style="margin:0 0 20px;color:var(--text-muted);font-size:13px;">
            ${mode === 'login'
              ? 'Sign in to manage sprints, Kanban boards, and team velocity.'
              : 'Set up an account to start tracking projects.'}
          </p>

          <form id="auth-form">
            ${mode === 'register' ? `
              <div class="field">
                <label for="auth-name">Full Name</label>
                <input id="auth-name" class="input" type="text" required placeholder="Asadullah Mansoor" />
              </div>
              <div class="field">
                <label for="auth-title">Role / Title</label>
                <input id="auth-title" class="input" type="text" placeholder="Full-Stack Engineer" />
              </div>
            ` : ''}
            <div class="field">
              <label for="auth-email">Email</label>
              <input id="auth-email" class="input" type="email" required placeholder="asad@sprintpulse.dev" />
            </div>
            <div class="field">
              <label for="auth-password">Password</label>
              <input id="auth-password" class="input" type="password" required minlength="6" placeholder="••••••••" />
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;margin-top:6px;">
              ${mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          ${mode === 'login' ? `
            <button id="demo-fill-btn" type="button" class="btn" style="width:100%;margin-top:10px;">
              Use Demo Account (asad@sprintpulse.dev)
            </button>
          ` : ''}

          <div style="margin-top:16px;text-align:center;font-size:13px;color:var(--text-muted);">
            ${mode === 'login'
              ? 'New to SprintPulse? <button id="toggle-auth" type="button" class="btn btn-sm" style="border:none;background:none;color:var(--accent);padding:0;">Create account</button>'
              : 'Already have an account? <button id="toggle-auth" type="button" class="btn btn-sm" style="border:none;background:none;color:var(--accent);padding:0;">Sign in</button>'}
          </div>
        </div>
      </div>
    `;

    root.querySelector('#toggle-auth')?.addEventListener('click', () => {
      mode = mode === 'login' ? 'register' : 'login';
      draw();
    });

    root.querySelector('#demo-fill-btn')?.addEventListener('click', () => {
      const emailEl = root.querySelector('#auth-email');
      const passEl = root.querySelector('#auth-password');
      if (emailEl && passEl) {
        emailEl.value = 'asad@sprintpulse.dev';
        passEl.value = 'demo1234';
      }
    });

    root.querySelector('#auth-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = root.querySelector('#auth-email').value.trim();
      const password = root.querySelector('#auth-password').value;

      try {
        if (mode === 'login') {
          await api.login({ email, password });
        } else {
          const name = root.querySelector('#auth-name').value.trim();
          const title = root.querySelector('#auth-title').value.trim();
          await api.register({ name, title, email, password });
        }
        showToast(mode === 'login' ? 'Signed in' : 'Account created', 'success');
        await onAuthenticated();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  draw();
}
