window.TicketDesk = window.TicketDesk || {};

window.TicketDesk.SalesReportModal = class SalesReportModal {
  static open(bookings, onExportCSV, onClose) {
    const existing = document.getElementById('tb-report-modal');
    if (existing) existing.remove();

    const { BookingLinkedList } = window.TicketDesk;
    const m = BookingLinkedList.from(bookings).computeShiftMetrics();
    const totalTickets = m.totalTickets;
    const totalRevenue = m.totalRevenue;
    const regTickets = m.regTickets;
    const regRev = m.regRevenue;
    const vipTickets = m.vipTickets;
    const vipRev = m.vipRevenue;

    // Build destination breakdown using for...in, Object.keys(), Object.values(), Object.entries()
    const destCount = Object.keys(m.byDestination).length;
    const destEntries = Object.entries(m.byDestination);
    const destValuesSum = Object.values(m.byDestination).reduce((acc, v) => acc + v.tickets, 0);
    const destRows = [];
    for (const dest in m.byDestination) {
      if (Object.prototype.hasOwnProperty.call(m.byDestination, dest)) {
        const entry = m.byDestination[dest];
        destRows.push(
          `<div class="tb-report-dest-row"><span>${dest}</span><strong>${entry.tickets} ticket(s) • PHP ${entry.revenue.toFixed(2)}</strong></div>`
        );
      }
    }
    const breakdownHtml = destEntries.length
      ? `<div class="tb-report-breakdown">
           <div class="tb-report-breakdown-head">Route Breakdown (${destCount} routes • ${destValuesSum} tickets)</div>
           ${destRows.join('')}
         </div>`
      : '';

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
        ${breakdownHtml}
        <footer class="tb-modal-foot">
          <button type="button" id="tb-report-csv" class="tb-modal-csv">Export CSV</button>
          <button type="button" id="tb-report-ok" class="tb-modal-ok">Close</button>
        </footer>
      </div>
    `;

    const close = () => {
      overlay.remove();
      if (typeof onClose === 'function') onClose();
    };
    overlay.querySelector('#tb-report-close').addEventListener('click', close);
    overlay.querySelector('#tb-report-ok').addEventListener('click', close);
    overlay.querySelector('#tb-report-csv').addEventListener('click', () => {
      if (typeof onExportCSV === 'function') onExportCSV();
    });
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.body.appendChild(overlay);
  }
};
