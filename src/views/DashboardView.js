window.TicketDesk = window.TicketDesk || {};

window.TicketDesk.DashboardView = class DashboardView {
  constructor(user, storage, onLogout) {
    this.user = user;
    this.storage = storage;
    this.onLogout = onLogout;
    this.bookings = this.storage.loadBookingsList();
    // Plain array-of-objects mirror for CRUD operations (push, find, map, filter)
    this.bookingRecords = this.bookings.toArray();
    this.remainingSeats = this.storage.loadRemainingSeats();
    this.isBillComputed = false;
    this.pendingCalculation = null;
    this.activeView = 'booking';
    this.destOpen = false;
    this.selectedDestIndex = 0;
    this.selectedTier = 'Regular';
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

  totalSales() {
    return this.bookings.totalRevenue;
  }

  render(container) {
    const { DESTINATIONS, ADD_ONS, DISCOUNTS } = window.TicketDesk.CONFIG;
    const nextId = this.storage.nextTransactionId(this.bookings);
    const salesTotal = this.totalSales();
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
              <div>
                <div class="tb-user-kicker"><span class="tb-user-dot"></span> LOGGED IN AS</div>
                <div class="tb-user-name">${this.user.displayName}</div>
                <div class="tb-user-role">${this.user.role}</div>
              </div>
              <button type="button" id="tb-logout-btn" class="tb-logout-mini">LOG OUT</button>
            </div>

            <nav class="tb-nav" aria-label="Dashboard navigation">
              <div id="tb-nav-trail" class="tb-nav-trail" aria-hidden="true"></div>
              <div id="tb-nav-indicator" class="tb-nav-indicator" aria-hidden="true"></div>
              <button type="button" class="tb-nav-item is-active" data-nav="booking">
                <svg class="tb-nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="12" height="12"/><path d="M8 5v6M5 8h6"/></svg>
                NEW BOOKING
              </button>
              <button type="button" class="tb-nav-item" data-nav="transactions">
                <svg class="tb-nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2.5" y="2" width="11" height="12"/><path d="M5 5.5h6M5 8h6M5 10.5h4"/></svg>
                <span>TRANSACTIONS</span>
                <span id="tb-txn-count" class="tb-nav-badge">${this.bookings.length}</span>
              </button>
              <button type="button" class="tb-nav-item" data-nav="reports">
                <svg class="tb-nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 13V9M7.5 13V4M12 13V6.5"/></svg>
                SHIFT REPORT
              </button>
            </nav>
          </div>

          <div class="tb-sidebar-foot">
            <img src="assets/img/sidebar-ts.png" alt="" class="tb-monogram" />
            <div class="tb-foot-meta">
              <div class="tb-foot-txn">TXN</div>
              <div class="tb-foot-year">${year}</div>
            </div>
            <div class="tb-foot-copy">&copy; ${year} TICKETDESK SYSTEM<br>ALL RIGHTS RESERVED.</div>
          </div>
        </aside>

        <div class="tb-main">
          <header class="tb-topbar">
            <div>
              <h1 id="tb-view-title" class="tb-page-title">Booking desk.</h1>
            </div>
            <div class="tb-kpis">
              <div class="tb-kpi">
                <div class="tb-kpi-label">AVAILABLE</div>
                <div id="tb-seat-badge" class="tb-kpi-val">${this.remainingSeats}<span>/${this.storage.totalSeats}</span></div>
              </div>
              <div class="tb-kpi">
                <div class="tb-kpi-label">TODAY'S SALES</div>
                <div id="tb-sales-badge" class="tb-kpi-val">&#8369;${salesTotal.toLocaleString('en-US', { maximumFractionDigits: 0 })}</div>
              </div>
              <button type="button" id="tb-shift-btn" class="tb-shift-pill">
                <svg class="tb-btn-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2.5" y="2" width="11" height="12" rx="1.5"/><path d="M5 5.5h6M5 8h6M5 10.5h4"/></svg>
                Shift summary
              </button>
            </div>
          </header>

          <!-- PANEL 1: 01 / BOOKING DETAILS + BOOKING SUMMARY -->
          <main id="tb-view-booking" class="tb-workspace">
            <section class="tb-form-panel">
              <div class="tb-field-group">
                <div class="tb-field">
                  <label class="tb-label" for="tb-customer">Customer name</label>
                  <input id="tb-customer" type="text" placeholder="Enter customer name" />
                </div>

                <div class="tb-field">
                  <span class="tb-label">Destination / Movie</span>
                  <div class="tb-dest-box">
                    <button type="button" id="tb-dest-toggle" class="tb-dest-head" aria-expanded="false">
                      <span id="tb-dest-selected">${DESTINATIONS[0].name} (Reg PHP ${DESTINATIONS[0].regular} / VIP PHP ${DESTINATIONS[0].vip})</span>
                      <svg class="tb-btn-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4"/></svg>
                    </button>
                    <div id="tb-dest-list" class="tb-dest-list" hidden>
                      ${DESTINATIONS.map((d, i) => `
                        <button type="button" class="tb-dest-opt ${i === 0 ? 'is-selected' : ''}" data-dest-idx="${i}">
                          ${d.name} (Reg PHP ${d.regular} / VIP PHP ${d.vip})
                        </button>
                      `).join('')}
                    </div>
                  </div>
                </div>
              </div>

              <div class="tb-row-split tb-form-section">
                <div class="tb-field">
                  <span class="tb-label">Seat tier</span>
                  <div class="tb-tier-seg">
                    <button type="button" class="tb-tier-btn is-active" data-tier="Regular">Regular</button>
                    <button type="button" class="tb-tier-btn" data-tier="VIP">VIP</button>
                  </div>
                </div>
                <div class="tb-field">
                  <label class="tb-label" for="tb-qty">Quantity</label>
                  <div class="tb-qty-group">
                    <input id="tb-qty" type="number" min="1" step="1" value="1" />
                    <button type="button" id="tb-qty-minus" class="tb-qty-step" aria-label="Decrease quantity">&minus;</button>
                    <button type="button" id="tb-qty-plus" class="tb-qty-step" aria-label="Increase quantity">+</button>
                  </div>
                </div>
              </div>

              <div class="tb-row-split tb-form-section">
                <div class="tb-field">
                  <span class="tb-label">Add-ons</span>
                  <div class="tb-addons-list">
                    ${ADD_ONS.map((a) => `
                      <label class="tb-addon-row">
                        <span class="tb-addon-left">
                          <input type="checkbox" class="tb-addon" value="${a.id}" />
                          <span>${a.label}</span>
                        </span>
                        <span class="tb-addon-price">+&#8369;${a.price}</span>
                      </label>
                    `).join('')}
                  </div>
                </div>
                <div class="tb-field">
                  <span class="tb-label">Discount tier</span>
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

              <div class="tb-field tb-form-section">
                <label class="tb-label" for="tb-cash">Cash tendered (PHP)</label>
                <input id="tb-cash" type="text" inputmode="decimal" placeholder="0.00" />
                <p id="tb-cash-change" class="tb-cash-change" aria-live="polite"></p>
              </div>

              <p id="tb-form-error" class="tb-error" role="alert"></p>

              <div class="tb-form-actions">
                <button type="button" id="tb-compute-btn" class="tb-btn-compute"><span>Compute bill</span></button>
                <button type="button" id="tb-reset-btn" class="tb-btn-reset">Reset</button>
              </div>
            </section>

            <section class="tb-summary-panel">
              <div class="tb-summary-head">
                <div class="tb-panel-kicker" style="margin:0"><strong>Booking summary</strong></div>
                <div id="rc-txn" class="tb-eyebrow" style="margin:0">${nextId}</div>
              </div>

              <div class="tb-hero-total-wrap">
                <div id="rc-hero-total" class="tb-hero-total">&#8369;0</div>
                <div id="rc-hero-sub" class="tb-hero-sub">Estimated total</div>
              </div>

              <div id="tb-rc-body" class="tb-rc-body">
                <p class="tb-rc-empty">Fill in booking details on the left. Itemized lines appear as you enter them.</p>
              </div>

              <div class="tb-summary-actions">
                <button type="button" id="tb-confirm-btn" class="tb-btn-confirm"><span>Confirm booking</span></button>
              </div>
            </section>
          </main>

          <!-- PANEL 2: TRANSACTIONS -->
          <section id="tb-view-transactions" class="tb-history-panel" hidden>
            <div class="tb-history-head">
              <div>
                <h2 class="tb-sec-title">Recent transactions</h2>
                <p class="tb-history-sub">Confirmed bookings recorded in this register.</p>
              </div>
              <button type="button" id="tb-export-csv" class="tb-btn-dl" style="width:auto">
                <svg class="tb-btn-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M8 2.5v7.5M5 7.5L8 10.5l3-3M3 13h10"/></svg>
                Export CSV
              </button>
            </div>
            <div class="tb-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Txn ID</th>
                    <th>Customer</th>
                    <th>Destination / Movie</th>
                    <th>Tier</th>
                    <th>Qty</th>
                    <th>Total</th>
                    <th>Change</th>
                    <th>Actions</th>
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
    const { DESTINATIONS } = window.TicketDesk.CONFIG;
    const { SalesReportModal } = window.TicketDesk;

    this.els = {
      nav: root.querySelector('.tb-nav'),
      navIndicator: root.querySelector('#tb-nav-indicator'),
      navTrail: root.querySelector('#tb-nav-trail'),
      seatBadge: root.querySelector('#tb-seat-badge'),
      salesBadge: root.querySelector('#tb-sales-badge'),
      txnCount: root.querySelector('#tb-txn-count'),
      viewTitle: root.querySelector('#tb-view-title'),
      viewBooking: root.querySelector('#tb-view-booking'),
      viewTransactions: root.querySelector('#tb-view-transactions'),
      customer: root.querySelector('#tb-customer'),
      destToggle: root.querySelector('#tb-dest-toggle'),
      destSelected: root.querySelector('#tb-dest-selected'),
      destList: root.querySelector('#tb-dest-list'),
      qty: root.querySelector('#tb-qty'),
      cash: root.querySelector('#tb-cash'),
      cashChange: root.querySelector('#tb-cash-change'),
      err: root.querySelector('#tb-form-error'),
      historyBody: root.querySelector('#tb-history-body'),
      rcTxn: root.querySelector('#rc-txn'),
      rcHeroTotal: root.querySelector('#rc-hero-total'),
      rcHeroSub: root.querySelector('#rc-hero-sub'),
      rcBody: root.querySelector('#tb-rc-body'),
    };

    const onFieldChange = () => {
      this.isBillComputed = false;
      this.pendingCalculation = null;
      this.els.err.textContent = '';
      this.renderProgressiveReceipt(root);
    };

    const formatCashInput = () => {
      const el = this.els.cash;
      const raw = el.value;
      const caret = el.selectionStart ?? raw.length;
      const nonCommaBefore = raw.slice(0, caret).replace(/,/g, '').length;
      const stripped = raw.replace(/,/g, '');
      if (/^\d*(\.\d*)?$/.test(stripped) && stripped !== '') {
        const [intPart, decPart] = stripped.split('.');
        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        const formatted = decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
        if (formatted !== raw) {
          el.value = formatted;
          let pos = 0;
          let seen = 0;
          while (pos < formatted.length && seen < nonCommaBefore) {
            if (formatted[pos] !== ',') seen += 1;
            pos += 1;
          }
          el.setSelectionRange(pos, pos);
        }
      }
    };

    [this.els.customer, this.els.qty, this.els.cash].forEach((el) => {
      el.addEventListener('input', () => {
        if (el === this.els.cash) formatCashInput();
        onFieldChange();
      });
      el.addEventListener('change', () => {
        if (el === this.els.cash) formatCashInput();
        onFieldChange();
      });
    });

    this.els.destToggle.addEventListener('click', () => {
      this.destOpen = !this.destOpen;
      this.els.destList.hidden = !this.destOpen;
      this.els.destToggle.setAttribute('aria-expanded', String(this.destOpen));
    });

    root.querySelectorAll('.tb-dest-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedDestIndex = Number(btn.dataset.destIdx) || 0;
        const d = DESTINATIONS[this.selectedDestIndex];
        this.els.destSelected.textContent = `${d.name} (Reg PHP ${d.regular} / VIP PHP ${d.vip})`;
        root.querySelectorAll('.tb-dest-opt').forEach((b) => b.classList.toggle('is-selected', b === btn));
        this.destOpen = false;
        this.els.destList.hidden = true;
        this.els.destToggle.setAttribute('aria-expanded', 'false');
        onFieldChange();
      });
    });

    root.querySelectorAll('.tb-tier-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedTier = btn.dataset.tier || 'Regular';
        root.querySelectorAll('.tb-tier-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
        onFieldChange();
      });
    });

    root.querySelector('#tb-qty-minus').addEventListener('click', () => {
      const cur = Math.max(1, Math.floor(Number(this.els.qty.value) || 1));
      this.els.qty.value = String(Math.max(1, cur - 1));
      onFieldChange();
    });

    root.querySelector('#tb-qty-plus').addEventListener('click', () => {
      const cur = Math.max(1, Math.floor(Number(this.els.qty.value) || 1));
      this.els.qty.value = String(cur + 1);
      onFieldChange();
    });

    root.querySelectorAll('.tb-addon').forEach((el) => {
      el.addEventListener('change', onFieldChange);
    });

    root.querySelectorAll('input[name="tb-disc-radio"]').forEach((el) => {
      el.addEventListener('change', onFieldChange);
    });

    this.moveNavIndicator(root, 'booking', false);

    root.querySelectorAll('.tb-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.nav;
        if (target === 'reports') {
          const prevView = this.activeView;
          this.moveNavIndicator(root, 'reports', true);
          root.querySelectorAll('.tb-nav-item').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.nav === 'reports');
          });
          SalesReportModal.open(
            this.bookings,
            () => this.storage.exportCSV(this.bookings),
            () => {
              this.moveNavIndicator(root, prevView, true);
              root.querySelectorAll('.tb-nav-item').forEach((b) => {
                b.classList.toggle('is-active', b.dataset.nav === prevView);
              });
            }
          );
          return;
        }
        this.switchPanel(root, target);
      });
    });

    const bindRadialFill = (btn) => {
      if (!btn) return;
      const setOrigin = (e) => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        const cr = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
        btn.style.setProperty('--cx', `${x}px`);
        btn.style.setProperty('--cy', `${y}px`);
        btn.style.setProperty('--cr', `${Math.ceil(cr)}px`);
      };
      btn.addEventListener('pointerenter', setOrigin);
      btn.addEventListener('pointerleave', setOrigin);
    };

    const computeBtn = root.querySelector('#tb-compute-btn');
    bindRadialFill(computeBtn);
    computeBtn.addEventListener('click', () => this.computeBill(root));

    const confirmBtn = root.querySelector('#tb-confirm-btn');
    bindRadialFill(confirmBtn);
    confirmBtn.addEventListener('click', () => this.confirmBooking(root));
    root.querySelector('#tb-reset-btn').addEventListener('click', () => this.resetForm(root));
    root.querySelector('#tb-shift-btn').addEventListener('click', () => {
      SalesReportModal.open(this.bookings, () => this.storage.exportCSV(this.bookings));
    });
    root.querySelector('#tb-export-csv').addEventListener('click', () => this.storage.exportCSV(this.bookings));
    root.querySelector('#tb-logout-btn').addEventListener('click', () => this.onLogout());

    this.els.historyBody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.action;

      if (action === 'edit') {
        const record = this.bookingRecords.find((b) => b.bookingId === id);
        if (!record) return;
        const nextName = window.prompt(`Update customer name for ${id}:`, record.customerName);
        if (nextName === null) return;
        const trimmed = nextName.trim();
        if (!trimmed) return;
        this.bookings.updateCustomerById(id, trimmed);
        this.bookingRecords = this.bookingRecords.map((b) =>
          b.bookingId === id ? { ...b, customerName: trimmed } : b
        );
        this.storage.saveBookings(this.bookings);
        this.renderHistory();
      } else if (action === 'void') {
        const removed = this.bookings.deleteById(id);
        if (!removed) return;
        this.bookingRecords = this.bookingRecords.filter((b) => b.bookingId !== id);
        this.remainingSeats = Math.min(this.storage.totalSeats, this.remainingSeats + Number(removed.quantity || 0));
        this.storage.saveBookings(this.bookings);
        this.storage.saveRemainingSeats(this.remainingSeats);
        this.els.seatBadge.innerHTML = `${this.remainingSeats}<span>/${this.storage.totalSeats}</span>`;
        this.els.salesBadge.textContent = `₱${this.totalSales().toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
        this.els.txnCount.textContent = String(this.bookings.length);
        this.els.rcTxn.textContent = this.storage.nextTransactionId(this.bookings);
        this.renderHistory();
      }
    });
  }

  moveNavIndicator(root, panelName, animate = true) {
    const nav = this.els.nav;
    const ind = this.els.navIndicator;
    const trail = this.els.navTrail;
    const target = root.querySelector(`.tb-nav-item[data-nav="${panelName}"]`);
    if (!nav || !ind || !trail || !target) return;

    const navH = nav.clientHeight;
    const newTop = target.offsetTop;
    const newBottom = Math.max(0, navH - (target.offsetTop + target.offsetHeight));
    const oldTop = parseFloat(ind.dataset.top ?? newTop);
    ind.dataset.top = String(newTop);

    if (!animate) {
      ind.style.transition = 'none';
      trail.style.transition = 'none';
      ind.style.top = `${newTop}px`;
      ind.style.bottom = `${newBottom}px`;
      trail.style.top = `${newTop}px`;
      trail.style.bottom = `${newBottom}px`;
      return;
    }

    const down = newTop >= oldTop;
    const fast = '0.28s cubic-bezier(0.22, 1, 0.36, 1) 0s';
    const slow = '0.40s cubic-bezier(0.22, 1, 0.36, 1) 0.11s';
    const trailFast = '0.32s cubic-bezier(0.22, 1, 0.36, 1) 0.06s';
    const trailSlow = '0.46s cubic-bezier(0.22, 1, 0.36, 1) 0.18s';

    ind.style.transition = down ? `bottom ${fast}, top ${slow}` : `top ${fast}, bottom ${slow}`;
    trail.style.transition = down ? `bottom ${trailFast}, top ${trailSlow}` : `top ${trailFast}, bottom ${trailSlow}`;
    ind.style.top = `${newTop}px`;
    ind.style.bottom = `${newBottom}px`;
    trail.style.top = `${newTop}px`;
    trail.style.bottom = `${newBottom}px`;
  }

  switchPanel(root, panelName) {
    this.activeView = panelName;
    this.moveNavIndicator(root, panelName, true);
    root.querySelectorAll('.tb-nav-item').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.nav === panelName);
    });
    const isBooking = panelName === 'booking';
    this.els.viewBooking.hidden = !isBooking;
    this.els.viewTransactions.hidden = isBooking;
    this.els.viewTitle.textContent = isBooking ? 'Booking desk.' : 'Transactions.';
  }

  readForm(root) {
    const { DESTINATIONS, ADD_ONS, DISCOUNTS } = window.TicketDesk.CONFIG;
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
      cashRaw: this.els.cash.value.replace(/,/g, '').trim(),
    };
  }

  renderProgressiveReceipt(root) {
    const f = this.readForm(root);
    const fmt = (n) => `₱${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    this.els.rcTxn.textContent = this.storage.nextTransactionId(this.bookings);
    const hasCustomInput =
      f.customerName !== '' ||
      this.selectedDestIndex !== 0 ||
      f.tier !== 'Regular' ||
      f.quantity > 1 ||
      f.selectedAddOns.length > 0 ||
      f.discObj.rate > 0 ||
      f.cashRaw !== '';

    const unitPrice = f.tier === 'VIP' ? f.destObj.vip : f.destObj.regular;
    const qtyVal = Number.isFinite(f.quantity) && f.quantity >= 1 ? f.quantity : 1;
    const addOnTotal = f.selectedAddOns.reduce((s, a) => s + a.price, 0) * qtyVal;
    const estTotal = (unitPrice * qtyVal + addOnTotal) * (1 - f.discObj.rate);

    if (f.cashRaw !== '') {
      const cashVal = Number(f.cashRaw);
      if (Number.isFinite(cashVal) && cashVal >= 0) {
        if (cashVal >= estTotal) {
          this.els.cashChange.textContent = `Change: ${fmt(cashVal - estTotal)}`;
          this.els.cashChange.classList.remove('is-short');
          this.els.cash.classList.add('is-valid');
          this.els.cash.classList.remove('is-invalid');
        } else {
          this.els.cashChange.textContent = `Insufficient: ${fmt(estTotal - cashVal)} more needed`;
          this.els.cashChange.classList.add('is-short');
          this.els.cash.classList.add('is-invalid');
          this.els.cash.classList.remove('is-valid');
        }
      } else {
        this.els.cashChange.textContent = '';
        this.els.cashChange.classList.remove('is-short');
        this.els.cash.classList.add('is-invalid');
        this.els.cash.classList.remove('is-valid');
      }
    } else {
      this.els.cashChange.textContent = '';
      this.els.cashChange.classList.remove('is-short');
      this.els.cash.classList.remove('is-valid', 'is-invalid');
    }

    if (!hasCustomInput && !this.isBillComputed) {
      this.els.rcHeroTotal.textContent = '₱0';
      this.els.rcHeroSub.textContent = 'Estimated total';
      this.els.rcBody.innerHTML = `<p class="tb-rc-empty">Fill in booking details on the left. Itemized lines appear as you enter them.</p>`;
      return;
    }

    this.els.rcHeroTotal.textContent = fmt(estTotal);
    this.els.rcHeroSub.textContent = `${f.tier} × ${qtyVal} · ${f.discObj.label}`;

    const detailRows = [];
    if (f.customerName) detailRows.push(['Customer', f.customerName]);
    detailRows.push(['Destination', f.destObj.name]);
    detailRows.push(['Class', `${f.tier} (${qtyVal} × ${fmt(unitPrice)})`]);

    let html = `<div class="tb-rc-section">${detailRows
      .map(([k, v]) => `<div class="tb-rc-row"><span class="tb-rc-k">${k}</span><span class="tb-rc-v">${v}</span></div>`)
      .join('')}</div>`;

    if (f.selectedAddOns.length > 0) {
      html += `<div class="tb-rc-section">${f.selectedAddOns
        .map((a) => `<div class="tb-rc-row"><span class="tb-rc-k">${a.label}</span><span class="tb-rc-v">${fmt(a.price * qtyVal)}</span></div>`)
        .join('')}</div>`;
    }

    if (f.cashRaw !== '') {
      const c = Number(f.cashRaw);
      if (Number.isFinite(c) && c >= 0) {
        html += `<div class="tb-rc-section"><div class="tb-rc-row"><span class="tb-rc-k">Cash tendered</span><span class="tb-rc-v">${fmt(c)}</span></div></div>`;
      }
    }

    this.els.rcBody.innerHTML = html;
  }

  renderComputedReceipt(booking, isPreview) {
    const { ADD_ONS } = window.TicketDesk.CONFIG;
    const fmt = (n) => `₱${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    this.els.rcTxn.textContent = booking.bookingId;
    this.els.rcHeroTotal.textContent = fmt(booking.totalAmount);
    this.els.rcHeroSub.textContent = isPreview
      ? `${booking.tier} × ${booking.quantity} · Ready to confirm`
      : `Confirmed · ${this.formatNowLabel(booking.timestamp)}`;

    let html = `
      <div class="tb-rc-section">
        <div class="tb-rc-row"><span class="tb-rc-k">Customer</span><span class="tb-rc-v">${booking.customerName}</span></div>
        <div class="tb-rc-row"><span class="tb-rc-k">Destination</span><span class="tb-rc-v">${booking.destination}</span></div>
        <div class="tb-rc-row"><span class="tb-rc-k">Class</span><span class="tb-rc-v">${booking.tier} (${booking.quantity} × ${fmt(booking.unitPrice)})</span></div>
      </div>
    `;

    if (booking.addOns.length > 0) {
      const addonRows = booking.addOns.map((code) => {
        const a = ADD_ONS.find((item) => item.id.toUpperCase() === code);
        const label = a ? a.label : code;
        const amt = a ? fmt(a.price * booking.quantity) : '₱0.00';
        return `<div class="tb-rc-row"><span class="tb-rc-k">${label}</span><span class="tb-rc-v">${amt}</span></div>`;
      }).join('');
      html += `<div class="tb-rc-section">${addonRows}</div>`;
    }

    html += `
      <div class="tb-rc-section">
        <div class="tb-rc-row"><span class="tb-rc-k">Subtotal</span><span class="tb-rc-v">${fmt(booking.subtotal)}</span></div>
        ${booking.discountRate > 0 ? `<div class="tb-rc-row"><span class="tb-rc-k">Discount (${Math.round(booking.discountRate * 100)}%)</span><span class="tb-rc-v">- ${fmt(booking.discountAmount)}</span></div>` : ''}
        <div class="tb-rc-row"><span class="tb-rc-k">Cash tendered</span><span class="tb-rc-v">${fmt(booking.cashTendered)}</span></div>
        <div class="tb-rc-row"><span class="tb-rc-k">Change</span><span class="tb-rc-v">${fmt(booking.change)}</span></div>
      </div>
    `;

    this.els.rcBody.innerHTML = html;
  }

  computeBill(root) {
    const { Booking } = window.TicketDesk;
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
        this.els.cash.classList.add('is-invalid');
        this.els.cash.classList.remove('is-valid');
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
    this.renderComputedReceipt(this.pendingCalculation, true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  confirmBooking(root) {
    this.els.err.textContent = '';

    if (!this.isBillComputed || !this.pendingCalculation) {
      this.els.err.textContent = 'Please click "Compute bill" first before confirming.';
      return;
    }

    const cashRaw = this.els.cash.value.replace(/,/g, '').trim();
    if (cashRaw === '') {
      this.els.err.textContent = 'Cash tendered is required.';
      this.els.cash.classList.add('is-invalid');
      this.els.cash.classList.remove('is-valid');
      return;
    }
    const cash = Number(cashRaw);
    if (!Number.isFinite(cash) || cash < 0) {
      this.els.err.textContent = 'Invalid cash input. Enter a valid number.';
      this.els.cash.classList.add('is-invalid');
      this.els.cash.classList.remove('is-valid');
      return;
    }
    if (cash < this.pendingCalculation.totalAmount) {
      const balance = this.pendingCalculation.totalAmount - cash;
      this.els.err.textContent = `Insufficient cash. Remaining balance needed: PHP ${balance.toFixed(2)}`;
      this.els.cash.classList.add('is-invalid');
      this.els.cash.classList.remove('is-valid');
      return;
    }
    if (this.pendingCalculation.quantity > this.remainingSeats) {
      this.els.err.textContent = `Overbooking blocked. Only ${this.remainingSeats} seat(s) left.`;
      return;
    }

    this.pendingCalculation.cashTendered = cash;
    this.pendingCalculation.change = cash - this.pendingCalculation.totalAmount;
    this.pendingCalculation.timestamp = new Date().toISOString();

    this.bookings.prepend(this.pendingCalculation);
    this.bookingRecords.push(this.pendingCalculation);
    this.remainingSeats -= this.pendingCalculation.quantity;
    this.storage.saveBookings(this.bookings);
    this.storage.saveRemainingSeats(this.remainingSeats);

    this.els.seatBadge.innerHTML = `${this.remainingSeats}<span>/${this.storage.totalSeats}</span>`;
    this.els.salesBadge.textContent = `₱${this.totalSales().toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
    this.els.txnCount.textContent = String(this.bookings.length);
    this.renderComputedReceipt(this.pendingCalculation, false);
    this.renderHistory();

    this.resetForm(root, false);
  }

  resetForm(root, clearReceipt = true) {
    const { DESTINATIONS } = window.TicketDesk.CONFIG;
    this.els.customer.value = '';
    this.selectedDestIndex = 0;
    const d = DESTINATIONS[0];
    this.els.destSelected.textContent = `${d.name} (Reg PHP ${d.regular} / VIP PHP ${d.vip})`;
    root.querySelectorAll('.tb-dest-opt').forEach((b, idx) => b.classList.toggle('is-selected', idx === 0));
    this.destOpen = false;
    this.els.destList.hidden = true;
    this.els.destToggle.setAttribute('aria-expanded', 'false');

    this.selectedTier = 'Regular';
    root.querySelectorAll('.tb-tier-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tier === 'Regular'));

    this.els.qty.value = '1';
    root.querySelectorAll('.tb-addon').forEach((c) => { c.checked = false; });

    const noneRadio = root.querySelector('input[name="tb-disc-radio"][value="none"]');
    if (noneRadio) noneRadio.checked = true;

    this.els.cash.value = '';
    this.els.cash.classList.remove('is-valid', 'is-invalid');
    if (this.els.cashChange) {
      this.els.cashChange.textContent = '';
      this.els.cashChange.classList.remove('is-short');
    }
    this.els.err.textContent = '';
    this.isBillComputed = false;
    if (clearReceipt) {
      this.pendingCalculation = null;
      this.els.rcTxn.textContent = this.storage.nextTransactionId(this.bookings);
      this.els.rcHeroTotal.textContent = '₱0';
      this.els.rcHeroSub.textContent = 'Estimated total';
      this.els.rcBody.innerHTML = `<p class="tb-rc-empty">Fill in booking details on the left. Itemized lines appear as you enter them.</p>`;
    }
  }

  renderHistory() {
    if (!this.bookings.length) {
      this.els.historyBody.innerHTML = '<tr><td colspan="8" class="tb-empty">No confirmed bookings yet.</td></tr>';
      return;
    }
    const rows = new Array(this.bookings.length);
    for (let node = this.bookings.head, i = 0; node !== null; node = node.next, i += 1) {
      const b = node.data;
      rows[i] = `
        <tr>
          <td><code>${b.bookingId}</code></td>
          <td>${b.customerName}</td>
          <td>${b.destination}</td>
          <td>${b.tier}</td>
          <td>${b.quantity}</td>
          <td>PHP ${b.totalAmount.toFixed(2)}</td>
          <td>PHP ${b.change.toFixed(2)}</td>
          <td class="tb-row-actions">
            <button type="button" class="tb-row-btn" data-action="edit" data-id="${b.bookingId}">Edit</button>
            <button type="button" class="tb-row-btn tb-row-btn--void" data-action="void" data-id="${b.bookingId}">Void</button>
          </td>
        </tr>`;
    }
    this.els.historyBody.innerHTML = rows.join('');
  }
};
