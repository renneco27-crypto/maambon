window.TicketDesk = window.TicketDesk || {};

window.TicketDesk.LoginView = class LoginView {
  constructor(users, onSuccess) {
    this.users = users;
    this.onSuccess = onSuccess;
    this.failedAttempts = 0;
    this.maxAttempts = 3;
    this.locked = false;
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
        this.errEl.textContent = 'Staff login required: admin / desk2026 or cashier / shift2026';
        this.userEl.focus();
      });
    });

    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.locked) return;

      const u = this.userEl.value.trim();
      const p = this.passEl.value;
      const match = this.users.find((usr) => usr.authenticate(u, p));

      if (match) {
        this.failedAttempts = 0;
        this.errEl.textContent = '';
        this.onSuccess(match);
        return;
      }

      this.failedAttempts += 1;
      const remaining = this.maxAttempts - this.failedAttempts;
      if (remaining <= 0) {
        this.locked = true;
        this.btnEl.disabled = true;
        this.userEl.disabled = true;
        this.passEl.disabled = true;
        this.errEl.textContent = 'Security Alert: Too many failed attempts (3/3). Login disabled.';
        alert('Security Alert: Maximum failed login attempts reached. Login button has been disabled.');
      } else {
        this.errEl.textContent = `Invalid credentials. ${remaining} attempt(s) remaining.`;
      }
    });
  }

  reset() {
    this.failedAttempts = 0;
    this.locked = false;
    if (this.userEl) { this.userEl.value = ''; this.userEl.disabled = false; }
    if (this.passEl) { this.passEl.value = ''; this.passEl.type = 'password'; this.passEl.disabled = false; }
    if (this.showEl) this.showEl.checked = false;
    if (this.errEl) this.errEl.textContent = '';
    if (this.btnEl) this.btnEl.disabled = false;
  }
};
