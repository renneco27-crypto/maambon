window.TicketDesk = window.TicketDesk || {};

(function () {
  'use strict';

  const { CONFIG, User, FileStorage, LoginView, DashboardView } = window.TicketDesk;

  class TicketApp {
    constructor(rootEl) {
      this.root = rootEl;
      this.stage = document.querySelector('svg.stage');
      this.storage = new FileStorage(CONFIG.TOTAL_SEATS);
      this.users = [
        new User('admin', 'desk2026', 'Admin', 'Operations'),
        new User('cashier', 'shift2026', 'Cashier', 'Front Desk'),
      ];
      this.loginView = new LoginView(this.users, (user) => this.showDashboard(user));
    }

    start() {
      this.loginView.bind();
      this.syncHud();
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
