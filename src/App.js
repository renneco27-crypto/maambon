window.TicketDesk = window.TicketDesk || {};

(function () {
  'use strict';

  const { CONFIG, User, FileStorage, LoginView, DashboardView } = window.TicketDesk;

  class TicketApp {
    constructor(rootEl) {
      this.root = rootEl;
      this.stage = document.querySelector('svg.stage');
      this.isDashboardPage = !this.stage;
      this.storage = new FileStorage(CONFIG.TOTAL_SEATS);
      this.loginView = new LoginView(() => this.handleLoginSuccess());
    }

    async start() {
      if (this.isDashboardPage) {
        const user = await this.fetchSessionUser();
        if (!user) {
          window.location.replace('/');
          return;
        }
        this.showDashboard(user);
        return;
      }

      this.loginView.bind();
      this.syncHud();
    }

    async fetchSessionUser() {
      if (location.protocol === 'file:') return null;
      try {
        const res = await fetch('/api/me', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (!res.ok) return null;
        const data = await res.json();
        return User.fromSession(data.user);
      } catch {
        return null;
      }
    }

    handleLoginSuccess() {
      window.location.href = '/dashboard';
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

    async showLogin() {
      if (location.protocol !== 'file:') {
        try {
          await fetch('/api/logout', {
            method: 'POST',
            credentials: 'same-origin',
          });
        } catch {
          // Proceed to login view even if server is restarting
        }
      }
      if (this.isDashboardPage) {
        window.location.replace('/');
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
