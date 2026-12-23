window.TicketDesk = window.TicketDesk || {};

/**
 * Singly-linked list node storing a Booking record and pointer to the next node.
 */
class BookingNode {
  constructor(data, next = null) {
    this.data = data;
    this.next = next;
  }
}

/**
 * Linked List collection for O(1) head prepends (newest-first booking history),
 * O(1) cached running totals, full CRUD operations, and single-pass O(n) analytics.
 */
window.TicketDesk.BookingLinkedList = class BookingLinkedList {
  constructor(initialItems = []) {
    this.head = null;
    this.tail = null;
    this.length = 0;
    this._totalTickets = 0;
    this._totalRevenue = 0;

    for (let i = 0; i < initialItems.length; i += 1) {
      this.append(initialItems[i]);
    }
  }

  static from(collection) {
    if (collection instanceof window.TicketDesk.BookingLinkedList) return collection;
    return new window.TicketDesk.BookingLinkedList(Array.isArray(collection) ? collection : []);
  }

  /** Traverse all nodes from head to tail using while (current !== null). */
  traverse(callback) {
    let current = this.head;
    while (current !== null) {
      callback(current.data);
      current = current.next;
    }
  }

  /** O(1) insertion at the head (newest booking first, no array shifting). */
  prepend(booking) {
    const node = new BookingNode(booking, this.head);
    this.head = node;
    if (!this.tail) this.tail = node;
    this.length += 1;
    this._totalTickets += Number(booking.quantity || 0);
    this._totalRevenue += Number(booking.totalAmount || 0);
    return this;
  }

  /** O(1) insertion at the tail (used when hydrating persisted order). */
  append(booking) {
    const node = new BookingNode(booking, null);
    if (!this.tail) {
      this.head = node;
      this.tail = node;
    } else {
      this.tail.next = node;
      this.tail = node;
    }
    this.length += 1;
    this._totalTickets += Number(booking.quantity || 0);
    this._totalRevenue += Number(booking.totalAmount || 0);
    return this;
  }

  /** Search node by bookingId using while (current !== null). Returns Booking or null. */
  findById(bookingId) {
    let current = this.head;
    while (current !== null) {
      if (current.data.bookingId === bookingId) return current.data;
      current = current.next;
    }
    return null;
  }

  /** Update a booking's customerName in place by bookingId. */
  updateCustomerById(bookingId, newCustomerName) {
    let current = this.head;
    while (current !== null) {
      if (current.data.bookingId === bookingId) {
        current.data.customerName = newCustomerName;
        return current.data;
      }
      current = current.next;
    }
    return null;
  }

  /**
   * Delete node by bookingId.
   * Handles empty list and deleting the head node as special cases.
   */
  deleteById(bookingId) {
    if (!this.head) return null;

    if (this.head.data.bookingId === bookingId) {
      const removed = this.head.data;
      this.head = this.head.next;
      if (!this.head) this.tail = null;
      this.length -= 1;
      this._totalTickets -= Number(removed.quantity || 0);
      this._totalRevenue -= Number(removed.totalAmount || 0);
      return removed;
    }

    let prev = this.head;
    let current = this.head.next;
    while (current !== null) {
      if (current.data.bookingId === bookingId) {
        prev.next = current.next;
        if (current === this.tail) this.tail = prev;
        const removed = current.data;
        this.length -= 1;
        this._totalTickets -= Number(removed.quantity || 0);
        this._totalRevenue -= Number(removed.totalAmount || 0);
        return removed;
      }
      prev = current;
      current = current.next;
    }
    return null;
  }

  get totalTickets() {
    return this._totalTickets;
  }

  get totalRevenue() {
    return this._totalRevenue;
  }

  /**
   * Single-pass O(n) pointer traversal computing tier totals and a dynamic
   * byDestination object map with zero intermediate filter/map allocations.
   */
  computeShiftMetrics() {
    const metrics = {
      count: this.length,
      totalTickets: 0,
      totalRevenue: 0,
      regTickets: 0,
      regRevenue: 0,
      vipTickets: 0,
      vipRevenue: 0,
      byDestination: {},
    };

    this.traverse((b) => {
      const qty = Number(b.quantity || 0);
      const amt = Number(b.totalAmount || 0);
      const dest = b.destination || 'Unknown';

      metrics.totalTickets += qty;
      metrics.totalRevenue += amt;
      if (b.tier === 'VIP') {
        metrics.vipTickets += qty;
        metrics.vipRevenue += amt;
      } else {
        metrics.regTickets += qty;
        metrics.regRevenue += amt;
      }

      if (!metrics.byDestination[dest]) {
        metrics.byDestination[dest] = { tickets: 0, revenue: 0 };
      }
      metrics.byDestination[dest].tickets += qty;
      metrics.byDestination[dest].revenue += amt;
    });

    // Clean up any zero-ticket entries using Object.keys() + delete
    const destKeys = Object.keys(metrics.byDestination);
    for (let i = 0; i < destKeys.length; i += 1) {
      const k = destKeys[i];
      if (metrics.byDestination[k].tickets <= 0) {
        delete metrics.byDestination[k];
      }
    }

    return metrics;
  }

  /** Materialize linked nodes into a plain array via single pointer-traversal for loop. */
  toArray() {
    const out = new Array(this.length);
    for (let node = this.head, idx = 0; node !== null; node = node.next, idx += 1) {
      out[idx] = node.data;
    }
    return out;
  }

  *[Symbol.iterator]() {
    for (let node = this.head; node !== null; node = node.next) {
      yield node.data;
    }
  }
};
