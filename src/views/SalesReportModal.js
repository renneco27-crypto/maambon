window.TicketDesk = window.TicketDesk || {};

window.TicketDesk.SalesReportModal = class SalesReportModal {
  static open(bookings, onExportCSV, onClose) {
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
