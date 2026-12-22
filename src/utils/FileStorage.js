window.TicketDesk = window.TicketDesk || {};

window.TicketDesk.FileStorage = class FileStorage {
  constructor(totalSeats = 50) {
    this.totalSeats = totalSeats;
  }

  loadBookings() {
    const { CONFIG, Booking } = window.TicketDesk;
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.map((b) => new Booking(b)) : [];
    } catch {
      return [];
    }
  }

  saveBookings(bookings) {
    const { CONFIG } = window.TicketDesk;
    localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(bookings));
  }

  loadRemainingSeats() {
    const { CONFIG } = window.TicketDesk;
    const raw = localStorage.getItem(CONFIG.SEATS_KEY);
    if (raw === null) return this.totalSeats;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.min(this.totalSeats, n) : this.totalSeats;
  }

  saveRemainingSeats(seats) {
    const { CONFIG } = window.TicketDesk;
    localStorage.setItem(CONFIG.SEATS_KEY, String(Math.max(0, Math.min(this.totalSeats, seats))));
  }

  nextTransactionId(bookings) {
    const year = new Date().getFullYear();
    const seq = bookings.length + 1;
    return `TXN-${year}-${String(seq).padStart(3, '0')}`;
  }

  exportCSV(bookings) {
    const { Booking } = window.TicketDesk;
    const headers = [
      'Txn ID', 'Customer', 'Destination/Movie', 'Tier', 'Qty', 'Add-Ons',
      'Discount Tier', 'Subtotal', 'Discount', 'Total', 'Cash', 'Change', 'Cashier', 'Timestamp',
    ].join(',');
    const rows = bookings.map((b) => (b instanceof Booking ? b : new Booking(b)).toCSVRow());
    const csv = [headers, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ticket_bookings_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
};
