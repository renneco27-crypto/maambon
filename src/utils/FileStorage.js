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

  loadBookingsList() {
    const { BookingLinkedList } = window.TicketDesk;
    return new BookingLinkedList(this.loadBookings());
  }

  saveBookings(bookings) {
    const { CONFIG, BookingLinkedList } = window.TicketDesk;
    const arr = bookings instanceof BookingLinkedList ? bookings.toArray() : bookings;
    localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(arr));
  }

  loadRemainingSeats() {
    const booked = this.loadBookingsList().totalTickets;
    return Math.max(0, Math.min(this.totalSeats, this.totalSeats - booked));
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
    const { Booking, BookingLinkedList } = window.TicketDesk;
    const headers = [
      'Txn ID', 'Customer', 'Destination/Movie', 'Tier', 'Qty', 'Add-Ons',
      'Discount Tier', 'Subtotal', 'Discount', 'Total', 'Cash', 'Change', 'Cashier', 'Timestamp',
    ].join(',');
    const list = BookingLinkedList.from(bookings);
    const rows = [];
    for (const item of list) {
      rows.push((item instanceof Booking ? item : new Booking(item)).toCSVRow());
    }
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
