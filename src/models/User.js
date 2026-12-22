window.TicketDesk = window.TicketDesk || {};

window.TicketDesk.User = class User {
  constructor(username, password, role = 'Cashier', displayName = '') {
    this.username = username.trim();
    this.password = password;
    this.role = role;
    this.displayName = displayName || username;
  }

  authenticate(inputUsername, inputPassword) {
    return (
      this.username.toLowerCase() === String(inputUsername || '').trim().toLowerCase() &&
      this.password === String(inputPassword || '')
    );
  }

  isAdmin() {
    return this.role.toLowerCase() === 'admin';
  }
};
