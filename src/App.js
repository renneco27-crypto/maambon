window.TicketDesk = window.TicketDesk || {};

(function () {
  'use strict';

  const SESSION_KEY = 'tb_current_user_v1';
  const { CONFIG, User, FileStorage, LoginView, DashboardView } = window.TicketDesk;

  class TicketApp {
    constructor(rootEl) {
      this.root = rootEl;
      this.stage = document.querySelector('svg.stage');
      this.isDashboardPage = !this.stage;
      this.storage = new FileStorage(CONFIG.TOTAL_SEATS);
      this.users = [
        new User('admin', 'desk2026', 'Admin', 'Operations'),
        new User('cashier', 'shift2026', 'Cashier', 'Front Desk'),
      ];
      this.loginView = new LoginView(this.users, (user) => this.handleLoginSuccess(user));
    }

    start() {
      if (this.isDashboardPage) {
        const saved = this.loadSessionUser();
        if (!saved) {
          window.location.replace(location.protocol === 'file:' ? '../index.html' : './');
          return;
        }
        this.showDashboard(saved);
        return;
      }

      this.loginView.bind();
      this.syncHud();
    }

    loadSessionUser() {
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        return this.users.find((u) => u.username === data.username) || null;
      } catch {
        return null;
      }
    }

    saveSessionUser(user) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        username: user.username,
        role: user.role,
        displayName: user.displayName,
      }));
    }

    handleLoginSuccess(user) {
      this.saveSessionUser(user);
      window.location.href = location.protocol === 'file:' ? 'dashboard/index.html' : './dashboard';
    }

    syncHud() {
      const bookings = this.storage.loadBookings();
      const seats = this.storage.loadRemainingSeats();
      const txnId = this.storage.nextTransactionId(bookings);
      const seatLabel = `${seats}/${this.storage.totalSeats}`;
      if (typeof window.ticketDeskSyncHud === 'function') {
        window.ticketDeskSyncHud(txnId, seatLabel);
      }
    }

    showLogin() {
      sessionStorage.removeItem(SESSION_KEY);
      if (this.isDashboardPage) {
        window.location.href = location.protocol === 'file:' ? '../index.html' : './';
        return;
      }
      document.body.classList.remove('tb-dashboard-active');
      this.root.hidden = true;
      this.root.innerHTML = '';
      if (this.stage) this.stage.style.display = '';
      this.loginView.reset();
      this.syncHud();
    }

    showDashboard(user) {
      if (this.stage) this.stage.style.display = 'none';
      document.body.classList.add('tb-dashboard-active');
      this.root.hidden = false;
      const dashboardView = new DashboardView(user, this.storage, () => this.showLogin());
      dashboardView.render(this.root);
    }
  }

  window.TicketDesk.TicketApp = TicketApp;
  const app = new TicketApp(document.getElementById('app'));
  app.start();
})();
