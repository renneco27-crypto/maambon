window.TicketDesk = window.TicketDesk || {};

/**
 * Client-side representation of an authenticated staff user.
 * Password verification lives strictly on the server (scrypt + timingSafeEqual).
 */
window.TicketDesk.User = class User {
  constructor(username, role = 'Cashier', displayName = '') {
    this.username = String(username || '').trim();
    this.role = role;
    this.displayName = displayName || this.username;
  }

  static fromSession(data) {
    if (!data || !data.username) return null;
    return new window.TicketDesk.User(data.username, data.role, data.displayName);
  }

  isAdmin() {
    return this.role.toLowerCase() === 'admin';
  }
};
