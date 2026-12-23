window.TicketDesk = window.TicketDesk || {};

window.TicketDesk.LoginView = class LoginView {
  constructor(onSuccess) {
    this.onSuccess = onSuccess;
    this.locked = false;
    this.lockTimer = null;
  }

  bind() {
    this.form = document.getElementById('tb-login-form');
    this.userEl = document.getElementById('tb-user');
    this.passEl = document.getElementById('tb-pass');
    this.showEl = document.getElementById('tb-show-pass');
    this.errEl = document.getElementById('tb-login-error');
    this.btnEl = document.getElementById('tb-login-btn');
    if (!this.form) return;

    this.showEl.addEventListener('change', () => {
      this.passEl.type = this.showEl.checked ? 'text' : 'password';
    });

    document.querySelectorAll('.two button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.errEl.textContent = 'SSO is disabled on this terminal. Use your staff account.';
        this.userEl.focus();
      });
    });

    this.form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.locked) return;

      if (location.protocol === 'file:') {
        this.errEl.textContent = 'Run "node server.js" and open http://localhost:8080 for secure login.';
        return;
      }

      const username = this.userEl.value.trim();
      const password = this.passEl.value;
      if (!username || !password) {
        this.errEl.textContent = 'Username and password are required.';
        return;
      }

      this.setBusy(true);
      this.errEl.textContent = '';

      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.user) {
          this.passEl.value = '';
          this.onSuccess(window.TicketDesk.User.fromSession(data.user));
          return;
        }

        if (res.status === 429) {
          const secs = Number(data.retryAfter) || 300;
          this.applyLockout(secs, data.error);
          return;
        }

        this.passEl.value = '';
        this.passEl.focus();
        this.errEl.textContent = data.error || 'Invalid credentials.';
      } catch {
        this.errEl.textContent = 'Unable to reach auth server. Ensure "node server.js" is running.';
      } finally {
        if (!this.locked) this.setBusy(false);
      }
    });
  }

  setBusy(busy) {
    if (this.btnEl) this.btnEl.disabled = busy;
    if (this.userEl) this.userEl.disabled = busy;
    if (this.passEl) this.passEl.disabled = busy;
  }

  applyLockout(seconds, message) {
    this.locked = true;
    this.setBusy(true);
    let left = Math.max(1, Math.ceil(seconds));
    this.errEl.textContent = message || `Security Alert: Locked. Try again in ${left}s.`;
    if (this.lockTimer) clearInterval(this.lockTimer);
    this.lockTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(this.lockTimer);
        this.lockTimer = null;
        this.locked = false;
        this.setBusy(false);
        this.errEl.textContent = '';
      } else {
        this.errEl.textContent = `Security Alert: Locked. Try again in ${left}s.`;
      }
    }, 1000);
  }

  reset() {
    if (this.lockTimer) {
      clearInterval(this.lockTimer);
      this.lockTimer = null;
    }
    this.locked = false;
    this.setBusy(false);
    if (this.userEl) this.userEl.value = '';
    if (this.passEl) {
      this.passEl.value = '';
      this.passEl.type = 'password';
    }
    if (this.showEl) this.showEl.checked = false;
    if (this.errEl) this.errEl.textContent = '';
  }
};
