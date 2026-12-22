/* =====================================================================
 * TicketDesk — OOP Ticket Booking System (Ported from ramenhaus/ticket-booking)
 * ===================================================================== */

(function () {
  'use strict';

  /* ==================== CONSTANTS ==================== */
  const STORAGE_KEY = 'tb_bookings_v1';
  const SEATS_KEY = 'tb_seats_remaining_v1';

  const DESTINATIONS = [
    { name: 'Manila -> Boracay (Express)', regular: 1200, vip: 2200 },
    { name: 'Manila -> Palawan (Direct)', regular: 1500, vip: 2600 },
    { name: 'IMAX: Neon Horizon', regular: 480, vip: 850 },
    { name: 'Concert: Harbor Nights', regular: 950, vip: 1800 },
  ];

  const ADD_ONS = [
    { id: 'meal', label: 'Snack / Meal Combo', price: 180 },
    { id: 'bag', label: 'Priority Baggage / Fast-Lane', price: 250 },
    { id: 'ins', label: 'Travel / Booking Insurance', price: 120 },
  ];

  const DISCOUNTS = {
    none: { label: 'None (0%)', rate: 0 },
    student: { label: 'Student (10%)', rate: 0.10 },
    senior: { label: 'Senior Citizen / PWD (20%)', rate: 0.20 },
  };

  /* ==================== MODELS ==================== */
  class User {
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
  }

  class Booking {
    constructor({
      bookingId,
      customerName,
      destination,
      tier,
      quantity,
      addOns = [],
      unitPrice = 0,
      addOnTotal = 0,
      discountTier = 'None (0%)',
      discountRate = 0,
      subtotal = 0,
      discountAmount = 0,
      totalAmount = 0,
      cashTendered = 0,
      change = 0,
      createdBy = 'Cashier',
      timestamp = new Date().toISOString(),
    }) {
      this.bookingId = bookingId;
      this.customerName = customerName;
      this.destination = destination;
      this.tier = tier;
      this.quantity = Number(quantity);
      this.addOns = addOns;
      this.unitPrice = Number(unitPrice);
      this.addOnTotal = Number(addOnTotal);
      this.discountTier = discountTier;
      this.discountRate = Number(discountRate);
      this.subtotal = Number(subtotal);
      this.discountAmount = Number(discountAmount);
      this.totalAmount = Number(totalAmount);
      this.cashTendered = Number(cashTendered);
      this.change = Number(change);
      this.createdBy = createdBy;
      this.timestamp = timestamp;
    }

    toCSVRow() {
      const safe = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      return [
        safe(this.bookingId),
        safe(this.customerName),
        safe(this.destination),
        safe(this.tier),
        this.quantity,
        safe(this.addOns.join(' | ') || 'None'),
        safe(this.discountTier),
        this.subtotal.toFixed(2),
        this.discountAmount.toFixed(2),
        this.totalAmount.toFixed(2),
        this.cashTendered.toFixed(2),
        this.change.toFixed(2),
        safe(this.createdBy),
        safe(this.timestamp),
      ].join(',');
    }
  }

  /* ==================== UTILITIES ==================== */
  class ReceiptFormatter {
    static line(char = '-', width = 42) {
      return char.repeat(width);
    }

    static pair(label, value, width = 42) {
      const left = String(label);
      const right = String(value);
      const gap = Math.max(1, width - left.length - right.length);
      return `${left}${' '.repeat(gap)}${right}`;
    }

    static format(booking, isPreview = false) {
      const W = 42;
      const fmt = (n) => `PHP ${Number(n || 0).toFixed(2)}`;
      return [
        this.line('=', W),
        '        TICKET BOOKING RECEIPT            ',
        isPreview ? '             [ LIVE PREVIEW ]             ' : '           [ CONFIRMED BOOKING ]          ',
        this.line('=', W),
        this.pair('Txn ID:', booking.bookingId, W),
        this.pair('Date:', new Date(booking.timestamp).toLocaleString(), W),
        this.pair('Customer:', booking.customerName || 'Walk-in Guest', W),
        this.pair('Cashier:', booking.createdBy || '-', W),
        this.line('-', W),
        this.pair('Item/Dest:', booking.destination, W),
        this.pair('Tier:', booking.tier, W),
        this.pair('Quantity:', `${booking.quantity} x ${fmt(booking.unitPrice)}`, W),
        this.pair('Add-Ons:', booking.addOns.length ? booking.addOns.join(', ') : 'None', W),
        this.line('-', W),
        this.pair('Subtotal:', fmt(booking.subtotal), W),
        this.pair(`Discount (${booking.discountTier}):`, `-${fmt(booking.discountAmount)}`, W),
        this.pair('TOTAL PAYABLE:', fmt(booking.totalAmount), W),
        this.pair('Cash Tendered:', fmt(booking.cashTendered), W),
        this.pair('Change:', fmt(booking.change), W),
        this.line('=', W),
        '      Thank you for booking with us!      ',
        this.line('=', W),
      ].join('\n');
    }

    static downloadTxt(booking) {
      const content = this.format(booking, false);
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${booking.bookingId}_receipt.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }
  }

  class FileStorage {
    constructor(totalSeats = 50) {
      this.totalSeats = totalSeats;
    }

    loadBookings() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr.map((b) => new Booking(b)) : [];
      } catch {
        return [];
      }
    }

    saveBookings(bookings) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    }

    loadRemainingSeats() {
      const raw = localStorage.getItem(SEATS_KEY);
      if (raw === null) return this.totalSeats;
      const n = Number(raw);
      return Number.isFinite(n) && n >= 0 ? Math.min(this.totalSeats, n) : this.totalSeats;
    }

    saveRemainingSeats(seats) {
      localStorage.setItem(SEATS_KEY, String(Math.max(0, Math.min(this.totalSeats, seats))));
    }

    nextTransactionId(bookings) {
      const year = new Date().getFullYear();
      const seq = bookings.length + 1;
      return `TXN-${year}-${String(seq).padStart(3, '0')}`;
    }

    exportCSV(bookings) {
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
  }

  /* ==================== VIEWS ==================== */
  class SalesReportModal {
    static open(bookings) {
      const existing = document.getElementById('tb-report-modal');
      if (existing) existing.remove();

      const totalTickets = bookings.reduce((sum, b) => sum + Number(b.quantity || 0), 0);
      const totalRevenue = bookings.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

      const reg = bookings.filter((b) => b.tier === 'Regular');
      const vip = bookings.filter((b) => b.tier === 'VIP');
      const regTickets = reg.reduce((s, b) => s + b.quantity, 0);
      const regRev = reg.reduce((s, b) => s + b.totalAmount, 0);
      const vipTickets = vip.reduce((s, b) => s + b.quantity, 0);
      const vipRev = vip.reduce((s, b) => s + b.totalAmount, 0);

      const overlay = document.createElement('div');
      overlay.id = 'tb-report-modal';
      overlay.className = 'tb-modal-backdrop';
      overlay.innerHTML = `
        <div class="tb-modal-card" role="dialog" aria-modal="true" aria-label="Shift Summary">
          <header class="tb-modal-head">
            <h2>End-of-Shift Summary</h2>
            <button type="button" id="tb-report-close" class="tb-modal-close">&times;</button>
          </header>
          <div class="tb-report-grid">
            <div class="tb-stat"><span>Total Tickets Sold</span><strong>${totalTickets}</strong></div>
            <div class="tb-stat"><span>Total Gross Revenue</span><strong>PHP ${totalRevenue.toFixed(2)}</strong></div>
            <div class="tb-stat"><span>Regular Tier</span><strong>${regTickets} tickets • PHP ${regRev.toFixed(2)}</strong></div>
            <div class="tb-stat"><span>VIP Tier</span><strong>${vipTickets} tickets • PHP ${vipRev.toFixed(2)}</strong></div>
          </div>
          <footer class="tb-modal-foot">
            <button type="button" id="tb-report-ok" class="tb-modal-ok">Close</button>
          </footer>
        </div>
      `;

      const close = () => overlay.remove();
      overlay.querySelector('#tb-report-close').addEventListener('click', close);
      overlay.querySelector('#tb-report-ok').addEventListener('click', close);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
      document.body.appendChild(overlay);
    }
  }

  class DashboardView {
    constructor(user, storage, onLogout) {
      this.user = user;
      this.storage = storage;
      this.onLogout = onLogout;
      this.bookings = this.storage.loadBookings();
      this.remainingSeats = this.storage.loadRemainingSeats();
      this.isBillComputed = false;
      this.pendingCalculation = null;
      this.selectedDestIndex = 0;
      this.selectedTier = 'Regular';
      this.selectedDiscount = 'none';
    }

    formatNowLabel(iso) {
      const d = iso ? new Date(iso) : new Date();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const yyyy = d.getFullYear();
      let h = d.getHours();
      const ap = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${mm}/${dd}/${yyyy} ${String(h).padStart(2, '0')}:${min} ${ap}`;
    }

    render(container) {
      const nextId = this.storage.nextTransactionId(this.bookings);
      const year = new Date().getFullYear();

      container.innerHTML = `
        <div class="tb-layout">
          <aside class="tb-sidebar">
            <div>
              <div class="tb-brand">
                <div class="tb-brand-title">TICKET<br>DESK</div>
                <div class="tb-brand-sub">BOOKING<br>SYSTEM</div>
              </div>

              <div class="tb-user-box">
                <div class="tb-user-kicker"><span class="tb-user-dot"></span> SIGNED IN AS</div>
                <div class="tb-user-name">${this.user.displayName}</div>
                <div class="tb-user-role">${this.user.role}</div>
              </div>

              <nav class="tb-nav" aria-label="Dashboard navigation">
                <button type="button" class="tb-nav-item is-active" data-nav="booking">
                  <svg class="tb-nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="12" height="12"/><path d="M8 5v6M5 8h6"/></svg>
                  NEW BOOKING
                </button>
                <button type="button" class="tb-nav-item" data-nav="dashboard">
                  <svg class="tb-nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="5" height="5"/><rect x="9" y="2" width="5" height="5"/><rect x="2" y="9" width="5" height="5"/><rect x="9" y="9" width="5" height="5"/></svg>
                  DASHBOARD
                </button>
                <button type="button" class="tb-nav-item" data-nav="transactions">
                  <svg class="tb-nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2.5" y="2" width="11" height="12"/><path d="M5 5.5h6M5 8h6M5 10.5h4"/></svg>
                  TRANSACTIONS
                </button>
                <button type="button" class="tb-nav-item" data-nav="reports">
                  <svg class="tb-nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 13V9M7.5 13V4M12 13V6.5"/></svg>
                  REPORTS
                </button>
                <button type="button" class="tb-nav-item" data-nav="settings">
                  <svg class="tb-nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="2.2"/><path d="M8 2v2M8 12v2M2 8h2M12 8h2M3.8 3.8l1.4 1.4M10.8 10.8l1.4 1.4M12.2 3.8l-1.4 1.4M5.2 10.8l-1.4 1.4"/></svg>
                  SETTINGS
                </button>
              </nav>
            </div>

            <div class="tb-sidebar-foot">
              <svg class="tb-monogram" viewBox="0 0 216 150" aria-hidden="true">
                <rect width="216" height="150" fill="#0b0b0a"/>
                <path fill="#5c544d" opacity="0.55" d="M0 10h118v34H78v106H42V44H0z"/>
                <path fill="#3a3633" opacity="0.7" d="M126 10h90v34h-54v22h48v32h-48v18h54v34h-90z"/>
              </svg>
              <div class="tb-foot-meta">
                <div class="tb-foot-txn">TXN</div>
                <div class="tb-foot-year">${year}</div>
              </div>
              <div class="tb-foot-copy">&copy; ${year} TICKETDESK SYSTEM<br>ALL RIGHTS RESERVED.</div>
            </div>
          </aside>

          <div class="tb-main">
            <header class="tb-topbar">
              <div class="tb-topbar-left">
                <div id="tb-txn-id" class="tb-txn-eyebrow">${nextId}</div>
                <h1 class="tb-page-title">NEW BOOKING</h1>
              </div>
              <div class="tb-topbar-right">
                <div class="tb-seats-block">
                  <div class="tb-seats-label">SEATS AVAILABLE</div>
                  <div id="tb-seat-badge" class="tb-seats-val">${this.remainingSeats}<span>/${this.storage.totalSeats}</span></div>
                </div>
                <div class="tb-top-actions">
                  <button type="button" id="tb-shift-btn" class="tb-top-btn">
                    <svg class="tb-btn-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2.5" y="2" width="11" height="12"/><path d="M5 5.5h6M5 8h6M5 10.5h4"/></svg>
                    SHIFT SUMMARY
                  </button>
                  <button type="button" id="tb-export-csv" class="tb-top-btn">
                    <svg class="tb-btn-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M8 2.5v7.5M5 7.5L8 10.5l3-3M3 13h10"/></svg>
                    EXPORT CSV
                  </button>
                  <button type="button" id="tb-logout-btn" class="tb-top-btn is-logout">
                    LOGOUT
                    <svg class="tb-btn-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 3H3v10h3M10 5l3 3-3 3M6 8h7"/></svg>
                  </button>
                </div>
              </div>
            </header>

            <main class="tb-workspace">
              <section class="tb-form-col">
                <div class="tb-form-box">
                  <div class="tb-field">
                    <label class="tb-label" for="tb-customer">CUSTOMER NAME</label>
                    <input id="tb-customer" type="text" placeholder="Enter customer name" />
                  </div>

                  <div class="tb-field">
                    <span class="tb-label">DESTINATION / MOVIE</span>
                    <div class="tb-dest-box">
                      <div class="tb-dest-head">
                        <span id="tb-dest-selected">${DESTINATIONS[0].name} (Reg PHP ${DESTINATIONS[0].regular} / VIP PHP ${DESTINATIONS[0].vip})</span>
                        <svg class="tb-btn-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4"/></svg>
                      </div>
                      <div class="tb-dest-list">
                        ${DESTINATIONS.map((d, i) => `
                          <button type="button" class="tb-dest-opt ${i === 0 ? 'is-selected' : ''}" data-dest-idx="${i}">
                            ${d.name} (Reg PHP ${d.regular} / VIP PHP ${d.vip})
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  </div>

                  <div class="tb-row-split">
                    <div class="tb-field">
                      <span class="tb-label">SEAT TIER</span>
                      <div class="tb-tier-seg">
                        <button type="button" class="tb-tier-btn is-active" data-tier="Regular">REGULAR</button>
                        <button type="button" class="tb-tier-btn" data-tier="VIP">VIP</button>
                      </div>
                    </div>
                    <div class="tb-field">
                      <label class="tb-label" for="tb-qty">QUANTITY</label>
                      <div class="tb-qty-group">
                        <input id="tb-qty" type="number" min="1" step="1" value="1" />
                        <button type="button" id="tb-qty-minus" class="tb-qty-step" aria-label="Decrease quantity">&minus;</button>
                        <button type="button" id="tb-qty-plus" class="tb-qty-step" aria-label="Increase quantity">+</button>
                      </div>
                    </div>
                  </div>

                  <div class="tb-row-split">
                    <div class="tb-field">
                      <span class="tb-label">ADD-ONS</span>
                      <div class="tb-addons-list">
                        ${ADD_ONS.map((a) => `
                          <label class="tb-addon-row">
                            <span class="tb-addon-left">
                              <input type="checkbox" class="tb-addon" value="${a.id}" />
                              <span>${a.label}</span>
                            </span>
                            <span class="tb-addon-price">(+PHP ${a.price})</span>
                          </label>
                        `).join('')}
                      </div>
                    </div>
                    <div class="tb-field">
                      <span class="tb-label">DISCOUNT TIER</span>
                      <div class="tb-discount-list">
                        ${Object.entries(DISCOUNTS).map(([key, d]) => `
                          <label class="tb-radio-opt">
                            <input type="radio" name="tb-disc-radio" value="${key}" ${key === 'none' ? 'checked' : ''} />
                            <span>${d.label}</span>
                          </label>
                        `).join('')}
                      </div>
                    </div>
                  </div>

                  <div class="tb-field">
                    <label class="tb-label" for="tb-cash">CASH TENDERED (PHP)</label>
                    <input id="tb-cash" type="text" inputmode="decimal" placeholder="0.00" />
                  </div>

                  <p id="tb-form-error" class="tb-error" role="alert"></p>

                  <div class="tb-actions-2">
                    <button type="button" id="tb-compute-btn" class="tb-btn-compute">COMPUTE BILL</button>
                    <button type="button" id="tb-confirm-btn" class="tb-btn-confirm">CONFIRM BOOKING</button>
                  </div>
                  <button type="button" id="tb-reset-btn" class="tb-btn-reset">RESET / CLEAR</button>
                </div>
              </section>

              <section class="tb-receipt-col">
                <div class="tb-receipt-head">
                  <h2 class="tb-sec-title">LIVE RECEIPT PREVIEW</h2>
                  <button type="button" id="tb-download-txt" class="tb-btn-dl" disabled>
                    DOWNLOAD .TXT
                    <svg class="tb-btn-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M8 2.5v7.5M5 7.5L8 10.5l3-3M3 13h10"/></svg>
                  </button>
                </div>

                <div class="tb-receipt-card">
                  <div class="tb-rc-top">
                    <div class="tb-rc-brand">TICKETDESK</div>
                    <div class="tb-rc-meta">
                      <strong id="rc-txn">${nextId}</strong>
                      <span id="rc-date">${this.formatNowLabel()}</span>
                    </div>
                  </div>

                  <div class="tb-rc-section">
                    <div class="tb-rc-row"><span class="tb-rc-k">CUSTOMER</span><span id="rc-customer" class="tb-rc-v">--------------------</span></div>
                    <div class="tb-rc-row"><span class="tb-rc-k">DESTINATION/MOVIE</span><span id="rc-dest" class="tb-rc-v">--------------------</span></div>
                    <div class="tb-rc-row"><span class="tb-rc-k">SEAT TIER</span><span id="rc-tier" class="tb-rc-v">--------------------</span></div>
                    <div class="tb-rc-row"><span class="tb-rc-k">QUANTITY</span><span id="rc-qty" class="tb-rc-v">--------------------</span></div>
                  </div>

                  <div class="tb-rc-section">
                    <div class="tb-rc-k">ADD-ONS</div>
                    <div class="tb-rc-row"><span class="tb-rc-k">SNACK / MEAL COMBO</span><span id="rc-addon-meal" class="tb-rc-v">PHP 0.00</span></div>
                    <div class="tb-rc-row"><span class="tb-rc-k">PRIORITY BAGGAGE / FAST-LANE</span><span id="rc-addon-bag" class="tb-rc-v">PHP 0.00</span></div>
                    <div class="tb-rc-row"><span class="tb-rc-k">TRAVEL / BOOKING INSURANCE</span><span id="rc-addon-ins" class="tb-rc-v">PHP 0.00</span></div>
                  </div>

                  <div class="tb-rc-section">
                    <div class="tb-rc-row"><span class="tb-rc-k">SUBTOTAL</span><span id="rc-subtotal" class="tb-rc-v">PHP 0.00</span></div>
                    <div class="tb-rc-row"><span id="rc-disc-label" class="tb-rc-k">DISCOUNT (0%)</span><span id="rc-disc-val" class="tb-rc-v">- PHP 0.00</span></div>
                  </div>

                  <div class="tb-rc-total-row">
                    <span class="tb-rc-total-k">TOTAL</span>
                    <span id="rc-total" class="tb-rc-total-v">PHP 0.00</span>
                  </div>

                  <div class="tb-rc-section">
                    <div class="tb-rc-row"><span class="tb-rc-k">CASH TENDERED</span><span id="rc-cash" class="tb-rc-v">PHP 0.00</span></div>
                    <div class="tb-rc-row"><span class="tb-rc-k">CHANGE</span><span id="rc-change" class="tb-rc-v">PHP 0.00</span></div>
                  </div>

                  <div class="tb-rc-foot">THANK YOU. SAFE TRAVELS!</div>
                </div>

                <div id="tb-receipt-banner" class="tb-receipt-banner">
                  <svg class="tb-banner-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="8" cy="8" r="6.5"/><path d="M8 7v4.2M8 4.8v.6"/></svg>
                  <span id="tb-banner-text">Click "Compute Bill" to generate live receipt preview.</span>
                </div>
              </section>
            </main>

            <section id="tb-history-section" class="tb-history">
              <h2 class="tb-sec-title">RECENT TRANSACTIONS</h2>
              <div class="tb-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>TXN ID</th>
                      <th>CUSTOMER</th>
                      <th>DESTINATION/MOVIE</th>
                      <th>TIER</th>
                      <th>QTY</th>
                      <th>TOTAL</th>
                      <th>CHANGE</th>
                    </tr>
                  </thead>
                  <tbody id="tb-history-body"></tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      `;

      this.bindElements(container);
      this.renderHistory();
    }

    bindElements(root) {
      this.els = {
        seatBadge: root.querySelector('#tb-seat-badge'),
        txnId: root.querySelector('#tb-txn-id'),
        customer: root.querySelector('#tb-customer'),
        destSelected: root.querySelector('#tb-dest-selected'),
        qty: root.querySelector('#tb-qty'),
        cash: root.querySelector('#tb-cash'),
        err: root.querySelector('#tb-form-error'),
        downloadTxt: root.querySelector('#tb-download-txt'),
        historyBody: root.querySelector('#tb-history-body'),
        bannerText: root.querySelector('#tb-banner-text'),
        rcTxn: root.querySelector('#rc-txn'),
        rcDate: root.querySelector('#rc-date'),
        rcCustomer: root.querySelector('#rc-customer'),
        rcDest: root.querySelector('#rc-dest'),
        rcTier: root.querySelector('#rc-tier'),
        rcQty: root.querySelector('#rc-qty'),
        rcAddonMeal: root.querySelector('#rc-addon-meal'),
        rcAddonBag: root.querySelector('#rc-addon-bag'),
        rcAddonIns: root.querySelector('#rc-addon-ins'),
        rcSubtotal: root.querySelector('#rc-subtotal'),
        rcDiscLabel: root.querySelector('#rc-disc-label'),
        rcDiscVal: root.querySelector('#rc-disc-val'),
        rcTotal: root.querySelector('#rc-total'),
        rcCash: root.querySelector('#rc-cash'),
        rcChange: root.querySelector('#rc-change'),
      };

      const invalidateBill = () => {
        this.isBillComputed = false;
        this.pendingCalculation = null;
        this.els.downloadTxt.disabled = true;
      };

      [this.els.customer, this.els.qty, this.els.cash].forEach((el) => {
        el.addEventListener('input', invalidateBill);
        el.addEventListener('change', invalidateBill);
      });

      root.querySelectorAll('.tb-dest-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.selectedDestIndex = Number(btn.dataset.destIdx) || 0;
          const d = DESTINATIONS[this.selectedDestIndex];
          this.els.destSelected.textContent = `${d.name} (Reg PHP ${d.regular} / VIP PHP ${d.vip})`;
          root.querySelectorAll('.tb-dest-opt').forEach((b) => b.classList.toggle('is-selected', b === btn));
          invalidateBill();
        });
      });

      root.querySelectorAll('.tb-tier-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.selectedTier = btn.dataset.tier || 'Regular';
          root.querySelectorAll('.tb-tier-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
          invalidateBill();
        });
      });

      root.querySelector('#tb-qty-minus').addEventListener('click', () => {
        const cur = Math.max(1, Math.floor(Number(this.els.qty.value) || 1));
        this.els.qty.value = String(Math.max(1, cur - 1));
        invalidateBill();
      });

      root.querySelector('#tb-qty-plus').addEventListener('click', () => {
        const cur = Math.max(1, Math.floor(Number(this.els.qty.value) || 1));
        this.els.qty.value = String(cur + 1);
        invalidateBill();
      });

      root.querySelectorAll('.tb-addon').forEach((el) => {
        el.addEventListener('change', invalidateBill);
      });

      root.querySelectorAll('input[name="tb-disc-radio"]').forEach((el) => {
        el.addEventListener('change', () => {
          this.selectedDiscount = el.value;
          invalidateBill();
        });
      });

      root.querySelectorAll('.tb-nav-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = btn.dataset.nav;
          if (target === 'reports') {
            SalesReportModal.open(this.bookings);
            return;
          }
          if (target === 'transactions') {
            root.querySelector('#tb-history-section')?.scrollIntoView({ behavior: 'smooth' });
            return;
          }
          if (target === 'settings') {
            this.els.bannerText.textContent = `Logged in as ${this.user.displayName} (${this.user.role}). LocalStorage persistence active.`;
            return;
          }
          root.querySelectorAll('.tb-nav-item').forEach((b) => b.classList.toggle('is-active', b === btn));
          this.els.customer.focus();
        });
      });

      root.querySelector('#tb-compute-btn').addEventListener('click', () => this.computeBill(root));
      root.querySelector('#tb-confirm-btn').addEventListener('click', () => this.confirmBooking(root));
      root.querySelector('#tb-reset-btn').addEventListener('click', () => this.resetForm(root));
      root.querySelector('#tb-shift-btn').addEventListener('click', () => SalesReportModal.open(this.bookings));
      root.querySelector('#tb-export-csv').addEventListener('click', () => this.storage.exportCSV(this.bookings));
      root.querySelector('#tb-logout-btn').addEventListener('click', () => this.onLogout());
      this.els.downloadTxt.addEventListener('click', () => {
        if (this.pendingCalculation) ReceiptFormatter.downloadTxt(this.pendingCalculation);
      });
    }

    readForm(root) {
      const destObj = DESTINATIONS[this.selectedDestIndex] || DESTINATIONS[0];
      const tier = this.selectedTier || 'Regular';
      const qtyRaw = Number(this.els.qty.value);
      const quantity = Number.isFinite(qtyRaw) ? Math.floor(qtyRaw) : NaN;
      const selectedAddOns = Array.from(root.querySelectorAll('.tb-addon:checked')).map((c) => {
        return ADD_ONS.find((a) => a.id === c.value);
      }).filter(Boolean);
      const discKey = root.querySelector('input[name="tb-disc-radio"]:checked')?.value || 'none';
      const discObj = DISCOUNTS[discKey] || DISCOUNTS.none;
      return {
        customerName: this.els.customer.value.trim(),
        destObj,
        tier,
        quantity,
        selectedAddOns,
        discObj,
        cashRaw: this.els.cash.value.trim(),
      };
    }

    updateReceiptCard(booking, isPreview) {
      const fmt = (n) => `PHP ${Number(n || 0).toFixed(2)}`;
      const hasAddon = (id) => booking.addOns.includes(id.toUpperCase());
      const addonPrice = (id, unit) => (hasAddon(id) ? fmt(unit * booking.quantity) : 'PHP 0.00');

      this.els.rcTxn.textContent = booking.bookingId;
      this.els.rcDate.textContent = this.formatNowLabel(booking.timestamp);
      this.els.rcCustomer.textContent = booking.customerName || 'Walk-in Guest';
      this.els.rcDest.textContent = booking.destination;
      this.els.rcTier.textContent = booking.tier.toUpperCase();
      this.els.rcQty.textContent = `${booking.quantity} x ${fmt(booking.unitPrice)}`;

      this.els.rcAddonMeal.textContent = addonPrice('meal', 180);
      this.els.rcAddonBag.textContent = addonPrice('bag', 250);
      this.els.rcAddonIns.textContent = addonPrice('ins', 120);

      this.els.rcSubtotal.textContent = fmt(booking.subtotal);
      this.els.rcDiscLabel.textContent = `DISCOUNT (${Math.round(booking.discountRate * 100)}%)`;
      this.els.rcDiscVal.textContent = `- ${fmt(booking.discountAmount)}`;
      this.els.rcTotal.textContent = fmt(booking.totalAmount);
      this.els.rcCash.textContent = fmt(booking.cashTendered);
      this.els.rcChange.textContent = fmt(booking.change);

      this.els.bannerText.textContent = isPreview
        ? `Live preview ready for ${booking.bookingId}. Click "Confirm Booking" to finalize.`
        : `Booking ${booking.bookingId} confirmed! Change: ${fmt(booking.change)}.`;
    }

    clearReceiptCard() {
      const nextId = this.storage.nextTransactionId(this.bookings);
      this.els.rcTxn.textContent = nextId;
      this.els.rcDate.textContent = this.formatNowLabel();
      this.els.rcCustomer.textContent = '--------------------';
      this.els.rcDest.textContent = '--------------------';
      this.els.rcTier.textContent = '--------------------';
      this.els.rcQty.textContent = '--------------------';
      this.els.rcAddonMeal.textContent = 'PHP 0.00';
      this.els.rcAddonBag.textContent = 'PHP 0.00';
      this.els.rcAddonIns.textContent = 'PHP 0.00';
      this.els.rcSubtotal.textContent = 'PHP 0.00';
      this.els.rcDiscLabel.textContent = 'DISCOUNT (0%)';
      this.els.rcDiscVal.textContent = '- PHP 0.00';
      this.els.rcTotal.textContent = 'PHP 0.00';
      this.els.rcCash.textContent = 'PHP 0.00';
      this.els.rcChange.textContent = 'PHP 0.00';
      this.els.bannerText.textContent = 'Click "Compute Bill" to generate live receipt preview.';
    }

    computeBill(root) {
      this.els.err.textContent = '';
      const f = this.readForm(root);

      if (!Number.isFinite(f.quantity) || f.quantity < 1) {
        this.els.qty.value = '1';
        this.els.err.textContent = 'Quantity must be at least 1.';
        return;
      }
      if (f.quantity > this.remainingSeats) {
        this.els.err.textContent = `Not enough seats! Only ${this.remainingSeats} seat(s) left.`;
        return;
      }

      const unitPrice = f.tier === 'VIP' ? f.destObj.vip : f.destObj.regular;
      const addOnTotal = f.selectedAddOns.reduce((s, a) => s + a.price, 0) * f.quantity;
      const subtotal = unitPrice * f.quantity + addOnTotal;
      const discountAmount = subtotal * f.discObj.rate;
      const totalAmount = subtotal - discountAmount;

      let cashTendered = 0;
      let change = 0;
      if (f.cashRaw !== '') {
        const parsed = Number(f.cashRaw);
        if (!Number.isFinite(parsed) || parsed < 0) {
          this.els.err.textContent = 'Invalid cash amount. Enter a non-negative number.';
          return;
        }
        cashTendered = parsed;
        change = parsed - totalAmount;
      }

      this.pendingCalculation = new Booking({
        bookingId: this.storage.nextTransactionId(this.bookings),
        customerName: f.customerName || 'Walk-in Guest',
        destination: f.destObj.name,
        tier: f.tier,
        quantity: f.quantity,
        addOns: f.selectedAddOns.map((a) => a.id.toUpperCase()),
        unitPrice,
        addOnTotal,
        discountTier: f.discObj.label,
        discountRate: f.discObj.rate,
        subtotal,
        discountAmount,
        totalAmount,
        cashTendered,
        change: Math.max(0, change),
        createdBy: this.user.displayName,
      });

      this.isBillComputed = true;
      this.updateReceiptCard(this.pendingCalculation, true);
      this.els.downloadTxt.disabled = false;
    }

    confirmBooking(root) {
      this.els.err.textContent = '';

      if (!this.isBillComputed || !this.pendingCalculation) {
        this.els.err.textContent = 'Please click "Compute Bill" first before confirming.';
        return;
      }

      const cashRaw = this.els.cash.value.trim();
      if (cashRaw === '') {
        this.els.err.textContent = 'Cash tendered is required.';
        return;
      }
      const cash = Number(cashRaw);
      if (!Number.isFinite(cash) || cash < 0) {
        this.els.err.textContent = 'Invalid cash input. Enter a valid number.';
        return;
      }
      if (cash < this.pendingCalculation.totalAmount) {
        const balance = this.pendingCalculation.totalAmount - cash;
        this.els.err.textContent = `Insufficient cash. Remaining balance needed: PHP ${balance.toFixed(2)}`;
        return;
      }
      if (this.pendingCalculation.quantity > this.remainingSeats) {
        this.els.err.textContent = `Overbooking blocked. Only ${this.remainingSeats} seat(s) left.`;
        return;
      }

      this.pendingCalculation.cashTendered = cash;
      this.pendingCalculation.change = cash - this.pendingCalculation.totalAmount;
      this.pendingCalculation.timestamp = new Date().toISOString();

      this.bookings.unshift(this.pendingCalculation);
      this.remainingSeats -= this.pendingCalculation.quantity;
      this.storage.saveBookings(this.bookings);
      this.storage.saveRemainingSeats(this.remainingSeats);

      this.els.seatBadge.innerHTML = `${this.remainingSeats}<span>/${this.storage.totalSeats}</span>`;
      this.updateReceiptCard(this.pendingCalculation, false);
      this.els.downloadTxt.disabled = false;
      this.renderHistory();

      this.resetForm(root, false);
    }

    resetForm(root, clearReceipt = true) {
      this.els.customer.value = '';
      this.selectedDestIndex = 0;
      const d = DESTINATIONS[0];
      this.els.destSelected.textContent = `${d.name} (Reg PHP ${d.regular} / VIP PHP ${d.vip})`;
      root.querySelectorAll('.tb-dest-opt').forEach((b, idx) => b.classList.toggle('is-selected', idx === 0));

      this.selectedTier = 'Regular';
      root.querySelectorAll('.tb-tier-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tier === 'Regular'));

      this.els.qty.value = '1';
      root.querySelectorAll('.tb-addon').forEach((c) => { c.checked = false; });

      const noneRadio = root.querySelector('input[name="tb-disc-radio"][value="none"]');
      if (noneRadio) noneRadio.checked = true;

      this.els.cash.value = '';
      this.els.err.textContent = '';
      this.els.txnId.textContent = this.storage.nextTransactionId(this.bookings);
      this.isBillComputed = false;
      if (clearReceipt) {
        this.pendingCalculation = null;
        this.clearReceiptCard();
        this.els.downloadTxt.disabled = true;
      }
    }

    renderHistory() {
      if (!this.bookings.length) {
        this.els.historyBody.innerHTML = '<tr><td colspan="7" class="tb-empty">No confirmed bookings yet.</td></tr>';
        return;
      }
      this.els.historyBody.innerHTML = this.bookings
        .map(
          (b) => `
          <tr>
            <td><code>${b.bookingId}</code></td>
            <td>${b.customerName}</td>
            <td>${b.destination}</td>
            <td>${b.tier}</td>
            <td>${b.quantity}</td>
            <td>PHP ${b.totalAmount.toFixed(2)}</td>
            <td>PHP ${b.change.toFixed(2)}</td>
          </tr>`
        )
        .join('');
    }
  }

  /* ==================== APP CONTROLLER ==================== */
  class TicketApp {
    constructor(rootEl) {
      this.root = rootEl;
      this.stage = document.querySelector('svg.stage');
      this.storage = new FileStorage(50);
      this.users = [
        new User('admin', 'admin123', 'Admin', 'Admin User'),
        new User('cashier', '1234', 'Cashier', 'Front Desk Cashier'),
      ];
      this.failedAttempts = 0;
      this.maxAttempts = 3;
      this.locked = false;
    }

    start() {
      this.bindLogin();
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

    bindLogin() {
      const form = document.getElementById('tb-login-form');
      const userEl = document.getElementById('tb-user');
      const passEl = document.getElementById('tb-pass');
      const showEl = document.getElementById('tb-show-pass');
      const errEl = document.getElementById('tb-login-error');
      const btnEl = document.getElementById('tb-login-btn');
      if (!form) return;

      showEl.addEventListener('change', () => {
        passEl.type = showEl.checked ? 'text' : 'password';
      });

      document.querySelectorAll('.two button').forEach((btn) => {
        btn.addEventListener('click', () => {
          errEl.textContent = 'Staff login required: admin / admin123 or cashier / 1234';
          userEl.focus();
        });
      });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (this.locked) return;

        const u = userEl.value.trim();
        const p = passEl.value;
        const match = this.users.find((usr) => usr.authenticate(u, p));

        if (match) {
          this.failedAttempts = 0;
          errEl.textContent = '';
          this.showDashboard(match);
          return;
        }

        this.failedAttempts += 1;
        const remaining = this.maxAttempts - this.failedAttempts;
        if (remaining <= 0) {
          this.locked = true;
          btnEl.disabled = true;
          userEl.disabled = true;
          passEl.disabled = true;
          errEl.textContent = 'Security Alert: Too many failed attempts (3/3). Login disabled.';
          alert('Security Alert: Maximum failed login attempts reached. Login button has been disabled.');
        } else {
          errEl.textContent = `Invalid credentials. ${remaining} attempt(s) remaining.`;
        }
      });
    }

    showLogin() {
      document.body.classList.remove('tb-dashboard-active');
      this.root.hidden = true;
      this.root.innerHTML = '';
      if (this.stage) this.stage.style.display = '';

      this.failedAttempts = 0;
      this.locked = false;
      const userEl = document.getElementById('tb-user');
      const passEl = document.getElementById('tb-pass');
      const showEl = document.getElementById('tb-show-pass');
      const errEl = document.getElementById('tb-login-error');
      const btnEl = document.getElementById('tb-login-btn');
      if (userEl) { userEl.value = ''; userEl.disabled = false; }
      if (passEl) { passEl.value = ''; passEl.type = 'password'; passEl.disabled = false; }
      if (showEl) showEl.checked = false;
      if (errEl) errEl.textContent = '';
      if (btnEl) btnEl.disabled = false;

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

  const app = new TicketApp(document.getElementById('app'));
  app.start();
})();
